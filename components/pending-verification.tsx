"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useStartVerification } from "@/components/use-start-verification";

interface PendingVerificationProps {
  pendingSessionId: string | null;
}

export function PendingVerification({ pendingSessionId }: PendingVerificationProps) {
  const router = useRouter();
  const { start: handleContinue, loading, error } = useStartVerification();

  // Check every 5 seconds. When the webhook sets verifiedAt (or a failure),
  // the server render shows the dashboard (or the retry screen).
  useEffect(() => {
    const id = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(id);
  }, [router]);

  return (
    <main className="flex-1 py-12 lg:py-20 gradient-mesh">
      <div className="container mx-auto px-6">
        <div className="max-w-lg mx-auto">
          <div className="card-elevated p-8 text-center animate-fade-in-up">
            <div className="w-20 h-20 mx-auto mb-6 bg-amber-100 rounded-full flex items-center justify-center">
              <svg
                className="w-10 h-10 text-amber-600 animate-spin"
                style={{ animationDuration: "2s" }}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48 2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48 2.83-2.83"
                />
              </svg>
            </div>

            <h1 className="font-[family-name:var(--font-display)] text-2xl text-[var(--charcoal)] mb-3">
              Waiting for your verification
            </h1>

            <p className="text-[var(--warm-gray)] mb-6">
              Once your photos are sent, the check usually takes about two
              minutes. This page updates by itself.
            </p>

            <div className="flex items-center justify-center gap-2 text-sm text-[var(--warm-gray)] mb-6">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
              </span>
              Checking for updates…
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">
                {error}
              </div>
            )}

            {pendingSessionId && (
              <>
                <button
                  onClick={() => void handleContinue()}
                  disabled={loading}
                  className="btn-secondary w-full text-sm"
                >
                  {loading ? "Starting…" : "Start verification again"}
                </button>

                <p className="mt-3 text-xs text-[var(--warm-gray)]">
                  Closed the window before you finished? Start again here.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
