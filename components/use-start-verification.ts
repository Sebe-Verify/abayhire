"use client";

import { useCallback, useState } from "react";
import SebeVerify from "sebeverify-sdk";

type SessionResponse = {
  sessionId: string;
  clientToken: string;
  documentType: "national-id" | "passport";
  projectId: string;
  error?: string;
};

/**
 * Asks our server for a new SebeVerify session, then opens the SebeVerify
 * flow for it. The browser never sees the API key: only the session's
 * short-lived client token.
 */
export function useStartVerification() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/verification/session", {
        method: "POST",
        cache: "no-store",
      });
      const session = (await res.json().catch(() => ({}))) as Partial<SessionResponse>;
      if (!res.ok || !session.sessionId || !session.clientToken || !session.projectId) {
        throw new Error(session.error || "Could not start verification. Please try again.");
      }

      const verifier = SebeVerify({
        projectId: session.projectId,
        redirectUrl: `${window.location.origin}/dashboard`,
      });
      await verifier.start({
        sessionId: session.sessionId,
        clientToken: session.clientToken,
        documentType: session.documentType ?? "national-id",
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start verification");
    } finally {
      // Let the user try again if they close the window.
      setLoading(false);
    }
  }, []);

  return { start, loading, error };
}
