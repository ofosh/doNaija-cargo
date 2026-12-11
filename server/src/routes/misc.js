import { Router } from "express";
import mongoose from "mongoose";
import { HaulageRequest, Notification } from "../models/index.js";
import { requireAuth } from "../middleware/auth.js";
import { badRequest, isNonEmptyString } from "../lib/errors.js";
import { notifyOperators } from "../lib/notify.js";
import { autocomplete } from "../lib/places.js";
import { emitToUser } from "../lib/realtime.js";

// ---------------------------------------------------------------------------
// Haulage — a quote request, no pricing
// ---------------------------------------------------------------------------

export const haulageRouter = Router();
haulageRouter.use(requireAuth);

const TRUCK_TYPES = ["flatbed", "tipper", "container", "lowbed"];

haulageRouter.post("/", async (req, res) => {
  const data = req.body ?? {};
  if (!TRUCK_TYPES.includes(data.truckType)) {
    throw badRequest("truckType must be one of flatbed, tipper, container, lowbed.");
  }
  for (const field of ["pickup", "dropoff", "description", "weightRange"]) {
    if (!isNonEmptyString(data[field])) throw badRequest(`${field} is required.`);
  }

  const request = await HaulageRequest.create({
    owner: req.user._id,
    truckType: data.truckType,
    pickup: data.pickup.trim(),
    dropoff: data.dropoff.trim(),
    description: data.description.trim(),
    weightRange: data.weightRange.trim(),
    preferredDate: isNonEmptyString(data.preferredDate) ? data.preferredDate.trim() : null,
  });

  // The app promises a call within 2 hours — make sure someone hears about it.
  await notifyOperators({
    title: "New haulage request",
    body: `${request.truckType} · ${request.pickup} → ${request.dropoff} · ${request.weightRange}`,
    data: { type: "haulage", requestId: request.id },
  });

  res.status(201).json({ id: request.id });
});

// ---------------------------------------------------------------------------
// Notifications feed
// ---------------------------------------------------------------------------

export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);

const FEED_LIMIT = 30;

notificationsRouter.get("/", async (req, res) => {
  const notifications = await Notification.find({ owner: req.user._id }).sort({ createdAt: -1 }).limit(FEED_LIMIT);
  res.json({ notifications });
});

notificationsRouter.post("/read-all", async (req, res) => {
  await Notification.updateMany({ owner: req.user._id, read: false }, { read: true });
  emitToUser(req.user._id, "notifications");
  res.json({ ok: true });
});

notificationsRouter.post("/:id/read", async (req, res) => {
  if (mongoose.isValidObjectId(req.params.id)) {
    await Notification.updateOne({ _id: req.params.id, owner: req.user._id }, { read: true });
    emitToUser(req.user._id, "notifications");
  }
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Places autocomplete proxy — keeps the Maps key server-side
// ---------------------------------------------------------------------------

export const placesRouter = Router();
placesRouter.use(requireAuth);

placesRouter.get("/autocomplete", async (req, res) => {
  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (query.length < 3) return res.json({ suggestions: [] });
  const sessionToken = typeof req.query.session === "string" ? req.query.session : undefined;
  res.json(await autocomplete(query, sessionToken));
});
