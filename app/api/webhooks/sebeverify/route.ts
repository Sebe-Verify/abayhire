import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isValidSignature } from "@/lib/sebeverify";

// Final results. Other statuses (PENDING, OCR_COMPLETED, FACE_MATCH_COMPLETED)
// are steps on the way and are ignored. REVIEW means a person at SebeVerify
// will decide; a second webhook brings their decision.
const VERIFIED = "VERIFIED";
const FAILED = new Set(["FAILED", "OCR_FAILED", "FACE_MATCH_FAILED"]);

type CheckResult = { status: string; reason_code: string | null };

interface WebhookPayload {
  event_id: string;
  type: string;
  request_id: string;
  project_id: string;
  session_id: string | null;
  status: string;
  checks?: Record<string, CheckResult>;
  document_expired?: boolean | null;
  meta_data?: { session_id?: string | null };
}

/** A message the user can act on, from the check that failed. */
function failureReason(payload: WebhookPayload): string {
  const checks = payload.checks ?? {};
  const failed = (name: string) => {
    const status = checks[name]?.status;
    return status === "failed" || status === "error";
  };

  if (payload.document_expired) {
    return "Your ID has expired. Please use a valid ID.";
  }
  if (failed("liveness")) {
    return "We couldn't confirm the selfie was taken live. Please try again in good light, holding your phone steady.";
  }
  if (failed("document_ocr")) {
    return "We couldn't read your ID clearly. Please try again with a sharp, well-lit photo of the whole card.";
  }
  if (failed("face_match")) {
    return "Your selfie didn't match the photo on your ID. Please try again in good light.";
  }
  return "Verification didn't go through. Please try again.";
}

export async function POST(req: NextRequest) {
  const secret = process.env.SEBEVERIFY_WEBHOOK_SECRET;
  if (!secret) {
    console.error("SEBEVERIFY_WEBHOOK_SECRET is not set; refusing webhook");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
  }

  // The signature covers the exact bytes, so read the raw body first.
  const rawBody = await req.text();
  if (!isValidSignature(req.headers.get("x-sebeverify-signature"), rawBody, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: WebhookPayload;
  try {
    payload = JSON.parse(rawBody) as WebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (payload.project_id !== process.env.SEBEVERIFY_PROJECT_ID) {
    return NextResponse.json({ error: "Wrong project" }, { status: 400 });
  }

  const sessionId = payload.session_id ?? payload.meta_data?.session_id;
  if (typeof sessionId !== "string" || !sessionId) {
    // Not one of ours (no session). Acknowledge so it is not sent again.
    return NextResponse.json({ received: true });
  }

  try {
    if (payload.status === VERIFIED) {
      await prisma.user.updateMany({
        where: { pendingVerificationSessionId: sessionId },
        data: {
          verifiedAt: new Date(),
          pendingVerificationSessionId: null,
          verificationFailedAt: null,
          verificationFailureReason: null,
        },
      });
    } else if (FAILED.has(payload.status)) {
      await prisma.user.updateMany({
        where: { pendingVerificationSessionId: sessionId },
        data: {
          pendingVerificationSessionId: null,
          verificationFailedAt: new Date(),
          verificationFailureReason: failureReason(payload),
        },
      });
    }
    // No user matched: they started a newer session since. Nothing to do.
  } catch (err) {
    console.error("Webhook DB update failed:", err);
    // 5xx: SebeVerify tries again.
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
