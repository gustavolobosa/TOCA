import Link from "next/link";
import { Icon } from "@/components/icon";
import { requirePanelAccount } from "@/lib/auth";
import { getProfiles } from "@/lib/data";
import { destinationLabel } from "@/lib/destinations";
import { getInventoryGroups } from "@/lib/group-data";
import { getFloorTags } from "../plano/data";
import { TotemTable, type Totem } from "./totem-table";
import styles from "./totems.module.css";

export const metadata = { title: "Tótems | TOCA" };

async function loadInventory(isAdmin: boolean) {
  const [tags, groups, profiles] = await Promise.all([
    getFloorTags(), getInventoryGroups(), isAdmin ? getProfiles() : Promise.resolve([]),
  ]);
  const owners = new Map(profiles.map(profile => [profile.id, profile.name]));
  const ownerName = (id: string) => owners.get(id) ?? "Sin perfil";
  const byGroup = new Map<string, Totem[]>();
  const groupIds = new Set(groups.map(group => group.id));
  const ungrouped: Totem[] = [];
  for (const tag of tags) {
    const row = {
      id: tag.id, name: tag.name, owner: isAdmin ? ownerName(tag.owner) : "",
      destination: tag.needsConfiguration ? "Por configurar" : destinationLabel(tag.type), state: tag.state,
    };
    if (!tag.groupId || !groupIds.has(tag.groupId)) ungrouped.push(row);
    else {
      const members = byGroup.get(tag.groupId) ?? [];
      members.push(row);
      byGroup.set(tag.groupId, members);
    }
  }
  return {
    count: tags.length, ungrouped,
    groups: groups.map(group => ({
      id: group.id, name: group.name, owner: isAdmin ? ownerName(group.owner_id) : "",
      destination: destinationLabel(group.destination_type), members: byGroup.get(group.id) ?? [],
    })),
  };
}

export default async function TotemsPage({searchParams}: {searchParams: Promise<{created?: string; updated?: string}>}) {
  const { isAdmin } = await requirePanelAccount();
  const [inventory, query] = await Promise.all([loadInventory(isAdmin).catch(() => null), searchParams]);
  return <main id="main-content" className={`panel-main ${styles.page}`}>
    <header className={styles.header}>
      <div><h1>Tótems</h1>{inventory && <p>{inventory.count} NFC · {inventory.groups.length} {inventory.groups.length === 1 ? "grupo" : "grupos"}</p>}</div>
      <div className={styles.actions}><Link className="button button-primary" href="/panel/totems/grupos/nuevo"><Icon name="plus"/>Crear grupo</Link>
        {isAdmin && <Link className="button button-secondary" href="/panel/nuevo">Agregar NFC</Link>}</div>
    </header>
    {query.created && <p className="notice success" role="status">NFC creado.</p>}
    {query.updated && <p className="notice success" role="status">Cambios guardados.</p>}
    {!inventory ? <p role="alert" className="notice error">No pudimos cargar los tótems. Vuelve a cargar la página.</p> :
      inventory.count || inventory.groups.length ? <TotemTable groups={inventory.groups} ungrouped={inventory.ungrouped} isAdmin={isAdmin}/> :
      <p className="empty-state">Todavía no hay tótems ni grupos.</p>}
  </main>;
}
