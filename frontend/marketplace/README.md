# Klaro partner marketplace simulation

This app demonstrates where Klaro could appear in an MSME checkout. The current simulation has a sample product listing and a mock GCash checkout with synthetic values. It displays a sample order and runs independently of the backend.

## Run locally

From this directory:

```bash
npm ci
npm run dev
```

Open [http://localhost:3002](http://localhost:3002) for the listing, then select **Proceed to Checkout** to open `/checkout`. The current mockup requires no environment variables.

## Partner API integration

The [Klaro partner endpoint](../../backend/README.md#payment-lookup-api) is implemented in the backend. The sample checkout's integration is a proposed next step:

1. Read the intended recipient from the marketplace's server-side order data.
2. Call `POST /api/v1/payment-checks` from the marketplace server. Keep the partner bearer key on the server.
3. Display a reviewed incident summary if the number matches. If the result is no match, indicate that the payment request remains unverified. Handle an unavailable check separately.
4. For a recipient supplied through an external message, the marketplace could also compare it with the official recipient on the order. A mismatch can be flagged even when no report exists.

The existing screens demonstrate the placement of a mock payment flow. No payment is initiated by the simulation.

## Deploy on Vercel

Import the same GitHub repository in a separate Next.js Vercel project and select `frontend/marketplace` as the root directory. After deploying, set `NEXT_PUBLIC_MARKETPLACE_URL` on the Klaro web project to the marketplace origin if you want the landing-page demo link to open it.

Run `npm run lint` or `npm run build` from this directory.
