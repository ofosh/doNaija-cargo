import nodemailer from "nodemailer";
import { config } from "../config.js";

let transport = null;

function getTransport() {
  if (!config.smtp.host) return null;
  transport ??= nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.port === 465,
    auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
  });
  return transport;
}

/** Sends via SMTP when configured; otherwise logs the message (dev). */
export async function sendMail({ to, subject, text }) {
  const t = getTransport();
  if (!t) {
    console.log(`\n[mail] SMTP not configured — would send to ${to}:\n  ${subject}\n  ${text}\n`);
    return;
  }
  await t.sendMail({ from: config.smtp.from, to, subject, text });
}
