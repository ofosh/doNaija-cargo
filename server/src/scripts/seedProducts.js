/** Seeds the products catalog.  Usage:  npm run seed:products */
import mongoose from "mongoose";
import { config } from "../config.js";
import { seedProducts } from "../lib/catalog.js";

await mongoose.connect(config.mongoUri);
const count = await seedProducts();
console.log(`Seeded ${count} products.`);
await mongoose.disconnect();
