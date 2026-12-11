import { Shipment } from "../models/index.js";
import { badRequest, conflict, HttpError, notFound } from "./errors.js";
import { notifyUser } from "./notify.js";
import { emitToUser } from "./realtime.js";

/** Ordered milestone stages, and the shipment.status each maps to. */
export const MILESTONE_STAGES = [
  { label: "Order Placed", status: "Pending Pickup" },
  { label: "Arrived at Sorting Center", status: "At Sorting Centre" },
  { label: "In Transit", status: "In Transit" },
  { label: "Out for Delivery", status: "Out for Delivery" },
  { label: "Delivered", status: "Delivered" },
];

function locationForStage(label, shipment) {
  switch (label) {
    case "Arrived at Sorting Center":
      return `${shipment.fromCity} Sorting Facility`;
    case "In Transit":
      return `En route to ${shipment.toCity}`;
    case "Out for Delivery":
      return `Near ${shipment.toCity}`;
    case "Delivered":
      return shipment.toCity;
    default:
      return shipment.fromCity;
  }
}

function pushTitleForStage(label) {
  switch (label) {
    case "Arrived at Sorting Center":
      return "Your parcel reached the sorting centre";
    case "In Transit":
      return "Your parcel is on its way";
    case "Out for Delivery":
      return "Out for delivery today";
    case "Delivered":
      return "Delivered";
    default:
      return "Shipment update";
  }
}

/**
 * Move a shipment to `targetIndex`, backfilling skipped stages as "done".
 *
 * Concurrency: the write is conditional on the shipment still having the
 * status we read. If a concurrent update won, we re-read and retry, the
 * same way a Firestore transaction would.
 */
async function advanceTo(trackingRef, pickTarget, locationOverride) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const shipment = await Shipment.findOne({ trackingRef }).lean();
    if (!shipment) throw notFound(`No shipment found for trackingRef ${trackingRef}.`);

    const current = shipment.milestones.find((m) => m.state === "current");
    const currentIndex = current ? MILESTONE_STAGES.findIndex((s) => s.label === current.label) : -1;
    const targetIndex = pickTarget(currentIndex);

    if (targetIndex === null) {
      // Out-of-order or replayed event: nothing to do.
      return { id: String(shipment._id), label: current?.label ?? MILESTONE_STAGES[0].label, status: shipment.status, advanced: false };
    }

    const seen = new Set(shipment.milestones.map((m) => m.label));
    const now = new Date();
    const milestones = shipment.milestones.map((m) => (m.state === "current" ? { ...m, state: "done" } : m));
    for (let i = currentIndex + 1; i < targetIndex; i += 1) {
      const stage = MILESTONE_STAGES[i];
      if (seen.has(stage.label)) continue;
      milestones.push({ label: stage.label, state: "done", timestamp: now, location: locationForStage(stage.label, shipment) });
    }
    const target = MILESTONE_STAGES[targetIndex];
    milestones.push({
      label: target.label,
      state: "current",
      timestamp: now,
      location: locationOverride?.trim() || locationForStage(target.label, shipment),
    });

    const updated = await Shipment.findOneAndUpdate(
      // updatedAt changes on every write, so it works as a version stamp.
      { _id: shipment._id, status: shipment.status, updatedAt: shipment.updatedAt },
      { $set: { milestones, status: target.status } },
      { new: true },
    );
    if (!updated) continue; // lost a race — re-read and retry

    emitToUser(shipment.owner, "shipments");
    await notifyUser(shipment.owner, {
      title: pushTitleForStage(target.label),
      body: `${trackingRef} — ${target.status}.`,
      data: { type: "tracking", trackingRef, shipmentId: String(shipment._id) },
    });
    return { id: String(shipment._id), label: target.label, status: target.status, advanced: true };
  }
  throw new HttpError(409, "This shipment is being updated. Please try again.", "aborted");
}

/** Advance one stage. Used by the dev/operator button and status-less carrier events. */
export async function applyNextMilestone(trackingRef, locationOverride) {
  const result = await advanceTo(
    trackingRef,
    (currentIndex) => {
      if (currentIndex === -1) throw conflict("This shipment has no active milestone to advance from.");
      if (currentIndex === MILESTONE_STAGES.length - 1) throw conflict("This shipment has already been delivered.");
      return currentIndex + 1;
    },
    locationOverride,
  );
  const { advanced: _advanced, ...rest } = result;
  return rest;
}

/** Fast-forward to a named status; refuses to move backwards. */
export async function applyMilestoneByStatus(trackingRef, status, locationOverride) {
  const wanted = status.toLowerCase();
  const targetIndex = MILESTONE_STAGES.findIndex(
    (s) => s.status.toLowerCase() === wanted || s.label.toLowerCase() === wanted,
  );
  if (targetIndex === -1) throw badRequest(`Unrecognized status "${status}".`);

  const result = await advanceTo(
    trackingRef,
    (currentIndex) => (targetIndex <= currentIndex ? null : targetIndex),
    locationOverride,
  );
  const { advanced: _advanced, ...rest } = result;
  return rest;
}
