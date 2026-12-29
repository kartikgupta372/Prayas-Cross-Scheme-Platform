import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { DEMO_SCOPES, fetchDemoToken } from "../lib/api";
import type { DemoUserScope } from "../lib/types";

interface AuthState {
  scope: DemoUserScope;
  token: string | null;
  loading: boolean;
  error: string | null;
  setScope: (scope: DemoUserScope) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [scope, setScope] = useState<DemoUserScope>(DEMO_SCOPES[0]);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchDemoToken(scope)
      .then((jwtToken) => {
        if (!cancelled) {
          setToken(jwtToken);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setToken(null);
          setError(err instanceof Error ? err.message : "Failed to fetch demo token");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [scope]);

  return (
    <AuthContext.Provider value={{ scope, token, loading, error, setScope }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

