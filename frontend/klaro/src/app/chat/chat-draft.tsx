"use client";

import { UserButton, useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import KlaroBrand from "@/components/klaro-brand";
import ThemeToggle from "@/components/theme-toggle";
import DraftAttachments from "@/features/chat/draft-attachments";
import {
  emptyDraftAttachments,
  maxDraftLength,
  readAttachments,
  readDraft,
  subscribeToDraft,
  writeDraft,
} from "@/features/chat/kwago-draft";
import styles from "./chat.module.css";

type Conversation = { id: string; messages: string[] };

function readHistory(key: string): Conversation[] {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "[]");
  } catch {
    return [];
  }
}

export default function ChatWorkspace() {
  const { isLoaded, userId } = useAuth();

  if (!isLoaded) return <main className={styles.loading}>Loading Kwago Chat…</main>;
  if (!userId) return <main className={styles.loading}><Link href="/sign-in">Sign in to chat</Link></main>;

  return <Chat key={userId} historyKey={`klaro-chat-history:${userId}`} />;
}

function Chat({ historyKey }: { historyKey: string }) {
  const [history, setHistory] = useState(() => readHistory(historyKey));
  const [activeId, setActiveId] = useState<string>();
  const [storageFailed, setStorageFailed] = useState(false);
  const draft = useSyncExternalStore(subscribeToDraft, readDraft, () => "");
  const files = useSyncExternalStore(subscribeToDraft, readAttachments, emptyDraftAttachments);
  const conversation = history.find(({ id }) => id === activeId);

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (!message) return;

    const updated = {
      id: conversation?.id ?? crypto.randomUUID(),
      messages: [...(conversation?.messages ?? []), message],
    };
    const nextHistory = [updated, ...history.filter(({ id }) => id !== updated.id)];
    setHistory(nextHistory);
    setActiveId(updated.id);
    writeDraft("");
    try {
      localStorage.setItem(historyKey, JSON.stringify(nextHistory));
      setStorageFailed(false);
    } catch {
      setStorageFailed(true);
    }
  }

  return (
    <div className={`klaro-surface ${styles.workspace}`}>
      <aside className={styles.sidebar} aria-label="Chat sidebar">
        <div className={styles.brand}><KlaroBrand /><ThemeToggle /></div>
        <button className="klaro-primary" type="button" onClick={() => {
          setActiveId(undefined);
          writeDraft("", []);
        }}>+ New chat</button>
        <nav className={styles.tools} aria-label="Klaro tools">
          <Link href="/quick-check">Quick Check</Link>
          <Link href="/my-reports">My Reports</Link>
        </nav>
        <div className={styles.history}>
          <h2>History</h2>
          {history.length ? (
            <ul>
              {history.map(({ id, messages }) => (
                <li key={id}>
                  <button type="button" aria-current={activeId === id ? "true" : undefined}
                    onClick={() => setActiveId(id)} title={messages[0]}>
                    {messages[0]}
                  </button>
                </li>
              ))}
            </ul>
          ) : <p>No chats yet</p>}
        </div>
        <div className={styles.account}><UserButton /><span>Account</span></div>
      </aside>

      <main className={styles.main}>
        <header className={styles.header}>Kwago Chat</header>
        <div className={styles.thread} aria-live="polite">
          {conversation ? (
            <>
              <ol className={styles.messages} aria-label="Messages">
                {conversation.messages.map((message, index) => (
                  <li key={index}><span className="sr-only">You: </span>{message}</li>
                ))}
              </ol>
              <p className={styles.note}>Kwago replies are in development.</p>
            </>
          ) : (
            <div className={styles.welcome}>
              <h1>What would you like to check?</h1>
              <p>Describe a suspicious message, offer, or payment request.</p>
            </div>
          )}
        </div>

        <form className={styles.composer} onSubmit={send}>
          <label className="sr-only" htmlFor="kwago-draft">Message Kwago</label>
          <textarea
            id="kwago-draft"
            placeholder="Message Kwago"
            value={draft}
            maxLength={maxDraftLength}
            onChange={(event) => writeDraft(event.target.value)}
            rows={3}
          />
          <DraftAttachments
            files={files}
            onRemove={(index) => writeDraft(draft, files.filter((_, i) => i !== index))}
            playback
          />
          <div className={styles.composerFooter}>
            <p className={styles.note} role="status">
              {storageFailed ? "This chat could only be saved for the current page." :
                files.length ? "Attachments stay in this tab. Chat history saves text only." :
                "History is saved in this browser."}
            </p>
            <button className="klaro-primary" type="submit" disabled={!draft.trim()}>Send</button>
          </div>
        </form>
      </main>
    </div>
  );
}
