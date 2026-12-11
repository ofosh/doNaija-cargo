/** Shapes returned by the REST API. Dates arrive as ISO strings. */

export type User = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  photoURL?: string;
  roles: { operator: boolean; driver: boolean; admin: boolean };
  wallet: Wallet;
};

export type Wallet = { balance: number; walletId: string; currency: string };

export type ServiceTier = "standard" | "express" | "priority";

export type PriceBreakdown = {
  base: number;
  weightCharge: number;
  distanceCharge: number;
  fuel: number;
  insurance: number;
  total: number;
};

export type EstimateTiers = Record<ServiceTier, PriceBreakdown>;

export type EstimateResult = {
  tiers: EstimateTiers;
  distanceKm: number | null;
  durationMinutes: number | null;
  distanceEstimated: boolean | null;
};

export type Party = { name: string; address: string; placeId?: string };
export type Cargo = { type: string; weightKg: number; dimensions: string };

export type Milestone = { label: string; state: "done" | "current"; timestamp: string | null; location: string };

export type Shipment = {
  id: string;
  sender: Party;
  receiver: Party;
  cargo: Cargo;
  fromCity: string;
  toCity: string;
  serviceTier: ServiceTier;
  insured: boolean;
  priceBreakdown: PriceBreakdown;
  total: number;
  status: string;
  trackingRef: string;
  createdAt: string | null;
  milestones?: Milestone[];
};

/** Everything the estimate page needs, passed from the Ship form. */
export type ShipmentDetails = {
  senderName: string;
  pickupAddress: string;
  receiverName: string;
  deliveryAddress: string;
  cargoType: string;
  weightKg: number;
  dimensions: string;
  pickupPlaceId?: string;
  deliveryPlaceId?: string;
  distanceKm?: number | null;
  tiers: EstimateTiers;
};

export type VehicleType = "bike" | "tricycle" | "van";

export type Rider = { name: string; rating: number; trips: number; vehicle: string; plate: string; phone: string };

export type LatLng = { lat: number; lng: number };

export type RideStatus = "searching" | "matched" | "arriving" | "in_progress" | "cancelled" | "completed" | "no_drivers";

export type Ride = {
  id: string;
  pickup: string;
  dropoff: string;
  vehicleType: VehicleType;
  priceEstimate: number;
  etaMin: number;
  rider: Rider | null;
  status: RideStatus;
  riderLocation: LatLng | null;
  pickupLocation: LatLng | null;
  distanceKm?: number;
  cancellationFee?: number;
  cancellationFeeCharged?: number;
  createdAt: string | null;
};

export type ChatMessageDoc = { id: string; ride: string; sender: string; text: string; createdAt: string };

export type Product = {
  id: string;
  name: string;
  emoji: string;
  category: string;
  price: number;
  rating: number;
  ratingCount: number;
  badge?: string;
};

export type CartItem = { productId: string; qty: number };

export type OrderItem = { productId: string; name: string; emoji: string; price: number; qty: number };
export type Order = { id: string; items: OrderItem[]; total: number; status: string; createdAt: string | null };

export type PaymentMethod = { id: string; last4: string; brand: string; expMonth: string; expYear: string; bank?: string };

export type AppNotification = {
  id: string;
  title: string;
  body: string;
  type: string;
  read: boolean;
  createdAt: string | null;
};

export type PlaceSuggestion = { placeId: string; primaryText: string; secondaryText: string };
