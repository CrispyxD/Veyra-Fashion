"use client";
import {
  categories,
  samples,
  seasonal,
  shades,
  productColors,
  type Product,
  type CatalogOption,
} from "./catalog";

export const previewKey = "veyra-preview-products-v2";
export type EnquiryItem = Pick<
  Product,
  "id" | "name" | "category" | "image" | "color" | "gallery" | "description"
> & {
  size: string;
  quantity: number;
};
export type Enquiry = {
  customer_id?: string | null;
  inbox_hidden?: boolean;
  revision?: number;
  cancelled_items?: EnquiryItem[];
  cancelled?: boolean;
  completed?: boolean;
  stock_deducted?: boolean;
  items?: EnquiryItem[];
  attachments?: string[];
  id: string;
  created_at: string;
  name: string;
  email: string;
  subject: string;
  message: string;
};
export function readLocal<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function previewProducts() {
  const catalog = readLocal<Product[] | null>(previewKey, null);
  if (catalog) return catalog;
  const saved = readLocal<Product[]>("veyra-preview-products-v1", samples);
  const ids = new Set(saved.map((p) => p.id));
  return [...seasonal.filter((p) => !ids.has(p.id)), ...saved];
}
const optionKey = "veyra-catalog-options-v3";
export function previewOptions(): CatalogOption[] {
  const saved = readLocal<CatalogOption[] | null>(optionKey, null);
  const options =
    saved ??
    readLocal<CatalogOption[]>("veyra-catalog-options-v2", [
      ...categories.map((name) => ({
        kind: "category" as const,
        name,
        hex: null,
      })),
      ...Object.entries(shades).map(([name, hex]) => ({
        kind: "color" as const,
        name,
        hex,
      })),
      ...readLocal<CatalogOption[]>("veyra-options", []),
    ]);
  function add(option: CatalogOption) {
    if (!options.some((o) => o.kind === option.kind && o.name === option.name))
      options.push(option);
  }
  for (const p of previewProducts()) {
    for (const name of Object.keys(p.stock))
      add({ kind: "size", name, hex: null });
    if (saved) continue;
    add({ kind: "category", name: p.category, hex: null });
    add({ kind: "color", name: p.color, hex: p.color_hex ?? null });
    for (const [name, hex] of Object.entries(p.extra_colors || {}))
      add({ kind: "color", name, hex });
  }
  return options;
}

export function changePreviewOption(
  kind: CatalogOption["kind"],
  original: string | null,
  next: CatalogOption | null,
) {
  const options = previewOptions();
  const matches = (o: CatalogOption) => o.kind === kind && o.name === original;
  const remaining = options.filter((o) => !matches(o));
  if (original && !options.some(matches)) throw new Error("Option changed");
  if (
    next &&
    remaining.some(
      (o) =>
        o.kind === kind && o.name.toLowerCase() === next.name.toLowerCase(),
    )
  )
    throw new Error("Duplicate option");
  const products = previewProducts();
  const updated = products.map((p) => {
    if (kind === "size") {
      if (original && Object.hasOwn(p.stock, original))
        throw new Error("Size in use");
      return p;
    }
    if (
      !original ||
      !(kind === "category"
        ? p.category === original
        : productColors(p).includes(original))
    )
      return p;
    if (!next) throw new Error("Option in use");
    if (kind === "category") return { ...p, category: next.name };
    if (p.color === original)
      return { ...p, color: next.name, color_hex: next.hex };
    return {
      ...p,
      extra_colors: Object.fromEntries(
        Object.entries(p.extra_colors || {}).map(([name, hex]) =>
          name === original ? [next.name, next.hex!] : [name, hex],
        ),
      ),
    };
  });
  if (next) remaining.push(next);
  localStorage.setItem(optionKey, JSON.stringify(remaining));
  try {
    if (updated.some((p, i) => p !== products[i])) savePreview(updated);
  } catch (error) {
    localStorage.setItem(optionKey, JSON.stringify(options));
    throw error;
  }
}
export const previewMessages = () =>
  readLocal<Enquiry[]>("veyra-demo-inbox", []);

export type EnquiryAction =
  "complete" | "cancel" | "reopen" | "delete" | "archive";

export function updatePreviewEnquiry(message: Enquiry, action: EnquiryAction) {
  const current = previewMessages();
  const existing = current.find((m) => m.id === message.id);
  if (
    !existing ||
    Boolean(existing.completed) !== Boolean(message.completed) ||
    Boolean(existing.cancelled) !== Boolean(message.cancelled)
  )
    throw new Error("Enquiry changed");

  if (action === "archive") {
    if (!existing.completed && !existing.cancelled)
      throw new Error("Still pending");
    existing.inbox_hidden = true;
    localStorage.setItem("veyra-demo-inbox", JSON.stringify(current));
    return;
  }
  const completed = action === "complete";
  if (action === "delete" && !existing.completed && !existing.cancelled)
    throw new Error("Active enquiries cannot be deleted");
  const lines = existing.items ?? [];
  if (action === "reopen" && lines.some(({ id }) =>
    !previewProducts().some((product) => product.id === id)
  )) throw new Error("Product no longer available");
  const adjust =
    lines.length > 0 &&
    (completed || (action === "reopen" && existing.stock_deducted));
  const next =
    action === "delete"
      ? current.filter((m) => m !== existing)
      : current.map((m) =>
          m !== existing
            ? m
            : {
                ...m,
                cancelled: action === "cancel",
                completed,
                stock_deducted: completed && lines.length > 0,
              },
        );

  const key = "veyra-demo-inbox";
  if (!adjust) {
    localStorage.setItem(key, JSON.stringify(next));
    return;
  }
  const products = previewProducts().map((p) => ({
    ...p,
    stock: { ...p.stock },
  }));
  for (const { id, size, quantity } of lines) {
    const product = products.find((p) => p.id === id);
    if (
      !product ||
      !Number.isInteger(product.stock[size]) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      (completed && product.stock[size] < quantity)
    ) {
      throw Object.assign(new Error("Stock unavailable"), { code: "P1001" });
    }
    product.stock[size] += completed ? -quantity : quantity;
  }
  const previous = localStorage.getItem(key);
  localStorage.setItem(key, JSON.stringify(next));
  try {
    savePreview(products);
  } catch (error) {
    if (previous !== null) localStorage.setItem(key, previous);
    throw error;
  }
}
export function savePreview(products: Product[]) {
  localStorage.setItem(previewKey, JSON.stringify(products));
  window.dispatchEvent(new Event("catalog-change"));
}
