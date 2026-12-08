import { groupIdPattern, tagSlugPattern } from "@/lib/nfc-groups";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { getSiteUrl } from "@/lib/env";
import { parseHttpsUrl } from "@/lib/urls";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let location = new URL("/enlace-no-disponible", request.url).href;
  try {
    const origin = request.headers.get("origin");
    // Con no-referrer, algunos navegadores envían Origin: null incluso desde la propia página.
    if (request.headers.get("sec-fetch-site") === "cross-site" ||
        (origin && origin !== "null" && origin !== new URL(request.url).origin && origin !== getSiteUrl())) {
      return new Response(null, { status: 403 });
    }
    const form = await request.formData();
    const id = form.get("button");
    const group = groupIdPattern.test(slug);
    const source = form.get("origen");
    if ((group || tagSlugPattern.test(slug)) && typeof id === "string" && /^[a-zA-Z0-9_-]{1,36}$/.test(id) &&
      (!group || source === "" || (typeof source === "string" && tagSlugPattern.test(source)))) {
      const service = createSupabaseServiceClient();
      const request = group
        ? service.rpc("group_nfc_options", { group_key: slug, origin_slug: source || null, clicked_button: id })
        : service.rpc("nfc_options", { tag_slug: slug, clicked_button: id });
      const { data, error } = await request.abortSignal(AbortSignal.timeout(4000));
      if (!error && typeof data === "string") location = parseHttpsUrl(data, getSiteUrl());
    }
  } catch { console.error("No se pudo abrir la opción del NFC."); }
  return new Response(null, { status: 303, headers: { Location: location, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
