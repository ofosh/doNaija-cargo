import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { config } from "./config.js";
import { HttpError } from "./lib/errors.js";
import authRouter from "./routes/auth.js";
import { shipmentsRouter, trackingRouter } from "./routes/shipments.js";
import { driversRouter, ridesRouter } from "./routes/rides.js";
import { shopRouter } from "./routes/shop.js";
import { walletRouter } from "./routes/wallet.js";
import { haulageRouter, notificationsRouter, placesRouter } from "./routes/misc.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(cors({ origin: config.clientUrl, credentials: true }));
  app.use(cookieParser());

  // Webhooks are authenticated by an HMAC over the exact bytes received, so
  // they get the RAW body. Registered before express.json() on purpose.
  app.use("/api/wallet/paystack-webhook", express.raw({ type: "*/*", limit: "1mb" }));
  app.use("/api/tracking/webhook", express.raw({ type: "*/*", limit: "1mb" }));

  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (_req, res) => res.json({ ok: true }));

  app.use("/api/auth", authRouter);
  app.use("/api/shipments", shipmentsRouter);
  app.use("/api/tracking", trackingRouter);
  app.use("/api/rides", ridesRouter);
  app.use("/api/drivers", driversRouter);
  app.use("/api/haulage", haulageRouter);
  app.use("/api/shop", shopRouter);
  app.use("/api/wallet", walletRouter);
  app.use("/api/notifications", notificationsRouter);
  app.use("/api/places", placesRouter);

  app.use("/api", (_req, _res, next) => next(new HttpError(404, "Not found.", "not-found")));

  // Production: serve the built React app from the same origin, so the
  // session cookie and Socket.IO need no cross-site configuration.
  const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../client/dist");
  if (config.isProduction && fs.existsSync(clientDist)) {
    app.use(express.static(clientDist, { index: false, maxAge: "1h" }));
    app.get(/^(?!\/api\/|\/socket\.io\/).*/, (_req, res) => res.sendFile(path.join(clientDist, "index.html")));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Malformed request body.", code: "invalid-argument" });
    }
    console.error(err);
    res.status(500).json({ error: "Something went wrong. Please try again.", code: "internal" });
  });

  return app;
}
