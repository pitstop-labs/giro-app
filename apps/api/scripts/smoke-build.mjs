import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";

const socket = createServer();
await new Promise((resolve, reject) => socket.once("error", reject).listen(0, "127.0.0.1", resolve));
const { port } = socket.address();
await new Promise((resolve) => socket.close(resolve));

const server = spawn(process.execPath, ["--env-file=.env", "dist/app/server.js"], {
  env: { ...process.env, HOST: "127.0.0.1", PORT: String(port) },
  stdio: "inherit",
});

try {
  let healthy = false;
  for (let attempt = 0; attempt < 100 && server.exitCode === null; attempt++) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/health`);
      healthy = response.ok && (await response.json()).status === "ok";
      if (healthy) break;
    } catch {
      await delay(100);
    }
  }
  if (!healthy) throw new Error("Compiled API did not become healthy");
  console.log("Compiled API health check passed");
} finally {
  server.kill("SIGTERM");
}
