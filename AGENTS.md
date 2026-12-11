# D.O Naija Cargo — MERN web app

- `server/`: Node 20+, Express 5, Mongoose 8, Socket.IO. Plain JavaScript (ES modules). Tests: `npm test` (node:test + mongodb-memory-server).
- `client/`: React 19, Vite, TypeScript, Tailwind CSS 3, React Router. Check with `npm run build`.

Conventions:
- Prices, wallet balances and anything money-related are computed and changed server-side only, with atomic conditional MongoDB updates.
- Live updates: the server emits small "X changed" Socket.IO events; the client refetches via `useLiveResource`.
- Keep the design tokens in `client/tailwind.config.js` (brand `#1B4332`, Outfit font, `font-outfit-*` weights, `desk:` = 900px breakpoint).
