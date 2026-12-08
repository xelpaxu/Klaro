import Link from "next/link";

export default function CheckoutPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-6 py-12 text-slate-900">
      <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
          Demo checkout
        </span>
        <h1 className="mt-3 text-2xl font-bold">Order Summary</h1>
        <dl className="mt-6 space-y-3 border-t border-slate-200 pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-slate-600">Item</dt>
            <dd className="font-medium">Wireless Noise-Canceling Headphones</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-600">Amount</dt>
            <dd className="font-medium">PHP 4,999.00</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-600">Payment Method</dt>
            <dd className="font-medium">GCash (Synthetic: 0917-000-0123)</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-600">Reference ID</dt>
            <dd className="font-mono text-xs">DEMO-TXN-2026-0001</dd>
          </div>
        </dl>
        <div className="mt-6">
          <Link
            href="/"
            className="text-sm font-medium text-slate-700 underline hover:text-slate-900"
          >
            Back to product listing
          </Link>
        </div>
      </div>
    </main>
  );
}
