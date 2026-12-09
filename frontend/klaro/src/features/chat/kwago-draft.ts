const storageKey = "klaro-kwago-draft";
const draftChanged = "klaro-kwago-draft-changed";
export const maxDraftLength = 2000;
let currentDraft: string | undefined;
const emptyAttachments: readonly File[] = [];
let currentAttachments = emptyAttachments;

export function readAttachments() {
  return currentAttachments;
}

export function emptyDraftAttachments() {
  return emptyAttachments;
}

export function readDraft() {
  if (currentDraft !== undefined) return currentDraft;
  try { return window.sessionStorage.getItem(storageKey) ?? ""; } catch { return ""; }
}

export function writeDraft(value: string, attachments?: readonly File[]) {
  currentDraft = value.slice(0, maxDraftLength);
  if (attachments) currentAttachments = attachments;
  try {
    if (currentDraft) window.sessionStorage.setItem(storageKey, currentDraft);
    else window.sessionStorage.removeItem(storageKey);
  } catch {}
  window.dispatchEvent(new Event(draftChanged));
}

export function subscribeToDraft(onChange: () => void) {
  window.addEventListener(draftChanged, onChange);
  return () => window.removeEventListener(draftChanged, onChange);
}
