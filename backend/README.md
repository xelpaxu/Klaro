This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Payment checks

Use a Supabase development project for the synthetic demo fixtures.

1. Run the [payment-check migration](supabase/migrations/20261208000100_payment_checks.sql) once in the Supabase SQL Editor.
2. In `backend/.env.local`, keep the existing `NEXT_PUBLIC_SUPABASE_URL` and add `SUPABASE_SECRET_KEY` from the same project's API Keys settings. Add distinct random values for `PAYMENT_LOOKUP_HMAC_SECRET` and `KLARO_PARTNER_API_KEY`. Generate each with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. Keep all three values server-side.
3. From `backend`, run `node --env-file=.env.local supabase/generate-demo-seed.mjs`. Run the generated SQL in the SQL Editor to add one approved and one pending synthetic report. Use the same HMAC secret when generating fixtures and running the backend.
4. Run `npm run dev` from `backend`. Send `{"paymentNumber":"09000000001"}` to `POST http://localhost:3001/api/checks/payment` for the approved fixture. Use `09000000002` for a pending fixture or `09000000003` for a fresh number. Both should return `no_reviewed_match`. The partner route at `POST /api/v1/payment-checks` takes the same JSON and requires `Authorization: Bearer <KLARO_PARTNER_API_KEY>`.

Rate limits are per backend process. Guest requests share a bucket in local development and use Vercel's forwarded client IP on Vercel. The partner credential has its own bucket.

## Report submission

1. After the payment-check migration, run the [report migration](supabase/migrations/20261208000200_reports.sql) in the same project's SQL Editor. It creates the private evidence bucket and report functions.
2. Add `CLERK_SECRET_KEY` from the same Clerk application used by the Klaro frontend. Keep `SUPABASE_SECRET_KEY` and `PAYMENT_LOOKUP_HMAC_SECRET` from the payment-check setup.
3. Set `KLARO_WEB_ORIGIN` to the exact frontend origin in both applications for non-default addresses. The local default is `http://localhost:3000`.
4. Restart both apps, sign in at `/sign-in`, and submit a synthetic report from `/my-reports`. The reference should appear in My Reports as Pending review. A second account should see only its own reports.

Screenshot uploads use private, content-addressed objects so retries can reuse an upload. An upload can remain unreferenced if the database write fails and the user abandons the submission.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3001/api/health](http://localhost:3001/api/health) to check that the backend is running.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
