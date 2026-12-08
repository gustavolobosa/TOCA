import { groupEntryUrl, groupIdPattern } from "@/lib/nfc-groups";
import { redirect } from "next/navigation";
import { OptionGrid } from "@/components/option-grid";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import type { OptionButton } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function OptionsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[A-Za-z0-9_-]{8,32}$/.test(slug)) redirect("/enlace-no-disponible");
  const { data, error } = await createSupabaseServiceClient().rpc("nfc_options", { tag_slug: slug })
    .abortSignal(AbortSignal.timeout(4000));
  if (!error && typeof data?.group_id === "string" && groupIdPattern.test(data.group_id)) redirect(groupEntryUrl(data.group_id, slug));
  if (error || !Array.isArray(data) || !data.length) redirect("/enlace-no-disponible");
  return <main className="options-page"><OptionGrid slug={slug} buttons={data as OptionButton[]}/></main>;
}
