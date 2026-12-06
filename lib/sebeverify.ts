// Server only. Talks to SebeVerify and checks its webhooks.
//
// The API key and the webhook secret never leave the server. The browser
// only gets the short-lived client token of one session.
import { createHmac, timingSafeEqual } from "node:crypto";
import { createVerificationSession } from "sebeverify-sdk";

const DEFAULT_BACKEND_URL = "https://api.sebeverify.et";

/** How old a webhook may be before we refuse it (seconds). */
const SIGNATURE_TOLERANCE_SECONDS = 300;

export function sebeVerifyConfig() {
  const apiKey = process.env.SEBEVERIFY_API_KEY;
  const projectId = process.env.SEBEVERIFY_PROJECT_ID;
  if (!apiKey || !projectId) {
    throw new Error("SEBEVERIFY_API_KEY and SEBEVERIFY_PROJECT_ID must be set");
  }
  return {
    apiKey,
    projectId,
    backendUrl: process.env.SEBEVERIFY_BACKEND_URL || DEFAULT_BACKEND_URL,
  };
}

/** Starts one verification session for the signed-in user. */
export async function startSession() {
  const { apiKey, projectId, backendUrl } = sebeVerifyConfig();
  return createVerificationSession({
    apiKey,
    projectId,
    backendUrl,
    documentType: "national-id",
  });
}

/**
 * Checks the `X-SebeVerify-Signature` header: `t=<unix time>,v1=<hex>`,
 * where v1 is HMAC-SHA256 of "<t>.<raw body>" with the project's webhook
 * secret. Refuses old timestamps, so a captured webhook can't be replayed.
 */
export function isValidSignature(
  header: string | null,
  rawBody: string,
  secret: string,
  now: number = Math.floor(Date.now() / 1000),
): boolean {
  if (!header) return false;
  const fields = new Map<string, string>();
  for (const part of header.split(",")) {
    const i = part.indexOf("=");
    if (i > 0) fields.set(part.slice(0, i).trim(), part.slice(i + 1).trim());
  }
  const t = Number(fields.get("t"));
  const v1 = fields.get("v1") ?? "";
  if (!Number.isInteger(t) || Math.abs(now - t) > SIGNATURE_TOLERANCE_SECONDS) return false;

  const expected = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(v1, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}
