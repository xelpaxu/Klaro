import Skeleton from "@/components/skeleton";
import styles from "./moderation.module.css";

export function CaseListSkeleton() {
  return (
    <div role="status" className={styles.queueSkeleton}>
      <span className="sr-only">Loading reports</span>
      {["7rem", "11rem", "8rem", "10rem"].map((width) => (
        <div key={width}>
          <div><Skeleton width={width} /><Skeleton width="min(19rem, 82%)" height=".7rem" /></div>
          <Skeleton width="5rem" height=".8rem" />
          <Skeleton width="4.5rem" height=".8rem" />
        </div>
      ))}
    </div>
  );
}

export default function ModerationSkeleton() {
  return (
    <>
      <div className={styles.topbar} aria-hidden="true"><Skeleton width="9rem" height="1.2rem" /></div>
      <div className={styles.board}>
        <div className={styles.skeletonHeading} role="status">
          <span className="sr-only">Checking moderator session</span>
          <Skeleton width="min(16rem, 65vw)" height="2.25rem" />
        </div>
        <div className={styles.skeletonNav} aria-hidden="true">
          <Skeleton width="6rem" height=".8rem" />
          <Skeleton width="8rem" height=".8rem" />
          <Skeleton width="4rem" height=".8rem" />
        </div>
        <CaseListSkeleton />
      </div>
    </>
  );
}
