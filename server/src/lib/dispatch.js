import { Driver, Ride } from "../models/index.js";
import { haversineKm } from "./places.js";
import { notifyUser } from "./notify.js";
import { emitToRide, emitToUser } from "./realtime.js";

/** Don't offer a ride to a driver further away than this. */
export const MAX_MATCH_RADIUS_KM = 12;
/** A driver whose last ping is older than this is treated as offline. */
export const STALE_LOCATION_MS = 2 * 60 * 1000;

export function isLatLng(value) {
  return (
    !!value &&
    typeof value.lat === "number" &&
    typeof value.lng === "number" &&
    Number.isFinite(value.lat) &&
    Number.isFinite(value.lng) &&
    Math.abs(value.lat) <= 90 &&
    Math.abs(value.lng) <= 180
  );
}

/** Nearest available driver with the right vehicle, or null — a real answer, not a fallback. */
export async function findNearestDriver(vehicleType, pickup) {
  const drivers = await Driver.find({ available: true, vehicleType, onRide: { $ne: true } }).limit(50).lean();
  const now = Date.now();
  const candidates = [];

  for (const d of drivers) {
    const location = isLatLng(d.location) ? d.location : null;
    const updatedAt = d.locationUpdatedAt ? new Date(d.locationUpdatedAt).getTime() : undefined;
    if (location && updatedAt !== undefined && now - updatedAt > STALE_LOCATION_MS) continue;

    const away = pickup && location ? haversineKm(pickup, location) : Number.POSITIVE_INFINITY;
    if (pickup && location && away > MAX_MATCH_RADIUS_KM) continue;

    candidates.push({ driver: d, location, distanceKm: Number.isFinite(away) ? away : 0 });
  }

  if (!candidates.length) return null;
  candidates.sort((a, b) => a.distanceKm - b.distanceKm);
  return candidates[0];
}

function rideChanged(ride) {
  emitToRide(ride._id, "ride");
  emitToUser(ride.owner, "rides");
}

/**
 * Assign the nearest available driver to a newly requested ride (the
 * Firestore onDocumentCreated trigger in the old backend). When nobody is
 * available the ride moves to `no_drivers` instead of pretending someone is
 * coming. Claiming is conditional so two requests cannot take the same driver.
 */
export async function dispatchRide(rideId) {
  const ride = await Ride.findById(rideId).lean();
  if (!ride || ride.status !== "searching") return;

  const match = await findNearestDriver(ride.vehicleType, ride.pickupLocation ?? null);

  if (!match) {
    const updated = await Ride.findOneAndUpdate(
      { _id: ride._id, status: "searching" },
      { status: "no_drivers", noDriversAt: new Date() },
      { new: true },
    );
    if (updated) {
      rideChanged(updated);
      await notifyUser(ride.owner, {
        title: "No riders available",
        body: "We couldn't find a rider nearby. Please try again shortly.",
        data: { type: "ride", rideId: String(ride._id) },
      });
    }
    return;
  }

  const { driver } = match;
  const claimed = await Driver.findOneAndUpdate(
    { _id: driver._id, available: true, onRide: { $ne: true } },
    { onRide: true, currentRideId: ride._id },
  );
  if (!claimed) return; // lost the race; leave the ride searching

  const updated = await Ride.findOneAndUpdate(
    { _id: ride._id, status: "searching" },
    {
      driver: driver._id,
      rider: {
        name: driver.name ?? "Driver",
        rating: driver.rating ?? 5,
        trips: driver.trips ?? 0,
        vehicle: driver.vehicle ?? ride.vehicleType,
        plate: driver.plate ?? "",
        phone: driver.phone ?? "",
      },
      riderLocation: match.location,
      status: "matched",
      matchedAt: new Date(),
    },
    { new: true },
  );

  if (!updated) {
    // Rider cancelled while we were matching — release the driver.
    await Driver.updateOne({ _id: driver._id }, { onRide: false, currentRideId: null });
    return;
  }

  rideChanged(updated);
  await notifyUser(ride.owner, {
    title: "Rider on the way",
    body: `${driver.name ?? "Your rider"} is heading to your pickup point.`,
    data: { type: "ride", rideId: String(ride._id) },
  });
}

export { rideChanged };
