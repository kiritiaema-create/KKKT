import { z } from "zod";

export const TEST_PAYMENT_METHODS = [
  "M-Pesa",
  "Airtel Money",
  "Mixx by Yas",
  "HaloPesa",
] as const;

export type TestPaymentMethod = (typeof TEST_PAYMENT_METHODS)[number];

export const TestCheckoutResultSchema = z.object({
  mode: z.literal("test-only"),
  status: z.literal("not-paid"),
  paymentStarted: z.literal(false),
  entitlementGranted: z.literal(false),
  message: z.string(),
});

export type TestCheckoutResult = z.infer<typeof TestCheckoutResultSchema>;
