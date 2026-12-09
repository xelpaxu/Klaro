"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import ComposerMedia from "@/features/landing/composer-media";
import DraftAttachments from "@/features/chat/draft-attachments";
import { maxDraftLength, writeDraft } from "@/features/chat/kwago-draft";
import KwagoMascot from "@/features/landing/kwago-mascot";
import styles from "./landing.module.css";

const samples = [
  "A seller asked me to pay a deposit before we meet.",
  "Is this job offer that asks for a registration fee suspicious?",
  "My friend is asking for money from a new number.",
];

export default function HeroComposer() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const [sample, setSample] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [mediaBusy, setMediaBusy] = useState(false);
  const idle = !focused && !value && !files.length && !mediaBusy;
  const canSend = !mediaBusy && Boolean(value.trim() || files.length);

  useEffect(() => {
    if (!idle) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;
    let index = 0;
    let length = 0;
    let erasing = false;

    function tick() {
      const message = samples[index];
      length += erasing ? -1 : 1;
      setSample(message.slice(0, length));
      let delay = erasing ? 20 : message[length - 1] === " " ? 53 : 29;
      if (length === message.length) {
        erasing = true;
        delay = 2000;
      } else if (length === 0) {
        index = (index + 1) % samples.length;
        erasing = false;
        delay = 550;
      }
      timer = window.setTimeout(tick, delay);
    }

    function restart() {
      window.clearTimeout(timer);
      length = 0;
      erasing = false;
      setSample(motion.matches ? samples[0] : "");
      if (!motion.matches) timer = window.setTimeout(tick, 720);
    }

    timer = window.setTimeout(restart, 0);
    motion.addEventListener("change", restart);
    return () => {
      window.clearTimeout(timer);
      motion.removeEventListener("change", restart);
    };
  }, [idle]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSend) return;
    writeDraft(value, files);
    router.push("/chat");
  }

  return (
    <div className={styles.composerScene} data-intro>
      <KwagoMascot />
      <form className={styles.heroComposer} onSubmit={submit}>
        <label className="sr-only" htmlFor="kwago-entrance">Ask Kwago</label>
        <div className={styles.composerInput}>
          {idle && (
            <span className={styles.animatedSample} aria-hidden="true">
              {sample}<span className={styles.sampleCaret} />
            </span>
          )}
          <textarea
            id="kwago-entrance"
            value={value}
            maxLength={maxDraftLength}
            onChange={(event) => setValue(event.target.value)}
            onFocus={() => {
              setFocused(true);
              setSample("");
            }}
            onBlur={() => setFocused(false)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
        </div>
        <DraftAttachments files={files} onRemove={(index) => setFiles((items) => items.filter((_, i) => i !== index))} />
        <div className={styles.composerActions}>
          <ComposerMedia onFiles={(selected) => setFiles((items) => [...items, ...selected])} onBusyChange={setMediaBusy} />
          <button type="submit" className={styles.sendButton} disabled={!canSend}>Send to Kwago <span aria-hidden="true">→</span></button>
        </div>
      </form>
      <a className={styles.sampleLink} href="#see-klaro-in-action">
        Try a sample <span aria-hidden="true">↓</span>
      </a>
    </div>
  );
}
