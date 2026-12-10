"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import KwagoComposer from "@/features/chat/kwago-composer";
import { writeDraft } from "@/features/chat/kwago-draft";
import KwagoMascot from "./kwago-mascot";
import styles from "./landing.module.css";

export default function HeroComposer() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [files, setFiles] = useState<File[]>([]);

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
