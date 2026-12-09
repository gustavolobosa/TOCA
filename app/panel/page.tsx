import { redirect } from "next/navigation";

export default async function PanelPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const params = new URLSearchParams();
  for (const key of ["mes", "vista", "page", "updated", "created", "error", "cliente"]) {
    if (typeof query[key] === "string") params.set(key, query[key]);
  }
  redirect("/panel/actividad" + (params.size ? "?" + params : "") + (params.has("cliente") ? "#plano" : ""));
}
