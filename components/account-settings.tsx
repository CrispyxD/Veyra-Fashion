"use client";

import { useState } from "react";
import type { User } from "@supabase/supabase-js";
import { ChevronDown } from "lucide-react";
import { database } from "@/lib/supabase";
import { PasswordField } from "./password-field";
import { useStore } from "./store-shell";

export function UsernameField({ value = "" }: { value?: string }) {
  return (
    <label>
      Username
      <input
        name="username"
        required
        minLength={3}
        maxLength={30}
        pattern="[A-Za-z0-9_]{3,30}"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        defaultValue={value}
      />
      <small>Use 3–30 letters, numbers or underscores.</small>
    </label>
  );
}

export function AccountSettings({ user }: { user: User }) {
  const { notify } = useStore();
  const username =
    typeof user.user_metadata.username === "string"
      ? user.user_metadata.username
      : "";
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [active, setActive] = useState("");
  const fields = [
    {
      key: "username",
      label: "Username",
      value: username ? "@" + username : "Choose a username",
    },
    { key: "email", label: "Email address", value: user.email },
    { key: "password", label: "Password", value: "Change password" },
  ];
  async function save(e: React.FormEvent<HTMLFormElement>, field: string) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const value = String(new FormData(form).get(field) ?? "");
    if (
      field === "email" &&
      value.trim().toLowerCase() === user.email?.toLowerCase()
    )
      return setNotice("Enter a different email address.");
    setBusy(true);
    setNotice("");
    try {
      const { error } = await database().auth.updateUser(
        field === "username"
          ? { data: { username: value } }
          : field === "email"
            ? { email: value.trim() }
            : { password: value },
        { emailRedirectTo: window.location.origin + "/account" },
      );
      if (error) {
        setNotice(error.message);
        return;
      }
      if (field === "email") {
        setNotice(
          "Check your current and new inboxes for confirmation links to finish the change.",
        );
      } else {
        setActive("");
        notify(
          field === "password" ? "Password updated." : "Username updated.",
        );
      }
    } catch {
      setNotice("Could not save changes. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <aside className="profile-settings" aria-label="Account settings">
      <h2>Account settings</h2>
      {fields.map(({ key, label, value }) => (
        <div className="setting" key={key}>
          <button
            className="setting-toggle"
            disabled={busy}
            aria-expanded={key === active}
            onClick={() => {
              setActive(key === active ? "" : key);
              setNotice("");
            }}
          >
            <span>
              <small>{label}</small>
              {value}
            </span>
            <ChevronDown size={17} />
          </button>
          {key === active && (
            <form className="form-stack" onSubmit={(e) => save(e, key)}>
              {key === "username" ? (
                <UsernameField value={username} />
              ) : key === "email" ? (
                <label>
                  New email address
                  <input
                    type="email"
                    autoComplete="email"
                    name="email"
                    maxLength={254}
                    required
                  />
                </label>
              ) : (
                <PasswordField mode="reset" />
              )}
              {notice && <p role="status">{notice}</p>}
              <button className="solid" disabled={busy}>
                {busy
                  ? "Saving…"
                  : key === "email"
                    ? "Change email"
                    : "Save " + key}
              </button>
            </form>
          )}
        </div>
      ))}
    </aside>
  );
}
