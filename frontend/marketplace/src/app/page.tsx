import Link from "next/link";

export default function MarketplaceHomePage() {
  return (
    <main className="min-h-screen bg-slate-50 px-6 py-12 text-slate-900">
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-medium uppercase tracking-wide text-slate-500">
          Partner Marketplace
        </p>
        <h1 className="mt-2 text-2xl font-bold">Sample Product Listing</h1>
        <div className="mt-6 rounded-lg border border-slate-200 p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">
                Wireless Noise-Canceling Headphones
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Sold by Demo Audio Store · Verified Partner Listing
              </p>
            </div>
            <span className="text-lg font-semibold">PHP 4,999.00</span>
          </div>
          <div className="mt-6">
            <Link
              href="/checkout"
              className="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Proceed to Checkout
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
