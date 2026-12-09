# Klaro

Klaro helps buyers and small businesses in the Philippines evaluate suspicious messages and payment requests before sending money. A buyer can share a message or screenshot with Kwago, check a GCash recipient against reviewed reports, and submit an incident for human review. A small business can use the same payment-check API in its own checkout.

**Public GitHub repository** · [xelpaxu/Klaro](https://github.com/xelpaxu/Klaro)

**Hosted frontend** · [klaro-chatbot.vercel.app](https://klaro-chatbot.vercel.app)

## Project background

Small sellers often arrange orders through social apps and ask buyers to pay a deposit by e-wallet. When a message changes the payment instructions or pressures a buyer to act quickly, the buyer may have little information about the recipient. Klaro gives them a place to examine the request, see relevant reviewed reports, and contribute evidence that can help the next buyer.

A reviewed match links the submitted number to an earlier incident. A no-match result leaves the payment request unverified. Human moderators decide which reports can appear in payment checks.

## Features

| Feature | What it does |
| --- | --- |
| Kwago Chat | Explains suspicious text and screenshots using Gemini. Checks a GCash number when the user identifies the recipient and gives next steps based on the conversation and any reviewed match. |
| Quick Check | Looks up an exact GCash recipient in approved reports. A match displays the masked number, source platform, and approved incident summary. |
| Report drafting and tracking | Prepares an editable draft from a chat or accepts a manual report. Users can attach a private screenshot and follow the decision in My Reports. |
| Human moderation | Reviewers inspect evidence, read advisory AI triage when available, and approve, reject, pause, or request more information. |
| Backend service controls | Operators can choose Online, AI off, or Paused at `/admin`. AI off keeps exact checks and manual reporting available. |
| Partner API and marketplace demo | The partner API can perform the same lookup with a server-side credential. The separate marketplace currently presents a sample listing and mock checkout. Connecting that checkout to the API is a follow-up. |

## Architecture

```mermaid
flowchart LR
  User["Buyer or moderator"] --> Web["Klaro web app"]
  Web -->|"Same-origin API relays"| API["Klaro backend"]
  Web -->|"User sign-in"| Clerk["Clerk"]
  API -->|"Session verification"| Clerk
  API -->|"Reports, chat history, settings, private evidence"| Supabase["Supabase"]
  API -->|"Chat assistance, drafts, and advisory triage"| Gemini["Gemini"]
  Market["Simulated marketplace"] -.->|"Proposed checkout integration"| API
```

All three apps use Next.js and TypeScript. The frontends use Tailwind CSS and CSS modules. The backend verifies user sessions, applies the service mode, and sends authorized requests to Supabase and Gemini. User sign-in uses Clerk. Moderator and backend operator sessions use separate credentials backed by Supabase.

Payment lookups use a keyed hash of the normalized number. Public and partner results contain approved summaries and masked identifiers. Submitted screenshots are stored in a private bucket. Chat screenshots are sent to Gemini when AI is enabled and remain available in the current tab for previews and drafting. Chat history stores text and masked lookup results.

| Directory | Local entry point | Guide |
| --- | --- | --- |
| `backend/` | `http://localhost:3001/api/health` | [Backend README](backend/README.md) |
| `frontend/klaro/` | `http://localhost:3000` | [Klaro frontend README](frontend/klaro/README.md) |
| `frontend/marketplace/` | `http://localhost:3002` | [Marketplace README](frontend/marketplace/README.md) |

## Run locally

### 1. Clone and install

Use Git, Node.js 22, and npm. From a terminal:

```bash
git clone https://github.com/xelpaxu/Klaro.git
cd Klaro
npm --prefix backend ci
npm --prefix frontend/klaro ci
npm --prefix frontend/marketplace ci
```

### 2. Set up Supabase and Clerk

1. Create a Supabase project and apply the SQL migrations in [timestamp order](backend/README.md#2-apply-the-supabase-migrations).
2. Create a Clerk development instance and enable email sign-in and sign-up with a verification code. Enable Google if you want to test social sign-in.
3. Create an optional [Gemini API key](https://aistudio.google.com/api-keys) to test Kwago assistance and AI triage.

### 3. Configure the apps

Create `backend/.env.local`:

```dotenv
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SECRET_KEY=your_supabase_server_secret
CLERK_SECRET_KEY=your_clerk_development_secret
KLARO_WEB_ORIGIN=http://localhost:3000
PAYMENT_LOOKUP_HMAC_SECRET=your_random_payment_lookup_secret
# GEMINI_API_KEY=your_gemini_api_key
# KLARO_PARTNER_API_KEY=your_separate_random_partner_key
```

Generate a lookup secret with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. If enabling the partner API, run the command again for a separate key. Keep the lookup secret consistent when generating demo fixtures or redeploying against the same database.

Create `frontend/klaro/.env.local`:

```dotenv
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_development_publishable_key
CLERK_SECRET_KEY=your_clerk_development_secret
KLARO_API_URL=http://localhost:3001
KLARO_WEB_ORIGIN=http://localhost:3000
NEXT_PUBLIC_MARKETPLACE_URL=http://localhost:3002
```

Use keys from the same Clerk instance across both apps. Keep the secret keys in your local environment files or hosting provider. The current marketplace mockup needs no environment variables.

### 4. Start the apps

Run each line in a separate terminal from the repository root:

```bash
npm --prefix backend run dev
npm --prefix frontend/klaro run dev
npm --prefix frontend/marketplace run dev
```

On Windows PowerShell, use `npm.cmd` if the shell blocks `npm.ps1`.

### 5. Try the demo

1. Open [backend health](http://localhost:3001/api/health). It should return `{"status":"ok","service":"klaro-backend"}`.
2. Load the [synthetic data](backend/README.md#4-load-demo-data-and-create-a-moderator) to test an approved match. Open the [Klaro app](http://localhost:3000), sign in, and type `check 09000000001` in Kwago Chat. Use `09000000002` to see how a pending report is handled.
3. With Gemini enabled, paste a synthetic screenshot into chat and ask Kwago to draft a report. Review the fields, attach evidence if needed, and submit. You can also file manually through **My Reports**.
4. Sign in as a moderator at [the moderation page](http://localhost:3000/moderation/sign-in). Review the case and record a decision. To see which operations stay available when AI is off, open [backend service controls](http://localhost:3001/admin).
5. Open the [marketplace mockup](http://localhost:3002) and proceed to checkout. The [partner API example](backend/README.md#payment-lookup-api) demonstrates the working lookup separately.

## Deployment

Import this repository as separate Next.js projects on Vercel. Set each project's root directory to `backend`, `frontend/klaro`, or `frontend/marketplace`. Apply pending Supabase migrations before deploying the backend. Configure the frontend's `KLARO_API_URL` with the deployed backend origin, and set `KLARO_WEB_ORIGIN` to the exact public Klaro frontend origin in both projects. See the [backend](backend/README.md#deploy-on-vercel) and [frontend](frontend/klaro/README.md#deploy-on-vercel) deployment guides.

Run `npm run lint` or `npm run build` from the app directory you changed. Project requirements and planned extensions are in [docs/PROJECT.md](docs/PROJECT.md).
