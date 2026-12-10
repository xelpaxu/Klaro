"use client";

import { useEffect, useId, useState, type Ref } from "react";
import ComposerMedia from "./composer-media";
import DraftAttachments from "./draft-attachments";
import { maxDraftLength } from "./kwago-draft";
import { imageSelectionError, isChatImage } from "./chat-images";
import styles from "./kwago-composer.module.css";

const samples = [
  "A seller asked me to pay a deposit before we meet.",
  "Is this job offer that asks for a registration fee suspicious?",
  "My friend is asking for money from a new number.",
];

export default function KwagoComposer({
  value,
  files,
  onChange,
  onAddFiles,
  onRemove,
  onSend,
  playback = false,
  allowAttachmentOnly = false,
  animateExamples = true,
  sending = false,
  compact = false,
  inputRef,
}: {
  value: string;
  files: readonly File[];
  onChange: (value: string) => void;
  onAddFiles: (files: File[]) => void;
  onRemove: (index: number) => void;
  onSend: () => void;
  playback?: boolean;
  allowAttachmentOnly?: boolean;
  animateExamples?: boolean;
  sending?: boolean;
  compact?: boolean;
  inputRef?: Ref<HTMLTextAreaElement>;
}) {
  const inputId = useId();
  const [focused, setFocused] = useState(false);
  const [sample, setSample] = useState("");
  const [mediaBusy, setMediaBusy] = useState(false);
  const [attachmentError, setAttachmentError] = useState("");
  const idle = animateExamples && !focused && !value && !files.length && !mediaBusy;
  const canSend = !sending && !mediaBusy && Boolean(value.trim() || (allowAttachmentOnly && files.some(isChatImage)));

  function addFiles(incoming: File[]) {
    if (!incoming.length) return;
    const error = imageSelectionError([...files, ...incoming]);
    setAttachmentError(error);
    if (!error) onAddFiles(incoming);
  }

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

  return (
    <form
      className={styles.composer}
      data-compact={compact || undefined}
      onSubmit={(event) => {
        event.preventDefault();
        if (canSend) onSend();
      }}
    >
      <label className="sr-only" htmlFor={inputId}>Ask Kwago</label>
      <div className={styles.composerInput}>
        {idle && (
          <span className={styles.animatedSample} aria-hidden="true">
            {sample}<span className={styles.sampleCaret} />
          </span>
        )}
        <textarea
          ref={inputRef}
          id={inputId}
          placeholder={animateExamples ? undefined : "Message Kwago"}
          value={value}
          maxLength={maxDraftLength}
          onChange={(event) => onChange(event.target.value)}
          onPaste={(event) => {
            const { files, items } = event.clipboardData;
            const clipboardFiles = files.length ? Array.from(files) :
              Array.from(items, (item) => item.kind === "file" ? item.getAsFile() : null);
            const clipboardImages = clipboardFiles.filter((file): file is File => Boolean(file?.type.startsWith("image/")));
            if (!clipboardImages.length) return;
            if (!event.clipboardData.getData("text/plain")) event.preventDefault();
            addFiles(clipboardImages);
          }}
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
      <DraftAttachments files={files} onRemove={(index) => { setAttachmentError(""); onRemove(index); }} playback={playback} />
      <div className={styles.composerActions}>
        <ComposerMedia onFiles={addFiles} onBusyChange={setMediaBusy} />
        <button type="submit" className={styles.sendButton} disabled={!canSend}>Send to Kwago <span aria-hidden="true">{"\u2192"}</span></button>
      </div>
      {attachmentError && <p role="alert" className={styles.mediaStatus}>{attachmentError}</p>}
    </form>
  );
}
