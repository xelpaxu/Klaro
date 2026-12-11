import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy policy | Klaro",
  description: "How Klaro handles sign-in information, scam checks, chats, and reports.",
};

export default function PrivacyPage() {
  return (
    <>
      <h1>Privacy policy</h1>
      <p>Klaro helps people evaluate suspicious messages and payment requests. This policy describes the information Klaro uses to provide those tools.</p>

      <section>
        <h2>Account and sign-in</h2>
        <p>Clerk manages sign-in and account sessions for Klaro. If you sign in with Facebook or Google, the provider shares account information with Clerk based on the permissions you grant. This can include your provider account identifier, name, profile image, and email address. Klaro uses your Clerk account identifier to associate your chats and reports with your account.</p>
      </section>

      <section>
        <h2>Chats, checks, and reports</h2>
        <p>Klaro processes the messages, screenshots, recipient details, and incident information you submit to answer questions, check recipients against reviewed reports, and help moderators evaluate reports. Chat history includes text and masked lookup results. Report attachments are stored privately for review. Approved summaries and masked identifiers can appear in check results.</p>
      </section>

      <section>
        <h2>Service providers</h2>
        <p>Klaro uses Clerk for authentication and Supabase for records and private report evidence. When AI features are enabled, relevant submissions can be sent to Google Gemini to generate chat responses, draft reports, or assist with report review.</p>
      </section>

      <section>
        <h2>Privacy questions and deletion</h2>
        <p>Email <a href="mailto:axeljohn.nuqui@wvsu.edu.ph">axeljohn.nuqui@wvsu.edu.ph</a> with privacy questions, or follow the <Link href="/data-deletion">data deletion instructions</Link> to request deletion of your account and associated data.</p>
      </section>
    </>
  );
}
