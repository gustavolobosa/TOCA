import { pacifico, PanelLogo } from "@/components/brand";
import { requireAccount } from "@/lib/auth";
import { signOut } from "@/app/panel/actions";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  await requireAccount();
  return <div className={`app-shell ${pacifico}`}><header className="topbar">
    <PanelLogo />
    <form action={signOut}><button type="submit" className="text-button">Salir</button></form>
  </header>{children}</div>;
}
