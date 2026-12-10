import type { CSSProperties } from "react";
import styles from "./skeleton.module.css";

export default function Skeleton({ width, height = "1rem", className }: {
  width?: string;
  height?: string;
  className?: string;
}) {
  return <span aria-hidden="true" className={className ? `${styles.skeleton} ${className}` : styles.skeleton}
    style={{ width, height } satisfies CSSProperties} />;
}
