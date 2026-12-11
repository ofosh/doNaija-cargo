import { io, type Socket } from "socket.io-client";

/**
 * One shared Socket.IO connection per signed-in tab. The server only sends
 * small "X changed" events; hooks refetch the matching REST resource.
 */
let socket: Socket | null = null;

export function connectSocket(): Socket {
  if (!socket) {
    socket = io(import.meta.env.VITE_API_URL || undefined, { withCredentials: true });
  }
  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
