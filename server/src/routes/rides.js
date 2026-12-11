import { Router } from "express";
import mongoose from "mongoose";
import { config } from "../config.js";
import { Driver, Message, Ride, User } from "../models/index.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { badRequest, conflict, forbidden, isNonEmptyString, notFound } from "../lib/errors.js";
import { cancellationFeeFor, computeRideFare, VEHICLE_TYPES } from "../lib/ridePricing.js";
import { resolvePlace, routeBetween } from "../lib/places.js";
import { dispatchRide, isLatLng, rideChanged } from "../lib/dispatch.js";
import { notifyUser } from "../lib/notify.js";
import { emitToRide, emitToUser } from "../lib/realtime.js";

export const ridesRouter = Router();
export const driversRouter = Router();

function assertObjectId(id, what = "id") {
  if (!mongoose.isValidObjectId(id)) throw notFound(`${what} not found.`);
}

/** Road distance plus pickup coordinates for proximity matching. Never throws. */
async function resolveRoute(pickupPlaceId, dropoffPlaceId) {
  if (!config.mapsKey || !isNonEmptyString(pickupPlaceId) || !isNonEmptyString(dropoffPlaceId)) {
    return { distanceKm: 0, pickupLocation: null };
  }
  try {
    const [origin, destination] = await Promise.all([resolvePlace(pickupPlaceId), resolvePlace(dropoffPlaceId)]);
    const route = await routeBetween(origin, destination);
    return { distanceKm: route.distanceKm, pickupLocation: { lat: origin.lat, lng: origin.lng } };
  } catch (error) {
    // A quote at base fare beats refusing the ride outright.
    console.warn("[rides] route lookup failed:", error);
    return { distanceKm: 0, pickupLocation: null };
  }
}

/** The ride, if the caller is its customer or assigned driver. */
async function loadRideFor(user, rideId) {
  assertObjectId(rideId, "Ride");
  const ride = await Ride.findById(rideId);
  if (!ride) throw notFound("Ride not found.");
  const uid = String(user._id);
  if (String(ride.owner) !== uid && String(ride.driver) !== uid) throw forbidden("This isn't your ride.");
  return ride;
}

// ---------------------------------------------------------------------------
// Customer
// ---------------------------------------------------------------------------

ridesRouter.use(requireAuth);

ridesRouter.post("/", async (req, res) => {
  const data = req.body ?? {};
  if (!isNonEmptyString(data.pickup)) throw badRequest("pickup is required.");
  if (!isNonEmptyString(data.dropoff)) throw badRequest("dropoff is required.");
  if (!VEHICLE_TYPES.includes(data.vehicleType)) throw badRequest("vehicleType must be one of bike, tricycle, van.");

  const { distanceKm, pickupLocation } = await resolveRoute(data.pickupPlaceId, data.dropoffPlaceId);
  const fare = computeRideFare(data.vehicleType, distanceKm);

  const ride = await Ride.create({
    owner: req.user._id,
    pickup: data.pickup.trim(),
    dropoff: data.dropoff.trim(),
    pickupLocation,
    vehicleType: data.vehicleType,
    fare,
    priceEstimate: fare.total,
    etaMin: fare.etaMin,
    distanceKm: fare.distanceKm,
    status: "searching",
  });

  emitToUser(req.user._id, "rides");
  // Matching runs after the response, like the old Firestore trigger.
  setImmediate(() => dispatchRide(ride._id).catch((error) => console.error("[dispatch] failed:", error)));

  res.status(201).json({ id: ride.id, priceEstimate: fare.total, etaMin: fare.etaMin, distanceKm: fare.distanceKm });
});

ridesRouter.get("/", async (req, res) => {
  const rides = await Ride.find({ owner: req.user._id }).sort({ createdAt: -1 });
  res.json({ rides });
});

ridesRouter.get("/:id", async (req, res) => {
  res.json({ ride: await loadRideFor(req.user, req.params.id) });
});

ridesRouter.post("/:id/cancel", async (req, res) => {
  assertObjectId(req.params.id, "Ride");
  const ride = await Ride.findById(req.params.id);
  if (!ride) throw notFound("Ride not found.");
  if (String(ride.owner) !== String(req.user._id)) throw forbidden("This isn't your ride.");
  if (ride.status === "cancelled" || ride.status === "completed") {
    throw conflict(`Ride is already ${ride.status}.`);
  }

  // Claim the cancellation first, conditional on the status we priced the
  // fee from — a concurrent match/cancel makes this fail cleanly.
  const fee = cancellationFeeFor(ride.status);
  const claimed = await Ride.findOneAndUpdate(
    { _id: ride._id, status: ride.status },
    { status: "cancelled", cancellationFee: fee, cancelledAt: new Date() },
    { new: true },
  );
  if (!claimed) throw conflict("This ride just changed. Please try again.");

  let charged = 0;
  if (fee > 0) {
    // Never push a wallet negative: debit min(fee, balance) atomically and
    // record any shortfall on the ride as an outstanding fee.
    const before = await User.findOneAndUpdate(
      { _id: req.user._id },
      [{ $set: { "wallet.balance": { $max: [0, { $subtract: ["$wallet.balance", fee] }] } } }],
      { new: false, updatePipeline: true },
    );
    charged = Math.min(fee, Math.max(0, before?.wallet?.balance ?? 0));
    if (charged > 0) emitToUser(req.user._id, "wallet");
  }

  await Ride.updateOne(
    { _id: ride._id },
    { cancellationFeeCharged: charged, cancellationFeeOutstanding: fee - charged },
  );

  // Release the driver so they can take other work immediately.
  if (ride.driver) {
    await Driver.updateOne({ _id: ride.driver }, { onRide: false, currentRideId: null });
    await notifyUser(ride.driver, {
      title: "Ride cancelled",
      body: "The customer cancelled this trip.",
      data: { type: "ride", rideId: ride.id },
    });
  }

  rideChanged(claimed);
  res.json({ id: ride.id, status: "cancelled", cancellationFee: fee, cancellationFeeCharged: charged });
});

// --- Chat (rides/{id}/messages) --------------------------------------------

const MESSAGE_LIMIT = 200;

ridesRouter.get("/:id/messages", async (req, res) => {
  const ride = await loadRideFor(req.user, req.params.id);
  const messages = await Message.find({ ride: ride._id }).sort({ createdAt: 1 }).limit(MESSAGE_LIMIT);
  res.json({ messages });
});

ridesRouter.post("/:id/messages", async (req, res) => {
  const ride = await loadRideFor(req.user, req.params.id);
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!text) throw badRequest("Message is empty.");
  if (text.length > 2000) throw badRequest("Message is too long.");

  const message = await Message.create({ ride: ride._id, sender: req.user._id, text });
  emitToRide(ride._id, "message", { message });
  res.status(201).json({ message });
});

// ---------------------------------------------------------------------------
// Driver-side API — requires the `driver` role (npm run set:role -- <email> driver)
// ---------------------------------------------------------------------------

driversRouter.use(requireAuth, requireRole("driver"));

driversRouter.post("/availability", async (req, res) => {
  const { available, location } = req.body ?? {};
  if (typeof available !== "boolean") throw badRequest("available must be a boolean.");
  const update = { available, availabilityChangedAt: new Date() };
  if (location !== undefined) {
    if (!isLatLng(location)) throw badRequest("location must be {lat, lng}.");
    update.location = location;
    update.locationUpdatedAt = new Date();
  }
  const driver = await Driver.findByIdAndUpdate(req.user._id, update, { new: true });
  if (!driver) throw notFound("No driver profile for this account. Ask an operator to onboard you.");
  res.json({ available });
});

/** GPS ping. Mirrors the position onto the driver's current ride. */
driversRouter.post("/location", async (req, res) => {
  const { location, rideId } = req.body ?? {};
  if (!isLatLng(location)) throw badRequest("location must be {lat, lng}.");

  await Driver.updateOne({ _id: req.user._id }, { location, locationUpdatedAt: new Date() });

  if (rideId && mongoose.isValidObjectId(rideId)) {
    // Only the assigned driver may move the marker on a ride.
    const ride = await Ride.findOneAndUpdate(
      { _id: rideId, driver: req.user._id },
      { riderLocation: location, riderLocationUpdatedAt: new Date() },
      { new: true },
    );
    if (ride) rideChanged(ride);
  }
  res.json({ ok: true });
});

driversRouter.post("/rides/:id/complete", async (req, res) => {
  assertObjectId(req.params.id, "Ride");
  const ride = await Ride.findById(req.params.id);
  if (!ride) throw notFound("Ride not found.");
  if (String(ride.driver) !== String(req.user._id)) throw forbidden("This isn't your ride.");
  if (ride.status === "completed" || ride.status === "cancelled") {
    throw conflict(`Ride is already ${ride.status}.`);
  }

  const updated = await Ride.findOneAndUpdate(
    { _id: ride._id, status: ride.status },
    { status: "completed", completedAt: new Date() },
    { new: true },
  );
  if (!updated) throw conflict("This ride just changed. Please try again.");

  await Driver.updateOne({ _id: req.user._id }, { onRide: false, currentRideId: null, $inc: { trips: 1 } });
  rideChanged(updated);
  await notifyUser(ride.owner, {
    title: "Delivery complete",
    body: "Your dispatch rider has completed the trip.",
    data: { type: "ride", rideId: ride.id },
  });
  res.json({ id: ride.id, status: "completed" });
});
