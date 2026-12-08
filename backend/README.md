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

## Moderation and AI triage

1. Apply the [report moderation migration](supabase/migrations/20261210000100_report_moderation.sql) after the report migration.
2. Apply the [moderator accounts migration](supabase/migrations/20261210000400_moderation_accounts.sql) in the same Supabase project. From `backend`, run `node supabase/generate-moderator-account.mjs`. Enter a username and type your chosen password twice. Password input is hidden. Run the generated `insert` statement in Supabase SQL Editor. It contains the username and salted password hash. Accounts in this table have moderator access. Create a separate account for each reviewer so decisions record the right account.
3. To run advisory triage, set `GEMINI_API_KEY` in the backend only. The default model is `gemini-3.1-flash-lite`. Set `GEMINI_TRIAGE_MODEL` to override it with a Gemini model that supports image input and structured output.
4. Restart the apps and sign in at `/moderation/sign-in` with the moderator username and password. On the landing page, Ctrl+Alt+A opens this form. Review a pending report, enter a private reason, and write a public summary if approving. Check the recipient in Quick Check or type `check` followed by the recipient number in Kwago Chat. Pause the approved report and check again. A separate reviewed report for the same number can still match.

To disable access, set the account's `enabled` column to `false` in `klaro_private.moderation_accounts`. To rotate a password, run the script with the existing username and enter your new password. Use the resulting hash to update the account's `password_hash`. Both changes revoke current moderator sessions. Regular Klaro accounts still sign in through Clerk.

Triage sends incident text and any screenshot to Gemini after the report is saved. Use synthetic or redacted evidence when testing on the [Gemini free tier](https://ai.google.dev/gemini-api/docs/pricing). Quotas vary by project. Reviewers can process reports manually when triage is unavailable, and can retry a failed or interrupted run from the dashboard. AI findings and screenshots stay out of public payment-check responses. Both lookup endpoints continue to use only approved reports.

## Backend service controls

Apply the [service mode migration](supabase/migrations/20261210000500_service_mode.sql) in the configured Supabase project before deploying this backend version. The migration starts in Online mode. Open `/admin` on the backend origin, such as `https://klaro-api.vercel.app/admin`, and sign in with the same username and password used for moderation.

- **Online** allows normal operation.
- **AI off** blocks new Gemini calls for chat, report drafting, and triage. Exact GCash checks, manual reports, and human moderation remain available.
- **Paused** returns `503 service_paused` from the API, including the marketplace endpoint. The backend operator dashboard and `/api/health` stay reachable. Requests already sent to Gemini may finish after applying the change.

To stop the frontend from forwarding requests at all during a pause, set `KLARO_STATUS_SUPABASE_URL` and `KLARO_STATUS_SUPABASE_KEY` on the frontend deployment. Use the same Supabase project's URL and publishable (anon) key. The read-only RPC exposes the current mode. The backend enforces Paused mode even when frontend preflight is disabled.

## Chat history

Run the [chat history migration](supabase/migrations/20261210000200_chat_history.sql) in the Supabase SQL Editor after the payment-check migration that creates the private schema. The backend uses the same Supabase URL, Supabase secret key, and Clerk settings as report submission.

Each conversation has a Clerk user ID as its owner. The backend takes the ID from the verified session token and scopes every read and write to that owner. Conversation and message tables stay in the private schema. No Clerk profile fields are copied.

The sidebar loads 20 conversations at a time and searching checks the user's titles and transcripts. Opening a chat loads the latest 30 messages. New messages are appended once per message ID. Drafts and attachments stay on the client, while payment checks are stored as masked snapshots alongside the message. Browser history for the signed-in account is imported in batches and cleared from that browser after all saves succeed.

## Kwago Chat with Gemini

Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/api-keys) and set `GEMINI_API_KEY` in `backend/.env.local`. The default chat model is `gemini-3.5-flash-lite`. Set `GEMINI_CHAT_MODEL` to override it. Chat and report triage use the same API key by default, with separate model settings. [Check active quotas for your project](https://aistudio.google.com/rate-limit). Use synthetic or redacted conversations on the free tier.

The authenticated `POST /api/chat` route stores the user message in Supabase and sends up to eight prior messages, the current text, and any attached screenshots to Gemini. Paste or attach up to three PNG, JPEG, or WebP screenshots totaling 3 MB. Chat history saves text and masked lookup results. Recent image files stay available in the current tab for report drafting and can be selected individually as private moderator evidence. Use a Gemini model that supports image input.

A direct command such as `check 09170000123` checks approved reports. Kwago uses the approved incident summary and relevant chat context to guide the user. In conversational mode, the model can request one lookup. The backend checks that the requested number is the single number supplied in the current message text. Users confirm recipient numbers found in screenshots by typing them into chat.

The route streams short status events while it works and shows the finished reply after it is saved. This uses the existing chat history migration. No additional Supabase changes are required.

When someone asks to file a report and Kwago has the platform and an account of the incident, it offers a form below its reply. The draft endpoint checks the triggering reply and reads the preceding turns in the signed-in user's conversation. The user can edit the summary and add a payment number or evidence. Confirming the form saves the report for triage and moderator review. The reference links to My Reports.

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
