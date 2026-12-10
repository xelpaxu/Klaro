import { isEvidenceImage, maxEvidenceSize } from "@/lib/evidence-image";

export type ImagePart = { inlineData: { mimeType: string; data: string } };

export async function readChatInput(request: Request) {
  const multipart = request.headers.get("content-type")?.startsWith("multipart/form-data;");
  if (Number(request.headers.get("content-length")) > (multipart ? 3_200_000 : 16_000)) {
    return { error: multipart ? "invalid_images" : "invalid_request" } as const;
  }
  if (!multipart) {
    return { fields: await request.json().catch(() => null), images: [] as ImagePart[] };
  }

  const form = await request.formData().catch(() => null);
  if (!form) return { error: "invalid_request" } as const;
  const files = form.getAll("images");
  if (files.length > 3 || files.some((file) => !(file instanceof File))) return { error: "invalid_images" } as const;
  const images = files as File[];
  if (images.reduce((total, file) => total + file.size, 0) > maxEvidenceSize
    || !(await Promise.all(images.map(isEvidenceImage))).every(Boolean)) {
    return { error: "invalid_images" } as const;
  }
  return {
    fields: Object.fromEntries(form),
    images: await Promise.all(images.map(async (file): Promise<ImagePart> => ({
      inlineData: { mimeType: file.type, data: Buffer.from(await file.arrayBuffer()).toString("base64") },
    }))),
  };
}
