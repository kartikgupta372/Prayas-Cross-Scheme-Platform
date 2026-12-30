import { spawn } from "node:child_process";
import { createServer as createSocket } from "node:net";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const backend = fileURLToPath(new URL("../../backend/", import.meta.url));
const python = resolve(backend, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const host = "127.0.0.1";
async function localPort() {
  const probe = createSocket();
  probe.listen({ host, port: 0, exclusive: true });
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise((done) => probe.close(done));
  return port;
}
const apiPort = await localPort();
const apiOrigin = `http://${host}:${apiPort}`;

// The browser verifier supplies an isolated, disposable SQLite file.
const smokeDb = process.env.PRAYAS_SMOKE_DB;
const databaseUrl = smokeDb ? "sqlite:///" + resolve(smokeDb).replaceAll("\\", "/") : "sqlite:///./demo-local.db";
const api = spawn(python, [
  "-m", "uvicorn", "app.main:app", "--host", host, "--port", String(apiPort),
], {
  cwd: backend,
  env: { ...process.env, ALLOW_DEMO_ROLE_SWITCH: "true", DATABASE_URL: databaseUrl },
  stdio: ["ignore", "inherit", "inherit"],
});

api.once("error", (error) => {
  console.error("Cannot launch the backend. Check backend/.venv and requirements.txt.", error.message);
  void stop(1);
});
let server;
let stopping = false;
async function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  if (api.pid && api.exitCode === null && !api.killed) api.kill();
  await server?.close();
  if (smokeDb) process.stdin.pause();
}

if (smokeDb) {
  process.stdin.once("data", () => void stop(0));
  process.stdin.once("end", () => void stop(0));
}
process.once("SIGINT", () => void stop(0));
process.once("SIGTERM", () => void stop(0));
api.once("exit", (code) => void stop(code ?? 1));

try {
  // Start Vite only after our own API has successfully bound the local port.
  for (let attempt = 0; attempt < 320; attempt++) {
    if (stopping) throw new Error("Demo API stopped during startup.");
    const result = await fetch(apiOrigin + "/api/v1/auth/mode", {
      signal: AbortSignal.timeout(1000),
    }).catch(() => null);
    if (result?.ok) {
      if (!(await result.json()).demo_enabled) throw new Error("This API has demo access disabled.");
      break;
    }
    if (attempt === 319) throw new Error("Demo API unavailable. Inspect the backend startup log.");
    await new Promise((done) => setTimeout(done, 250));
  }
  const { createServer } = await import("vite");
  server = await createServer({
    server: {
      host,
      ...(smokeDb ? { port: await localPort(), hmr: false } : {}),
      strictPort: false,
      proxy: { "/api": { target: apiOrigin, changeOrigin: true } },
    },
  });
  if (!stopping) {
    await server.listen();
    const url = server.resolvedUrls.local[0];
    const mode = await fetch(new URL("/api/v1/auth/mode", url), {
      signal: AbortSignal.timeout(5000),
    });
    if (!mode.ok || !(await mode.json()).demo_enabled) {
      throw new Error("Demo proxy points to the wrong API. Check the Vite proxy configuration.");
    }
    console.log("Verified local demo. Open this URL for sign-in:");
    console.log(url);
  }
} catch (error) {
  console.error(error.message);
  await stop(1);
}
