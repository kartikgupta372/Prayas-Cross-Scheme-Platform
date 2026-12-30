import {
  createContext,
  useCallback,
  useEffect,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { loginDemoUser, setAccessToken } from "../lib/api";
import type { Principal } from "../lib/types";

interface AuthContextValue {
  token: string | null;
  principal: Principal | null;
  error: string | null;
  signIn: (username: string) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string | null>(null);
  const [principal, setPrincipal] = useState<Principal | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [expiresAt, setExpiresAt] = useState<number | null>(null);

  const signIn = useCallback(async (username: string) => {
    setError(null);
    try {
      const session = await loginDemoUser(username);
      if (!Number.isFinite(session.expires_in) || session.expires_in <= 0) {
        throw new Error("Invalid session lifetime.");
      }
      setExpiresAt(Date.now() + session.expires_in * 1000);
      queryClient.clear();
      setAccessToken(session.access_token);
      setToken(session.access_token);
      setPrincipal(session.principal);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Sign-in failed.";
      setError(message);
      throw reason;
    }
  }, [queryClient]);

  const signOut = useCallback(() => {
    queryClient.clear();
    setExpiresAt(null);
    setAccessToken(null);
    setToken(null);
    setPrincipal(null);
    setError(null);
  }, [queryClient]);

  useEffect(() => {
    if (expiresAt === null) return;
    const expire = () => {
      signOut();
      setError("Your session expired. Sign in again to continue.");
    };
    const checkTime = () => {
      if (Date.now() >= expiresAt) expire();
    };
    const timer = window.setTimeout(expire, Math.max(0, expiresAt - Date.now()));
    window.addEventListener("prayas:session-expired", expire);
    window.addEventListener("focus", checkTime);
    document.addEventListener("visibilitychange", checkTime);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("prayas:session-expired", expire);
      window.removeEventListener("focus", checkTime);
      document.removeEventListener("visibilitychange", checkTime);
    };
  }, [expiresAt, signOut]);

  const value = useMemo(
    () => ({ token, principal, error, signIn, signOut }),
    [token, principal, error, signIn, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
