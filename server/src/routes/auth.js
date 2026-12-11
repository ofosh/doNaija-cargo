import { Router } from "express";
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { config } from "../config.js";
import { User, generateWalletId } from "../models/index.js";
import { clearSession, issueSession, requireAuth } from "../middleware/auth.js";
import { badRequest, conflict, HttpError, isNonEmptyString, unauthorized } from "../lib/errors.js";
import { emitToUser } from "../lib/realtime.js";
import { sendMail } from "../lib/mailer.js";

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;
const RESET_TTL_MS = 60 * 60 * 1000;

function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

/** A tiny in-memory limiter for credential endpoints. Swap for Redis when running several instances. */
const attempts = new Map();
function rateLimit(key, max = 10, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now > entry.resetAt) {
    attempts.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  entry.count += 1;
  if (entry.count > max) throw new HttpError(429, "Too many attempts. Please wait a moment and try again.");
}

// ---------------------------------------------------------------------------

router.post("/signup", async (req, res) => {
  const { fullName, phone, password } = req.body ?? {};
  const email = normalizeEmail(req.body?.email);

  if (!isNonEmptyString(fullName) || !email || !isNonEmptyString(phone) || !password) {
    throw badRequest("Please fill in every field.");
  }
  if (!EMAIL_RE.test(email)) throw badRequest("That email address looks invalid.");
  if (typeof password !== "string" || password.length < MIN_PASSWORD) {
    throw badRequest("Password is too weak. Use at least 8 characters.");
  }
  if (await User.exists({ email })) throw conflict("An account with this email already exists.");

  const user = await User.create({
    fullName: fullName.trim(),
    email,
    phone: phone.trim(),
    passwordHash: await bcrypt.hash(password, 12),
    // Real accounts start empty.
    wallet: { balance: 0, walletId: generateWalletId(), currency: "NGN" },
  });

  issueSession(res, user);
  res.status(201).json({ user });
});

router.post("/signin", async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  rateLimit(`signin:${req.ip}:${email}`);

  if (!email || typeof password !== "string" || !password) throw badRequest("Enter your email and password.");

  const user = await User.findOne({ email }).select("+passwordHash +tokenVersion");
  // Same message either way — don't reveal which accounts exist.
  if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
    throw unauthorized("Incorrect email or password.");
  }

  issueSession(res, user);
  res.json({ user });
});

router.post("/signout", (_req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

/**
 * Google sign-in. The browser gets an access token from Google Identity
 * Services; we confirm with Google that it was issued to OUR client id
 * (otherwise a token minted for any other app would be accepted) and read
 * the verified email from it. One flow for sign-in and sign-up.
 */
router.post("/google", async (req, res) => {
  if (!config.googleClientId) throw badRequest("Google sign-in isn't configured on this server.");
  const accessToken = req.body?.accessToken;
  if (!isNonEmptyString(accessToken)) throw badRequest("Missing Google token.");

  const infoRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`);
  const info = infoRes.ok ? await infoRes.json() : null;
  if (!info || info.aud !== config.googleClientId) throw unauthorized("Google sign-in failed: invalid token.");

  const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const profile = profileRes.ok ? await profileRes.json() : null;
  if (!profile?.sub || !profile.email || profile.email_verified !== true) {
    throw unauthorized("Google sign-in failed: no verified email on that account.");
  }

  const email = normalizeEmail(profile.email);
  let user = await User.findOne({ $or: [{ googleId: profile.sub }, { email }] }).select("+tokenVersion");
  if (!user) {
    user = await User.create({
      fullName: profile.name ?? "",
      email,
      phone: "",
      photoURL: profile.picture,
      googleId: profile.sub,
      wallet: { balance: 0, walletId: generateWalletId(), currency: "NGN" },
    });
  } else if (!user.googleId) {
    // Google has verified this email, so linking to the existing account is safe.
    user.googleId = profile.sub;
    await user.save();
  }

  issueSession(res, user);
  res.json({ user });
});

router.post("/forgot-password", async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  rateLimit(`forgot:${req.ip}`, 5);
  if (!EMAIL_RE.test(email)) throw badRequest("That email address looks invalid.");

  const user = await User.findOne({ email }).select("+passwordHash");
  // Always respond the same, whether or not the account exists.
  if (user?.passwordHash) {
    const token = randomBytes(32).toString("hex");
    user.passwordReset = { tokenHash: sha256(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) };
    await user.save();
    const link = `${config.clientUrl}/reset-password?token=${token}`;
    await sendMail({
      to: email,
      subject: "Reset your D.O Naija Cargo password",
      text: `Use this link to reset your password (valid for 1 hour):\n\n${link}\n\nIf you didn't ask for this, ignore this email.`,
    }).catch((error) => console.error("[auth] reset email failed:", error));
  }
  res.json({ ok: true });
});

router.post("/reset-password", async (req, res) => {
  const { token, password } = req.body ?? {};
  if (!isNonEmptyString(token)) throw badRequest("This reset link is invalid.");
  if (typeof password !== "string" || password.length < MIN_PASSWORD) {
    throw badRequest("Password must be at least 8 characters.");
  }

  const user = await User.findOne({
    "passwordReset.tokenHash": sha256(token),
    "passwordReset.expiresAt": { $gt: new Date() },
  }).select("+passwordReset.tokenHash +passwordReset.expiresAt +tokenVersion");
  if (!user) throw badRequest("This reset link is invalid or has expired.");

  user.passwordHash = await bcrypt.hash(password, 12);
  user.passwordReset = undefined;
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();

  issueSession(res, user);
  res.json({ user });
});

router.post("/change-password", requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {};
  const user = await User.findById(req.user._id).select("+passwordHash +tokenVersion");
  if (!user.passwordHash) {
    throw badRequest("This account signs in with Google, so it has no password to change.");
  }
  if (typeof newPassword !== "string" || newPassword.length < MIN_PASSWORD) {
    throw badRequest("New password must be at least 8 characters.");
  }
  if (typeof currentPassword !== "string" || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw badRequest("Incorrect password. Please try again.");
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();

  // Other sessions are now invalid; keep this one alive with a fresh token.
  issueSession(res, user);
  res.json({ ok: true });
});

/** Profile edit (users/{uid} in the old app). */
router.patch("/me", requireAuth, async (req, res) => {
  const { fullName, phone } = req.body ?? {};
  const email = req.body?.email !== undefined ? normalizeEmail(req.body.email) : undefined;
  const update = {};

  if (fullName !== undefined) {
    if (typeof fullName !== "string") throw badRequest("Name is invalid.");
    update.fullName = fullName.trim();
  }
  if (phone !== undefined) {
    if (typeof phone !== "string") throw badRequest("Phone is invalid.");
    update.phone = phone.trim();
  }
  if (email !== undefined && email !== req.user.email) {
    if (!EMAIL_RE.test(email)) throw badRequest("That email address looks invalid.");
    if (await User.exists({ email, _id: { $ne: req.user._id } })) {
      throw conflict("An account with this email already exists.");
    }
    update.email = email;
  }

  const user = await User.findByIdAndUpdate(req.user._id, { $set: update }, { new: true });
  emitToUser(user._id, "profile");
  res.json({ user });
});

export default router;
