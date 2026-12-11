/** Dispatch-ride pricing. All amounts are NGN. Ported unchanged from the Cloud Functions. */

export const VEHICLE_TYPES = ["bike", "tricycle", "van"];

/** Base fare covers pickup plus the first INCLUDED_KM. */
const VEHICLE_BASE = { bike: 3300, tricycle: 4400, van: 7500 };
const VEHICLE_PER_KM = { bike: 120, tricycle: 160, van: 280 };
/** Average city speed per vehicle — Lagos traffic, not a motorway. */
const VEHICLE_KMH = { bike: 22, tricycle: 18, van: 16 };
/** Minutes before the driver reaches pickup. */
const PICKUP_OVERHEAD_MIN = { bike: 6, tricycle: 8, van: 10 };

export const INCLUDED_KM = 5;

/** 0 or unknown distance quotes the minimum fare rather than refusing. */
export function computeRideFare(vehicleType, distanceKm) {
  const safeDistance = Number.isFinite(distanceKm) && distanceKm > 0 ? distanceKm : 0;
  const base = VEHICLE_BASE[vehicleType];
  const billableKm = Math.max(0, safeDistance - INCLUDED_KM);
  const distanceCharge = Math.round(billableKm * VEHICLE_PER_KM[vehicleType]);

  const travelMin = safeDistance > 0 ? (safeDistance / VEHICLE_KMH[vehicleType]) * 60 : 0;
  const etaMin = Math.max(5, Math.round(PICKUP_OVERHEAD_MIN[vehicleType] + travelMin));

  return {
    base,
    distanceCharge,
    total: base + distanceCharge,
    distanceKm: Math.round(safeDistance * 10) / 10,
    etaMin,
  };
}

/** Free before a driver is assigned; a flat fee once one is en route. */
export const CANCELLATION_FEE_NGN = 500;

export function cancellationFeeFor(status) {
  return status === "matched" || status === "arriving" || status === "in_progress"
    ? CANCELLATION_FEE_NGN
    : 0;
}
