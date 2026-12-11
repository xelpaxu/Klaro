# Klaro backend

The backend serves the payment lookup, chat history and Gemini assistance, report submission, moderation, and service controls. It runs as a Next.js application on port `3001` in development.

## 1. Install and configure

From the repository root:

```bash
cd backend
npm ci
```

Create `backend/.env.local`:

```dotenv
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SECRET_KEY=your_supabase_server_secret
CLERK_SECRET_KEY=your_clerk_secret
KLARO_WEB_ORIGIN=http://localhost:3000
PAYMENT_LOOKUP_HMAC_SECRET=your_random_payment_lookup_secret
# GEMINI_API_KEY=your_gemini_api_key
# KLARO_PARTNER_API_KEY=your_separate_random_partner_key
# GEMINI_CHAT_MODEL=gemini-3.5-flash-lite
# GEMINI_TRIAGE_MODEL=gemini-3.1-flash-lite
```

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | URL of the Supabase project used for database RPCs and private evidence storage. `NEXT_PUBLIC_SUPABASE_URL` is accepted as a fallback. |
| `SUPABASE_SECRET_KEY` | Server-side Supabase key from the same project. |
| `CLERK_SECRET_KEY` | Secret from the Clerk instance used by the Klaro frontend. This verifies user sessions for chat and reports. |
| `KLARO_WEB_ORIGIN` | Exact Klaro frontend origin, with no path or trailing slash. Defaults to `http://localhost:3000`. |
| `PAYMENT_LOOKUP_HMAC_SECRET` | Private key for payment-number digests and submission fingerprints. Reuse the existing value with an existing database. |
| `GEMINI_API_KEY` | Enables AI chat, report drafting, and advisory triage in Online mode. Exact payment checks and manual reporting work without it. |
| `KLARO_PARTNER_API_KEY` | Optional bearer key for the partner lookup endpoint. Use a different random value from the HMAC secret. |
| `GEMINI_CHAT_MODEL`, `GEMINI_TRIAGE_MODEL` | Optional overrides for the chat and triage models. Use models that support image input. |

Generate each new random secret with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`.

## 2. Apply the Supabase migrations

In the Supabase SQL Editor, run each full file in order. On an existing project, apply only the migrations that are still pending.

| Order | Migration |
| --- | --- |
| 1 | [Payment checks and private report schema](supabase/migrations/20261208000100_payment_checks.sql) |
| 2 | [Report submission and private screenshot storage](supabase/migrations/20261208000200_reports.sql) |
| 3 | [Moderation and triage](supabase/migrations/20261210000100_report_moderation.sql) |
| 4 | [Chat history](supabase/migrations/20261210000200_chat_history.sql) |
| 5 | [Legacy Clerk role registry](supabase/migrations/20261210000300_moderation_roles.sql) |
| 6 | [Moderator accounts and sessions](supabase/migrations/20261210000400_moderation_accounts.sql) |
| 7 | [Backend service mode](supabase/migrations/20261210000500_service_mode.sql) |
| 8 | [Private report context for moderators](supabase/migrations/20261211000100_private_report_context.sql) |
| 9 | [Structured incident details](supabase/migrations/20261211000200_report_incident_fields.sql) |
| 10 | [Reviewed scam identifiers and patterns](supabase/migrations/20261211000300_scam_lookup_signals.sql) |
| 11 | [Approved GCash match counts](supabase/migrations/20261211000400_payment_match_count.sql) |

The current moderator and operator sign-in uses the accounts and sessions from step 6. Step 7 initializes the service to Online. The backend requires the service-mode migration to serve application requests.

## 3. Start the backend

From `backend/`:

```bash
npm run dev
```

Open [http://localhost:3001/api/health](http://localhost:3001/api/health). To run the full user experience, also start the [Klaro frontend](../frontend/klaro/README.md).

## 4. Load demo data and create a moderator

From `backend/`, generate SQL for the synthetic lookup fixtures:

```bash
node --env-file=.env.local supabase/generate-demo-seed.mjs
```

Apply the printed SQL in the same Supabase project. The script uses the configured payment HMAC secret.

| Synthetic number | Seeded state | Expected result |
| --- | --- | --- |
| `09000000001` | Approved | `reviewed_report_match` |
| `09000000002` | Pending | `no_reviewed_match` |
| `09000000003` | Fresh | `no_reviewed_match` |

Create the moderator account separately:

```bash
node supabase/generate-moderator-account.mjs
```

Enter the username and password, then run the generated `INSERT` in the SQL Editor. The command hides password input and outputs a salted hash. Use the same credentials at `http://localhost:3000/moderation/sign-in` and `http://localhost:3001/admin`. Each reviewer should have their own account so decisions identify the reviewer.

Set an account's `enabled` field to `false` to revoke access. To rotate a password, use the generator and update the existing row with the new hash. Both changes revoke that account's existing sessions.

## API routes

| Route | Access | Purpose |
| --- | --- | --- |
| `GET /api/health` | Public | Deployment smoke test |
| `POST /api/checks/payment` | Public, rate-limited | Exact lookup against approved reports |
| `POST /api/v1/payment-checks` | Partner bearer key | Same lookup for partner servers |
| `POST /api/chat` | Clerk session | Save a user turn, analyze text or screenshots, and stream progress |
| `POST /api/chat/report-draft` | Clerk session | Build an editable report draft from an owned chat |
| `GET, POST /api/chat/history` | Clerk session | List and manage the signed-in user's chat history |
| `GET, POST /api/reports` | Clerk session | List owned reports or submit a report with optional evidence |
| `POST, DELETE /api/moderation/session` | Moderator credentials or session | Start or revoke a moderation session |
| `GET, PATCH /api/moderation/reports` | Moderator session | Review queue, private evidence, decisions, and AI triage |
| `/admin` | Moderator credentials | Operator sign-in and service-mode controls |

### Payment lookup API

```bash
curl http://localhost:3001/api/checks/payment \
  -H 'Content-Type: application/json' \
  -d '{"paymentNumber":"09000000001"}'
```

For the partner route, send the same JSON to `/api/v1/payment-checks` with `Authorization: Bearer <KLARO_PARTNER_API_KEY>` from the partner server.

A successful check returns `reviewed_report_match` or `no_reviewed_match`. A match includes `maskedPaymentNumber` and the approved report's `sourcePlatform` and `summary`. Handle invalid input, rate limits, and unavailable checks as different outcomes. Rate limits are currently held in process memory.

## Reporting and AI behavior

- Chat accepts up to three PNG, JPEG, or WebP screenshots totaling 3 MB. Users confirm recipient numbers from screenshots by typing them. Chat history stores text and masked match results.
- Reports accept one optional private screenshot. Users review the draft before submitting. New reports start in Pending review.
- Gemini drafts chat replies, summaries, and advisory triage when enabled. A moderator checks evidence and records the decision. The public lookup only exposes approved summaries.
- Screenshot uploads are private and content-addressed so retries can reuse a stored file. Use synthetic or redacted evidence when testing.

## Service controls

Open `/admin` on the backend origin and sign in with a moderator account. Choose a mode and select **Apply mode**:

| Mode | Effect |
| --- | --- |
| Online | Application endpoints operate normally. Gemini is available when configured. |
| AI off | Blocks new Gemini calls. Exact checks, manual reports, and human review stay available. |
| Paused | Application APIs return `503 service_paused`. The operator console and health endpoint remain accessible. |

The setting is stored in Supabase. Applying a mode takes effect without redeploying. Gemini requests already sent may finish.

## Deploy on Vercel

1. Apply pending migrations to the deployment's Supabase project.
2. Create a Next.js Vercel project with root directory `backend`.
3. Add the environment variables from [setup](#1-install-and-configure). Set `KLARO_WEB_ORIGIN` to the deployed Klaro frontend, for example `https://klaro-chatbot.vercel.app`.
4. Deploy and visit `/api/health` and `/admin` on the backend origin. Verify the operator account and service modes.
5. Set `KLARO_API_URL` on the Klaro frontend project to the deployed backend origin and redeploy the frontend.

Run `npm run lint` for linting and `npm run build` for a production build.
