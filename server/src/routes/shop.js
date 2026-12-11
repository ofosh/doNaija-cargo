import { Router } from "express";
import { Order, Product, User } from "../models/index.js";
import { requireAuth } from "../middleware/auth.js";
import { badRequest, conflict, HttpError, isNonEmptyString } from "../lib/errors.js";
import { emitToUser } from "../lib/realtime.js";

export const shopRouter = Router();
shopRouter.use(requireAuth);

shopRouter.get("/products", async (_req, res) => {
  const products = await Product.find().sort({ _id: 1 });
  res.json({ products });
});

// --- Cart ------------------------------------------------------------------

shopRouter.get("/cart", async (req, res) => {
  const user = await User.findById(req.user._id).select("cart");
  res.json({ items: user?.cart ?? [] });
});

shopRouter.post("/cart/:productId", async (req, res) => {
  const { productId } = req.params;
  if (!isNonEmptyString(productId) || !(await Product.exists({ _id: productId }))) {
    throw badRequest("That product isn't available.");
  }
  // Increment an existing line, or push a new one — each step is atomic.
  const bumped = await User.updateOne(
    { _id: req.user._id, "cart.productId": productId },
    { $inc: { "cart.$.qty": 1, cartVersion: 1 } },
  );
  if (bumped.matchedCount === 0) {
    await User.updateOne(
      { _id: req.user._id, "cart.productId": { $ne: productId } },
      { $push: { cart: { productId, qty: 1 } }, $inc: { cartVersion: 1 } },
    );
  }
  emitToUser(req.user._id, "cart");
  res.json({ ok: true });
});

shopRouter.delete("/cart/:productId", async (req, res) => {
  await User.updateOne(
    { _id: req.user._id },
    { $pull: { cart: { productId: req.params.productId } }, $inc: { cartVersion: 1 } },
  );
  emitToUser(req.user._id, "cart");
  res.json({ ok: true });
});

// --- Orders ----------------------------------------------------------------

/**
 * Prices the caller's own cart against `products` (never the client), then
 * in ONE conditional update debits the wallet and empties the cart — only if
 * the balance covers it and the cart is still the version we priced. Two
 * racing checkouts can therefore never double-spend.
 */
shopRouter.post("/orders", async (req, res) => {
  const user = await User.findById(req.user._id).select("cart cartVersion wallet");
  if (!user.cart.length) throw conflict("Your cart is empty.");

  const products = await Product.find({ _id: { $in: user.cart.map((c) => c.productId) } }).lean();
  const byId = new Map(products.map((p) => [p._id, p]));

  const items = user.cart.map((line) => {
    const product = byId.get(line.productId);
    if (!product) throw conflict(`Product "${line.productId}" is no longer available.`);
    return { productId: line.productId, name: product.name, emoji: product.emoji, price: product.price, qty: line.qty };
  });
  const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);

  if ((user.wallet?.balance ?? 0) < total) throw conflict("Insufficient wallet balance.");

  const debited = await User.findOneAndUpdate(
    { _id: user._id, cartVersion: user.cartVersion, "wallet.balance": { $gte: total } },
    { $inc: { "wallet.balance": -total, cartVersion: 1 }, $set: { cart: [] } },
    { new: true },
  );
  if (!debited) {
    throw new HttpError(409, "Your cart or balance just changed. Please review and try again.", "aborted");
  }

  let order;
  try {
    order = await Order.create({ owner: user._id, items, total, status: "placed" });
  } catch (error) {
    // Couldn't record the order — give the money and the cart back.
    await User.updateOne(
      { _id: user._id },
      { $inc: { "wallet.balance": total, cartVersion: 1 }, $set: { cart: user.cart } },
    );
    throw error;
  }

  emitToUser(user._id, "wallet");
  emitToUser(user._id, "cart");
  emitToUser(user._id, "orders");
  res.status(201).json({ id: order.id, total, balance: debited.wallet.balance });
});

shopRouter.get("/orders", async (req, res) => {
  const orders = await Order.find({ owner: req.user._id }).sort({ createdAt: -1 });
  res.json({ orders });
});
