"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icon";

export function PanelNavigation({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  return <nav className="sidebar-nav" aria-label="Navegación principal">
    <Link href="/panel/actividad" aria-current={pathname === "/panel/actividad" ? "page" : undefined}><Icon name="chart" />Actividad</Link>
    <Link href="/panel/totems" aria-current={/^\/panel\/(totems|nuevo|\d+)(?:\/|$)/.test(pathname) ? "page" : undefined}><Icon name="nfc" />Tótems</Link>
    <Link href="/panel/suscripciones" aria-current={pathname.startsWith("/panel/suscripciones") ? "page" : undefined}><Icon name="card" />Suscripciones</Link>
    {isAdmin && <Link href="/panel/usuarios" aria-current={pathname.startsWith("/panel/usuarios") ? "page" : undefined}><Icon name="users" />Usuarios</Link>}
    {isAdmin && <Link href="/panel/promociones" aria-current={pathname.startsWith("/panel/promociones") ? "page" : undefined}><Icon name="tag" />Promociones</Link>}
  </nav>;
}
