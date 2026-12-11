import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Data deletion | Klaro",
  description: "How to request deletion of your Klaro account and data, including data associated with Facebook Login.",
};

export default function DataDeletionPage() {
  return (
    <>
      <h1>Data deletion</h1>
      <p>You can request deletion of your Klaro account and associated data, including information associated with Facebook Login or Google sign-in, chat history, submitted reports, and report attachments.</p>

      <ol className="list-decimal space-y-3 pl-6">
        <li>Email <a href="mailto:axeljohn.nuqui@wvsu.edu.ph?subject=Klaro%20data%20deletion%20request">axeljohn.nuqui@wvsu.edu.ph</a> with the subject <strong>Klaro data deletion request</strong>.</li>
        <li>Include the email address linked to your Klaro account and the sign-in method you used. Say whether you want your entire account deleted or only specific data. Keep passwords and verification codes private.</li>
        <li>If the team needs to verify your request, it will reply by email. The team will confirm the outcome by email and explain any data it needs to retain.</li>
      </ol>

      <section>
        <h2>Remove Klaro from Facebook</h2>
        <p>You can also remove Klaro under <strong>Apps and Websites</strong> in your Facebook settings to revoke access. To request deletion of information already held by Klaro, send the email above.</p>
      </section>
    </>
  );
}
