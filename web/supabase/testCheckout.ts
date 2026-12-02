import { supabase } from "./client";
import {
  TestCheckoutResultSchema,
  type TestCheckoutResult,
  type TestPaymentMethod,
} from "../lib/testCheckout";

export async function validateTestCheckout(input: {
  trackId: string;
  paymentMethod: TestPaymentMethod;
}): Promise<TestCheckoutResult> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  const accessToken = data.session?.access_token;
  if (!accessToken) throw new Error("Sign in to run the checkout test.");

  const response = await fetch("/api/test-checkout", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      trackId: input.trackId,
      paymentMethod: input.paymentMethod,
      termsAcknowledged: true,
    }),
  });

  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      result &&
      typeof result === "object" &&
      "error" in result &&
      typeof result.error === "string"
        ? result.error
        : `Checkout test failed (HTTP ${response.status}).`;
    throw new Error(message);
  }

  return TestCheckoutResultSchema.parse(result);
}
