import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Product, CatalogOption } from "./catalog";
import type { Enquiry } from "./preview";

type Table<Row, Insert> = {
  Row: Row;
  Insert: Insert;
  Update: Partial<Insert>;
  Relationships: [];
};
type StoreDatabase = {
  public: {
    Tables: {
      catalog_options: Table<CatalogOption, CatalogOption>;
      products: Table<Product & { created_at: string }, Product>;
      enquiries: Table<
        Enquiry,
        Omit<Enquiry, "id" | "created_at" | "customer_id">
      >;
    };
    Views: Record<never, never>;
    Functions: {
      cancel_customer_enquiry: {
        Args: { p_id: string; p_revision: number; p_line: number | null };
        Returns: undefined;
      };
      is_store_admin: { Args: Record<never, never>; Returns: boolean };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
export const configured = Boolean(url && key);
export const incomplete = Boolean(url) !== Boolean(key);

export function authErrorMessage(error: unknown, staff = false) {
  const failure = error as { code?: string; message?: string } | null;
  if (failure?.code === "captcha_failed" || /captcha/i.test(failure?.message ?? "")) {
    return staff
      ? "Supabase requires CAPTCHA, but this site has no CAPTCHA widget. Check Bot and Abuse Protection in Supabase Auth."
      : "We couldn’t complete the security check. Please contact the studio for help.";
  }
  switch (failure?.code) {
    case "invalid_credentials":
      return "Sign-in failed. Check your email and password.";
    case "email_not_confirmed":
      return "Confirm your email before signing in.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many requests. Wait a few minutes before trying again.";
    default:
      return !staff && error instanceof Error && error.name === "AuthApiError"
        ? error.message
        : "Could not complete the account request. Please try again.";
  }
}

export async function googleSignInEnabled() {
  if (!url || !key) return false;
  const response = await fetch(new URL("/auth/v1/settings", url), {
    headers: { apikey: key },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Auth settings unavailable");
  return (await response.json()).external?.google === true;
}
let client: SupabaseClient<StoreDatabase> | undefined;

export function database() {
  if (!url || !key) throw new Error("Complete the Supabase configuration.");
  return (client ??= createClient<StoreDatabase>(url, key));
}
