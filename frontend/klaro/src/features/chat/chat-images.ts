export const chatImageTypes = ["image/png", "image/jpeg", "image/webp"];
const maxImageBytes = 3 * 1024 * 1024;

export function isChatImage(file: File) {
  return chatImageTypes.includes(file.type);
}

export function imageSelectionError(files: readonly File[]) {
  if (files.some((file) => !isChatImage(file) && !file.type.startsWith("audio/"))) {
    return "Choose PNG, JPEG, or WebP screenshots.";
  }
  const images = files.filter(isChatImage);
  if (images.length > 3 || images.some((file) => !file.size) ||
      images.reduce((total, file) => total + file.size, 0) > maxImageBytes) {
    return "Attach up to three screenshots totaling 3 MB.";
  }
  return "";
}

export function recentChatImages(previous: readonly File[], incoming: readonly File[]) {
  const newest = [...incoming.slice().reverse(), ...previous];
  const kept: File[] = [];
  let size = 0;
  for (const file of newest) {
    if (kept.length >= 3) break;
    if (kept.includes(file) || size + file.size > maxImageBytes) continue;
    kept.push(file);
    size += file.size;
  }
  return kept;
}
