"use client";

import { useEffect, useRef, useState } from "react";
import { chatImageTypes } from "./chat-images";
import styles from "./kwago-composer.module.css";

export default function ComposerMedia({
  onFiles,
  onBusyChange,
}: {
  onFiles: (files: File[]) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef(0);
  const disposed = useRef(false);
  const [status, setStatus] = useState<"idle" | "requesting" | "recording" | "stopping">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    disposed.current = false;
    return () => {
      disposed.current = true;
      window.clearTimeout(timer.current);
      const current = recorder.current;
      recorder.current = null;
      if (current?.state === "recording") current.stop();
      current?.stream.getTracks().forEach((track) => track.stop());
    };
  }, []);

  async function toggleRecording() {
    if (recorder.current?.state === "recording") {
      setStatus("stopping");
      recorder.current.stop();
      return;
    }
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError("Voice recording is unavailable in this browser.");
      return;
    }
    setStatus("requesting");
    onBusyChange(true);
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (disposed.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const current = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.current = current;

      function finish() {
        window.clearTimeout(timer.current);
        current.stream.getTracks().forEach((track) => track.stop());
        if (recorder.current !== current || disposed.current) return false;
        recorder.current = null;
        setStatus("idle");
        onBusyChange(false);
        return true;
      }

      current.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      current.onstop = () => {
        if (!finish()) return;
        if (!chunks.length) {
          setError("The recording was empty. Try recording again.");
          return;
        }
        const type = current.mimeType || chunks[0].type;
        const extension = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
        onFiles([new File(chunks, `voice-note.${extension}`, { type })]);
      };
      current.onerror = () => {
        if (finish()) setError("Recording stopped unexpectedly. Try again.");
      };
      current.start();
      setStatus("recording");
      timer.current = window.setTimeout(() => {
        if (current.state === "recording") {
          setStatus("stopping");
          current.stop();
        }
      }, 60_000);
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      recorder.current = null;
      if (!disposed.current) {
        setStatus("idle");
        setError("Couldn’t start recording. Check your microphone access and try again.");
        onBusyChange(false);
      }
    }
  }

  return (
    <div className={styles.mediaControls}>
      <input ref={picker} type="file" accept={chatImageTypes.join(",")} hidden multiple onChange={(event) => {
        onFiles(Array.from(event.currentTarget.files ?? []));
        event.currentTarget.value = "";
      }} />
      <button type="button" className={styles.mediaButton} aria-label="Attach screenshots" title="Attach screenshots" onClick={() => picker.current?.click()}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="m20 11-8 8a4 4 0 0 1-6-6l8-8a3 3 0 0 1 4 4l-8 8a1.5 1.5 0 0 1-2-2l7-7" />
        </svg>
      </button>
      <button
        type="button"
        className={styles.mediaButton}
        aria-label={status === "recording" ? "Stop recording" : "Record a voice note"}
        title={status === "recording" ? "Stop recording" : "Record a voice note"}
        disabled={status === "requesting" || status === "stopping"}
        data-recording={status === "recording" ? "" : undefined}
        onClick={toggleRecording}
      >
        {status === "recording" ? (
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11v1a7 7 0 0 0 14 0v-1m-7 8v3" />
          </svg>
        )}
      </button>
      <span className={styles.mediaStatus} role="status">
        {error || (status === "recording" ? "Recording…" : status === "requesting" ? "Waiting for microphone…" : "")}
      </span>
    </div>
  );
}
