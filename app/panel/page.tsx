import { notFound, redirect } from "next/navigation";
import { requirePanelAccount } from "@/lib/auth";
import { getProfiles } from "@/lib/data";
import { getSiteUrl } from "@/lib/env";
import { FloorPanel } from "./plano/floor-panel";
import { getFloorTags } from "./plano/data";

export const dynamic = "force-dynamic";

export default async function PanelPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ profile, isAdmin }, query] = await Promise.all([requirePanelAccount(), searchParams]);
  const previous = new URLSearchParams();
  for (const key of ["mes", "vista", "page", "updated", "created", "error"]) {
    if (typeof query[key] === "string") previous.set(key, query[key]);
  }
  if (previous.size) redirect(`/panel/actividad?${previous}`);
  const clients = isAdmin ? (await getProfiles()).map(({ id, name }) => ({ id, name })) : [];
  const owner = isAdmin ? clients.find(c => c.id === query.cliente) : profile;
  if (query.cliente && query.cliente !== owner?.id) notFound();
  const tags = owner ? await getFloorTags(owner.id) : [];
  return <main className="panel-main" id="main-content"><FloorPanel key={owner?.id ?? "select"} owner={owner?.id ?? ""}
    name={owner?.name ?? ""} clients={clients} isAdmin={isAdmin} tags={tags} siteUrl={getSiteUrl()} /></main>;
}
