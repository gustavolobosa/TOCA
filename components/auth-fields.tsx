"use client";

import { useState } from "react";
import { Icon } from "./icon";
import { SubmitButton } from "./submit-button";

export function AuthFields({ signup = false }: { signup?: boolean }) {
  const [visible, setVisible] = useState(false);

  return <>
    <label>
      Correo
      <input type="email" name="email" autoComplete="email" maxLength={254} placeholder="nombre@empresa.cl" required />
    </label>
    <div className="password-field">
      <label htmlFor="login-password">Contraseña</label>
      <div className="password-field-input">
        <input
          id="login-password"
          name="password"
          type={visible ? "text" : "password"}
          autoComplete={signup ? "new-password" : "current-password"}
          minLength={signup ? 6 : undefined}
          maxLength={signup ? 128 : 1024}
          aria-describedby={signup ? "password-hint" : undefined}
          required
        />
        <button type="button" aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"} aria-controls="login-password" onClick={() => setVisible(!visible)}>
          <Icon name={visible ? "eye-off" : "eye"} />
        </button>
      </div>
      {signup && <small id="password-hint">Usa al menos 6 caracteres.</small>}
    </div>
  </>;
}

export function AuthSubmit({ children, pendingLabel, disabled }: { children: string; pendingLabel: string; disabled?: boolean }) {
  return <SubmitButton pendingLabel={pendingLabel} disabled={disabled}>
    {children}
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12h17m-7-7 7 7-7 7" />
    </svg>
  </SubmitButton>;
}
