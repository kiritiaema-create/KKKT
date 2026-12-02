import { useEffect, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { Button } from "@/components/ui/button";
import { AppLayout } from "@/components/layout/AppLayout";
import { TEST_PAYMENT_METHODS, type TestPaymentMethod } from "@/lib/testCheckout";
import {
  getApprovedTrackById,
  type Track,
} from "@/supabase/queries/tracks";
import { supabase } from "@/supabase/client";
import { validateTestCheckout } from "@/supabase/testCheckout";

const testModeEnabled = process.env.NEXT_PUBLIC_CHECKOUT_TEST_MODE === "true";

export default function TestCheckoutPage() {
  const router = useRouter();
  const trackId =
    typeof router.query.trackId === "string" ? router.query.trackId : "";
  const [track, setTrack] = useState<Track | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [paymentMethod, setPaymentMethod] =
    useState<TestPaymentMethod>("M-Pesa");
  const [termsAcknowledged, setTermsAcknowledged] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");

  useEffect(() => {
    if (!router.isReady) return;
    let active = true;

    const load = async () => {
      setLoading(true);
      setSignedIn(false);
      setError("");
      setResult("");
      try {
        if (!trackId) throw new Error("Choose a song from the public catalog.");
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        const selectedTrack = await getApprovedTrackById(trackId);
        if (!selectedTrack) {
          throw new Error("Only approved public songs can be tested.");
        }
        if (active) {
          setSignedIn(Boolean(data.session));
          setTrack(selectedTrack);
        }
      } catch (loadError) {
        if (active) {
          setTrack(null);
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load this song for checkout testing.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [router.isReady, trackId]);

  const submitTest = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!track || !termsAcknowledged || submitting) return;
    setSubmitting(true);
    setError("");
    setResult("");
    try {
      const response = await validateTestCheckout({
        trackId: track.id,
        paymentMethod,
      });
      setResult(response.message);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Could not validate this test checkout.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Head>
        <title>Test checkout - MetaWave Gospel</title>
        <meta
          name="description"
          content="A non-payment checkout validation preview for the gospel catalog."
        />
      </Head>
      <AppLayout>
        <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-6 sm:p-8">
            <p className="text-sm font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
              Test only — no payment
            </p>
            <h1 className="mt-2 text-3xl font-bold">Checkout validation</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              This page tests the catalog and consent checks only. It never
              contacts a payment provider, creates an order, charges money, or
              unlocks a song. No payment details should be entered.
            </p>

            {loading ? (
              <p role="status" className="mt-6 text-sm">
                Loading selected song...
              </p>
            ) : error && !track ? (
              <p role="alert" className="mt-6 rounded-lg bg-destructive/10 p-4 text-sm">
                {error}
              </p>
            ) : (
              <form onSubmit={submitTest} className="mt-6 space-y-5">
                <div className="rounded-xl border border-border bg-background/70 p-4">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Selected song
                  </p>
                  <p className="mt-1 font-semibold">{track?.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {track?.artist || "Gospel"}
                  </p>
                  <p className="mt-3 text-sm">
                    Price: <strong>Not configured</strong> (future prices will
                    be shown in TZS before any real payment).
                  </p>
                </div>

                <label className="block space-y-2 text-sm font-medium">
                  Test payment method
                  <select
                    className="h-11 w-full rounded-md border border-input bg-background px-3"
                    value={paymentMethod}
                    onChange={(event) =>
                      setPaymentMethod(event.target.value as TestPaymentMethod)
                    }
                  >
                    {TEST_PAYMENT_METHODS.map((method) => (
                      <option key={method} value={method}>
                        {method}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-start gap-3 text-sm leading-6">
                  <input
                    type="checkbox"
                    checked={termsAcknowledged}
                    onChange={(event) =>
                      setTermsAcknowledged(event.target.checked)
                    }
                    className="mt-1"
                  />
                  <span>
                    I have read the{" "}
                    <Link
                      className="text-primary underline"
                      href="/purchase-terms"
                      target="_blank"
                      rel="noreferrer"
                    >
                      listener purchase terms draft
                    </Link>{" "}
                    and understand this test does not make a purchase.
                  </span>
                </label>

                {!signedIn && (
                  <p className="text-sm text-muted-foreground">
                    Sign in is required to validate a test request.{" "}
                    <Link className="text-primary underline" href="/login">
                      Sign in
                    </Link>
                  </p>
                )}
                {!testModeEnabled && (
                  <p role="status" className="text-sm text-muted-foreground">
                    Test checkout is disabled in this build.
                  </p>
                )}
                {error && (
                  <p role="alert" className="rounded-lg bg-destructive/10 p-4 text-sm">
                    {error}
                  </p>
                )}
                {result && (
                  <p role="status" className="rounded-lg bg-muted p-4 text-sm">
                    {result}
                  </p>
                )}

                <Button
                  type="submit"
                  disabled={
                    !testModeEnabled ||
                    !signedIn ||
                    !termsAcknowledged ||
                    submitting
                  }
                >
                  {submitting ? "Validating..." : "Validate test request"}
                </Button>
              </form>
            )}
          </div>
        </main>
      </AppLayout>
    </>
  );
}
