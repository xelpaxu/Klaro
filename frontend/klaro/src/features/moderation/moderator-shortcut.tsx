"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function ModeratorShortcut() {
  const router = useRouter();

  useEffect(() => {
    function openModeratorSignIn(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.shiftKey || event.metaKey
        || !event.ctrlKey || !event.altKey
        || (event.code !== "KeyA" && event.key.toLowerCase() !== "a")) return;

      event.preventDefault();
      router.push("/moderation/sign-in");
    }

    window.addEventListener("keydown", openModeratorSignIn, { capture: true });
    return () => window.removeEventListener("keydown", openModeratorSignIn, { capture: true });
  }, [router]);

  return null;
}
