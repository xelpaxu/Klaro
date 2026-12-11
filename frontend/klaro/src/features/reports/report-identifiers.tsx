export default function ReportIdentifiers() {
  return (
    <details className="space-y-3">
      <summary className="cursor-pointer font-medium">Add reported account or website</summary>
      <label className="block">Email address
        <input className="klaro-field block w-full" type="email" name="scamEmail" maxLength={320} />
      </label>
      <label className="block">Username on the reported platform
        <input className="klaro-field block w-full" name="scamUsername" maxLength={64} placeholder="@username" />
      </label>
      <label className="block">Website or link
        <input className="klaro-field block w-full" name="scamWebsite" maxLength={320} placeholder="example.com" />
      </label>
    </details>
  );
}
