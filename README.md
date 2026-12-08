# Klaro

Monorepo for the Klaro platform, consisting of the backend API service, the Klaro web app (landing page + Kwago Chat), and a simulated partner marketplace.

## Project Structure

```text
klaro/
├── backend/                 # Next.js App Router API service (port 3001)
└── frontend/
    ├── klaro/               # Klaro landing page & Kwago Chat (port 3000)
    └── marketplace/         # Simulated partner marketplace (port 3002)
```

## Apps

- **`backend/`** (port `3001`): Next.js App Router API service. Exposes `GET /api/health`.
- **`frontend/klaro/`** (port `3000`): Next.js App Router + Tailwind CSS frontend for the Klaro landing page (`/`) and Kwago Chat (`/chat`).
- **`frontend/marketplace/`** (port `3002`): Separate Next.js App Router + Tailwind CSS frontend for the simulated partner marketplace (`/`) and demo checkout (`/checkout`).

## Install & Run (Windows PowerShell)

Install dependencies for each app:

```powershell
cd C:\PROJECTS\klaro\backend; npm install
cd C:\PROJECTS\klaro\frontend\klaro; npm install
cd C:\PROJECTS\klaro\frontend\marketplace; npm install
```

Run all three apps in separate PowerShell terminals:

**Terminal 1 — Backend (port 3001):**
```powershell
cd C:\PROJECTS\klaro\backend
npm run dev
```

**Terminal 2 — Klaro Frontend (port 3000):**
```powershell
cd C:\PROJECTS\klaro\frontend\klaro
npm run dev
```

**Terminal 3 — Marketplace Frontend (port 3002):**
```powershell
cd C:\PROJECTS\klaro\frontend\marketplace
npm run dev
```
