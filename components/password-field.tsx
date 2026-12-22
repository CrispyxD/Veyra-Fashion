"use client";

import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export function PasswordField({
  mode,
}: {
  mode: "login" | "register" | "reset";
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const action = visible ? "Hide password" : "Show password";
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className="field">
      <label htmlFor={id}>
        {mode === "reset" ? "New password" : "Password"}
      </label>
      <div className="password-control">
        <input
          id={id}
          name="password"
          type={visible ? "text" : "password"}
          required
          minLength={mode === "login" ? undefined : 8}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby={mode === "login" ? undefined : id + "-hint"}
        />
        <button
          type="button"
          aria-controls={id}
          aria-label={action}
          title={action}
          onClick={() => setVisible((value) => !value)}
        >
          <Icon size={18} aria-hidden />
        </button>
      </div>
      {mode !== "login" && (
        <small id={id + "-hint"}>Use at least 8 characters.</small>
      )}
    </div>
  );
}
