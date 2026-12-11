/** Shipment pricing. All amounts are NGN. Ported unchanged from the Cloud Functions. */

export const SERVICE_TIERS = ["standard", "express", "priority"];

/**
 * Per-tier base rate. At the reference shipment (12.5kg, uninsured, local)
 * each tier's total matches its designed headline price:
 * Standard ₦15,938, Express ₦24,704, Priority ₦35,064.
 */
const TIER_BASE = { standard: 12122, express: 20888, priority: 31248 };

export const WEIGHT_RATE_PER_KG = 220;
const FUEL_SURCHARGE = 1066;
export const INSURANCE_FEE = 500;

/** Distance included in the base rate — covers an ordinary intra-city run. */
export const INCLUDED_KM = 25;

/** Charged per km beyond INCLUDED_KM; faster tiers buy scarcer capacity. */
const DISTANCE_RATE_PER_KM = { standard: 38, express: 55, priority: 72 };

export function computeDistanceCharge(tier, distanceKm) {
  if (!Number.isFinite(distanceKm) || distanceKm <= INCLUDED_KM) return 0;
  return Math.round((distanceKm - INCLUDED_KM) * DISTANCE_RATE_PER_KM[tier]);
}

export function computeBreakdown(tier, weightKg, insured, distanceKm = 0) {
  const base = TIER_BASE[tier];
  const weightCharge = Math.round(weightKg * WEIGHT_RATE_PER_KG);
  const distanceCharge = computeDistanceCharge(tier, distanceKm);
  const fuel = FUEL_SURCHARGE;
  const insurance = insured ? INSURANCE_FEE : 0;
  return {
    base,
    weightCharge,
    distanceCharge,
    fuel,
    insurance,
    total: base + weightCharge + distanceCharge + fuel + insurance,
  };
}

export function computeAllTiers(weightKg, insured, distanceKm = 0) {
  return {
    standard: computeBreakdown("standard", weightKg, insured, distanceKm),
    express: computeBreakdown("express", weightKg, insured, distanceKm),
    priority: computeBreakdown("priority", weightKg, insured, distanceKm),
  };
}
