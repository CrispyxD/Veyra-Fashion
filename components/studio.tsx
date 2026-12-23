"use client";
import { useState } from "react";
import { ChevronDown, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useConfirmation } from "./confirmation";
import {
  money,
  stockCount,
  sizeEntries,
  searchProduct,
  productColors,
  colorHex,
  type Product,
  type CatalogOption,
} from "@/lib/catalog";
import { configured, database } from "@/lib/supabase";
import {
  changePreviewOption,
  previewProducts,
  savePreview,
  type Enquiry,
} from "@/lib/preview";
import { Photo, useStore } from "./store-shell";
import { EnquiryItems, CancelledItems, EnquiryStatus } from "./enquiry-items";
import { References } from "./gallery";

export function Options({
  sizes,
  kind,
  colors,
  categories,
  products,
  onChanged,
  onEdit,
}: {
  kind: CatalogOption["kind"];
  colors: Map<string, string>;
  categories: string[];
  sizes: string[];
  products: Product[];
  onEdit: (product: Product) => void;
  onChanged: () => Promise<void>;
}) {
  const names =
    kind === "size"
      ? sizes
      : kind === "category"
        ? categories
        : Array.from(colors.keys());
  const ask = useConfirmation();
  const { notify } = useStore();
  const [editing, setEditing] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(
    e: React.FormEvent<HTMLFormElement>,
    original: string | null,
  ) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name")).trim();
    if (
      !name ||
      names.some(
        (n) => n !== original && n.toLowerCase() === name.toLowerCase(),
      )
    ) {
      setFeedback("Choose a new " + kind + " name.");
      return;
    }
    const item = {
      kind,
      name,
      hex: kind === "color" ? String(data.get("hex")) : null,
    };
    if (await persist(original, item)) form.reset();
  }
  async function persist(original: string | null, item: CatalogOption | null) {
    if (busy) return false;
    setBusy(true);
    setFeedback("");
    try {
      if (configured) {
        const table = database().from("catalog_options");
        const query = original
          ? (item
              ? table.update({ name: item.name, hex: item.hex })
              : table.delete()
            )
              .eq("kind", kind)
              .eq("name", original)
          : table.insert(item!);
        const { error } = await query.select("name").single();
        if (error) throw error;
      } else {
        changePreviewOption(kind, original, item);
      }
      setEditing(null);
      await onChanged();
      const label =
        kind === "size" ? "Size" : kind === "category" ? "Category" : "Color";
      notify(
        item
          ? `${label} “${item.name}” ${original ? "updated" : "created"}.`
          : `${label} “${original}” deleted.`,
      );
      return true;
    } catch {
      setFeedback(
        item
          ? "Could not save this " +
              kind +
              ". Check for duplicates or refresh and retry."
          : "Could not delete this " +
              kind +
              ". Refresh and check its assigned products.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <form className="catalog-tools" onSubmit={(e) => submit(e, null)}>
        <input
          name="name"
          aria-label={"New " + kind + " name"}
          placeholder={"New " + kind + " name"}
          required
          maxLength={80}
        />
        {kind === "color" && (
          <input
            type="color"
            name="hex"
            aria-label="Color swatch"
            defaultValue="#753a31"
          />
        )}
        <button className="solid" disabled={busy || editing !== null}>
          <Plus size={16} />
          Add {kind}
        </button>
      </form>
      {kind === "size" && (
        <p>
          Choose sizes in the product editor and enter stock for each one.
          Remove a size from all products before renaming or deleting it.
        </p>
      )}
      <p role="status">{feedback}</p>
      {names.map((name) => {
        const matches = products.filter((p) =>
          kind === "size"
            ? Object.hasOwn(p.stock, name)
            : kind === "category"
              ? p.category === name
              : productColors(p).includes(name),
        );
        return (
          <details
            className="group-list"
            key={name}
            onToggle={(e) => {
              if (!e.currentTarget.open && editing === name) setEditing(null);
            }}
          >
            <summary className="option-line">
              {kind === "color" && (
                <i
                  className="swatch"
                  style={{ backgroundColor: colors.get(name) }}
                />
              )}
              <strong>{name}</strong>
              {kind === "color" && <small>{colors.get(name)}</small>}
              <span>
                {matches.length} {matches.length === 1 ? "product" : "products"}
              </span>
              <button
                type="button"
                className="icon"
                aria-label={"Edit " + kind + " " + name}
                title={
                  kind === "size" && matches.length
                    ? "Remove from products before renaming"
                    : "Edit " + kind
                }
                disabled={busy || (kind === "size" && matches.length > 0)}
                onClick={(e) => {
                  e.preventDefault();
                  e.currentTarget.closest("details")!.open = true;
                  setFeedback("");
                  setEditing(name);
                }}
              >
                <Pencil size={16} />
              </button>
              <button
                type="button"
                className="icon tw:text-wine"
                aria-label={"Delete " + kind + " " + name}
                title={"Delete " + kind}
                disabled={busy}
                onClick={async (e) => {
                  e.preventDefault();
                  if (matches.length) {
                    e.currentTarget.closest("details")!.open = true;
                    setFeedback(
                      "Reassign the products listed under “" +
                        name +
                        "” before deleting this " +
                        kind +
                        ".",
                    );
                    return;
                  }
                  if (
                    await ask({
                      title: "Delete " + kind + "?",
                      detail:
                        "“" +
                        name +
                        "” will be removed from the product editor. This cannot be undone.",
                      action: "Delete " + kind,
                    })
                  )
                    await persist(name, null);
                }}
              >
                <Trash2 size={16} />
              </button>
              <ChevronDown size={16} />
            </summary>
            {editing === name && (
              <form className="catalog-tools" onSubmit={(e) => submit(e, name)}>
                <input
                  autoFocus
                  name="name"
                  required
                  maxLength={80}
                  defaultValue={name}
                  aria-label={"Edit " + kind + " name"}
                />
                {kind === "color" && (
                  <input
                    type="color"
                    name="hex"
                    aria-label="Edit color swatch"
                    defaultValue={colors.get(name)}
                  />
                )}
                <button className="solid" disabled={busy}>
                  Save {kind}
                </button>
                <button
                  type="button"
                  className="outline"
                  disabled={busy}
                  onClick={() => {
                    setEditing(null);
                    setFeedback("");
                  }}
                >
                  Cancel
                </button>
                {matches.length > 0 && (
                  <small className="tw:w-full">
                    Changes apply to all products listed below.
                  </small>
                )}
              </form>
            )}
            {matches.map((p) => (
              <button
                className="group-item"
                key={p.id}
                onClick={() => onEdit(p)}
              >
                <span className="thumb">
                  <Photo src={p.image} alt="" />
                </span>
                <span>
                  {p.name}
                  <small>{productColors(p).join(", ")}</small>
                </span>
                <span>{money(p.price)}</span>
                <small>
                  {stockCount(p)} units · {p.published ? "Published" : "Draft"}
                </small>
                <Pencil size={15} />
              </button>
            ))}
            {!matches.length && <p>No products assigned yet.</p>}
          </details>
        );
      })}
    </>
  );
}

function StockForm({
  item,
  close,
  reload,
}: {
  item: Product;
  close: () => void;
  reload: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { notify } = useStore();
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const data = new FormData(e.currentTarget);
    const stock = Object.fromEntries(
      Object.keys(item.stock).map((size) => [size, Number(data.get(size))]),
    );
    try {
      if (configured) {
        const { error } = await database()
          .from("products")
          .update({ stock })
          .eq("id", item.id)
          .filter("stock", "eq", JSON.stringify(item.stock))
          .select("id")
          .single();
        if (error) throw error;
      } else {
        const all = previewProducts();
        if (
          JSON.stringify(all.find((p) => p.id === item.id)?.stock) !==
          JSON.stringify(item.stock)
        )
          throw new Error();
        savePreview(all.map((p) => (p.id === item.id ? { ...p, stock } : p)));
      }
      await reload();
      notify(`Stock updated for ${item.name}.`);
      close();
    } catch {
      setError(
        "Stock could not be saved. Refresh to check the latest quantities.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save} className="quick-stock">
      {sizeEntries(item).map(([size, n]) => (
        <label key={size}>
          {size}
          <input
            name={size}
            required
            type="number"
            defaultValue={n}
            min={0}
            max={99999}
          />
        </label>
      ))}
      <button disabled={busy} className="solid">
        Save stock
      </button>
      <button type="button" disabled={busy} onClick={close}>
        Cancel
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export function Inventory({
  products,
  edit,
  reload,
}: {
  products: Product[];
  edit?: (p: Product) => void;
  reload?: () => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All products");
  const [open, setOpen] = useState<Product | null>(null);
  const filters: Record<string, (p: Product) => boolean> = {
    "All products": () => true,
    Published: (p) => p.published,
    Drafts: (p) => !p.published,
    "Low stock": (p) => stockCount(p) > 0 && stockCount(p) <= 5,
    "Sold out": (p) => stockCount(p) === 0,
  };
  const rows = products.filter(
    (p) => filters[filter](p) && searchProduct(p, query),
  );
  return (
    <>
      <div className="overview tw:overflow-x-auto tw:rounded-xl tw:bg-white">
        {Object.entries(filters).map(([name, test]) => (
          <button
            key={name}
            aria-pressed={filter === name}
            onClick={() => {
              setFilter(name);
              setOpen(null);
            }}
          >
            {name}
            <strong>{products.filter(test).length}</strong>
          </button>
        ))}
      </div>
      <div className="catalog-tools">
        <label className="find">
          <Search size={17} />
          <input
            type="search"
            aria-label="Search inventory"
            placeholder="Search inventory"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <small>
          {rows.length} products · {rows.reduce((n, p) => n + stockCount(p), 0)}{" "}
          units
        </small>
      </div>
      <div className="stock-row headings tw:bg-[#efebe5] tw:px-3 tw:font-medium">
        <span>Product</span>
        <span>Color</span>
        <span>Price</span>
        <span>Stock</span>
        <span>Status</span>
      </div>
      {rows.map((p) => (
        <div
          key={p.id}
          className="stock-entry tw:transition-colors tw:hover:bg-white tw:md:px-3"
        >
          <div className="stock-row">
            <button
              className="item-name"
              aria-expanded={edit ? undefined : open?.id === p.id}
              onClick={() =>
                edit ? edit(p) : setOpen(open?.id === p.id ? null : p)
              }
            >
              <span className="thumb">
                <Photo src={p.image} alt="" />
              </span>
              <span>
                {p.name}
                <small>{p.category}</small>
              </span>
            </button>
            <span>
              {productColors(p).map((name) => (
                <i
                  className="swatch"
                  key={name}
                  title={name}
                  style={{ backgroundColor: colorHex(p, name) }}
                />
              ))}
              {productColors(p).join(", ")}
            </span>
            <span>{money(p.price)}</span>
            <button
              className="units"
              aria-expanded={open?.id === p.id}
              aria-label={
                (reload ? "Edit stock for " : "View stock for ") + p.name
              }
              onClick={() => setOpen(open?.id === p.id ? null : p)}
            >
              {stockCount(p)} units{" "}
              {reload ? <Pencil size={12} /> : <ChevronDown size={14} />}
            </button>
            <small className={p.published ? "published" : ""}>
              {p.published ? "Published" : "Draft"}
            </small>
            {edit && (
              <button
                className="icon"
                aria-label={"Edit " + p.name}
                onClick={() => edit(p)}
              >
                <Pencil size={16} />
              </button>
            )}
          </div>
          {open?.id === p.id &&
            (reload ? (
              <StockForm
                item={open}
                close={() => setOpen(null)}
                reload={reload}
              />
            ) : (
              <div className="demo-stock">
                <p>{p.description}</p>
                <strong>Stock by size</strong>
                {sizeEntries(p).map(([size, count]) => (
                  <span key={size}>
                    {size} · {count}
                  </span>
                ))}
              </div>
            ))}
        </div>
      ))}
      {!rows.length && <p>No products in this selection.</p>}
    </>
  );
}

function contactKey(m: Enquiry) {
  return m.customer_id || "guest:" + m.email.toLowerCase();
}

export function Customers({
  messages,
  busy,
  onDelete,
}: {
  messages: Enquiry[];
  busy: boolean;
  onDelete?: (m: Enquiry) => void;
}) {
  const [query, setQuery] = useState("");
  const [segment, setSegment] = useState("All contacts");
  const [order, setOrder] = useState("Latest enquiry");
  const contacts = new Map<
    string,
    { latest: Enquiry; count: number; history: Enquiry[] }
  >();
  for (const message of messages) {
    const key = contactKey(message);
    const contact = contacts.get(key);
    if (contact) {
      contact.count++;
      contact.history.push(message);
    } else contacts.set(key, { latest: message, count: 1, history: [message] });
  }
  const all = Array.from(contacts.values());
  const segments: Record<string, (count: number) => boolean> = {
    "All contacts": () => true,
    "One enquiry": (count) => count === 1,
    Returning: (count) => count > 1,
  };
  const rows = all.filter(
    ({ history, count }) =>
      segments[segment](count) &&
      history.some((m) =>
        (m.name + " " + m.email)
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      ),
  );
  if (order === "Most enquiries") rows.sort((a, b) => b.count - a.count);
  if (order === "Name A–Z")
    rows.sort((a, b) => a.latest.name.localeCompare(b.latest.name));
  return (
    <>
      <div className="overview segments tw:overflow-x-auto tw:rounded-xl tw:bg-white">
        {Object.entries(segments).map(([name, test]) => (
          <button
            key={name}
            aria-pressed={segment === name}
            onClick={() => setSegment(name)}
          >
            {name}
            <strong>{all.filter((c) => test(c.count)).length}</strong>
          </button>
        ))}
      </div>
      <div className="catalog-tools">
        <input
          aria-label="Search customers"
          type="search"
          placeholder="Search name or email"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Sort customers"
          value={order}
          onChange={(e) => setOrder(e.target.value)}
        >
          <option>Latest enquiry</option>
          <option>Most enquiries</option>
          <option>Name A–Z</option>
        </select>
        <small>{rows.length} contacts from enquiries</small>
      </div>
      {rows.map(({ latest, count, history }) => (
        <details
          key={contactKey(latest)}
          className="customer tw:px-3 tw:transition-colors tw:open:bg-white tw:hover:bg-white"
        >
          <summary>
            <strong>{latest.name}</strong>
            <span>{latest.email}</span>
            <small>
              {count} {count === 1 ? "enquiry" : "enquiries"}
            </small>
            <span>{new Date(latest.created_at).toLocaleDateString()}</span>
          </summary>
          {onDelete && (
            <a className="text-link" href={"mailto:" + latest.email}>
              Email customer
            </a>
          )}
          <h3>Enquiry history</h3>
          {history.map((m) => (
            <article className="history-entry" key={m.id}>
              <div className="history-meta">
                <EnquiryStatus
                  completed={m.completed}
                  cancelled={m.cancelled}
                />
                <small>
                  {new Date(m.created_at).toLocaleString()}{" "}
                  {m.inbox_hidden && " · Archived"}
                </small>
                {onDelete && (m.completed || m.cancelled) && (
                  <button
                    className="text-link"
                    disabled={busy}
                    onClick={() => onDelete(m)}
                  >
                    Delete
                  </button>
                )}
              </div>
              {m.email !== latest.email && <p>{m.email}</p>}
              <strong>{m.subject}</strong>
              <p>{m.message}</p>
              <EnquiryItems items={m.items} />
              <CancelledItems items={m.cancelled_items} />
              <References images={m.attachments} />
            </article>
          ))}
        </details>
      ))}
      {!rows.length && (
        <p>
          No matching contacts. Customers appear here after their first enquiry.
        </p>
      )}
    </>
  );
}
