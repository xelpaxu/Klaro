"use client";

import { useEffect } from "react";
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
  useEffect(() => {
    if (animate) follow();
  }, [animate, follow]);

  return (
    <div className={styles.assistantMessage}>
      <span className="sr-only">Kwago: </span>
      <ReplyMarkdown body={body} />
    </div>
  );
}
