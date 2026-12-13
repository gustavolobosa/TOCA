import Image from "next/image";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authReturnPath } from "@/lib/auth-return";
import { checkoutEnabled } from "@/lib/checkout/config";

import { pacifico } from "@/components/brand";
import { SubmitButton } from "@/components/submit-button";
import { getAccount } from "@/lib/auth";
import wordmark from "@/public/images/toca.svg";

import { signIn } from "./actions";
import { LoginPassword } from "./login-password";
import styles from "./page.module.css";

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
    <main className={`${pacifico} ${styles.login}`}>
      <section className={styles.panel}>
        <div className={styles.content}>
          <Link className={styles.logo} href="/" aria-label="TOCA, volver al inicio">
            <Image src={wordmark} alt="TOCA" />
          </Link>
          <h1>Inicia sesión</h1>
          <p className={styles.intro}>Accede al panel de tu negocio.</p>
          {password_changed && <p className="notice success" role="status">Contraseña actualizada. Entra con tu nueva contraseña.</p>}

          {error ? <div className="form-error" role="alert">{error}</div> : null}

          <form action={signIn} className="form-stack">
            <input type="hidden" name="next" value={next} />
            <label>
              Correo
              <input
                autoComplete="email"
                maxLength={254}
                name="email"
                placeholder="nombre@empresa.cl"
                required
                type="email"
              />
            </label>
            <LoginPassword />
            <SubmitButton pendingLabel="Entrando…">
              Entrar
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 12h17m-7-7 7 7-7 7" />
              </svg>
            </SubmitButton>
          </form>
          {checkoutEnabled() && <Link className={styles.register} href={`/registro?next=${encodeURIComponent(next)}`}>Crear cuenta o confirmar mi correo</Link>}
        </div>
      </section>
      <figure className={styles.photo}>
        <Image
          src="/images/stand-en-uso.webp"
          alt="Un cliente acerca su celular al stand NFC de Café Nube."
          fill
          sizes="(max-width: 760px) 100vw, (max-aspect-ratio: 4/5) 640px, max(50vw, 100vh)"
        />
        <figcaption>Cada toque <span>cuenta.
          <svg viewBox="0 0 280 27" aria-hidden="true">
            <path d="M3 19C64 2 193-5 274 12c8 2 5 8-1 7C192 9 85 10 5 25c-5 1-7-4-2-6Z" />
          </svg>
        </span></figcaption>
      </figure>
    </main>
  );
}
