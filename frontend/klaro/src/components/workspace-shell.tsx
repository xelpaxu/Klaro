import Link from "next/link";
import type { ReactNode } from "react";
import KlaroBrand from "@/components/klaro-brand";
import SectionMotion from "@/components/section-motion";
import ThemeToggle from "@/components/theme-toggle";

export default function WorkspaceShell({ children }: { children: ReactNode }) {
  return (
    <SectionMotion className="klaro-surface klaro-workspace">
      <header className="workspace-header">
        <KlaroBrand />
        <nav aria-label="Klaro tools">
          <Link href="/chat">Kwago Chat</Link>
          <Link href="/quick-check">Quick Check</Link>
          <Link href="/my-reports">My Reports</Link>
          <Link href="/sign-in">Log in</Link>
        </nav>
        <ThemeToggle />
      </header>
      <main className="workspace-main">{children}</main>
    </SectionMotion>
  );
}
