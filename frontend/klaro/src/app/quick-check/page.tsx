import type { Metadata } from "next";
import QuickCheck from "@/app/quick-check/quick-check";
import WorkspaceShell from "@/components/workspace-shell";

export const metadata: Metadata = { title: "Payment Quick Check | Klaro" };

export default function QuickCheckPage() {
  return (
    <WorkspaceShell>
      <div className="workspace-grid">
        <div data-intro>
          <h1>Quick Check</h1>
          <p>Look up a payment recipient’s Philippine mobile number in reviewed community scam reports. A payment request stays unverified if no report matches.</p>
        </div>
        <div className="klaro-panel" data-intro><QuickCheck /></div>
      </div>
    </WorkspaceShell>
  );
}
