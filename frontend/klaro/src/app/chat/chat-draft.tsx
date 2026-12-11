"use client";

import { UserButton, useAuth, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { ScanSearch, ShieldAlert } from "@/components/icons";
import Image from "next/image";
import KlaroBrand from "@/components/klaro-brand";
import ThemeToggle from "@/components/theme-toggle";
import KwagoComposer from "@/features/chat/kwago-composer";
import { isChatImage, recentChatImages } from "@/features/chat/chat-images";
import { ScreenshotPreview } from "@/features/chat/draft-attachments";
import ChatSkeleton, { ChatHistorySkeleton, ChatThreadSkeleton } from "./chat-skeleton";
import { reportQuickReplies } from "@/features/chat/report-quick-replies";
import {
  emptyDraftAttachments,
  readAttachments,
  readDraft,
  subscribeToDraft,
  writeDraft,
} from "@/features/chat/kwago-draft";
import {
  ChatHistorySessionError,
  importLocalChats,
  listChats,
  listMessages,
  streamChat,
  type CheckResult,
  type HistoryPage,
  type LookupStep,
  type ThreadPage,
} from "@/features/chat/chat-history";
import styles from "./chat.module.css";
import LookupProgress, { SavedActivity, saveActivity } from "./lookup-progress";
import ChatReportDraft from "./chat-report-draft";
import KwagoReply from "./kwago-reply";

const platformIcons = [
  ["facebook", /\b(?:facebook|fb|messenger)\b/i], ["instagram", /\b(?:instagram|ig)\b/i],
  ["x", /\btwitter\b|^x(?:\.com)?$/i], ["shopee", /\bshopee\b/i], ["tiktok", /\btik\s?tok\b/i],
  ["lazada", /\blazada\b/i], ["whatsapp", /\bwhatsapp\b/i], ["telegram", /\btelegram\b/i],
  ["youtube", /\byoutube\b/i], ["discord", /\bdiscord\b/i], ["reddit", /\breddit\b/i], ["linkedin", /\blinkedin\b/i],
] as const;

function lookupIntro(result: CheckResult, name?: string | null) {
  const greeting = name ? `Here are the lookup results, ${name}.` : "Here are the lookup results.";
  switch (result.status) {
    case "reviewed_report_match":
    case "identifier_match":
      return `${greeting} Klaro found an approved report for this identifier.`;
    case "pattern_similarity":
      return `${greeting} An approved report describes similar tactics.`;
    case "no_reviewed_match":
    case "identifier_no_match":
      return `${greeting} Klaro found no approved report for this identifier.`;
    default:
      return name ? `I couldn’t complete the lookup, ${name}.` : "I couldn’t complete the lookup.";
  }
}

function LookupFinding({ result }: { result: CheckResult }) {
  const report = "report" in result ? result.report : null;
  const subject = "maskedPaymentNumber" in result ? { label: "Payment recipient", value: result.maskedPaymentNumber }
    : "label" in result ? result : null;
  const similar = result.status === "pattern_similarity";
  if (report || subject) {
    const brand = report && platformIcons.find(([, pattern]) => pattern.test(report.sourcePlatform))?.[0];
    const patterns = result.status === "identifier_match" || result.status === "pattern_similarity" ? result.report.patterns : [];
    return (
      <section className={styles.lookupCard} data-match={Boolean(report) && !similar} aria-label="Klaro reviewed reports">
        <div className={styles.lookupResult}>
          <span className={styles.lookupIcon}><ScanSearch width={23} height={23} /></span>
          <div>
            <p>Klaro reviewed reports</p>
            <h3>{similar ? "Similar tactics found" : report ? "Exact identifier match" : "No reviewed report matched"}</h3>
          </div>
        </div>
        {subject && <dl className={styles.lookupRecipient}><dt>{subject.label}</dt><dd>{subject.value}</dd></dl>}
        {report && (
          <dl className={styles.lookupEvidence}>
            <div>
              <dt>Reported on</dt>
              <dd className={styles.lookupPlatform}>
                {brand && <span><Image src={`/platforms/${brand}.svg`} width={17} height={17} alt="" /></span>}
                <strong>{report.sourcePlatform}</strong>
              </dd>
            </div>
            {result.status === "reviewed_report_match" && result.reportCount !== undefined && (
              <div><dt>Approved reports for this number</dt><dd>{result.reportCount}</dd></div>
            )}
            <div><dt>Reviewed incident</dt><dd>{report.summary}</dd></div>
            {patterns.length > 0 && (
              <div>
                <dt>{similar ? "Shared tactics" : "Reported tactics"}</dt>
                <dd><ul className={styles.lookupPatterns}>{patterns.map((pattern) => <li key={pattern}>{pattern}</li>)}</ul></dd>
              </div>
            )}
          </dl>
        )}
        <p className={styles.lookupGuidance}>
          <ShieldAlert width={17} height={17} />
          <span>{similar ? "The reports share tactics. The current account or sender is unverified." :
            report ? "This identifier appeared in an earlier report. Verify the current request independently." :
              "The current request is still unverified."}</span>
        </p>
      </section>
    );
  }
  const messages = {
    invalid_request: "Enter a valid Philippine mobile number.",
    rate_limited: "Too many checks. Wait a moment and try again.",
    check_unavailable: "Klaro couldn’t complete the check. Try again.",
  };
  return result.status in messages ? <p className={styles.finding}>{messages[result.status as keyof typeof messages]}</p> : null;
}

export default function ChatWorkspace() {
  const { isLoaded, userId } = useAuth();

  if (!isLoaded) return <ChatSkeleton />;
  if (!userId) return <main className={styles.loading}><Link href="/sign-in">Sign in to chat</Link></main>;

  return <Chat key={userId} historyKey={`klaro-chat-history:${userId}`} />;
}

type OutgoingTurn = { threadId: string; messageId: string; text: string; images: File[] };

function UserMessage({ text, images, onPreview }: {
  text: string;
  images?: readonly File[];
  onPreview: (image: File) => void;
}) {
  return (
    <>
      {images && images.length > 0 && (
        <ul className={styles.messageScreenshots} aria-label="Your attached screenshots">
          {images.map((image, index) => (
            <li key={index}>
              <button type="button" className={styles.screenshotButton}
                aria-label={`Preview screenshot ${index + 1}: ${image.name}`}
                onClick={() => onPreview(image)}>
                <ScreenshotPreview className={styles.messageScreenshot} file={image} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {text && <p className={styles.userMessage}><span className="sr-only">You: </span>{text}</p>}
    </>
  );
}

function Chat({ historyKey }: { historyKey: string }) {
  const { user } = useUser();
  const [history, setHistory] = useState<(HistoryPage & { query: string }) | null>(null);
  const [thread, setThread] = useState<(ThreadPage & { id: string }) | null>(null);
  const [activeId, setActiveId] = useState<string>();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [historyError, setHistoryError] = useState<Error | null>(null);
  const [threadError, setThreadError] = useState<{ id: string; message: string }>();
  const [sendError, setSendError] = useState("");
  const [reportAnchor, setReportAnchor] = useState<{
    threadId: string; replyId: string; images: File[]; recipientNumber?: string;
  }>();
  const [importError, setImportError] = useState(false);
  const [importAttempt, retryImport] = useState(0);
  const [revision, refresh] = useState(0);
  const [pagingHistory, setPagingHistory] = useState(false);
  const [pagingThread, setPagingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [streamSteps, setStreamSteps] = useState<LookupStep[]>([]);
  const [newReplyId, setNewReplyId] = useState<string | null>(null);
  const [pendingTurn, setPendingTurn] = useState<OutgoingTurn | null>(null);
  const [sentImages, setSentImages] = useState<Record<string, { files: File[]; imageOnly: boolean }>>({});
  const [selectedScreenshot, setSelectedScreenshot] = useState<File>();
  const screenshotDialog = useRef<HTMLDialogElement>(null);
  const threadScroller = useRef<HTMLDivElement>(null);
  const composerInput = useRef<HTMLTextAreaElement>(null);
  const loadingReply = useRef<string | null>(null);
  const pendingMessage = useRef<OutgoingTurn | null>(null);
  const previousRecipient = useRef<{ threadId: string; number: string } | null>(null);
  const threadImages = useRef(new Map<string, File[]>());
  const sidebarId = useId();
  const draft = useSyncExternalStore(subscribeToDraft, readDraft, () => "");
  const files = useSyncExternalStore(subscribeToDraft, readAttachments, emptyDraftAttachments);
  const query = search.trim();
  const conversation = thread?.id === activeId ? thread : null;
  const loadedHistory = history?.query === query ? history : null;
  const newestMessage = conversation?.messages.at(-1)?.id;
  const replying = sending || pendingTurn !== null;
  const newest = conversation?.messages.at(-1);
  const quickReplies = newest?.role === "assistant" && !replying && reportAnchor?.replyId !== newest.id
    ? reportQuickReplies(newest.body, conversation?.messages.slice(-10).flatMap(({ role, body }) => role === "user" ? [body] : []) ?? [])
    : [];

  const followReply = useCallback(() => {
    const thread = threadScroller.current;
    if (thread && thread.scrollHeight - thread.clientHeight - thread.scrollTop < 100) {
      thread.scrollTop = thread.scrollHeight;
    }
  }, []);

  useEffect(() => {
    const thread = threadScroller.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [streamSteps, pendingTurn, newestMessage]);

  useEffect(() => {
    const controller = new AbortController();
    importLocalChats(historyKey, controller.signal).then((imported) => {
      if (controller.signal.aborted) return;
      setImportError(false);
      if (imported) refresh((count) => count + 1);
    }).catch(() => {
      if (!controller.signal.aborted) setImportError(true);
    });
    return () => controller.abort();
  }, [historyKey, importAttempt]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      listChats(query, undefined, controller.signal).then((page) => {
        if (controller.signal.aborted) return;
        setHistory({ ...page, query });
        setHistoryError(null);
      }).catch((error: Error) => {
        if (!controller.signal.aborted) setHistoryError(error);
      });
    }, query ? 240 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, revision]);

  useEffect(() => {
    if (!activeId) return;
    const controller = new AbortController();
    listMessages(activeId, undefined, controller.signal).then((page) => {
      if (controller.signal.aborted) return;
      setThread({ ...page, id: activeId });
      setThreadError(undefined);
      if (loadingReply.current === activeId) {
        loadingReply.current = null;
        setStreamSteps([]);
        setPendingTurn(null);
      }
    }).catch((error: Error) => {
      if (controller.signal.aborted) return;
      setThreadError({ id: activeId, message: error.message });
      if (loadingReply.current === activeId) {
        loadingReply.current = null;
        setStreamSteps([]);
        setPendingTurn(null);
      }
    });
    return () => controller.abort();
  }, [activeId, revision]);

  async function loadOlderChats() {
    if (!loadedHistory?.next) return;
    setPagingHistory(true);
    try {
      const page = await listChats(query, loadedHistory.next);
      setHistory((current) => current !== loadedHistory ? current : {
        query, next: page.next,
        conversations: [...current.conversations, ...page.conversations.filter((item) =>
          !current.conversations.some(({ id }) => id === item.id))],
      });
      setHistoryError(null);
    } catch (error) {
      setHistoryError(error instanceof Error ? error : new Error("History could not load."));
    } finally {
      setPagingHistory(false);
    }
  }

  async function loadOlderMessages() {
    if (!conversation?.next) return;
    setPagingThread(true);
    try {
      const page = await listMessages(conversation.id, conversation.next);
      setThread((current) => current !== conversation ? current : {
        id: conversation.id, next: page.next, messages: [...page.messages, ...current.messages],
      });
      setThreadError(undefined);
    } catch (error) {
      setThreadError({ id: conversation.id, message: error instanceof Error ? error.message : "Messages could not load." });
    } finally {
      setPagingThread(false);
    }
  }

  function openChat(id?: string) {
    if (replying) return;
    pendingMessage.current = null;
    previousRecipient.current = null;
    setNewReplyId(null);
    setReportAnchor(undefined);
    setSendError("");
    setActiveId(id);
    if (!id) writeDraft("", []);
  }

  async function send(messageText?: string, retry = false) {
    if (replying) return;
    const text = (messageText ?? readDraft()).trim();
    const payload = retry ? pendingMessage.current : {
      threadId: activeId ?? crypto.randomUUID(),
      messageId: crypto.randomUUID(),
      text,
      images: messageText === undefined ? readAttachments().filter(isChatImage) : [],
    };
    if (!payload || (!payload.text && !payload.images.length)) return;
    pendingMessage.current = payload;
    setSending(true);
    setSendError("");
    setPendingTurn(payload);
    setStreamSteps([]);
    if (readDraft().trim() === payload.text) writeDraft("");
    let accepted = false;
    const steps: LookupStep[] = [];
    const activityKey = `${historyKey}:activity:${payload.threadId}:${payload.messageId}`;
    try {
      const { replyId, reportReady } = await streamChat(
        payload,
        (step) => {
          if (steps.includes(step)) return;
          steps.push(step);
          saveActivity(activityKey, steps, false);
          setStreamSteps([...steps]);
        },
        () => {
          accepted = true;
          if (payload.images.length) {
            setSentImages((previous) => ({
              ...previous,
              [payload.messageId]: { files: payload.images, imageOnly: !payload.text },
            }));
            writeDraft(readDraft(), readAttachments().filter((file) => !payload.images.includes(file)));
          }
        },
      );
      if (replyId) saveActivity(activityKey, steps, true);
      setNewReplyId(replyId);
      const previousImages = threadImages.current.get(payload.threadId) ?? [];
      const images = recentChatImages(previousImages, payload.images);
      if (payload.images.length) {
        threadImages.current.delete(payload.threadId);
        threadImages.current.set(payload.threadId, images);
        if (threadImages.current.size > 8) {
          const oldest = threadImages.current.keys().next().value;
          if (oldest) threadImages.current.delete(oldest);
        }
      }
      const typedNumber = /^(?:0|\+?63)[ -]?9(?:[ -]?\d){9}$/.test(payload.text) ? payload.text : undefined;
      if (reportReady && replyId) {
        const previous = previousRecipient.current;
        const recipientNumber = typedNumber ?? (previous?.threadId === payload.threadId ? previous.number : undefined);
        setReportAnchor({ threadId: payload.threadId, replyId, images, recipientNumber });
      }
      previousRecipient.current = typedNumber && !reportReady ? { threadId: payload.threadId, number: typedNumber } : null;
      pendingMessage.current = null;
      loadingReply.current = payload.threadId;
      setActiveId(payload.threadId);
      refresh((count) => count + 1);
    } catch (error) {
      loadingReply.current = null;
      setStreamSteps([]);
      setPendingTurn(null);
      setActiveId(payload.threadId);
      refresh((count) => count + 1);
      if (!accepted && !readDraft()) writeDraft(payload.text);
      setSendError(error instanceof Error ? error.message : "The message could not be saved.");
    } finally {
      setSending(false);
    }
  }

  function previewScreenshot(image: File) {
    setSelectedScreenshot(image);
    screenshotDialog.current?.showModal();
  }

  return (
    <div className={`klaro-surface ${styles.workspace}`} data-sidebar-open={sidebarOpen}>
      <aside className={styles.sidebar} aria-label="Chat sidebar">
        <div className={styles.brand}>
          <div className={styles.brandName}><KlaroBrand /></div>
          <div className={styles.sidebarActions}>
            {sidebarOpen && (
              <button className={styles.iconButton} type="button" aria-label="Search chats" title="Search chats"
                aria-expanded={searchOpen} aria-controls={`${sidebarId}-search`}
                onClick={() => { setSearchOpen((open) => !open); setSearch(""); }}>
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <circle cx="10.5" cy="10.5" r="5.5" />
                  <path d="m15 15 4.5 4.5" strokeLinecap="round" />
                </svg>
              </button>
            )}
            <ThemeToggle />
            <button className={styles.iconButton} type="button" aria-expanded={sidebarOpen} aria-controls={sidebarId}
              aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
              title={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
              onClick={() => setSidebarOpen((open) => !open)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <rect x="3" y="4.5" width="18" height="15" rx="3" />
                <path d="M9 5v14" />
              </svg>
            </button>
          </div>
        </div>
        <div className={styles.sidebarContent} id={sidebarId} hidden={!sidebarOpen}>
          <button className={styles.newChat} type="button" onClick={() => openChat()} disabled={replying}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6M16 5l3 3M9 15l1-4 7-7a2.1 2.1 0 0 1 3 3l-7 7z" />
            </svg>
            New chat
          </button>
          <div id={`${sidebarId}-search`} hidden={!searchOpen}>
            <input className="klaro-field" type="search" aria-label="Search chat history"
              placeholder="Search chats" value={search} maxLength={100}
              onChange={(event) => { setHistoryError(null); setSearch(event.target.value); }} />
          </div>
          <section className={styles.history} tabIndex={0} aria-labelledby={`${sidebarId}-history`}>
            <h2 id={`${sidebarId}-history`}>History</h2>
            {importError && (
              <p role="status">Browser chats are still on this device.{" "}
                <button type="button" onClick={() => retryImport((count) => count + 1)}>Retry import</button>
              </p>
            )}
            {historyError && (
              <p role="status">{historyError.message}{" "}
                {!(historyError instanceof ChatHistorySessionError) && (
                  <button type="button" onClick={() => refresh((count) => count + 1)}>Retry history</button>
                )}
              </p>
            )}
            {loadedHistory?.conversations.length ? (
              <ul>
                {loadedHistory.conversations.map(({ id, title }) => (
                  <li key={id}>
                    <button type="button" aria-current={activeId === id ? "true" : undefined}
                      onClick={() => openChat(id)} title={title} disabled={replying}>
                      {title}
                    </button>
                  </li>
                ))}
              </ul>
            ) : !historyError && (loadedHistory ? <p>{query ? "No matching chats" : "No chats yet"}</p> : <ChatHistorySkeleton />)}
            {loadedHistory?.next && (
              <button className="klaro-secondary" type="button" onClick={loadOlderChats} disabled={pagingHistory}>
                {pagingHistory ? "Loading…" : "Older chats"}
              </button>
            )}
          </section>
          <div className={styles.account}><UserButton /><span>Account</span></div>
        </div>
      </aside>

      <main className={styles.main}>
        <header className={styles.header}>
          <span>Kwago Chat</span>
          <nav className={styles.tools} aria-label="Klaro tools">
            <Link href="/my-reports">My Reports</Link>
          </nav>
        </header>
        <div className={styles.thread} ref={threadScroller} aria-live="polite">
          <div className={styles.threadContent}>
            {activeId && threadError?.id === activeId && (
              <p className={styles.note}>{threadError.message}{" "}
                <button className="klaro-secondary" type="button" onClick={() => refresh((count) => count + 1)}>Reload messages</button>
              </p>
            )}
            {conversation ? (
              <>
                {conversation.next && (
                  <button className="klaro-secondary" type="button" onClick={loadOlderMessages} disabled={pagingThread}>
                    {pagingThread ? "Loading…" : "Older messages"}
                  </button>
                )}
                <ol className={styles.messages} aria-label="Messages">
                  {conversation.messages.map((message) => (
                    <li key={message.id}>
                      {message.role === "user" ? (
                        <UserMessage text={sentImages[message.id]?.imageOnly ? "" : message.body}
                          images={sentImages[message.id]?.files} onPreview={previewScreenshot} />
                      ) : (
                        <KwagoReply
                          body={message.body.replace(/\n\n\[\[klaro-report-ready\]\]$/, "")}
                          intro={message.payment_check ? lookupIntro(message.payment_check, user?.firstName) : undefined}
                          finding={message.payment_check ? <LookupFinding result={message.payment_check} /> : undefined}
                          animate={message.id === newReplyId} follow={followReply}
                        />
                      )}
                      {message.role === "user" && message.payment_check && (
                        <>
                          <LookupFinding result={message.payment_check} />
                          <time className={styles.note} dateTime={message.created_at}>
                            Saved lookup · {new Date(message.created_at).toLocaleString("en-PH")}
                          </time>
                        </>
                      )}
                      {message.role === "user" && message.id !== pendingTurn?.messageId && (
                        <SavedActivity activityKey={`${historyKey}:activity:${activeId}:${message.id}`} />
                      )}
                      {message.id === newestMessage && quickReplies.length > 0 && (
                        <div className={styles.quickReplies} role="group" aria-label="Quick replies">
                          {quickReplies.map((action) => (
                            <button type="button" key={action.label} onClick={() => {
                              if (action.kind === "send") void send(action.text);
                              else composerInput.current?.focus();
                            }}>{action.label}</button>
                          ))}
                        </div>
                      )}
                      {reportAnchor?.threadId === activeId && reportAnchor?.replyId === message.id && (
                          <ChatReportDraft threadId={reportAnchor.threadId} replyId={reportAnchor.replyId}
                            images={reportAnchor.images} recipientNumber={reportAnchor.recipientNumber}
                            activityKey={`${historyKey}:report-activity:${activeId}:${message.id}`} />
                      )}
                      {message.role === "assistant" && reportAnchor?.replyId !== message.id && (
                        <SavedActivity activityKey={`${historyKey}:report-activity:${activeId}:${message.id}`} report />
                      )}
                    </li>
                  ))}
                </ol>
              </>
            ) : activeId ? (
              !replying && threadError?.id !== activeId && <ChatThreadSkeleton />
            ) : !pendingTurn && (
              <div className={styles.welcome}>
                <h1>What would you like to check?</h1>
                <p>Describe what happened, or share the payment request you’d like Klaro to check.</p>
              </div>
            )}
            {pendingTurn && !conversation?.messages.some(({ id }) => id === pendingTurn.messageId) && (
              <div className={styles.pendingTurn}>
                <UserMessage text={pendingTurn.text} images={pendingTurn.images} onPreview={previewScreenshot} />
              </div>
            )}
            {pendingTurn && (
              streamSteps.length > 0 ? (
                <LookupProgress steps={streamSteps} />
              ) : (
                <p className={styles.thinking} role="status">
                  {pendingTurn.images.length ? "Kwago is reviewing your screenshots…" : "Kwago is thinking…"}
                </p>
              )
            )}
          </div>
        </div>

        <div className={styles.composer}>
          <KwagoComposer
            inputRef={composerInput}
            value={draft}
            files={files}
            onChange={writeDraft}
            onAddFiles={(selected) => writeDraft(readDraft(), [...readAttachments(), ...selected])}
            onRemove={(index) => writeDraft(readDraft(), readAttachments().filter((_, i) => i !== index))}
            onSend={() => send()}
            playback
            allowAttachmentOnly
            animateExamples={false}
            sending={replying}
            compact
          />
          <p className={`${styles.note} ${styles.composerNote}`} role="status">
            {sendError ? <>{sendError}{" "}
              <button type="button" className={styles.retrySend} onClick={() => {
                void send(undefined, true);
              }}>Retry message</button></> :
              files.some(isChatImage) ? "Screenshots are sent to Gemini for analysis. Chat history saves text only." :
              files.length ? "Voice notes are available for playback in this tab." :
              "Paste or attach screenshots for Kwago to review."}
          </p>
        </div>
      </main>
      <dialog ref={screenshotDialog} className={styles.screenshotDialog} aria-label="Screenshot preview"
        onClose={() => setSelectedScreenshot(undefined)} onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}>
        <div className={styles.screenshotViewer}>
          <button className="klaro-secondary" type="button" onClick={() => screenshotDialog.current?.close()}>
            Close preview
          </button>
          {selectedScreenshot && <ScreenshotPreview className={styles.fullScreenshot} file={selectedScreenshot}
            label={selectedScreenshot.name} />}
        </div>
      </dialog>
    </div>
  );
}
