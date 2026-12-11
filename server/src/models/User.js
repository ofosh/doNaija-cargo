import mongoose from "mongoose";

const cartItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true },
    qty: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, default: "", trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: "", trim: true },
    photoURL: { type: String },
    /** Absent for accounts that only sign in with Google. */
    passwordHash: { type: String, select: false },
    googleId: { type: String, index: true, sparse: true },
    roles: {
      operator: { type: Boolean, default: false },
      driver: { type: Boolean, default: false },
      admin: { type: Boolean, default: false },
    },
    /** Stored in NGN. Only ever changed server-side with atomic $inc. */
    wallet: {
      balance: { type: Number, default: 0 },
      walletId: { type: String },
      currency: { type: String, default: "NGN" },
    },
    cart: { type: [cartItemSchema], default: [] },
    /**
     * Bumped on every cart change. placeOrder debits the wallet only if the
     * cart is still the version it priced, so two racing checkouts can never
     * both spend against the same cart.
     */
    cartVersion: { type: Number, default: 0 },
    /** Bumped on password change / reset to invalidate older sessions. */
    tokenVersion: { type: Number, default: 0 },
    passwordReset: {
      tokenHash: { type: String, select: false },
      expiresAt: { type: Date, select: false },
    },
  },
  { timestamps: true },
);

userSchema.set("toJSON", {
  versionKey: false,
  transform(_doc, ret) {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.passwordHash;
    delete ret.passwordReset;
    delete ret.tokenVersion;
    delete ret.cartVersion;
    delete ret.cart;
    delete ret.googleId;
    return ret;
  },
});

export function generateWalletId() {
  return `WLT-${Math.floor(1000 + Math.random() * 8999)}`;
}

export const User = mongoose.model("User", userSchema);
