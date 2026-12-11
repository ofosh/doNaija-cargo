import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { User } from "../models/index.js";
import { forbidden, unauthorized } from "../lib/errors.js";

export const AUTH_COOKIE = "dnc_session";
const SESSION_DAYS = 30;

export function issueSession(res, user) {
  const token = jwt.sign({ sub: String(user._id), v: user.tokenVersion ?? 0 }, config.jwtSecret, {
    expiresIn: `${SESSION_DAYS}d`,
  });
  res.cookie(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProduction,
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

export function clearSession(res) {
  res.clearCookie(AUTH_COOKIE, { path: "/" });
}

/** Returns the user for a valid, unrevoked session token, else null. */
export async function verifySessionToken(token) {
  if (!token) return null;
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    return null;
  }
  const user = await User.findById(payload.sub).select("+tokenVersion");
  // A password change bumps tokenVersion, which signs out every other session.
  if (!user || (user.tokenVersion ?? 0) !== payload.v) return null;
  return user;
}

export async function requireAuth(req, _res, next) {
  const user = await verifySessionToken(req.cookies?.[AUTH_COOKIE]);
  if (!user) return next(unauthorized());
  req.user = user;
  next();
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!roles.some((r) => req.user?.roles?.[r] === true)) {
      return next(forbidden("Your account doesn't have access to this."));
    }
    next();
  };
}
