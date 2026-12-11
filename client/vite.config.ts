import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In dev, the API and Socket.IO are proxied so the session cookie is
// same-origin. In production, serve the built client behind the same domain
// as the API (or set VITE_API_URL).
const apiTarget = process.env.API_PROXY_TARGET ?? "http://localhost:5000";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": apiTarget,
      "/socket.io": { target: apiTarget, ws: true },
    },
  },
});
