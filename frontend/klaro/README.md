# Klaro web app

Klaro's user-facing app handles sign-in, screenshot-assisted chat, payment checks, report submission, and moderation. It calls the [Klaro backend](../../backend/README.md) through same-origin API routes.

## Configure the environment

Create `frontend/klaro/.env.local`:

```dotenv
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_development_publishable_key
CLERK_SECRET_KEY=your_clerk_development_secret
KLARO_API_URL=http://localhost:3001
KLARO_WEB_ORIGIN=http://localhost:3000
NEXT_PUBLIC_MARKETPLACE_URL=http://localhost:3002
```

Use a matching key pair from the same Clerk instance trusted by the backend. Enable email verification codes for sign-up and sign-in in Clerk. Configure Google in Clerk if you want to offer it. `NEXT_PUBLIC_MARKETPLACE_URL` is the origin of the optional marketplace app. The demo link defaults to the local marketplace on port `3002`.

## Run locally

From this directory:

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Start the backend on port `3001` for chat, payment checks, and reporting. If you're using a different frontend address, set `KLARO_WEB_ORIGIN` to that exact origin on both apps.

## Pages and flows

| Path | Purpose |
| --- | --- |
| `/` | Landing page and chat composer |
| `/sign-in` | Clerk email-code or configured social sign-in |
| `/chat` | Kwago conversations, screenshot previews, checked payment results, and in-chat report drafts |
| `/quick-check` | Check a GCash number directly |
| `/my-reports` | File a report manually and track submissions |
| `/moderation/sign-in` | Separate sign-in for moderator accounts provisioned in Supabase |
| `/moderation` | Review queues, case evidence, and recorded decisions |
| `/marketplace-demo` | Redirect to the configured marketplace checkout |

On the landing page, **Ctrl+Alt+A** opens moderator sign-in. Use the [backend account setup](../../backend/README.md#4-load-demo-data-and-create-a-moderator) to provision a moderator.

In Kwago Chat, paste or attach up to three PNG, JPEG, or WebP screenshots totaling 3 MB. Click a sent preview to enlarge it. Screenshot originals stay available for previews and draft evidence during the current tab session. Type a recipient number to confirm it for a payment lookup.

## Deploy on Vercel

1. Use `frontend/klaro` as the Vercel project's root directory and choose the Next.js preset.
2. Set `KLARO_API_URL` to your deployed backend origin. Set `KLARO_WEB_ORIGIN` to the exact public Klaro frontend origin, with no trailing slash, on both projects.
3. Add the frontend's two Clerk keys to the correct Vercel environment. Production uses a matching production pair. This app supports Clerk's `/__clerk` proxy on the deployed `vercel.app` origin.
4. Set `NEXT_PUBLIC_MARKETPLACE_URL` if you deployed the separate marketplace, then deploy or redeploy the frontend.
5. Test `/sign-in` in a fresh browser session, open `/chat`, and run a lookup against a synthetic fixture. If Clerk's scripts load but its API returns a development-browser error, verify that the frontend deploy uses both keys from the same production instance.

Run `npm run lint` or `npm run build` from this directory.
