import { api } from "../lib/api";
import type {
  EstimateResult,
  Cargo,
  Party,
  PlaceSuggestion,
  ServiceTier,
  User,
  VehicleType,
} from "../lib/types";

// --- Auth ------------------------------------------------------------------

export type SignUpInput = { fullName: string; email: string; phone: string; password: string };

export const authApi = {
  me: () => api<{ user: User }>("/auth/me"),
  signIn: (email: string, password: string) => api<{ user: User }>("/auth/signin", { body: { email, password } }),
  signUp: (input: SignUpInput) => api<{ user: User }>("/auth/signup", { body: input }),
  google: (accessToken: string) => api<{ user: User }>("/auth/google", { body: { accessToken } }),
  signOut: () => api<{ ok: true }>("/auth/signout", { body: {} }),
  forgotPassword: (email: string) => api<{ ok: true }>("/auth/forgot-password", { body: { email } }),
  resetPassword: (token: string, password: string) => api<{ user: User }>("/auth/reset-password", { body: { token, password } }),
  changePassword: (currentPassword: string, newPassword: string) =>
    api<{ ok: true }>("/auth/change-password", { body: { currentPassword, newPassword } }),
  updateProfile: (input: { fullName: string; email: string; phone: string }) =>
    api<{ user: User }>("/auth/me", { method: "PATCH", body: input }),
};

// --- Shipments -------------------------------------------------------------

/** Display metadata for each tier — shown next to the server-computed prices. */
export const SERVICE_TIER_META: { key: ServiceTier; name: string; eta: string; badge?: string }[] = [
  { key: "standard", name: "Standard", eta: "5–7 business days" },
  { key: "express", name: "Express", eta: "2–3 business days", badge: "Popular" },
  { key: "priority", name: "Priority", eta: "Next business day", badge: "Fastest" },
];

/** Ordered milestone labels — mirrors MILESTONE_STAGES on the server. */
export const MILESTONE_STAGE_LABELS = [
  "Order Placed",
  "Arrived at Sorting Center",
  "In Transit",
  "Out for Delivery",
  "Delivered",
] as const;

export function getEstimate(input: { weightKg: number; insured: boolean; originPlaceId?: string; destinationPlaceId?: string }) {
  return api<EstimateResult>("/shipments/estimate", { body: input });
}

export function bookShipment(input: { sender: Party; receiver: Party; cargo: Cargo; serviceTier: ServiceTier; insured: boolean }) {
  return api<{ id: string; trackingRef: string }>("/shipments", { body: input });
}

export function advanceTracking(trackingRef: string) {
  return api<{ id: string; label: string; status: string }>("/tracking/advance", { body: { trackingRef } });
}

// --- Rides -----------------------------------------------------------------

/** Indicative "from" prices for the vehicle picker; the real fare is server-side. */
export const VEHICLE_RATE_PREVIEW: Record<VehicleType, { priceEstimate: number; etaMin: number }> = {
  bike: { priceEstimate: 3300, etaMin: 12 },
  tricycle: { priceEstimate: 4400, etaMin: 15 },
  van: { priceEstimate: 7500, etaMin: 20 },
};

export function requestRide(input: { pickup: string; dropoff: string; vehicleType: VehicleType; pickupPlaceId?: string; dropoffPlaceId?: string }) {
  return api<{ id: string; priceEstimate: number; etaMin: number; distanceKm: number }>("/rides", { body: input });
}

export function cancelRide(rideId: string) {
  return api<{ id: string; status: "cancelled"; cancellationFee: number; cancellationFeeCharged: number }>(
    `/rides/${rideId}/cancel`,
    { body: {} },
  );
}

// --- Haulage ---------------------------------------------------------------

export type TruckType = "flatbed" | "tipper" | "container" | "lowbed";

export function submitHaulage(input: {
  truckType: TruckType;
  pickup: string;
  dropoff: string;
  description: string;
  weightRange: string;
  preferredDate: string;
}) {
  return api<{ id: string }>("/haulage", { body: input });
}

// --- Shop ------------------------------------------------------------------

export const shopApi = {
  addToCart: (productId: string) => api<{ ok: true }>(`/shop/cart/${encodeURIComponent(productId)}`, { body: {} }),
  removeFromCart: (productId: string) => api<{ ok: true }>(`/shop/cart/${encodeURIComponent(productId)}`, { method: "DELETE" }),
  /** The server reads and prices the caller's own cart — nothing to trust from the client. */
  placeOrder: () => api<{ id: string; total: number; balance: number }>("/shop/orders", { body: {} }),
};

// --- Places ----------------------------------------------------------------

/** Address suggestions via our backend. Empty list (never throws) when unavailable. */
export async function placesAutocomplete(query: string, sessionToken: string): Promise<PlaceSuggestion[]> {
  try {
    const params = new URLSearchParams({ q: query, session: sessionToken });
    const data = await api<{ suggestions: PlaceSuggestion[] }>(`/places/autocomplete?${params}`);
    return data.suggestions ?? [];
  } catch (error) {
    console.warn("[places] autocomplete failed:", error);
    return [];
  }
}

// --- Notifications ---------------------------------------------------------

export const notificationsApi = {
  markAllRead: () => api<{ ok: true }>("/notifications/read-all", { body: {} }),
};

// --- Payment methods -------------------------------------------------------

export function removePaymentMethod(id: string) {
  return api<{ ok: true }>(`/wallet/payment-methods/${id}`, { method: "DELETE" });
}
