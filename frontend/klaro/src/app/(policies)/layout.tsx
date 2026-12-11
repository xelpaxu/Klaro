import Link from "next/link";
import type { ReactNode } from "react";
import KlaroBrand from "@/components/klaro-brand";

export default function PoliciesLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-10 sm:py-16">
      <header className="mb-10"><KlaroBrand /></header>
      <main className="space-y-6 leading-relaxed [&_a]:underline [&_a]:underline-offset-4 [&_h1]:text-4xl [&_h1]:font-semibold [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold">
        {children}
      </main>
      <nav aria-label="Privacy and data deletion" className="mt-10 flex flex-wrap gap-5 border-t border-current/20 pt-5 text-sm underline underline-offset-4">
        <Link href="/privacy">Privacy policy</Link>
        <Link href="/data-deletion">Data deletion</Link>
      </nav>
    </div>
  );
}
