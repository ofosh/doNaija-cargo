import { Notification, User } from "../models/index.js";
import { emitToUser } from "./realtime.js";

/**
 * Record an event in the user's in-app notification feed and push it to
 * their open tabs.
 *
 * Never throws: a failed notification must not roll back the state change
 * that triggered it — a shipment still advanced even if the alert didn't land.
 *
 * @param {string} userId
 * @param {{ title: string, body: string, data?: Record<string, unknown> }} message
 */
export async function notifyUser(userId, message) {
  try {
    const type = typeof message.data?.type === "string" ? message.data.type : "general";
    await Notification.create({
      owner: userId,
      title: message.title,
      body: message.body,
      type,
      data: message.data ?? {},
    });
    emitToUser(userId, "notifications");
  } catch (error) {
    console.warn("[notify] could not record notification:", error);
  }
}

/** Alert every operator/admin. Never throws. */
export async function notifyOperators(message) {
  try {
    const operators = await User.find({ $or: [{ "roles.operator": true }, { "roles.admin": true }] })
      .select("_id")
      .limit(1000)
      .lean();
    if (!operators.length) {
      console.warn(`No operators to notify of "${message.title}". Grant the role with: npm run set:role -- <email> operator`);
      return;
    }
    await Promise.all(operators.map((op) => notifyUser(op._id, message)));
  } catch (error) {
    console.warn("[notify] could not notify operators:", error);
  }
}
