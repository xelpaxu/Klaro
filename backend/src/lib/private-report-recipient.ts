import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";

function recipientKey(secret: string) {
  return createHmac("sha256", secret).update("klaro:private-report-recipient:v1").digest();
}

export function encryptReportRecipient(number: string, secret: string) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", recipientKey(secret), nonce);
  const encrypted = Buffer.concat([cipher.update(number, "utf8"), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), encrypted]).toString("base64");
}

export function decryptReportRecipient(ciphertext: string, secret: string) {
  try {
    const bytes = Buffer.from(ciphertext, "base64");
    const decipher = createDecipheriv("aes-256-gcm", recipientKey(secret), bytes.subarray(0, 12));
    decipher.setAuthTag(bytes.subarray(12, 28));
    return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
