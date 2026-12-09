import { requireAccount } from "@/lib/auth";
import { ActionForm } from "@/components/action-form";
import { changePassword, skipPasswordChange } from "../actions";

export default async function PasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ skip_error?: string }>;
}) {
  const [{ profile }, { skip_error }] = await Promise.all([
    requireAccount(),
    searchParams,
  ]);
  return <main className="form-page"><div className="form-heading">
    <h1>{profile.must_change_password ? "Reemplaza tu contraseña temporal" : "Cambia tu contraseña"}</h1>
    <p className="muted">Usa al menos 6 caracteres. No es obligatorio incluir números ni símbolos. Se cerrarán todas tus sesiones después del cambio.</p>
  </div><section className="editor-card">
    <ActionForm action={changePassword} label="Guardar contraseña">
      <label>Contraseña actual<input name="current_password" required type="password" autoComplete="current-password" maxLength={1024} /></label>
      <label>Nueva contraseña<input name="password" required type="password" autoComplete="new-password" minLength={6} maxLength={128} /></label>
      <label>Repite la nueva contraseña<input name="confirmation" required type="password" autoComplete="new-password" minLength={6} maxLength={128} /></label>
    </ActionForm>
    {profile.must_change_password && !profile.is_admin ? (
      <>
        {skip_error === "1" ? (
          <p className="form-error" role="alert">
            No pudimos abrir el panel. Vuelve a intentarlo.
          </p>
        ) : null}
        <form action={skipPasswordChange} className="password-skip">
          <button type="submit" className="text-button" aria-describedby="password-skip-help">
            Omitir e ir al panel
          </button>
          <p id="password-skip-help" className="muted">
            Puedes cambiar tu contraseña desde Mi cuenta.
          </p>
        </form>
      </>
    ) : null}
  </section></main>;
}
