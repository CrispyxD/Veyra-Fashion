"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, LogOut, RefreshCw } from "lucide-react";
import { configured, database, googleSignInEnabled } from "@/lib/supabase";
import type { Enquiry } from "@/lib/preview";
import { EnquiryItems, EnquiryStatus, CancelledItems } from "./enquiry-items";
import { AccountSettings, UsernameField } from "./account-settings";
import { useConfirmation } from "./confirmation";
import { PasswordField } from "./password-field";
import { Photo, useStore } from "./store-shell";

const titles = {
  login: "Sign in",
  register: "Create account",
  forgot: "Reset password",
  reset: "Set new password",
};

export function Account() {
  const { user, recovering, finishRecovery, notify, bag } = useStore();
  const [screen, setScreen] = useState<keyof typeof titles>("login");
  const [busy, setBusy] = useState(false);
  const [openingGoogle, setOpeningGoogle] = useState(false);
  const [status, setStatus] = useState("");
  const mode = recovering && user ? "reset" : screen;

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    if (
      params.has("error") ||
      new URLSearchParams(window.location.search).has("error")
    ) {
      const frame = requestAnimationFrame(() =>
        setStatus("Sign-in was not completed. Try again or use email."),
      );
      return () => cancelAnimationFrame(frame);
    }
  }, []);

  async function continueWithGoogle() {
    if (busy) return;
    setBusy(true);
    setOpeningGoogle(true);
    setStatus("");
    try {
      if (!(await googleSignInEnabled())) {
        setStatus("Google sign-in is unavailable. Please use email for now.");
        return;
      }
      const { error } = await database().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin + "/account" },
      });
      if (error) throw error;
    } catch {
      setStatus("Could not open Google sign-in. Try again or use email.");
    } finally {
      setOpeningGoogle(false);
      setBusy(false);
    }
  }

  function switchTo(next: keyof typeof titles) {
    setScreen(next);
    setStatus("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const url = window.location.origin + "/account";
    const auth = database().auth;
    setBusy(true);
    setStatus("");
    try {
      if (mode === "register") {
        const full_name = String(data.get("name") ?? "").trim();
        if (!full_name) return setStatus("Enter your name.");
        const { data: registration, error } = await auth.signUp({
          email,
          password,
          options: {
            data: { full_name, username: String(data.get("username")).trim() },
            emailRedirectTo: url,
          },
        });
        if (error) throw error;
        switchTo("login");
        if (registration.session) notify("Account created.");
        else
          setStatus(
            "Check your email for a confirmation link. If you already have an account, sign in below.",
          );
      } else if (mode === "forgot") {
        const { error } = await auth.resetPasswordForEmail(email, {
          redirectTo: url,
        });
        if (error) throw error;
        setStatus(
          "If an account exists, check your email for a password reset link.",
        );
      } else if (mode === "reset") {
        const { error } = await auth.updateUser({ password });
        if (error) throw error;
        finishRecovery();
        switchTo("login");
        notify("Password updated.");
      } else {
        const { error } = await auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        notify("Signed in.");
      }
    } catch (error) {
      setStatus(
        error instanceof Error && error.name === "AuthApiError"
          ? error.message
          : "Could not reach the account service. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      const { error } = await database().auth.signOut({ scope: "local" });
      if (error) throw error;
      switchTo("login");
      notify("Signed out.");
    } catch {
      setStatus("Could not sign out. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!configured)
    return (
      <section className="access section">
        <h1>My account</h1>
        <p>
          Accounts are unavailable in this preview. You can still shop as a
          guest.
        </p>
        <Link href="/products" className="solid">
          Shop the collection
        </Link>
      </section>
    );
  if (user === undefined)
    return (
      <p className="section" role="status">
        Opening account…
      </p>
    );
  if (user && !recovering)
    return (
      <section className="section account-history">
        <div className="section-title">
          <h1>
            My account<span>.</span>
          </h1>
          <button className="outline tw:hover:bg-red-700 tw:hover:text-[#faf9f6]" onClick={signOut} disabled={busy}>
            <LogOut size={16} />
            Sign out
          </button>
        </div>
        {bag.length > 0 && (
          <Link
            className="solid tw:mb-5"
            href="/contact?subject=Product%20enquiry&bag=1"
          >
            Continue with my bag <ArrowRight size={16} />
          </Link>
        )}
        {status && <p role="alert">{status}</p>}
        <div className="account-grid" key={user.id}>
          <AccountSettings user={user} />
          <History id={user.id} />
        </div>
      </section>
    );
  return (
    <section className="contact-layout">
      <div className="contact-photo">
        <Photo src="/city.jpg" alt="" eager />
      </div>
      <div className="contact-content account-form">
        <h1>
          {titles[mode]}
          <span>.</span>
        </h1>
        <p>
          {mode === "forgot"
            ? "Enter your email to request a reset link."
            : mode === "reset"
              ? "Choose a new password for your account."
              : "Keep track of the pieces you’ve asked about and check your enquiry status."}
        </p>
        {(mode === "login" || mode === "register") && (
          <>
            <button
              type="button"
              className="outline google-auth"
              disabled={busy}
              onClick={continueWithGoogle}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.09-1.92 3.27-4.75 3.27-8.1Z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.37c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.82 6.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37Z"
                />
              </svg>
              {openingGoogle ? "Opening Google…" : "Continue with Google"}
            </button>
            <div className="auth-divider">or use email</div>
          </>
        )}
        {status && (
          <p className="auth-status" role="status">
            {status}
          </p>
        )}
        <form key={mode} className="form-stack" onSubmit={submit}>
          {mode === "register" && (
            <label>
              Full name
              <input name="name" autoComplete="name" required maxLength={100} />
            </label>
          )}
          {mode === "register" && <UsernameField />}
          {mode !== "reset" && (
            <label>
              Email address
              <input
                type="email"
                name="email"
                required
                autoComplete="email"
                maxLength={254}
              />
            </label>
          )}
          {mode !== "forgot" && <PasswordField mode={mode} />}
          <button className="solid wide" disabled={busy}>
            {busy && !openingGoogle
              ? "Please wait…"
              : mode === "forgot"
                ? "Send reset link"
                : mode === "reset"
                  ? "Save password"
                  : titles[mode]}
            <ArrowRight size={16} />
          </button>
        </form>
        <div className="tw:mt-5 tw:flex tw:flex-wrap tw:justify-between tw:gap-3">
          {mode === "login" ? (
            <>
              <button
                className="text-link"
                disabled={busy}
                onClick={() => switchTo("register")}
              >
                Create account
              </button>
              <button
                className="text-link"
                disabled={busy}
                onClick={() => switchTo("forgot")}
              >
                Forgot password?
              </button>
            </>
          ) : mode === "reset" ? (
            <button className="text-link" disabled={busy} onClick={signOut}>
              Sign out
            </button>
          ) : (
            <button
              className="text-link"
              disabled={busy}
              onClick={() => switchTo("login")}
            >
              Back to sign in
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

type HistoryItem = Pick<
  Enquiry,
  | "id"
  | "subject"
  | "created_at"
  | "message"
  | "completed"
  | "cancelled"
  | "items"
  | "cancelled_items"
  | "revision"
>;

function History({ id }: { id: string }) {
  const ask = useConfirmation();
  const { notify } = useStore();
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [loadedVersion, setLoadedVersion] = useState(-1);
  const [coolingDown, setCoolingDown] = useState(false);
  const refreshing = loadedVersion !== version || coolingDown;
  useEffect(() => {
    if (!coolingDown) return;
    const timer = window.setTimeout(() => setCoolingDown(false), 1200);
    return () => window.clearTimeout(timer);
  }, [coolingDown]);

  useEffect(() => {
    if (busy || refreshing) return;
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [busy, refreshing]);

  function refresh() {
    setVersion((v) => v + 1);
  }
  async function cancel(row: HistoryItem, index: number | null) {
    const item = index === null ? null : row.items?.[index];
    if (
      busy ||
      !(await ask({
        title: item ? "Cancel this piece?" : "Cancel enquiry?",
        detail: item
          ? `Remove ${item.quantity} × ${item.name} (${item.color}, ${item.size})? Your other pieces will stay pending.`
          : "The studio will stop processing this enquiry. It will stay in your history.",
        action: item ? "Cancel piece" : "Cancel enquiry",
        dismiss: item ? "Keep piece" : "Keep enquiry",
      }))
    )
      return;
    setBusy(true);
    try {
      const { error } = await database().rpc("cancel_customer_enquiry", {
        p_id: row.id,
        p_revision: row.revision ?? 0,
        p_line: index,
      });
      if (error) throw error;
      notify(item ? "Piece cancelled." : "Enquiry cancelled.");
    } catch {
      notify("Could not cancel. Check the latest enquiry status.");
    } finally {
      refresh();
      setBusy(false);
    }
  }
  const [rows, setRows] = useState<HistoryItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let stale = false;
    async function load() {
      const { data, error } = await database()
        .from("enquiries")
        .select(
          "id,subject,created_at,message,completed,cancelled,items,cancelled_items,revision",
        )
        .eq("customer_id", id)
        .order("created_at", { ascending: false });
      if (stale) return;
      setFailed(Boolean(error));
      if (!error) setRows(data);
    }
    void load()
      .catch(() => {
        if (!stale) setFailed(true);
      })
      .finally(() => {
        if (!stale) setLoadedVersion(version);
      });
    return () => {
      stale = true;
    };
  }, [id, version]);
  return (
    <div className="inbox">
      <div className="history-meta">
        <h2>My enquiries</h2>
        <button
          className="text-link history-refresh"
          aria-busy={refreshing}
          disabled={busy || refreshing}
          onClick={() => {
            setCoolingDown(true);
            refresh();
          }}
        >
          <RefreshCw size={15} aria-hidden="true" />
          Refresh
        </button>
      </div>
      {failed ? (
        <p role="alert">Could not load enquiries. Select Refresh to try again.</p>
      ) : !rows ? (
        <p role="status">Loading enquiries…</p>
      ) : !rows.length ? (
        <>
          <p>Enquiries you send while signed in will appear here.</p>
          <Link href="/products" className="solid tw:mt-5">
            Shop the collection
          </Link>
        </>
      ) : (
        rows.map((row) => (
          <article key={row.id}>
            <div className="history-meta">
              <EnquiryStatus
                completed={row.completed}
                cancelled={row.cancelled}
              />
              <small>
                {new Date(row.created_at).toLocaleDateString(undefined, {
                  dateStyle: "medium",
                })}
              </small>
            </div>
            <h3>{row.subject}</h3>
            <p>{row.message}</p>
            <EnquiryItems
              items={row.items}
              busy={busy}
              onCancel={
                !row.completed && !row.cancelled && (row.items?.length ?? 0) > 1
                  ? (index) => cancel(row, index)
                  : undefined
              }
            />
            <CancelledItems items={row.cancelled_items} />
            {!row.completed && !row.cancelled && (
              <button
                className="text-link tw:mt-5"
                disabled={busy}
                onClick={() => cancel(row, null)}
              >
                Cancel enquiry
              </button>
            )}
          </article>
        ))
      )}
    </div>
  );
}
