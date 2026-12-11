import { Product } from "../models/index.js";

/** The shop catalog. Seed with: npm run seed:products */
export const PRODUCTS = [
  { _id: "wireless-earbuds-pro", name: "Wireless Earbuds Pro", emoji: "🎧", category: "Electronics", price: 18500, rating: 4.7, ratingCount: 128, badge: "Top Seller" },
  { _id: "agbada-ensemble-set", name: "Agbada Ensemble Set", emoji: "👘", category: "Fashion", price: 12000, rating: 4.5, ratingCount: 43, badge: "New" },
  { _id: "zobo-spice-pack", name: "Zobo & Spice Pack", emoji: "🌿", category: "Food", price: 3500, rating: 4.8, ratingCount: 89 },
  { _id: "smart-led-desk-lamp", name: "Smart LED Desk Lamp", emoji: "💡", category: "Home", price: 8900, rating: 4.4, ratingCount: 62, badge: "Sale" },
  { _id: "ankara-print-sneakers", name: "Ankara Print Sneakers", emoji: "👟", category: "Fashion", price: 15000, rating: 4.6, ratingCount: 201, badge: "Popular" },
  { _id: "portable-power-bank", name: "Portable Power Bank", emoji: "🔋", category: "Electronics", price: 22000, rating: 4.3, ratingCount: 77 },
  { _id: "nigerian-recipe-book", name: "Nigerian Recipe Book", emoji: "📗", category: "Books", price: 4500, rating: 4.9, ratingCount: 35, badge: "New" },
  { _id: "shea-butter-cream-set", name: "Shea Butter Cream Set", emoji: "🧴", category: "Beauty", price: 6800, rating: 4.7, ratingCount: 154 },
];

export async function seedProducts() {
  await Product.bulkWrite(
    PRODUCTS.map((p) => ({ replaceOne: { filter: { _id: p._id }, replacement: p, upsert: true } })),
  );
  return PRODUCTS.length;
}
