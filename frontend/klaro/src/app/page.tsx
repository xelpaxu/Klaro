import Link from "next/link";

export default function KlaroLandingPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-6 py-16 text-slate-900">
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-bold tracking-tight">Klaro</h1>
        <p className="mt-3 text-slate-600">
          Welcome to Klaro. Verify transactions and get help through Kwago Chat.
        </p>
        <div className="mt-6">
          <Link
            href="/chat"
            className="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
          >
            Open Kwago Chat
          </Link>
        </div>
      </div>
    </main>
  );
}
