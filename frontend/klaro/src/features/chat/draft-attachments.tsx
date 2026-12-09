"use client";

import { useEffect, useRef } from "react";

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
          <span>{file.name}</span>
          <button type="button" aria-label={`Remove ${file.name}`} onClick={() => onRemove(index)}>×</button>
          {playback && file.type.startsWith("audio/") && <VoicePlayback file={file} />}
        </li>
      ))}
    </ul>
  );
}
