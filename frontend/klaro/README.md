This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

Quick Check calls the Klaro backend through a same-origin route. Start the backend on port 3001 for local development. To use a different backend, set the server-side `KLARO_API_URL` in this app's environment to the backend origin.

### Sign-in and My Reports

Enable Google in your Clerk application's social connections settings. Under User & authentication → Email, enable email sign-up and sign-in using a verification code. Leave phone sign-in and the phone requirement disabled. Users can add an optional contact number after signing in.

Set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` in this app's `.env.local`. Follow the [backend report setup](../../backend/README.md#report-submission) before testing submission.

### Where to work

| Area | Location |
| --- | --- |
| Landing page layout and section order | `src/app/page.tsx` |
| Landing page sections, styles, and mascot | `src/features/landing/` |
| Team heading, names, and portraits | `src/features/landing/team-content.ts` |
| Shared UI | `src/components/` |
| Kwago Chat | `src/app/chat/` and `src/features/chat/` |
| Moderator dashboard | `src/app/moderation/`. Open `/moderation` using a configured moderator account. |
| Quick Check, My Reports, and sign-in | `src/app/quick-check/`, `src/app/my-reports/`, and `src/app/sign-in/` |
| API routes and static assets | `src/app/api/` and `public/` |

To add individual portraits, put the images in `public/` and set each member's `photo` in `team-content.ts` to its URL path, such as `"/nicole.jpg"`. A card displays the member's initials while its `photo` is `null`.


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

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `src/app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
