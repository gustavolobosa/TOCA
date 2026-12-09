"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icon";

export function PanelNavigation({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  return <nav className="sidebar-nav" aria-label="Navegación principal">
    <Link href="/panel" aria-current={pathname === "/panel" ? "page" : undefined}><Icon name="nfc" />Panel</Link>
    <Link href="/panel/actividad" aria-current={/^\/panel\/(actividad|nuevo|\d+)(?:\/|$)/.test(pathname) ? "page" : undefined}><Icon name="chart" />Actividad</Link>
    <Link href="/panel/grupos" aria-current={pathname.startsWith("/panel/grupos") ? "page" : undefined}><Icon name="nfc" />Grupos de NFC</Link>
    <Link href="/panel/suscripciones" aria-current={pathname.startsWith("/panel/suscripciones") ? "page" : undefined}><Icon name="card" />Suscripciones</Link>
    {isAdmin && <Link href="/panel/usuarios" aria-current={pathname.startsWith("/panel/usuarios") ? "page" : undefined}><Icon name="users" />Usuarios</Link>}
    {isAdmin && <Link href="/panel/promociones" aria-current={pathname.startsWith("/panel/promociones") ? "page" : undefined}>Promociones</Link>}
  </nav>;
}
