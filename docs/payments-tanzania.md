# Tanzania song payments: readiness and provider checks

**Status:** No payment collection is implemented or enabled. The app must not
take real charges until merchant onboarding and sandbox verification are
complete. The website can optionally expose a test-only validation form; it
does not create orders, grant access, or contact a payment provider.

## Website test-only validation

The staging UI is hidden unless `NEXT_PUBLIC_CHECKOUT_TEST_MODE=true` is set
at build time. The server endpoint separately requires
`CHECKOUT_TEST_MODE=true`. These flags only expose validation of sign-in,
approved public track selection, selected method, and acknowledgement of the
draft listener terms. The endpoint does not persist a request, initiate a
payment, or grant an entitlement. The form intentionally shows that no price
is configured; it must not be presented as a paid checkout.

The available methods in the test selector are M-Pesa, Airtel Money, Mixx by
Yas, and HaloPesa. They are labels for testing form validation only, not a
claim that a provider is integrated or available. Do not enter payment
credentials. Do not enable either test flag in a live customer build.

The listener terms are a draft at `/purchase-terms`; final license, access,
refund, tax, support, and data-handling provisions still require provider
confirmation and Tanzania-aware legal review.

## Confirmed product direction

The proposed model is platform-merchant sales, with administrators setting
individual song prices in Tanzanian shillings (TZS). There is no automatic
artist payout or revenue split in the current design.

Requested mobile-money methods are M-Pesa, Airtel Money, Mixx by Yas (formerly
Tigo Pesa), and HaloPesa. The repository currently has no payment schema, live checkout, provider API,
webhook, or purchase-entitlement implementation. Its optional test endpoint
only validates a request and explicitly returns a not-paid state.
Approved tracks are presently publicly playable/downloadable, so a checkout
button alone would not protect paid audio.

## Provider status

Selcom's public developer documentation describes merchant/API credentials
and says businesses should contact Selcom for API access:
[Selcom Developer Portal](https://developers.selcommobile.com/). The public
documentation reviewed for this project does **not** confirm that one
merchant integration/account supports all four requested methods for this
digital-content use case. No provider has been selected or onboarded.

Before choosing an integration, obtain written confirmation from the
provider(s) on:

- each of the four payment rails and supported customer flows;
- eligibility for digital music sales, merchant settlement, fees, refunds,
  chargebacks/disputes, and settlement currency;
- sandbox credentials, test cases, webhook signing/verification details,
  idempotency behavior, and production approval requirements; and
- any licensing, consumer, tax, privacy, or record-retention obligations
  applicable to the merchant in Tanzania.

Selcom's public developer page lists `info@selcom.net` for business/API
access inquiries. Contacting the provider and receiving credentials are
manual merchant-onboarding steps; none have been performed by this change.

## Security requirements before implementation/launch

1. Keep provider credentials only in server-side environment secrets. Never
   use `NEXT_PUBLIC_*` variables for payment credentials and never bundle
   them into the Android app.
2. Create a purchase record server-side using the current catalog price;
   never trust a client-supplied amount, user id, or success state.
3. Verify provider webhook signatures against the raw request body, reject
   invalid signatures, and make processing idempotent on a provider event or
   transaction identifier.
4. Grant an entitlement only after server-side provider verification confirms
   the matching amount, currency, customer, and track/order.
5. Keep paid audio private and issue short-lived authorized URLs only to
   purchasers; enforce the same entitlement rule for offline downloads.
6. Store only provider transaction references and minimum reconciliation
   metadata. Do not collect or store card numbers, CVVs, wallet PINs, or
   one-time passcodes.
7. Test success, pending, failure, duplicate webhook, invalid signature,
   refund/reversal, and interrupted checkout cases in sandbox before enabling
   live payments.

The provider coverage, merchant eligibility, and account-level payment rails
remain unverified. Do not advertise the methods as available until the
provider confirms them and the end-to-end sandbox checks pass.
