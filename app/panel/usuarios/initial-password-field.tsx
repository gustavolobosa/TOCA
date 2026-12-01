"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icon";

export function InitialPasswordField() {
  const [visible, setVisible] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form) return;
    const hidePassword = () => setVisible(false);
    form.addEventListener("reset", hidePassword);
    return () => form.removeEventListener("reset", hidePassword);
  }, []);

  return <div className="password-field">
    <label htmlFor="initial-password">Contraseña inicial</label>
    <div className="password-field-input">
      <input ref={inputRef} id="initial-password" name="password" required type={visible ? "text" : "password"} minLength={6} maxLength={128} autoComplete="new-password" aria-describedby="initial-password-help" />
      <button type="button" aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"} aria-controls="initial-password" onClick={() => setVisible(previous => !previous)}>
        <Icon name={visible ? "eye-off" : "eye"} />
      </button>
    </div>
  </div>;
}
