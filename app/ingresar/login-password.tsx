"use client";

import { useState } from "react";
import { Icon } from "@/components/icon";

export function LoginPassword() {
  const [visible, setVisible] = useState(false);

  return <div className="password-field">
    <label htmlFor="login-password">Contraseña</label>
    <div className="password-field-input">
      <input id="login-password" autoComplete="current-password" maxLength={1024} name="password" required type={visible ? "text" : "password"} />
      <button type="button" aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"} aria-controls="login-password" onClick={() => setVisible(!visible)}>
        <Icon name={visible ? "eye-off" : "eye"} />
      </button>
    </div>
  </div>;
}
