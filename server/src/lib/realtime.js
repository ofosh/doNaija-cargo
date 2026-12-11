import { Server } from "socket.io";
import { parse as parseCookie } from "cookie";
import { config } from "../config.js";
import { AUTH_COOKIE, verifySessionToken } from "../middleware/auth.js";
import { Ride } from "../models/index.js";

/**
 * Socket.IO replaces Firestore's live listeners.
 *
 * Every socket joins `user:<id>`. The server emits small "something changed"
 * events (`shipments`, `wallet`, `notifications`, …) and clients refetch the
 * matching REST resource — the REST API stays the single source of truth.
 * Ride screens additionally join `ride:<id>` for ride + chat updates.
 */

/** @type {Server | null} */
let io = null;

export function initRealtime(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: config.clientUrl, credentials: true },
  });

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookie(socket.handshake.headers.cookie ?? "");
      const user = await verifySessionToken(cookies[AUTH_COOKIE]);
      if (!user) return next(new Error("unauthenticated"));
      socket.data.userId = String(user._id);
      next();
    } catch {
      next(new Error("unauthenticated"));
    }
  });

  io.on("connection", (socket) => {
    socket.join(`user:${socket.data.userId}`);

    socket.on("ride:join", async (rideId, ack) => {
      try {
        const ride = await Ride.findById(rideId).select("owner driver").lean();
        const uid = socket.data.userId;
        // Only the two parties to a ride may listen to it.
        if (!ride || (String(ride.owner) !== uid && String(ride.driver) !== uid)) {
          ack?.({ ok: false });
          return;
        }
        socket.join(`ride:${rideId}`);
        ack?.({ ok: true });
      } catch {
        ack?.({ ok: false });
      }
    });

    socket.on("ride:leave", (rideId) => socket.leave(`ride:${rideId}`));
  });

  return io;
}

/** Tell one user's open tabs that a resource changed. */
export function emitToUser(userId, event, payload = {}) {
  io?.to(`user:${String(userId)}`).emit(event, payload);
}

export function emitToRide(rideId, event, payload = {}) {
  io?.to(`ride:${String(rideId)}`).emit(event, payload);
}
