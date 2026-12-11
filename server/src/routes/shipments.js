import { Router } from "express";
import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "../config.js";
import { Counter, Shipment, TrackingEvent } from "../models/index.js";
import { requireAuth } from "../middleware/auth.js";
import { badRequest, forbidden, isNonEmptyString } from "../lib/errors.js";
import { computeAllTiers, computeBreakdown, SERVICE_TIERS } from "../lib/pricing.js";
import { routeForPlaces } from "../lib/places.js";
import { applyMilestoneByStatus, applyNextMilestone } from "../lib/tracking.js";
import { emitToUser } from "../lib/realtime.js";

export const shipmentsRouter = Router();
export const trackingRouter = Router();

function isParty(p) {
  return !!p && isNonEmptyString(p.name) && isNonEmptyString(p.address);
}

function isCargo(c) {
  return (
    !!c &&
    isNonEmptyString(c.type) &&
    typeof c.weightKg === "number" &&
    Number.isFinite(c.weightKg) &&
    c.weightKg > 0 &&
    isNonEmptyString(c.dimensions)
  );
}

function optionalPlaceId(value) {
  return isNonEmptyString(value) ? value.trim() : undefined;
}

/** Atomically allocates the next DN-YYYY-##### tracking reference. */
async function nextTrackingRef() {
  const year = new Date().getFullYear();
  const counter = await Counter.findOneAndUpdate(
    { _id: `shipments-${year}` },
    { $inc: { seq: 1 } },
    { upsert: true, new: true },
  );
  return `DN-${year}-${String(counter.seq).padStart(5, "0")}`;
}

// ---------------------------------------------------------------------------
// Shipments
// ---------------------------------------------------------------------------

shipmentsRouter.use(requireAuth);

/** Server-computed price for all three tiers — never trust a client-derived total. */
shipmentsRouter.post("/estimate", async (req, res) => {
  const { weightKg, insured } = req.body ?? {};
  if (typeof weightKg !== "number" || !Number.isFinite(weightKg) || weightKg <= 0) {
    throw badRequest("weightKg must be a positive number.");
  }
  if (typeof insured !== "boolean") throw badRequest("insured must be a boolean.");

  const { route } = await routeForPlaces(
    optionalPlaceId(req.body.originPlaceId),
    optionalPlaceId(req.body.destinationPlaceId),
  );

  res.json({
    tiers: computeAllTiers(weightKg, insured, route?.distanceKm ?? 0),
    distanceKm: route?.distanceKm ?? null,
    durationMinutes: route?.durationMinutes ?? null,
    distanceEstimated: route?.estimated ?? null,
  });
});

shipmentsRouter.post("/", async (req, res) => {
  const data = req.body ?? {};
  if (!isParty(data.sender)) throw badRequest("sender.name and sender.address are required.");
  if (!isParty(data.receiver)) throw badRequest("receiver.name and receiver.address are required.");
  if (!isCargo(data.cargo)) throw badRequest("cargo.type, cargo.weightKg (>0), and cargo.dimensions are required.");
  if (!SERVICE_TIERS.includes(data.serviceTier)) {
    throw badRequest("serviceTier must be one of standard, express, priority.");
  }
  if (typeof data.insured !== "boolean") throw badRequest("insured must be a boolean.");

  const sender = { name: data.sender.name.trim(), address: data.sender.address.trim(), placeId: optionalPlaceId(data.sender.placeId) };
  const receiver = { name: data.receiver.name.trim(), address: data.receiver.address.trim(), placeId: optionalPlaceId(data.receiver.placeId) };
  const cargo = { type: data.cargo.type.trim(), weightKg: data.cargo.weightKg, dimensions: data.cargo.dimensions.trim() };

  // Distance is resolved server-side from place ids, never taken from the client.
  const { route, origin, destination } = await routeForPlaces(sender.placeId, receiver.placeId);
  const priceBreakdown = computeBreakdown(data.serviceTier, cargo.weightKg, data.insured, route?.distanceKm ?? 0);
  const trackingRef = await nextTrackingRef();

  const shipment = await Shipment.create({
    owner: req.user._id,
    sender,
    receiver,
    cargo,
    fromCity: sender.address,
    toCity: receiver.address,
    serviceTier: data.serviceTier,
    insured: data.insured,
    priceBreakdown,
    total: priceBreakdown.total,
    status: "Pending Pickup",
    trackingRef,
    route: route
      ? {
          distanceKm: route.distanceKm,
          durationMinutes: route.durationMinutes,
          estimated: route.estimated,
          origin: origin ? { lat: origin.lat, lng: origin.lng, placeId: origin.placeId } : null,
          destination: destination ? { lat: destination.lat, lng: destination.lng, placeId: destination.placeId } : null,
        }
      : null,
    milestones: [{ label: "Order Placed", state: "current", timestamp: new Date(), location: sender.address }],
  });

  emitToUser(req.user._id, "shipments");
  res.status(201).json({ id: shipment.id, trackingRef });
});

shipmentsRouter.get("/", async (req, res) => {
  const shipments = await Shipment.find({ owner: req.user._id }).select("-milestones").sort({ createdAt: -1 });
  res.json({ shipments });
});

/** Look up one of the caller's own shipments by tracking reference. */
shipmentsRouter.get("/track/:trackingRef", async (req, res) => {
  const trackingRef = String(req.params.trackingRef).trim().toUpperCase();
  const shipment = await Shipment.findOne({ owner: req.user._id, trackingRef });
  res.json({ shipment: shipment ?? null });
});

// ---------------------------------------------------------------------------
// Tracking
// ---------------------------------------------------------------------------

/**
 * Manual "advance one milestone". Operators only — a customer marking their
 * own parcel delivered is exactly the fraud this prevents. ALLOW_DEV_TRACKING
 * opens it to everyone in development so the Track page's dev button works.
 */
trackingRouter.post("/advance", requireAuth, async (req, res) => {
  const isOperator = req.user.roles?.operator === true || req.user.roles?.admin === true;
  if (!config.allowDevTracking && !isOperator) {
    throw forbidden("Only operators can advance a shipment. Real movement arrives via the tracking webhook.");
  }
  const trackingRef = req.body?.trackingRef;
  if (!isNonEmptyString(trackingRef)) throw badRequest("trackingRef is required.");
  res.json(await applyNextMilestone(trackingRef.trim().toUpperCase()));
});

trackingRouter.get("/config", requireAuth, (req, res) => {
  const isOperator = req.user.roles?.operator === true || req.user.roles?.admin === true;
  res.json({ canAdvance: config.allowDevTracking || isOperator });
});

function signatureValid(rawBody, signature, secret) {
  if (!signature || !Buffer.isBuffer(rawBody)) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const given = Buffer.from(signature, "utf8");
  const mine = Buffer.from(expected, "utf8");
  return given.length === mine.length && timingSafeEqual(given, mine);
}

/**
 * Carrier-driven tracking updates — the real automation path.
 * Header `x-dnc-signature`: hex HMAC-SHA256 of the raw body, keyed with
 * CARRIER_WEBHOOK_SECRET. Body: { eventId, trackingRef, status?, location? }.
 * Mounted with a raw body parser in index.js.
 */
trackingRouter.post("/webhook", async (req, res) => {
  if (!config.carrierWebhookSecret) {
    console.error("Tracking webhook called but CARRIER_WEBHOOK_SECRET is unset.");
    return res.status(503).send("not configured");
  }
  if (!signatureValid(req.body, req.get("x-dnc-signature"), config.carrierWebhookSecret)) {
    return res.status(401).send("bad signature");
  }

  let event;
  try {
    event = JSON.parse(req.body.toString("utf8"));
  } catch {
    return res.status(400).send("malformed body");
  }

  const eventId = event.eventId?.trim?.();
  const trackingRef = event.trackingRef?.trim?.();
  if (!eventId || !trackingRef) return res.status(400).send("eventId and trackingRef are required");

  // Claim the event id first. Insert fails on a duplicate _id, which makes
  // the claim atomic — two simultaneous retries cannot both proceed.
  try {
    await TrackingEvent.create({ _id: eventId, trackingRef, status: event.status ?? null });
  } catch {
    return res.status(200).send("duplicate");
  }

  try {
    const result = event.status?.trim?.()
      ? await applyMilestoneByStatus(trackingRef, event.status.trim(), event.location)
      : await applyNextMilestone(trackingRef, event.location);
    await TrackingEvent.updateOne({ _id: eventId }, { processedAt: new Date(), result });
    res.status(200).send("ok");
  } catch (error) {
    // Release the claim so a legitimate retry can succeed.
    await TrackingEvent.deleteOne({ _id: eventId }).catch(() => {});
    console.error(`Tracking webhook failed for ${trackingRef}`, error);
    res.status(500).send("error");
  }
});
