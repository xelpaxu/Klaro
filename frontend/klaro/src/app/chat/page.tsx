import Link from "next/link";

export default function KwagoChatPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-6 py-16 text-slate-900">
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold tracking-tight">Kwago Chat</h1>
        <p className="mt-3 text-slate-600">
          Chat placeholder. Messaging, uploads, reporting, and AI integration
          will be added in a later phase.
        </p>
        <div className="mt-6">
          <Link
            href="/"
            className="text-sm font-medium text-slate-700 underline hover:text-slate-900"
          >
            Back to Klaro landing page
          </Link>
        </div>
      </div>
    </main>
  );
}
