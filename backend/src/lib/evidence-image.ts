const signatures: Record<string, (bytes: Buffer) => boolean> = {
  "image/png": (bytes) => bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")),
  "image/jpeg": (bytes) => bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex")),
  "image/webp": (bytes) => bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP",
};

export const maxEvidenceSize = 3 * 1024 * 1024;

export async function isEvidenceImage(file: File) {
  return file.size > 0 && file.size <= maxEvidenceSize && Object.hasOwn(signatures, file.type)
    && signatures[file.type](Buffer.from(await file.slice(0, 12).arrayBuffer()));
}
