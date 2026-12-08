"use client";

import { useEffect, useRef } from "react";
import { tagSlugPattern } from "@/lib/nfc-groups";

export function GroupOrigin({ groupId, origin }: { groupId: string; origin: string }) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (origin) {
      url.searchParams.delete("origen");
      window.history.replaceState({ ...window.history.state, tocaOrigin: { groupId, slug: origin } }, "", url);
    } else {
      // El historial pertenece a esta entrada de esta pestaña, incluso al recargar.
      const saved = window.history.state?.tocaOrigin;
      if (input.current && saved?.groupId === groupId && typeof saved.slug === "string" && tagSlugPattern.test(saved.slug)) {
        input.current.value = saved.slug;
      }
    }
  }, [groupId, origin]);
  return <input ref={input} type="hidden" name="origen" defaultValue={origin} />;
}
