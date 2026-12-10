"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import KwagoComposer from "@/features/chat/kwago-composer";
import { writeDraft } from "@/features/chat/kwago-draft";
import KwagoMascot from "./kwago-mascot";
import styles from "./landing.module.css";

export default function HeroComposer() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [files, setFiles] = useState<File[]>([]);

  useEffect(() => {
    function openModeratorSignIn(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.shiftKey || event.metaKey
        || !event.ctrlKey || !event.altKey
        || (event.code !== "KeyA" && event.key.toLowerCase() !== "a")) return;
      event.preventDefault();
      router.push("/moderation/sign-in");
    }

    window.addEventListener("keydown", openModeratorSignIn, { capture: true });
    return () => window.removeEventListener("keydown", openModeratorSignIn, { capture: true });
  }, [router]);

  return (
    <div className={styles.composerScene} data-intro>
      <KwagoMascot />
      <KwagoComposer
        value={value}
        files={files}
        onChange={setValue}
        onAddFiles={(selected) => setFiles((items) => [...items, ...selected])}
        onRemove={(index) => setFiles((items) => items.filter((_, i) => i !== index))}
        onSend={() => {
          writeDraft(value, files);
          router.push("/chat");
        }}
        allowAttachmentOnly
      />
      <a className={styles.sampleLink} href="#see-klaro-in-action">
        Try a sample <span aria-hidden="true">↓</span>
      </a>
    </div>
  );
}
