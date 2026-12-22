import { loadEnv } from "../config/env";
import { buildApp } from "./build-app";

const env = loadEnv();

async function start() {
  const app = await buildApp();

  try {
    await app.listen({ port: env.PORT, host: env.HOST });
  } catch (err) {
    app.log.error(err, "Failed to start server");
    process.exit(1);
  }
}

void start();
