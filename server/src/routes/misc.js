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

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Optional pickup date as YYYY-MM-DD: today or later, at most a year ahead.
 * "Today" is the user's local day, which can be one day behind the server's
 * UTC date, so one day of slack is allowed.
 */
function parsePickupDate(value) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    throw badRequest("Pickup date must be a date in the form YYYY-MM-DD.");
  }
  const date = value.trim();
  const ms = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== date) {
    throw badRequest("Pickup date isn't a real date.");
  }
  const todayUtc = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  if (ms < todayUtc - DAY_MS) throw badRequest("Pickup date can't be in the past.");
  if (ms > todayUtc + 366 * DAY_MS) throw badRequest("Pickup date can't be more than a year ahead.");
  return date;
}

haulageRouter.post("/", async (req, res) => {
  const data = req.body ?? {};
  if (!TRUCK_TYPES.includes(data.truckType)) {
    throw badRequest("truckType must be one of flatbed, tipper, container, lowbed.");
  }
  for (const field of ["pickup", "dropoff", "description", "weightRange"]) {
    if (!isNonEmptyString(data[field])) throw badRequest(`${field} is required.`);
  }

  const preferredDate = parsePickupDate(data.preferredDate);

  const request = await HaulageRequest.create({
    owner: req.user._id,
    truckType: data.truckType,
    pickup: data.pickup.trim(),
    dropoff: data.dropoff.trim(),
    description: data.description.trim(),
    weightRange: data.weightRange.trim(),
    preferredDate,
  });

  // The app promises a call within 2 hours — make sure someone hears about it.
  await notifyOperators({
    title: "New haulage request",
    body: `${request.truckType} · ${request.pickup} → ${request.dropoff} · ${request.weightRange}${preferredDate ? ` · pickup ${preferredDate}` : ""}`,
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
