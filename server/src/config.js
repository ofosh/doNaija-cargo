const env = process.env;

const isProduction = env.NODE_ENV === "production";

if (isProduction && (!env.JWT_SECRET || env.JWT_SECRET === "change-me")) {
  throw new Error("JWT_SECRET must be set to a long random value in production.");
}

export const config = {
  isProduction,
  port: Number(env.PORT) || 5000,
  mongoUri: env.MONGODB_URI || "mongodb://127.0.0.1:27017/donaijacargo",
  jwtSecret: env.JWT_SECRET || "dev-only-insecure-secret",
  clientUrl: (env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, ""),
  googleClientId: env.GOOGLE_CLIENT_ID || "",
  mapsKey: env.GOOGLE_MAPS_SERVER_KEY || "",
  placesRegion: env.PLACES_REGION || "ng",
  paystackSecret: env.PAYSTACK_SECRET_KEY || "",
  paystackCallbackUrl: env.PAYSTACK_CALLBACK_URL || `${(env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, "")}/payment/complete`,
  carrierWebhookSecret: env.CARRIER_WEBHOOK_SECRET || "",
  // Never true in production, whatever the env says.
  allowDevTracking: !isProduction && env.ALLOW_DEV_TRACKING === "true",
  smtp: {
    host: env.SMTP_HOST || "",
    port: Number(env.SMTP_PORT) || 587,
    user: env.SMTP_USER || "",
    pass: env.SMTP_PASS || "",
    from: env.MAIL_FROM || "D.O Naija Cargo <no-reply@donaijacargo.com>",
  },
};
