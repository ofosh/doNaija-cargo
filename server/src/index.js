import http from "node:http";
import mongoose from "mongoose";
import { config } from "./config.js";
import { createApp } from "./app.js";
import { initRealtime } from "./lib/realtime.js";

async function main() {
  await mongoose.connect(config.mongoUri);
  console.log(`[db] connected to ${mongoose.connection.name}`);

  const server = http.createServer(createApp());
  initRealtime(server);

  server.listen(config.port, () => {
    console.log(`[api] listening on http://localhost:${config.port}`);
  });
}

main().catch((error) => {
  console.error("[api] failed to start:", error);
  process.exit(1);
});
