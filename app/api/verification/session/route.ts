import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { startSession } from "@/lib/sebeverify";

/**
 * Starts a SebeVerify session for the signed-in user.
 *
 * Runs on the server, so the API key stays here. The answer holds only the
 * session ID, its short-lived client token, the document type and the
 * project ID: all safe for the browser.
 */
export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let verification;
  try {
    verification = await startSession();
  } catch (err) {
    console.error("SebeVerify session start failed:", err);
    return NextResponse.json(
      { error: "Could not start verification. Please try again." },
      { status: 502 },
    );
  }

  // Save the session with the user now, before they start, so the webhook
  // always finds them. A new session replaces any older one.
  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      pendingVerificationSessionId: verification.sessionId,
      verificationFailedAt: null,
      verificationFailureReason: null,
    },
  });

  return NextResponse.json({
    sessionId: verification.sessionId,
    clientToken: verification.clientToken,
    documentType: verification.documentType,
    expiresAt: verification.expiresAt,
    projectId: verification.projectId,
  });
}
