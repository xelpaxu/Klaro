"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Markdown from "react-markdown";
import styles from "./chat.module.css";

const allowedElements = ["p", "strong", "em", "ul", "ol", "li", "br", "blockquote", "code"];

function ReplyMarkdown({ body }: { body: string }) {
  return <Markdown skipHtml unwrapDisallowed allowedElements={allowedElements}>{body}</Markdown>;
}

export default function KwagoReply({ body, intro = "", finding, animate, follow }: {
  body: string;
  intro?: string;
  finding?: ReactNode;
  animate: boolean;
  follow: () => void;
}) {
  const introWords = useMemo(() => intro.match(/\S+\s*/g) ?? [], [intro]);
  const bodyWords = useMemo(() => body.match(/\S+\s*/g) ?? [], [body]);
  const total = introWords.length + bodyWords.length;
  const [visibleWords, setVisibleWords] = useState(0);
  const count = animate ? visibleWords : total;
  const introDone = count >= introWords.length;
  const visibleBody = bodyWords.slice(0, Math.max(0, count - introWords.length)).join("");

  useEffect(() => {
    if (!animate || !total) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = 0;
    const timer = window.setInterval(() => {
      visible = motion.matches ? total : visible + 1;
      setVisibleWords(visible);
      if (visible >= total) window.clearInterval(timer);
    }, 35);
    return () => window.clearInterval(timer);
  }, [animate, total]);

  useEffect(() => {
    if (animate) follow();
  }, [animate, count, follow]);

  return (
    <div className={styles.assistantMessage}>
      <span className="sr-only">Kwago: </span>
      {intro && <p>{introWords.slice(0, count).join("")}</p>}
      {introDone && finding}
      {visibleBody && <ReplyMarkdown body={visibleBody} />}
    </div>
  );
}
