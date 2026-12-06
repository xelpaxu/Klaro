# Klaro Project Handoff

**Project title** — Klaro: Community-Reported, AI-Powered Scam Checks Across Social Platforms

**Audience** — Klaro teammates and coding agents using Codex, OpenCode, or Antigravity

**Status** — Product and implementation plan. Check the actual repository to determine what has been completed.

## 1. Start here

Klaro helps people assess suspicious buyers, sellers, messages, and payment requests before they send money, release an item, or share personal information. Its key feature is an exact payment-number lookup across moderator-approved community reports, regardless of where the incident happened. Kwago, the owl mascot, is the conversational guide.

The hackathon MVP has **three builds** in one Git repository:

1. **Klaro backend and API** for payment checks, chat, reports, moderation, and the partner API.
2. **Klaro web app** for Quick Check, Kwago Chat, in-chat reporting, My Reports, and moderation.
3. **Simulated partner marketplace** with one listing and one mock GCash checkout calling the real Klaro API.

**Start with project setup and the first API story.** Verify the three app folders, get the backend health route working, then agree on the payment-check API contract and wire both endpoints to one Supabase lookup. Build later phases after their dependencies work.

## 2. Problem and audience

A scammer can return under a new name on another platform while reusing the same payment number. A Facebook Marketplace scam report can therefore help someone assess a later Instagram job offer that asks them to pay the same GCash number. Checking the number before paying gives users a specific piece of evidence they can act on.

In a TransUnion survey conducted in late 2024, 74% of Filipino respondents reported being targeted by fraud in the preceding three months, and 34% reported losing money to fraud between November 2023 and December 2024. [TransUnion, April 29, 2025](https://newsroom.transunion.ph/philippines-suspected-digital-fraud-rate-higher-than-global-level-for-fifth-consecutive-year/)

| Audience | Example |
| --- | --- |
| Online buyer | A seller requests a GCash reservation fee before a meetup. |
| Casual or small online seller | A buyer shows a payment screenshot and pressures the seller to release an item. |
| Everyday Filipino internet user | A job offer asks for a fee, a message impersonates a relative, or a delivery text asks for personal data. |
| Marketplace or MSME | A business adds a Klaro result beside payment instructions in its own app. |

For the MVP, implement exact matching for **Philippine GCash recipient numbers**. Chat can also assess messages without a payment number using the context the user shares.

## 3. Product flows

### Quick Check and Kwago Chat

1. A visitor can run a guest number check from the landing page or open chat for text or screenshot assessment.
2. If the user explicitly asks to check a clear recipient number, run the backend lookup before responding. If several numbers appear or the recipient is unclear, ask the user which number would receive the payment. Never invent a recipient number.
3. Render the masked number, source platform, and approved summary for a match. Show any warning signs from the conversation separately from database findings.
4. If there is no reviewed match, state that the payment request remains unverified. If context is too limited to assess the interaction, say so and ask for the detail that would help most.
5. Support English, Filipino, and Taglish. Keep the response short and give a concrete next step before the user pays, releases an item, or shares information.

| Finding | User-facing copy |
| --- | --- |
| Reviewed report match | This payment number appears in a reviewed scam report. Verify the request before proceeding. |
| No reviewed match | No reviewed report matched this number. The payment request remains unverified. |
| Warning signs in the conversation | The buyer is asking you to release the item before you can confirm payment in your account. |
| Lookup unavailable | Klaro couldn’t complete the check. Try again. |

Use neutral presentation for a no-match result. A match is evidence about a payment detail. The account holder’s identity remains unverified.

### Report and review

- A user can say “I-report mo ito.” Kwago prepares an editable draft with the incident summary, platform, payment number if available, and supporting attachments.
- The user reviews and confirms the draft. Require sign-in for submission. A successful save creates a **Pending review** report and returns a reference number. Retrying the same submission should preserve a single report.
- **My Reports** shows the signed-in user their own submissions and review status.
- A moderator inspects the private evidence and checks whether it links the claimed recipient number to the incident. Moderators can approve, reject, request more information, or pause a disputed warning. Record the decision and reason.
- Only approved and active reports are eligible for public or partner lookups. Keep pending reports and raw screenshots private. Flag duplicate material for review so repeated copies do not appear to be independent evidence.

### Simulated partner marketplace

- Build one fictional listing and one clearly labeled mock GCash checkout with synthetic data.
- Put **Check with Klaro** beside the payment instructions. The marketplace server reads the recipient number from its listing data and calls Klaro’s partner endpoint with a server-side credential.
- Display the result inline at checkout. For no reviewed match, offer **Check the conversation** as a link to Klaro Chat. Avoid including payment details in that link.
- Facebook Marketplace can be the source of an incident reported in the demo. The working integration is with the simulated site. A Facebook Page link is optional for outreach.

## 4. Screens and design direction

| Screen or state | MVP requirements |
| --- | --- |
| Landing and Quick Check | Explain the product and put the payment check first. Include a clear path to Kwago Chat and a synthetic sample if time allows. |
| Sign-in | Clerk sign-in with Google and Facebook. Let guests run Quick Check. |
| Kwago Chat | Text input, screenshots, recipient confirmation, findings, and an editable report draft. |
| My Reports | Reference numbers and statuses for the current user’s reports. |
| Moderator Dashboard | Pending queue, private evidence viewer, review actions, and a reason field. |
| Partner listing and checkout | One listing and one payment screen, with a Klaro result shown at the point of payment. |

Use the supplied Klaro logo and recognizable Kwago owl. Keep the visual style security-focused and approachable, using deep teal, sky blue, warm cream, and amber for evidence highlights. Prioritize legible forms and findings, especially on mobile. If there is time for one animation, have Kwago’s magnifier reveal the same masked number on two sample evidence cards. The match must remain clear through text and highlighting with reduced motion enabled.

Brand assets are in the team’s files. Use the logo as supplied. The promotional poster is a separate deliverable with the hackathon’s 1080 × 1920 px minimum, 9:16 aspect ratio, and `TeamName_Poster.png` naming convention.

## 5. Architecture and stack

| Layer | Decision |
| --- | --- |
| Web interfaces | Next.js App Router, React, TypeScript, Tailwind CSS |
| Backend | Next.js App Router Route Handlers and Zod |
| Data | Supabase Postgres and private Supabase Storage |
| Authentication | Clerk with Google and Facebook sign-in |
| AI | Gemini 3.1 Flash-Lite via the Gemini API for messages, screenshots, and function calling. Vercel AI Gateway is a planned alternate route if configured and tested. |
| Hosting | Separate Vercel projects from the same repository |

~~~text
klaro/
├── backend/                 # Klaro API · port 3001
└── frontend/
    ├── klaro/               # Landing, Quick Check, chat, reports · port 3000
    └── marketplace/         # Simulated listing and checkout · port 3002
~~~

If an existing app already runs directly from `frontend/`, preserve that layout and use a separate folder for the marketplace. Document the actual paths. On Vercel, select the respective app folder as each project’s Root Directory and configure the deployed API URL. Keep the partner key and other secrets server-side.

~~~mermaid
flowchart TD
    web["Klaro web app"]
    partner["Simulated marketplace server"]
    api["Klaro API"]
    lookup["Shared payment lookup"]
    ai["Gemini"]
    db["Supabase"]

    web --> api
    partner --> api
    api --> ai
    api --> lookup
    api --> db
    lookup --> db
~~~

### Data model

| Table | Purpose |
| --- | --- |
| `reports` | Report owner, source platform, incident details, review status, reference number, and sanitized match summary |
| `report_payment_identifiers` | Links reports to the normalized identifier’s keyed digest and masked display value |
| `report_evidence` | Private storage references and attachment metadata |
| `moderation_decisions` | Moderator, decision, reason, and timestamp |

Keep guest and partner responses limited to the public match fields. Use HMAC-SHA-256 with a server-only secret for the indexed exact lookup and keep raw numbers out of lookup records, responses, and logs. Store screenshots privately with access checks and use synthetic evidence for the hackathon demo. Configure guest and partner rate limits in the API.

## 6. API and tool contracts

| Method and route | Purpose | Access |
| --- | --- | --- |
| `GET /api/health` | Check that the backend is running | Public |
| `POST /api/checks/payment` | Quick Check in the Klaro web app | Guest allowed |
| `POST /api/v1/payment-checks` | Exact lookup for the simulated marketplace | Partner bearer key |
| `POST /api/reports` | Save a user-confirmed pending report and return a reference | Signed-in user |
| `PATCH /api/moderation/reports/[id]` | Apply an authorized review decision | Moderator |
| `POST /api/chat` | Assess messages, run lookups, and prepare report drafts | Guest checks allowed. Report submission requires sign-in. |

### Shared payment-check contract

Both payment-check routes accept JSON with one string field, `paymentNumber`. Accept valid Philippine mobile formats such as `09…`, `+639…`, and `639…`, allowing common spaces and hyphens. Validate and normalize the number before computing its digest. Use one server-side `checkPaymentNumber()` function from both endpoints and the chatbot. If multiple approved reports match, return the most recently approved report with a stable tie-breaker.

| HTTP | `status` | Other fields |
| --- | --- | --- |
| 200 | `reviewed_report_match` | `maskedPaymentNumber`, `report.sourcePlatform`, `report.summary` |
| 200 | `no_reviewed_match` | `maskedPaymentNumber` |
| 400 | `invalid_request` | None required |
| 401 | `unauthorized` | None required. Partner credentials are missing or invalid. |
| 429 | `rate_limited` | None required |
| 503 | `check_unavailable` | None required. The lookup could not complete. |

Use `Cache-Control: no-store` for payment checks. Keep transport failures distinct from a completed lookup with no match. A partner check runs without an AI call.

### Kwago function calling

| Tool | Responsibility |
| --- | --- |
| `check_payment_number` | Validate a clear or user-confirmed recipient number, call the shared lookup, and return its structured result. |
| `draft_scam_report` | Generate editable report fields from the conversation and reference any available attachments. |

For a direct check with one clear number, the backend can run the lookup before the model generates its reply. For conversational requests, Gemini can request a declared tool and the backend validates and executes it. Use the tool result as the source of database findings. The **Submit for review** button calls the report endpoint after confirmation, and the UI shows a reference only after a successful save. Model tool calls never approve reports.

## 7. Development order

Use these headings as Taiga story subjects and the milestone underneath each as its verification target.

| Story | Main tasks and checkpoint |
| --- | --- |
| **Set Up the Klaro Backend and Payment Check API** | Inspect the repo, confirm the three app roots and ports, add the health route, agree on API responses, migrate Supabase, seed fixtures, and implement both payment-check endpoints. Both must return the same approved match. |
| **Build the Landing Page and Quick Check** | Build the responsive landing page, number input, result states, and link to chat. Begin against mock responses once the API contract is agreed. |
| **Add Sign-In, Report Submission, and My Reports** | Configure Clerk and private evidence storage, create the submit endpoint, prevent duplicate retries, and show the user’s own status list. |
| **Build the Moderator Dashboard** | Implement the pending queue, private evidence view, role checks, and review actions. Verify that approval makes a report searchable and pausing removes it. |
| **Build Kwago Chat and Payment Lookup** | Connect Gemini and the payment tool. Handle ambiguous recipients, distinct finding types, insufficient context, and lookup failure. |
| **Let Users File a Scam Report in Chat** | Implement the draft tool, editable report card, confirmation, submission, and report reference. |
| **Build the Simulated Marketplace and Integrate Klaro** | Develop one listing and checkout against sample responses, then wire up the partner endpoint using a server-side key. |
| **Deploy and Test the Hackathon Demo** | Deploy three Vercel projects, configure the test accounts and synthetic records, and rehearse the deployed flows. |

## 8. MVP acceptance and demo

- [ ] All three apps start on the documented local ports. The backend returns HTTP 200 from `/api/health`.
- [ ] Both payment-check routes match the same approved synthetic report. Local and international forms of the same number give the same result.
- [ ] Fresh numbers and numbers linked only to pending, rejected, or paused reports produce no reviewed match.
- [ ] Missing or invalid partner keys are rejected. Backend failure displays **Check unavailable**.
- [ ] A user can submit a confirmed draft once, see the reference, and track the review status in My Reports.
- [ ] A regular user cannot approve reports or access another user’s evidence.
- [ ] A moderator can approve a report, and it becomes searchable from chat and checkout.
- [ ] A fresh number with suspicious surrounding messages receives a contextual warning while the database result stays **No reviewed match**.

**Demo sequence** — A user checks a suspicious offer, then submits a synthetic report through Kwago Chat. A second user checks the same number at the simulated checkout and sees no reviewed match while the report is pending. A moderator approves it. The second user checks again and now sees the warning inside checkout, even though the seller name is different. Follow with a fresh number where Kwago explains a warning sign from the conversation.

**MVP boundaries** — Telegram was dropped from the build. Messenger bots, direct Facebook Marketplace integration, automatic approval, additional payment identifier types, actual payments, and a full partner dashboard are outside the current MVP.

## 9. Copy-ready instruction for a coding agent

> Read this document and any repository instructions. Inspect the working tree, app directories, package manifests, and lockfiles before editing. Report what already exists and use the repository’s current framework conventions and package manager. Work on the requested Taiga story and preserve existing work. For the first story, complete the backend setup and health route, then implement the shared Supabase lookup and both payment-check endpoints with synthetic seed data. Verify the available lint, type checks, and relevant routes. Record the exact commands and results, and identify checks that need unconfigured services or credentials. Keep actual secrets out of files and logs. Deploy only if the user asks for deployment.
