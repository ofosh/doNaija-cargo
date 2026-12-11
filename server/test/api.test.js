/**
 * End-to-end API flows against an in-memory MongoDB (replaces the Firestore
 * emulator tests). Run with:  npm test
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../src/app.js";
import { initRealtime } from "../src/lib/realtime.js";
import { seedProducts } from "../src/lib/catalog.js";
import { Driver, User } from "../src/models/index.js";
import { config } from "../src/config.js";

let mongo;
let server;
let base;

before(async () => {
  // First launch on Windows can be slow (binary extraction + AV scan).
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 120_000 } });
  await mongoose.connect(mongo.getUri());
  await seedProducts();
  config.allowDevTracking = true;
  server = http.createServer(createApp());
  initRealtime(server);
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  await mongo.stop();
});

/** A tiny cookie-keeping client, one per simulated browser. */
function client() {
  let cookie = "";
  return async function call(method, path, body) {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) cookie = setCookie.split(";")[0];
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
    return { status: res.status, body: json };
  };
}

async function signedInClient(email) {
  const call = client();
  const res = await call("POST", "/auth/signup", {
    fullName: "Ada Obi",
    email,
    phone: "+2348000000000",
    password: "password123",
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return call;
}

function assertNoSecrets(user) {
  for (const key of ["passwordHash", "passwordReset", "tokenVersion", "googleId", "cart", "cartVersion", "_id", "__v"]) {
    assert.equal(user[key], undefined, `user.${key} must never be sent to the client`);
  }
}

describe("auth", () => {
  test("sign up, me, sign out, sign in", async () => {
    const call = await signedInClient("auth@example.com");
    const me = await call("GET", "/auth/me");
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, "auth@example.com");
    assert.equal(me.body.user.wallet.balance, 0);
    assert.equal(me.body.user.passwordHash, undefined, "password hash must never leak");

    await call("POST", "/auth/signout");
    assert.equal((await call("GET", "/auth/me")).status, 401);

    const bad = await call("POST", "/auth/signin", { email: "auth@example.com", password: "nope-nope" });
    assert.equal(bad.status, 401);
    const ok = await call("POST", "/auth/signin", { email: "AUTH@example.com", password: "password123" });
    assert.equal(ok.status, 200);
    assertNoSecrets(ok.body.user);
  });

  test("sign-up and sign-in responses never include secrets", async () => {
    const call = client();
    const up = await call("POST", "/auth/signup", { fullName: "Sec Test", email: "sec@example.com", phone: "1", password: "password123" });
    assert.equal(up.status, 201);
    assertNoSecrets(up.body.user);
    assert.match(up.body.user.id, /^[a-f0-9]{24}$/);
  });

  test("duplicate email and weak password are rejected", async () => {
    await signedInClient("dupe@example.com");
    const call = client();
    const dupe = await call("POST", "/auth/signup", { fullName: "X", email: "dupe@example.com", phone: "1", password: "password123" });
    assert.equal(dupe.status, 409);
    const weak = await call("POST", "/auth/signup", { fullName: "X", email: "weak@example.com", phone: "1", password: "short" });
    assert.equal(weak.status, 400);
  });

  test("changing password signs out other sessions", async () => {
    const tab1 = await signedInClient("pw@example.com");
    const tab2 = client();
    await tab2("POST", "/auth/signin", { email: "pw@example.com", password: "password123" });

    const changed = await tab1("POST", "/auth/change-password", { currentPassword: "password123", newPassword: "newpassword1" });
    assert.equal(changed.status, 200);
    assert.equal((await tab1("GET", "/auth/me")).status, 200, "the tab that changed it stays signed in");
    assert.equal((await tab2("GET", "/auth/me")).status, 401, "other sessions are revoked");
  });
});

describe("shipments & tracking", () => {
  test("estimate, book, list, track and advance to delivered", async () => {
    const call = await signedInClient("ship@example.com");

    const est = await call("POST", "/shipments/estimate", { weightKg: 12.5, insured: false });
    assert.equal(est.status, 200);
    assert.equal(est.body.tiers.express.total, 24704);

    const booked = await call("POST", "/shipments", {
      sender: { name: "Ada", address: "Ikeja, Lagos" },
      receiver: { name: "Chidi", address: "Wuse, Abuja" },
      cargo: { type: "Electronics", weightKg: 12.5, dimensions: "40x30x20" },
      serviceTier: "express",
      insured: true,
    });
    assert.equal(booked.status, 201);
    assert.match(booked.body.trackingRef, /^DN-\d{4}-\d{5}$/);

    const list = await call("GET", "/shipments");
    assert.equal(list.body.shipments.length, 1);
    assert.equal(list.body.shipments[0].total, 24704 + 500, "server prices it, insurance included");

    // Another user cannot see it.
    const stranger = await signedInClient("stranger@example.com");
    const peek = await stranger("GET", `/shipments/track/${booked.body.trackingRef}`);
    assert.equal(peek.body.shipment, null);

    for (const expected of ["At Sorting Centre", "In Transit", "Out for Delivery", "Delivered"]) {
      const adv = await call("POST", "/tracking/advance", { trackingRef: booked.body.trackingRef });
      assert.equal(adv.status, 200, JSON.stringify(adv.body));
      assert.equal(adv.body.status, expected);
    }
    const done = await call("POST", "/tracking/advance", { trackingRef: booked.body.trackingRef });
    assert.equal(done.status, 409);

    const tracked = await call("GET", `/shipments/track/${booked.body.trackingRef.toLowerCase()}`);
    assert.equal(tracked.body.shipment.milestones.length, 5);
    assert.equal(tracked.body.shipment.milestones.filter((m) => m.state === "current").length, 1);

    const feed = await call("GET", "/notifications");
    assert.equal(feed.body.notifications.length, 4);
    await call("POST", "/notifications/read-all");
    const after = await call("GET", "/notifications");
    assert.ok(after.body.notifications.every((n) => n.read));
  });

  test("invalid booking input is refused", async () => {
    const call = await signedInClient("badship@example.com");
    const res = await call("POST", "/shipments", { sender: { name: "A" }, serviceTier: "express", insured: false });
    assert.equal(res.status, 400);
  });
});

describe("wallet & shop", () => {
  test("mock top-up credits exactly once; checkout debits and clears the cart", async () => {
    const call = await signedInClient("shop@example.com");

    const init = await call("POST", "/wallet/topups", { amount: 50000 });
    assert.equal(init.status, 201);
    assert.ok(init.body.authorizationUrl.includes("/payment/complete"));

    const [v1, v2] = await Promise.all([
      call("POST", `/wallet/topups/${init.body.reference}/verify`),
      call("POST", `/wallet/topups/${init.body.reference}/verify`),
    ]);
    assert.equal(v1.status, 200);
    assert.equal(v2.status, 200);
    assert.equal((await call("GET", "/wallet")).body.wallet.balance, 50000, "credited once, not twice");

    // Someone else can't verify my reference.
    const other = await signedInClient("other-shop@example.com");
    assert.equal((await other("POST", `/wallet/topups/${init.body.reference}/verify`)).status, 403);

    await call("POST", "/shop/cart/wireless-earbuds-pro");
    await call("POST", "/shop/cart/wireless-earbuds-pro");
    await call("POST", "/shop/cart/zobo-spice-pack");
    const cart = await call("GET", "/shop/cart");
    assert.deepEqual(
      cart.body.items.map((i) => [i.productId, i.qty]),
      [["wireless-earbuds-pro", 2], ["zobo-spice-pack", 1]],
    );

    const [o1, o2] = await Promise.all([call("POST", "/shop/orders"), call("POST", "/shop/orders")]);
    const statuses = [o1.status, o2.status].sort();
    assert.deepEqual(statuses, [201, 409], "two racing checkouts must not both spend");

    const expectedTotal = 18500 * 2 + 3500;
    assert.equal((await call("GET", "/wallet")).body.wallet.balance, 50000 - expectedTotal);
    assert.equal((await call("GET", "/shop/cart")).body.items.length, 0);
    const orders = await call("GET", "/shop/orders");
    assert.equal(orders.body.orders.length, 1);
    assert.equal(orders.body.orders[0].total, expectedTotal);
  });

  test("checkout with insufficient balance is refused and nothing changes", async () => {
    const call = await signedInClient("broke@example.com");
    await call("POST", "/shop/cart/portable-power-bank");
    const res = await call("POST", "/shop/orders");
    assert.equal(res.status, 409);
    assert.equal((await call("GET", "/shop/cart")).body.items.length, 1);
  });

  test("top-up amount limits are enforced", async () => {
    const call = await signedInClient("limits@example.com");
    assert.equal((await call("POST", "/wallet/topups", { amount: 50 })).status, 400);
    assert.equal((await call("POST", "/wallet/topups", { amount: 2_000_000 })).status, 400);
  });
});

describe("haulage", () => {
  const isoDay = (offsetDays) => new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
  const base = { truckType: "flatbed", pickup: "Apapa", dropoff: "Idu, Abuja", description: "Steel rods", weightRange: "1–5 tons" };

  test("pickup date: optional, today or later, within a year, real dates only", async () => {
    const call = await signedInClient("haulage@example.com");
    assert.equal((await call("POST", "/haulage", base)).status, 201, "no date is fine");
    assert.equal((await call("POST", "/haulage", { ...base, preferredDate: isoDay(0) })).status, 201, "today is fine");
    assert.equal((await call("POST", "/haulage", { ...base, preferredDate: isoDay(30) })).status, 201, "future is fine");
    assert.equal((await call("POST", "/haulage", { ...base, preferredDate: isoDay(-5) })).status, 400, "past is refused");
    assert.equal((await call("POST", "/haulage", { ...base, preferredDate: isoDay(400) })).status, 400, "over a year is refused");
    assert.equal((await call("POST", "/haulage", { ...base, preferredDate: "2030-02-30" })).status, 400, "impossible date");
    assert.equal((await call("POST", "/haulage", { ...base, preferredDate: "next week" })).status, 400, "free text");
  });
});

describe("rides", () => {
  const until = async (fn, ms = 3000) => {
    const end = Date.now() + ms;
    for (;;) {
      const value = await fn();
      if (value) return value;
      if (Date.now() > end) throw new Error("timed out");
      await new Promise((r) => setTimeout(r, 50));
    }
  };

  test("no drivers → ride reports no_drivers and cancelling is free", async () => {
    const call = await signedInClient("rider1@example.com");
    const req = await call("POST", "/rides", { pickup: "Yaba", dropoff: "Ikeja", vehicleType: "bike" });
    assert.equal(req.status, 201);
    assert.equal(req.body.priceEstimate, 3300);

    const ride = await until(async () => {
      const r = (await call("GET", `/rides/${req.body.id}`)).body.ride;
      return r.status !== "searching" && r;
    });
    assert.equal(ride.status, "no_drivers");

    const cancelled = await call("POST", `/rides/${req.body.id}/cancel`);
    assert.equal(cancelled.body.cancellationFee, 0);
  });

  test("an available driver is matched; cancelling charges the fee and frees the driver", async () => {
    const driverUser = await User.create({ email: "driver@example.com", fullName: "Musa Bello", roles: { driver: true } });
    await Driver.create({ _id: driverUser._id, name: "Musa Bello", vehicleType: "van", vehicle: "Toyota Hiace", plate: "LAG-123-AB", phone: "+2348030000000", available: true });

    const call = await signedInClient("rider2@example.com");
    await User.updateOne({ email: "rider2@example.com" }, { "wallet.balance": 300 });

    const req = await call("POST", "/rides", { pickup: "Yaba", dropoff: "Ikeja", vehicleType: "van" });
    const ride = await until(async () => {
      const r = (await call("GET", `/rides/${req.body.id}`)).body.ride;
      return r.status === "matched" && r;
    });
    assert.equal(ride.rider.name, "Musa Bello");

    const msg = await call("POST", `/rides/${req.body.id}/messages`, { text: "I'm at the gate" });
    assert.equal(msg.status, 201);
    assert.equal((await call("GET", `/rides/${req.body.id}/messages`)).body.messages.length, 1);

    const cancelled = await call("POST", `/rides/${req.body.id}/cancel`);
    assert.equal(cancelled.body.cancellationFee, 500);
    assert.equal(cancelled.body.cancellationFeeCharged, 300, "never pushes a wallet negative");
    assert.equal((await call("GET", "/wallet")).body.wallet.balance, 0);
    assert.equal((await Driver.findById(driverUser._id)).onRide, false);

    const again = await call("POST", `/rides/${req.body.id}/cancel`);
    assert.equal(again.status, 409);
  });

  test("a customer can't read someone else's ride", async () => {
    const owner = await signedInClient("rideowner@example.com");
    const req = await owner("POST", "/rides", { pickup: "A", dropoff: "B", vehicleType: "tricycle" });
    const stranger = await signedInClient("ridestranger@example.com");
    assert.equal((await stranger("GET", `/rides/${req.body.id}`)).status, 403);
    assert.equal((await stranger("POST", `/rides/${req.body.id}/messages`, { text: "hi" })).status, 403);
  });
});
