"use client";

import { useEffect, useRef } from "react";
import { isChatImage } from "./chat-images";

export function ScreenshotPreview({ file, className = "draft-screenshot", label }: {
  file: File;
  className?: string;
  label?: string;
}) {
  const preview = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const element = preview.current;
    if (element) element.style.backgroundImage = `url("${url}")`;
    return () => { URL.revokeObjectURL(url); };
  }, [file]);
  return <span ref={preview} className={className} role={label ? "img" : undefined}
    aria-label={label} aria-hidden={!label || undefined} />;
}

function VoicePlayback({ file }: { file: File }) {
  const audio = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const player = audio.current;
    const url = URL.createObjectURL(file);
    if (player) player.src = url;
    return () => { URL.revokeObjectURL(url); };
  }, [file]);
  return <audio ref={audio} controls preload="metadata" aria-label={`Play ${file.name}`} />;
}

export default function DraftAttachments({
  files,
  onRemove,
  playback = false,
}: {
  files: readonly File[];
  onRemove: (index: number) => void;
  playback?: boolean;
}) {
  if (!files.length) return null;
  return (
    <ul className="draft-attachments" aria-label="Draft attachments">
      {files.map((file, index) => (
        <li key={`${file.name}:${file.lastModified}:${index}`}>
          {isChatImage(file) && <ScreenshotPreview file={file} />}
          <span>{file.name}</span>
          <button type="button" aria-label={`Remove ${file.name}`} onClick={() => onRemove(index)}>×</button>
          {playback && file.type.startsWith("audio/") && <VoicePlayback file={file} />}
        </li>
      ))}
    </ul>
  );
}
