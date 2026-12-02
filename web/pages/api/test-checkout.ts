import type { NextApiRequest, NextApiResponse } from "next";
import { createClient } from "@supabase/supabase-js";
import { TEST_PAYMENT_METHODS } from "../../lib/testCheckout";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const paymentMethods = new Set<string>(TEST_PAYMENT_METHODS);

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  if (process.env.CHECKOUT_TEST_MODE !== "true") {
    return res.status(404).json({ error: "Test checkout is disabled." });
  }

  const authorization = req.headers.authorization;
  const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) {
    return res.status(401).json({ error: "Sign in to run the checkout test." });
  }

  const { trackId, paymentMethod, termsAcknowledged } = req.body ?? {};
  if (
    typeof trackId !== "string" ||
    !UUID_PATTERN.test(trackId) ||
    typeof paymentMethod !== "string" ||
    !paymentMethods.has(paymentMethod) ||
    termsAcknowledged !== true
  ) {
    return res.status(400).json({
      error: "Choose an approved test method and acknowledge the draft terms.",
    });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    return res.status(503).json({ error: "Checkout testing is not configured." });
  }

  let supabase;
  try {
    supabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  } catch {
    return res.status(503).json({ error: "Checkout testing is not configured." });
  }

  let userData;
  let authError;
  try {
    ({ data: userData, error: authError } =
      await supabase.auth.getUser(accessToken));
  } catch {
    return res.status(502).json({ error: "Could not verify your session." });
  }
  if (authError || !userData.user) {
    return res.status(401).json({ error: "Your session is invalid. Sign in again." });
  }

  let trackData;
  let trackError;
  try {
    ({ data: trackData, error: trackError } = await supabase
      .from("tracks")
      .select("id")
      .eq("id", trackId)
      .eq("review_status", "approved")
      .eq("is_public", true)
      .maybeSingle());
  } catch {
    return res.status(502).json({ error: "Could not verify this catalog song." });
  }
  if (trackError) {
    return res.status(502).json({ error: "Could not verify this catalog song." });
  }
  if (!trackData) {
    return res.status(404).json({ error: "This song is not available for testing." });
  }

  return res.status(200).json({
    mode: "test-only",
    status: "not-paid",
    paymentStarted: false,
    entitlementGranted: false,
    message:
      "Checkout validation passed in test mode. No payment was attempted, no order was recorded, and no song access was granted.",
  });
}
