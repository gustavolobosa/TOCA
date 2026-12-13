"use client";
import { useActionState } from "react";
import Link from "next/link";
import { AuthFields, AuthSubmit } from "@/components/auth-fields";
import styles from "@/components/auth-page.module.css";
import { register } from "./actions";

export function RegistrationForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(register, {});
  return <>
    <h1 aria-live="polite">{state.sent ? "Confirma tu correo" : "Crea tu cuenta"}</h1>
    <p className={styles.intro}>
      {state.sent
        ? <strong className={styles.email}>{state.email}</strong>
        : "Te enviaremos un código por correo."}
    </p>
    {state.error && <p className="form-error" role="alert">{state.error}</p>}
    {state.message && <p className={styles.message} role="status">{state.message}</p>}
    <form action={action} className="form-stack">
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="intent" value={state.sent ? "verify" : "signup"} />
      {state.sent ? <>
        <input type="hidden" name="email" value={state.email} />
        <label>
          Código de confirmación
          <input name="token" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" minLength={6} maxLength={10} required />
        </label>
      </> : <AuthFields signup />}
      <AuthSubmit disabled={pending} pendingLabel={state.sent ? "Confirmando…" : "Creando cuenta…"}>
        {state.sent ? "Confirmar correo" : "Crear cuenta"}
      </AuthSubmit>
    </form>
    {state.sent && <form action={action} className={styles.resend}>
      <input type="hidden" name="intent" value="resend" />
      <input type="hidden" name="email" value={state.email} />
      ¿No llegó el código?{" "}
      <button type="submit" className="text-button" disabled={pending}>Reenviar código</button>
    </form>}
    <p className={styles.alternate}>
      ¿Ya tienes cuenta? <Link href={`/ingresar?next=${encodeURIComponent(next)}`}>Inicia sesión</Link>
    </p>
  </>;
}
