# Klaro frontends

The frontends are separate Next.js projects with separate npm lockfiles. See the [root README](../README.md) for the project overview and full setup.

| App | Local URL | What it contains |
| --- | --- | --- |
| [Klaro web app](klaro/README.md) | `http://localhost:3000` | Landing page, Clerk sign-in, Kwago Chat, Quick Check, reporting, and moderation |
| [Marketplace simulation](marketplace/README.md) | `http://localhost:3002` | Sample listing and mock checkout for a proposed partner integration |

## Run locally

From the repository root, install both frontends:

```bash
npm --prefix frontend/klaro ci
npm --prefix frontend/marketplace ci
```

Copy the settings from the [Klaro frontend guide](klaro/README.md#configure-the-environment) into `frontend/klaro/.env.local`. Start the [backend](../backend/README.md#3-start-the-backend) for live Klaro features. The marketplace mockup can run on its own.

Start each frontend in a separate terminal:

```bash
npm --prefix frontend/klaro run dev
npm --prefix frontend/marketplace run dev
```

For Vercel, create one Next.js project per frontend and select `frontend/klaro` or `frontend/marketplace` as its root directory.
