# D.O Naija Cargo — MERN stack

A **MongoDB + Express + React + Node** web app for booking cargo shipments, tracking milestones, dispatch riders, haulage, a shop and a wallet. It's styled with **Tailwind CSS**.

```text
client/   React 19 + Vite + TypeScript + Tailwind CSS 3 + React Router
server/   Node 20+ + Express 5 + Mongoose 8 + Socket.IO
```

Shortcuts from the project root: `npm run install:all`, `npm run seed`, `npm run dev:server`, `npm run dev:client`, `npm test`, `npm run build`, `npm start`.

## Run it locally

You need Node 20 or later and a MongoDB database. Use either a local `mongod` or a free MongoDB Atlas cluster.

```bash
# 1. API
cd server
cp .env.example .env          # set MONGODB_URI and JWT_SECRET
npm install
npm run seed:products         # loads the shop catalogue
npm run dev                   # http://localhost:5000

# 2. Web app (second terminal)
cd client
npm install
npm run dev                   # http://localhost:5173
```

Open http://localhost:5173. Vite proxies `/api` and `/socket.io` to the API on port 5000 (set `API_PROXY_TARGET` to change it), so the session cookie stays on the same origin.

None of the optional integrations need configuring to start:

| Integration | Behaviour when it isn't configured |
| --- | --- |
| Paystack (`PAYSTACK_SECRET_KEY`) | A mock provider "succeeds" every top-up (development only, and refused in production). |
| Google Maps (`GOOGLE_MAPS_SERVER_KEY`) | Addresses are free text, and quotes have no distance charge. |
| Google sign-in (`GOOGLE_CLIENT_ID` + `VITE_GOOGLE_CLIENT_ID`) | The button shows "isn't configured". |
| SMTP | The password-reset link is printed to the API console. |

## Roles

```bash
cd server
npm run set:role -- ops@example.com operator      # advance tracking, receives haulage alerts
npm run set:role -- rider@example.com driver --vehicle bike --plate "LAG-123-AB" --name "Musa Bello" --phone +2348030000000
```

Drivers use the driver API (`/api/drivers/availability`, `/api/drivers/location`, `/api/drivers/rides/:id/complete`). Until a driver is online, ride requests honestly report "No riders available nearby".

## Tests

```bash
cd server && npm test     # pricing unit tests + end-to-end API flows against an in-memory MongoDB
cd client && npm run build # type-checks and builds the web app
```

## Production

```bash
cd client && npm run build
cd ../server && NODE_ENV=production npm start
```

With `NODE_ENV=production`, the API also serves `client/dist`, so the app and the API share one origin. Production also needs:

- `JWT_SECRET` set to a long random value. The server refuses to start without it.
- `PAYSTACK_SECRET_KEY`. The mock payment provider is refused in production.
- HTTPS. The session cookie is `Secure` in production.

Webhooks to configure:

- Paystack: `https://<your-domain>/api/wallet/paystack-webhook`
- Carrier tracking: `https://<your-domain>/api/tracking/webhook`, with header `x-dnc-signature` set to the hex HMAC-SHA256 of the raw request body, keyed with `CARRIER_WEBHOOK_SECRET`.

## What maps to what

| Expo / Firebase | MERN |
| --- | --- |
| Firebase Auth (email, Google) | `bcrypt` + JWT in an httpOnly cookie, Google via Identity Services (`/api/auth/*`) |
| `sendPasswordResetEmail` | `/api/auth/forgot-password`, then the `/reset-password?token=…` page |
| Firestore `onSnapshot` listeners | REST + Socket.IO "changed" events (`useLiveResource` hook) |
| Cloud Function callables | Express routes, with the same validation and messages |
| `getEstimate` / `bookShipment` | `POST /api/shipments/estimate`, `POST /api/shipments` |
| `advanceTracking` / `trackingWebhook` | `POST /api/tracking/advance`, `POST /api/tracking/webhook` |
| `requestRide` / `cancelRide` / `onRideRequested` | `POST /api/rides`, `POST /api/rides/:id/cancel`, in-process dispatch |
| `rides/{id}/messages` | `GET/POST /api/rides/:id/messages`, plus a Socket.IO room per ride |
| `submitHaulage` | `POST /api/haulage` |
| `placeOrder`, cart subcollection | `/api/shop/cart/*`, `POST /api/shop/orders` |
| `initializeTopUp` / `verifyTopUp` / `paystackWebhook` | `/api/wallet/topups`, `/api/wallet/topups/:ref/verify`, `/api/wallet/paystack-webhook` |
| `placesAutocomplete` | `GET /api/places/autocomplete` |
| Firestore transactions | Atomic conditional updates. For example, checkout debits the wallet and clears the cart in a single update that only succeeds if the cart hasn't changed and the balance covers the total. |
| Expo push + notification feed | In-app notification feed, pushed live over Socket.IO |
| React Navigation tabs/stacks | React Router: `/home`, `/ship`, `/track`, `/ride`, `/account` |
| NativeWind `className`s | The same Tailwind classes, plus `font-outfit-*` utilities |

### Not carried over

These features have no web equivalent, or weren't reachable from the old UI:

- Native Apple sign-in. It was iOS-only.
- Expo push notifications to devices. The in-app feed replaces them.
- Biometric login toggle.
- Firebase phone-number verification.
