import { seasonal } from "./seasonal";
export { seasonal };

export const categories = ["Outerwear", "Tailoring", "Accessories"] as const;
export type Category = string;
export type CatalogOption = {
  kind: "category" | "color" | "size";
  name: string;
  hex: string | null;
};
export const shades: Record<string, string> = {
  Cognac: "#a3542d",
  Graphite: "#545253",
  Espresso: "#513429",
  Sand: "#cfb69c",
  Black: "#242324",
  "Stone check": "#b9b3aa",
  Oat: "#dfd6c4",
  Tortoiseshell: "#734327",
};
export function productColors(p: Product) {
  return [p.color, ...Object.keys(p.extra_colors || {})].filter(Boolean);
}
export function colorHex(p: Product, name: string) {
  return (
    (name === p.color ? p.color_hex : p.extra_colors?.[name]) ||
    shades[name] ||
    "#98877a"
  );
}
const clothing = [
  "XXXS",
  "XXS",
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "2XL",
  "3XL",
  "4XL",
  "5XL",
  "One size",
];
export function compareSizes(a: string, b: string) {
  const rank = (s: string) =>
    clothing.includes(s) ? clothing.indexOf(s) : clothing.length;
  return rank(a) - rank(b) || a.localeCompare(b, "en", { numeric: true });
}
export function sizeEntries(p: Product) {
  return Object.entries(p.stock).sort(([a], [b]) => compareSizes(a, b));
}
export function stockCount(p: Product) {
  return Object.values(p.stock).reduce((sum, n) => sum + n, 0);
}
export function searchProduct(p: Product, query: string) {
  const label = [p.name, p.category, ...productColors(p)]
    .join(" ")
    .toLowerCase();
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((word) => label.includes(word));
}
export type Product = {
  id: string;
  name: string;
  category: Category;
  price: number;
  color: string;
  extra_colors?: Record<string, string>;
  color_hex?: string | null;
  created_at?: string;
  image: string;
  gallery?: string[];
  description: string;
  stock: Record<string, number>;
  published: boolean;
};
const looks: [string, Category, number, string, string, string][] = [
  [
    "The Boulevard Coat",
    "Outerwear",
    245,
    "Cognac",
    "coat",
    "A long, clean line in warm cognac. Wear it open over a fine knit or buttoned to the collar.",
  ],
  [
    "The Relaxed Blazer",
    "Tailoring",
    165,
    "Graphite",
    "blazer",
    "An easy, oversized layer with a softly structured shoulder and room for a crisp shirt.",
  ],
  [
    "The Fold Bag",
    "Accessories",
    125,
    "Espresso",
    "bag",
    "A compact top-handle silhouette with a curved flap and a polished finish.",
  ],
  [
    "The City Trench",
    "Outerwear",
    215,
    "Sand",
    "walk",
    "A sweeping trench with a loose belt and an easy drape, made for layering.",
  ],
  [
    "The Studio Jacket",
    "Outerwear",
    190,
    "Black",
    "leather",
    "A sharp dark jacket with a smooth finish and a slightly boxy shape.",
  ],
  [
    "The Check Coat",
    "Outerwear",
    230,
    "Stone check",
    "portrait",
    "Soft grey checks and a simple, straight silhouette over your everyday layers.",
  ],
  [
    "The Longline Jacket",
    "Tailoring",
    185,
    "Oat",
    "trench",
    "A light neutral jacket with clean lapels and a relaxed fit through the body.",
  ],
  [
    "The Frame Shades",
    "Accessories",
    85,
    "Tortoiseshell",
    "campaign",
    "Warm-toned frames with a softly squared lens and a sculptural profile.",
  ],
];
const originals: Product[] = looks.map(
  ([name, category, price, color, file, description], index) => ({
    id: `00000000-0000-4000-8000-00000000000${index + 1}`,
    name,
    category,
    price,
    color,
    image: `/${file}.jpg`,
    description,
    stock:
      category === "Accessories"
        ? ({ "One size": 7 } as Record<string, number>)
        : { XS: 3, S: 5, M: 5, L: 3, XL: 2 },
    published: true,
  }),
);
export const samples = [...seasonal, ...originals];
export const money = (amount: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(amount);
