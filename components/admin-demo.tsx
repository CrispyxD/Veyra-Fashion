"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  Eye,
  Inbox,
  Package,
  Palette,
  Ruler,
  Tags,
  Users,
} from "lucide-react";
import {
  compareSizes,
  colorHex,
  money,
  productColors,
  samples,
} from "@/lib/catalog";
import type { Enquiry } from "@/lib/preview";
import { Customers, Inventory } from "./studio";
import { EnquiryItems } from "./enquiry-items";
import { Photo, Wordmark } from "./store-shell";

const tabs = [
  ["Products", Package],
  ["Categories", Tags],
  ["Colors", Palette],
  ["Sizes", Ruler],
  ["Customers", Users],
  ["Inbox", Inbox],
] as const;
const folders = ["Active", "Completed", "Cancelled"] as const;
type Folder = (typeof folders)[number];
const products = samples.map((product, index) => {
  if (index === 4) return { ...product, published: false };
  if (index !== 1 && index !== 3) return product;
  const stock = Object.fromEntries(
    Object.keys(product.stock).map((size, i) => [
      size,
      index === 1 && i === 0 ? 3 : 0,
    ]),
  );
  return { ...product, stock };
});

function example(
  day: number,
  name: string,
  item: number,
  folder: Folder,
  message: string,
): Enquiry {
  const product = products[item];
  return {
    id: String(day),
    name,
    email: name.split(" ")[0].toLowerCase() + "@example.invalid",
    created_at: new Date(Date.UTC(2026, 10, day, 10)).toISOString(),
    subject: "Product enquiry",
    message,
    completed: folder === "Completed",
    cancelled: folder === "Cancelled",
    items: [{ ...product, size: Object.keys(product.stock)[0], quantity: 1 }],
  };
}
const messages = [
  example(
    18,
    "Mira Lee",
    0,
    "Active",
    "Could you tell me the length of this dress?",
  ),
  example(
    17,
    "Alex Reed",
    2,
    "Active",
    "Is gift wrapping available for this piece?",
  ),
  example(
    16,
    "Sam Lane",
    5,
    "Completed",
    "I’d like to collect this jacket on Friday.",
  ),
  example(
    14,
    "Mira Lee",
    1,
    "Cancelled",
    "Could you hold this knit until the weekend?",
  ),
];

function Groups({ colors, sizes }: { colors: boolean; sizes: boolean }) {
  const names = (p: (typeof products)[number]) =>
    sizes ? Object.keys(p.stock) : colors ? productColors(p) : [p.category];
  return [...new Set(products.flatMap(names))]
    .sort(sizes ? compareSizes : undefined)
    .map((name) => {
      const matches = products.filter((p) => names(p).includes(name));
      return (
        <details key={name} className="group-list">
          <summary className="option-line">
            {colors && (
              <i
                className="swatch"
                style={{ backgroundColor: colorHex(matches[0], name) }}
              />
            )}
            <strong>{name}</strong>
            <span>
              {matches.length} {matches.length === 1 ? "product" : "products"}
            </span>
            <ChevronDown size={16} />
          </summary>
          {matches.map((p) => (
            <div className="demo-piece" key={p.id}>
              <span className="thumb">
                <Photo src={p.image} alt="" />
              </span>
              {p.name} <strong>{money(p.price)}</strong>
            </div>
          ))}
        </details>
      );
    });
}

function DemoInbox() {
  const [folder, setFolder] = useState<Folder>("Active");
  const inFolder = (name: Folder) =>
    messages.filter(
      (m) =>
        (m.completed ? "Completed" : m.cancelled ? "Cancelled" : "Active") ===
        name,
    );
  return (
    <div className="inbox">
      <div className="filters">
        {folders.map((name) => (
          <button
            key={name}
            aria-pressed={folder === name}
            onClick={() => setFolder(name)}
          >
            {name} ({inFolder(name).length})
          </button>
        ))}
      </div>
      {inFolder(folder).map((m) => (
        <article key={m.id}>
          <small>
            {new Date(m.created_at).toLocaleDateString("en-US", {
              timeZone: "UTC",
              dateStyle: "medium",
            })}{" "}
            · {m.subject}
          </small>
          <h3>{m.name}</h3>
          <p>{m.message}</p>
          <EnquiryItems items={m.items} />
        </article>
      ))}
    </div>
  );
}

export function AdminDemo() {
  const [tab, setTab] = useState<(typeof tabs)[number][0]>("Products");
  return (
    <>
      <p className="demo-notice">
        <span>
          Read-only admin demo by{" "}
          <a
            href="https://crispyxd.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
          >
            crispyxd
          </a>
          .
        </span>{" "}
        <span>
          All products, customers and enquiries are fictional. Editing is
          disabled.
        </span>
      </p>
      <div className="studio demo-studio">
        <aside>
          <Wordmark />
          <p className="studio-label">Admin demo</p>
          <nav aria-label="Demo sections">
            {tabs.map(([name, Icon]) => (
              <button
                key={name}
                aria-pressed={tab === name}
                onClick={() => {
                  setTab(name);
                  window.scrollTo({ top: 0, behavior: "instant" });
                }}
              >
                <Icon size={17} />
                {name}
              </button>
            ))}
          </nav>
          <Link href="/" className="studio-signout">
            <ArrowLeft size={16} />
            Back to shop
          </Link>
        </aside>
        <section className="workspace">
          <div className="section-title">
            <h1>
              {tab}
              <span>.</span>
            </h1>
            <span className="demo-badge">
              <Eye size={15} />
              Read-only demo
            </span>
          </div>
          {tab === "Products" && <Inventory products={products} />}
          {(tab === "Sizes" || tab === "Categories" || tab === "Colors") && (
            <Groups
              sizes={tab === "Sizes"}
              key={tab}
              colors={tab === "Colors"}
            />
          )}
          {tab === "Customers" && (
            <Customers messages={messages} busy={false} />
          )}
          {tab === "Inbox" && <DemoInbox />}
        </section>
      </div>
    </>
  );
}
