import Skeleton from "@/components/skeleton";
import styles from "./chat.module.css";

function HistoryRows() {
  return ["76%", "63%", "86%", "58%"].map((width) => <Skeleton key={width} width={width} />);
}

export function ChatHistorySkeleton() {
  return (
    <div className={styles.skeletonStack} role="status">
      <span className="sr-only">Loading chats</span>
      <HistoryRows />
    </div>
  );
}

export function ChatThreadSkeleton() {
  return (
    <div className={styles.skeletonThread} role="status">
      <span className="sr-only">Loading messages</span>
      <Skeleton className={styles.skeletonUser} width="45%" height="2.7rem" />
      <Skeleton width="75%" />
      <Skeleton width="64%" />
      <Skeleton width="39%" />
    </div>
  );
}

export default function ChatSkeleton() {
  return (
    <div className={`klaro-surface ${styles.workspace} ${styles.skeletonWorkspace}`} role="status">
      <span className="sr-only">Loading Kwago Chat</span>
      <div className={`${styles.sidebar} ${styles.skeletonSidebar}`} aria-hidden="true">
        <div className={styles.skeletonBar}>
          <Skeleton width="5.5rem" height="1.25rem" />
          <Skeleton width="1.35rem" height="1.35rem" />
        </div>
        <Skeleton className={styles.skeletonNewChat} height="2.75rem" />
        <div className={styles.skeletonStack}>
          <HistoryRows />
        </div>
      </div>
      <main className={styles.main} aria-hidden="true">
        <div className={styles.header}><Skeleton width="7rem" height="2.75rem" /><Skeleton width="28%" /></div>
        <div className={styles.threadContent}>
          <div className={`${styles.welcome} ${styles.skeletonWelcome}`}>
            <Skeleton width="min(22rem, 65vw)" height="2.5rem" />
            <Skeleton width="15rem" />
          </div>
        </div>
        <div className={`${styles.composer} ${styles.skeletonComposer}`}>
          <Skeleton width="55%" height=".85rem" />
          <div className={styles.skeletonBar}>
            <Skeleton width="1.35rem" height="1.35rem" />
            <Skeleton width="2rem" height="2rem" />
          </div>
        </div>
      </main>
    </div>
  );
}
