import Head from "next/head";
import { AppLayout } from "@/components/layout/AppLayout";

export default function PurchaseTermsPage() {
  return (
    <>
      <Head>
        <title>Listener purchase terms (draft) - MetaWave Gospel</title>
        <meta
          name="description"
          content="Draft listener purchase information for MetaWave Gospel."
        />
      </Head>
      <AppLayout>
        <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
          <article className="space-y-6">
            <header className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-6">
              <p className="text-sm font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                Draft — not legal advice
              </p>
              <h1 className="mt-2 text-3xl font-bold">
                Listener purchase terms
              </h1>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                This draft is for review only and is not an active offer or
                agreement. Obtain Tanzania-aware legal review and approve the
                final terms before enabling paid purchases.
              </p>
            </header>

            <section className="space-y-2">
              <h2 className="text-xl font-semibold">Current test mode</h2>
              <p className="text-sm leading-6 text-muted-foreground">
                The website has no live checkout or payment provider. The
                staging test validates a selected public song, payment-method
                choice, and acknowledgement only. It does not start a payment,
                record an order, grant song access, or ask for wallet PINs,
                one-time codes, or payment credentials.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-semibold">Proposed purchase model</h2>
              <p className="text-sm leading-6 text-muted-foreground">
                If sales are approved, each purchase will cover one song and
                the platform will act as the merchant. Any artist payout or
                revenue-sharing arrangement is outside the current proposal.
                A song’s exact price and the total amount due must be displayed
                in Tanzanian shillings (TZS) before a listener confirms a real
                payment. No song prices are currently configured.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-semibold">
                Proposed payment methods
              </h2>
              <p className="text-sm leading-6 text-muted-foreground">
                M-Pesa, Airtel Money, Mixx by Yas, and HaloPesa are under
                consideration. None is enabled or verified for purchases.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-semibold">Before live sales</h2>
              <p className="text-sm leading-6 text-muted-foreground">
                Final terms must explain the license granted for a purchased
                recording, delivery and continued access, refunds and
                cancellations, support and disputes, applicable taxes, and how
                purchase data is handled. These matters remain subject to
                provider confirmation and legal review.
              </p>
            </section>
          </article>
        </main>
      </AppLayout>
    </>
  );
}
