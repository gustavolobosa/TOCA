import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePanelAccount } from "@/lib/auth";
import { getProfiles } from "@/lib/data";
import { destinationLabel } from "@/lib/destinations";
import { parsePage } from "@/lib/validation";

export default async function GroupsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { supabase, isAdmin } = await requirePanelAccount();
  let page: number;
  try { page = parsePage((await searchParams).page); } catch { notFound(); }
  const [result, owners] = await Promise.all([
    supabase.from("nfc_groups").select("id,name,owner_id,destination_type,nfc_links(count)")
      .order("name").order("id").range(page * 50, page * 50 + 50),
    isAdmin ? getProfiles() : Promise.resolve([]),
  ]);
  return <main className="panel-main" id="main-content">
    <div className="panel-heading"><h1>Grupos de NFC</h1><Link className="button button-primary" href="/panel/grupos/nuevo">Crear grupo</Link></div>
    {result.error ? <p className="notice error" role="alert">No pudimos cargar los grupos.</p> :
      result.data?.length ? <div className="table-scroll"><table>
        <thead><tr><th>Grupo</th>{isAdmin && <th>Cliente</th>}<th>Destino compartido</th><th>NFC</th></tr></thead>
        <tbody>{result.data.slice(0, 50).map(group => <tr key={group.id}>
          <td><Link href={`/panel/grupos/${group.id}`}>{group.name}</Link></td>{isAdmin && <td>{owners.find(p => p.id === group.owner_id)?.name}</td>}
          <td>{destinationLabel(group.destination_type)}</td><td>{group.nfc_links[0]?.count ?? 0}</td>
        </tr>)}</tbody>
      </table></div> : <p className="empty-state">Aún no hay grupos en esta página.</p>}
    <nav className="pagination" aria-label="Páginas de grupos">
      {page > 0 && <Link href={`/panel/grupos?page=${page - 1}`}>Anterior</Link>}
      {result.data && result.data.length > 50 && <Link href={`/panel/grupos?page=${page + 1}`}>Siguiente</Link>}
    </nav>
  </main>;
}
