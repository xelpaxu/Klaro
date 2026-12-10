"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";

export async function saveContactPhone(_previous: string, form: FormData): Promise<string> {
  const { userId } = await auth();
  if (!userId) return "Sign in to manage your contact number.";

  const raw = form.get("phone");
  const phone = typeof raw === "string" ? raw.trim().replace(/[\s()-]/g, "") : "";
  const remove = form.get("intent") === "remove";
  if (!remove && !/^(?:\+[1-9]\d{7,14}|09\d{9})$/.test(phone)) {
    return "Enter a mobile number like 09171234567 or use an international country code.";
  }

  try {
    const clerk = await clerkClient();
    await clerk.users.updateUserMetadata(userId, {
      privateMetadata: { contactPhone: remove ? null : phone },
    });
    return remove ? "Contact number removed." : "Contact number saved.";
  } catch {
    return "Couldn’t update your contact number. Try again.";
  }
}
