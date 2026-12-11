import type { Metadata } from "next";
import KlaroBrand from "@/components/klaro-brand";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { readModeratorToken } from "@/features/moderation/session";
import ModerationQueue from "./moderation-queue";
import ModerationSkeleton from "./moderation-skeleton";
import { ModeratorSignOut } from "./moderator-auth-form";
import styles from "./moderation.module.css";

export const metadata: Metadata = { title: "Report moderation | Klaro" };

export default function ModerationPage() {
  return (
    <div className={styles.workspace}>
      <Suspense fallback={<ModerationSkeleton />}>
        <ModeratorWorkspace />
      </Suspense>
    </div>
  );
}

async function ModeratorWorkspace() {
  if (!await readModeratorToken()) redirect("/moderation/sign-in");

  return (
    <>
      <header className={styles.topbar}>
        <div className={styles.identity}><KlaroBrand /><span>Moderation</span></div>
        <nav aria-label="Workspace navigation" className={styles.topActions}>
          <ModeratorSignOut />
        </nav>
      </header>
      <main><ModerationQueue /></main>
    </>
  );
}
