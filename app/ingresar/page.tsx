import { redirect } from "next/navigation";
import Link from "next/link";
import { authReturnPath } from "@/lib/auth-return";
import { checkoutEnabled } from "@/lib/checkout/config";

import { AuthPage } from "@/components/auth-page";
import { AuthFields, AuthSubmit } from "@/components/auth-fields";
import styles from "@/components/auth-page.module.css";
import { getAccount } from "@/lib/auth";

import { signIn } from "./actions";

export const metadata = { title: "Inicia sesión | TOCA" };

type LoginPageProps = {
  searchParams: Promise<{ error?: string; password_changed?: string; next?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const [{ error, password_changed, next: rawNext }, account] = await Promise.all([
    searchParams,
    getAccount(),
  ]);
  const next = authReturnPath(rawNext);
  if (account?.profile.is_active) {
    redirect(next);
  }

  return (
    <AuthPage>
      <h1>Inicia sesión</h1>
      <p className={styles.intro}>Accede al panel de tu negocio.</p>
      {password_changed && <p className="notice success" role="status">Contraseña actualizada. Entra con tu nueva contraseña.</p>}
      {error && <div className="form-error" role="alert">{error}</div>}
      <form action={signIn} className="form-stack">
        <input type="hidden" name="next" value={next} />
        <AuthFields />
        <AuthSubmit pendingLabel="Entrando…">Entrar</AuthSubmit>
      </form>
      {checkoutEnabled() && <p className={styles.alternate}>
        <Link href={`/registro?next=${encodeURIComponent(next)}`}>Crear cuenta o confirmar mi correo</Link>
      </p>}
    </AuthPage>
  );
}
