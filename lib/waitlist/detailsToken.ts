import { createHmac, timingSafeEqual } from "node:crypto";

// Lets the person who just signed up add the optional details from the confirmation page, and nobody else:
// the sign-up answer carries a signed, short-lived pass for that one email address.

const LIFETIME_MS = 60 * 60 * 1000;

function secret(): string | null {
  return process.env.UNSUBSCRIBE_SECRET || process.env.SUPABASE_SECRET_KEY || process.env.RESEND_API_KEY || null;
}

function sign(payload: string, key: string): string {
  return createHmac("sha256", key).update(`waitlist-details:${payload}`).digest("base64url");
}

export function createDetailsToken(email: string, now = Date.now()): string | null {
  const key = secret();
  if (!key) return null;
  const payload = Buffer.from(JSON.stringify({ e: email, x: now + LIFETIME_MS }), "utf8").toString("base64url");
  return `${payload}.${sign(payload, key)}`;
}

/** The email address the pass is for, or null if it is missing, altered or too old. */
export function readDetailsToken(token: unknown, now = Date.now()): string | null {
  const key = secret();
  if (!key || typeof token !== "string" || token.length > 1000) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload, key));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { e?: unknown; x?: unknown };
    return typeof data.e === "string" && typeof data.x === "number" && data.x > now ? data.e : null;
  } catch {
    return null;
  }
}
