"use client";

import { useActionState } from "react";
import type { ActionState } from "@/lib/types";

export function ActionForm({ action, label, children }: {
  action: (state: ActionState, data: FormData) => Promise<ActionState>;
  label: string;
  children?: React.ReactNode;
}) {
  const [state, submit, pending] = useActionState(action, {});
  return <form action={submit} className="form-stack">
    <fieldset disabled={pending}>{children}</fieldset>
    {state.error && <p className="form-error" role="alert">{state.error}</p>}
    {state.success && <p className="notice success" role="status">{state.success}</p>}
    <button className="button button-primary" disabled={pending} type="submit">{pending ? "Procesando…" : label}</button>
  </form>;
}
