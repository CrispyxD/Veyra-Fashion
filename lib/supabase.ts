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
