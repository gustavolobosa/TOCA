import { redirect } from "next/navigation";
import { OptionGrid } from "@/components/option-grid";
import { groupIdPattern, tagSlugPattern } from "@/lib/nfc-groups";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import type { OptionButton } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function GroupOptionsPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ origen?: string | string[] }>;
}) {
  const [{ id }, { origen }] = await Promise.all([params, searchParams]);
  if (!groupIdPattern.test(id) || (origen !== undefined && (typeof origen !== "string" || !tagSlugPattern.test(origen)))) {
    redirect("/enlace-no-disponible");
  }
  const { data, error } = await createSupabaseServiceClient().rpc("group_nfc_options", {
    group_key: id, origin_slug: origen ?? null,
  }).abortSignal(AbortSignal.timeout(4000));
  if (error || !Array.isArray(data) || !data.length) redirect("/enlace-no-disponible");
  return <main className="options-page"><OptionGrid slug={id} origin={origen ?? ""} buttons={data as OptionButton[]} /></main>;
}
