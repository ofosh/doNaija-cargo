/**
 * Grant or revoke a role.
 *
 *   npm run set:role -- someone@example.com operator
 *   npm run set:role -- someone@example.com driver --vehicle bike --plate "LAG-123-AB" --name "Musa Bello" --phone +2348030000000
 *   npm run set:role -- someone@example.com driver --revoke
 *
 * Roles: operator (advance tracking, gets haulage alerts), driver, admin.
 * Granting `driver` also creates the driver's dispatch profile.
 */
import mongoose from "mongoose";
import { config } from "../config.js";
import { Driver, User } from "../models/index.js";

const [email, role, ...rest] = process.argv.slice(2);
const flags = {};
for (let i = 0; i < rest.length; i += 1) {
  if (rest[i].startsWith("--")) {
    const key = rest[i].slice(2);
    const next = rest[i + 1];
    flags[key] = next && !next.startsWith("--") ? (i++, next) : true;
  }
}

if (!email || !["operator", "driver", "admin"].includes(role)) {
  console.error("Usage: npm run set:role -- <email> <operator|driver|admin> [--revoke]");
  process.exit(1);
}

await mongoose.connect(config.mongoUri);
const grant = !flags.revoke;
const user = await User.findOneAndUpdate(
  { email: email.toLowerCase() },
  { $set: { [`roles.${role}`]: grant } },
  { new: true },
);
if (!user) {
  console.error(`No user with email ${email}. They need to sign up first.`);
  process.exit(1);
}

if (role === "driver") {
  if (grant) {
    const vehicleType = ["bike", "tricycle", "van"].includes(flags.vehicle) ? flags.vehicle : "bike";
    await Driver.findByIdAndUpdate(
      user._id,
      {
        $set: {
          name: flags.name ?? user.fullName ?? "Driver",
          phone: flags.phone ?? user.phone ?? "",
          vehicleType,
          vehicle: flags.model ?? vehicleType,
          plate: flags.plate ?? "",
        },
        $setOnInsert: { available: false, onRide: false, rating: 5, trips: 0 },
      },
      { upsert: true },
    );
  } else {
    await Driver.updateOne({ _id: user._id }, { available: false });
  }
}

console.log(`${grant ? "Granted" : "Revoked"} ${role} for ${user.email}.`);
await mongoose.disconnect();
