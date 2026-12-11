import "./plugins.js";
import mongoose from "mongoose";

const { Schema, model } = mongoose;
const ObjectId = Schema.Types.ObjectId;

export { User, generateWalletId } from "./User.js";

const latLng = new Schema({ lat: Number, lng: Number }, { _id: false });

// ---------------------------------------------------------------------------
// Shipments
// ---------------------------------------------------------------------------

const partySchema = new Schema(
  { name: String, address: String, placeId: String },
  { _id: false },
);

const milestoneSchema = new Schema(
  {
    label: String,
    state: { type: String, enum: ["done", "current"] },
    timestamp: { type: Date, default: Date.now },
    location: String,
  },
  { _id: false },
);

const shipmentSchema = new Schema(
  {
    owner: { type: ObjectId, ref: "User", required: true, index: true },
    sender: partySchema,
    receiver: partySchema,
    cargo: { type: { type: String }, weightKg: Number, dimensions: String },
    fromCity: String,
    toCity: String,
    serviceTier: { type: String, enum: ["standard", "express", "priority"] },
    insured: Boolean,
    priceBreakdown: {
      base: Number,
      weightCharge: Number,
      distanceCharge: Number,
      fuel: Number,
      insurance: Number,
      total: Number,
    },
    total: Number,
    status: { type: String, default: "Pending Pickup" },
    trackingRef: { type: String, unique: true },
    route: {
      type: new Schema(
        {
          distanceKm: Number,
          durationMinutes: Number,
          estimated: Boolean,
          origin: { lat: Number, lng: Number, placeId: String },
          destination: { lat: Number, lng: Number, placeId: String },
        },
        { _id: false },
      ),
      default: null,
    },
    milestones: { type: [milestoneSchema], default: [] },
  },
  { timestamps: true },
);
shipmentSchema.index({ owner: 1, createdAt: -1 });

export const Shipment = model("Shipment", shipmentSchema);

/** Atomic per-key sequence, e.g. `shipments-2026`. */
export const Counter = model(
  "Counter",
  new Schema({ _id: String, seq: { type: Number, default: 0 } }),
);

/** Carrier webhook event ids already processed — the webhook's idempotency key. */
export const TrackingEvent = model(
  "TrackingEvent",
  new Schema(
    {
      _id: String,
      trackingRef: String,
      status: String,
      processedAt: Date,
      result: Schema.Types.Mixed,
    },
    { timestamps: { createdAt: "receivedAt", updatedAt: false } },
  ),
);

// ---------------------------------------------------------------------------
// Rides & drivers
// ---------------------------------------------------------------------------

const rideSchema = new Schema(
  {
    owner: { type: ObjectId, ref: "User", required: true, index: true },
    pickup: String,
    dropoff: String,
    pickupLocation: { type: latLng, default: null },
    vehicleType: { type: String, enum: ["bike", "tricycle", "van"] },
    fare: { base: Number, distanceCharge: Number, total: Number, distanceKm: Number, etaMin: Number },
    priceEstimate: Number,
    etaMin: Number,
    distanceKm: Number,
    rider: {
      type: new Schema(
        { name: String, rating: Number, trips: Number, vehicle: String, plate: String, phone: String },
        { _id: false },
      ),
      default: null,
    },
    driver: { type: ObjectId, ref: "Driver", default: null },
    riderLocation: { type: latLng, default: null },
    riderLocationUpdatedAt: Date,
    status: {
      type: String,
      enum: ["searching", "matched", "arriving", "in_progress", "cancelled", "completed", "no_drivers"],
      default: "searching",
    },
    matchedAt: Date,
    noDriversAt: Date,
    cancellationFee: Number,
    cancellationFeeCharged: Number,
    cancellationFeeOutstanding: Number,
    cancelledAt: Date,
    completedAt: Date,
  },
  { timestamps: true },
);
rideSchema.index({ owner: 1, createdAt: -1 });

export const Ride = model("Ride", rideSchema);

/** One per onboarded driver; `_id` is the driver's User id. */
const driverSchema = new Schema(
  {
    _id: { type: ObjectId, ref: "User" },
    name: String,
    phone: String,
    vehicleType: { type: String, enum: ["bike", "tricycle", "van"] },
    vehicle: String,
    plate: String,
    rating: { type: Number, default: 5 },
    trips: { type: Number, default: 0 },
    available: { type: Boolean, default: false },
    onRide: { type: Boolean, default: false },
    currentRideId: { type: ObjectId, default: null },
    location: { type: latLng, default: null },
    locationUpdatedAt: Date,
    availabilityChangedAt: Date,
  },
  { timestamps: true },
);
driverSchema.index({ available: 1, vehicleType: 1 });

export const Driver = model("Driver", driverSchema);

export const Message = model(
  "Message",
  new Schema(
    {
      ride: { type: ObjectId, ref: "Ride", required: true, index: true },
      sender: { type: ObjectId, ref: "User", required: true },
      text: { type: String, required: true, maxlength: 2000 },
    },
    { timestamps: true },
  ),
);

// ---------------------------------------------------------------------------
// Haulage
// ---------------------------------------------------------------------------

export const HaulageRequest = model(
  "HaulageRequest",
  new Schema(
    {
      owner: { type: ObjectId, ref: "User", required: true, index: true },
      truckType: { type: String, enum: ["flatbed", "tipper", "container", "lowbed"] },
      pickup: String,
      dropoff: String,
      description: String,
      weightRange: String,
      preferredDate: { type: String, default: null },
      status: { type: String, default: "requested" },
    },
    { timestamps: true },
  ),
);

// ---------------------------------------------------------------------------
// Shop
// ---------------------------------------------------------------------------

export const Product = model(
  "Product",
  new Schema({
    _id: String, // slug, e.g. "wireless-earbuds-pro"
    name: String,
    emoji: String,
    category: String,
    price: Number,
    rating: Number,
    ratingCount: Number,
    badge: String,
  }),
);

const orderSchema = new Schema(
  {
    owner: { type: ObjectId, ref: "User", required: true },
    items: [
      new Schema(
        { productId: String, name: String, emoji: String, price: Number, qty: Number },
        { _id: false },
      ),
    ],
    total: Number,
    status: { type: String, default: "placed" },
  },
  { timestamps: true },
);
orderSchema.index({ owner: 1, createdAt: -1 });

export const Order = model("Order", orderSchema);

// ---------------------------------------------------------------------------
// Wallet
// ---------------------------------------------------------------------------

export const WalletTopup = model(
  "WalletTopup",
  new Schema(
    {
      _id: String, // the payment reference
      owner: { type: ObjectId, ref: "User", required: true },
      amountNgn: Number,
      verifiedAmountNgn: Number,
      status: { type: String, default: "initialized" },
      credited: { type: Boolean, default: false },
      failureReason: String,
      verifiedAt: Date,
      creditedAt: Date,
    },
    { timestamps: true },
  ),
);

/** A gateway card token plus display metadata — never a card number. */
const paymentMethodSchema = new Schema(
  {
    owner: { type: ObjectId, ref: "User", required: true },
    authorizationCode: { type: String, required: true, select: false },
    last4: String,
    brand: String,
    expMonth: String,
    expYear: String,
    bank: String,
    reusable: Boolean,
    lastUsedAt: Date,
  },
  { timestamps: true },
);
paymentMethodSchema.index({ owner: 1, authorizationCode: 1 }, { unique: true });

export const PaymentMethod = model("PaymentMethod", paymentMethodSchema);

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

const notificationSchema = new Schema(
  {
    owner: { type: ObjectId, ref: "User", required: true },
    title: String,
    body: String,
    type: { type: String, default: "general" },
    data: { type: Schema.Types.Mixed, default: {} },
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);
notificationSchema.index({ owner: 1, createdAt: -1 });

export const Notification = model("Notification", notificationSchema);
