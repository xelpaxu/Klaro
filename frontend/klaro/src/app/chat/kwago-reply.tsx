"use client";

import { useEffect, useState } from "react";
import Markdown from "react-markdown";
import styles from "./chat.module.css";

const allowedElements = ["p", "strong", "em", "ul", "ol", "li", "br", "blockquote", "code"];

function ReplyMarkdown({ body }: { body: string }) {
  return <Markdown skipHtml unwrapDisallowed allowedElements={allowedElements}>{body}</Markdown>;
}

export default function KwagoReply({ body, animate, follow }: {
  body: string;
  animate: boolean;
  follow: () => void;
}) {
  const [visible, setVisible] = useState(0);

  useEffect(() => {
    if (!animate) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const words = Array.from(body.matchAll(/\S+\s*/g), (match) => match.index + match[0].length);
    const duration = Math.min(1150, Math.max(280, words.length * 24));
    let frame = 0;
    let started: number | undefined;

    function reveal(now: number) {
      started ??= now;
      const ratio = (now - started) / duration;
      if (motion.matches || ratio >= 1 || words.length < 2) {
        setVisible(body.length);
        return;
      }
      setVisible(words[Math.min(Math.floor(ratio * words.length), words.length - 1)]);
      frame = requestAnimationFrame(reveal);
    }

    frame = requestAnimationFrame(reveal);
    return () => cancelAnimationFrame(frame);
  }, [animate, body]);

  useEffect(() => {
    if (animate) follow();
  }, [animate, follow, visible]);

  return (
    <div className={styles.assistantMessage}>
      <span className="sr-only">Kwago: </span>
      {animate ? (
        <>
          <div className="sr-only"><ReplyMarkdown body={body} /></div>
          <div aria-hidden="true"><ReplyMarkdown body={body.slice(0, visible)} /></div>
        </>
      ) : <ReplyMarkdown body={body} />}
    </div>
  );
}
