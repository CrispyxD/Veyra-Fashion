"use client";
import { useConfirmation } from "./confirmation";
import { PasswordField } from "./password-field";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  RotateCcw,
  Trash2,
  Archive,
  Plus,
  X,
  Package,
  Palette,
  Ruler,
  Tags,
  Users,
  Inbox,
  LogOut,
} from "lucide-react";
import {
  shades,
  productColors,
  compareSizes,
  type CatalogOption,
  type Product,
} from "@/lib/catalog";
import {
  authErrorMessage,
  configured,
  database,
  incomplete,
} from "@/lib/supabase";
import {
  previewOptions,
  previewMessages,
  updatePreviewEnquiry,
  previewProducts,
  savePreview,
  type Enquiry,
  type EnquiryAction,
} from "@/lib/preview";
import { Photo, useStore, Wordmark } from "./store-shell";
import { CancelledItems, EnquiryItems } from "./enquiry-items";
import { References } from "./gallery";

import { Inventory, Customers, Options } from "./studio";
type Access = "loading" | "login" | "admin" | "denied" | "error";
const fresh = (): Product => ({
  id: crypto.randomUUID(),
  name: "",
  description: "",
  category: "",
  price: 0,
  color: "",
  image: "",
  published: false,
  stock: {},
});
function fileUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function Admin() {
  const ask = useConfirmation();
  const { refresh, notify } = useStore();
  const [access, setAccess] = useState<Access>("loading");
  const [products, setProducts] = useState<Product[]>([]);
  const [messages, setMessages] = useState<Enquiry[]>([]);
  const [folder, setFolder] = useState<"Active" | "Completed" | "Cancelled">(
    "Active",
  );
  const folders = {
    Active: messages.filter((m) => !m.completed && !m.cancelled),
    Completed: messages.filter((m) => m.completed && !m.inbox_hidden),
    Cancelled: messages.filter((m) => m.cancelled && !m.inbox_hidden),
  };
  const visibleMessages = folders[folder];
  const [options, setOptions] = useState<CatalogOption[]>([]);
  const categoryNames = Array.from(
    new Set([
      ...products.map((p) => p.category),
      ...options.filter((o) => o.kind === "category").map((o) => o.name),
    ]),
  );
  const colors = new Map<string, string>();
  for (const p of products)
    if (p.color_hex || !colors.has(p.color))
      colors.set(p.color, p.color_hex || shades[p.color] || "#98877a");
  for (const p of products)
    for (const [name, hex] of Object.entries(p.extra_colors || {}))
      colors.set(name, hex);
  for (const o of options) if (o.hex) colors.set(o.name, o.hex);
  const [tab, setTab] = useState("Products");
  const [draft, setDraft] = useState<Product | null>(null);
  const savedProduct = products.find((p) => p.id === draft?.id);
  const [deletingProduct, setDeletingProduct] = useState(false);
  const sizes = [
    ...new Set([
      ...options.filter((o) => o.kind === "size").map((o) => o.name),
      ...products.flatMap((p) => Object.keys(p.stock)),
    ]),
  ].sort(compareSizes);
  const selectedSizes = draft
    ? Object.keys(draft.stock).sort(compareSizes)
    : [];
  const [photos, setPhotos] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  // A response from an earlier session must never restore the staff view.
  const loadId = useRef(0);
  const load = useCallback(async () => {
    const request = ++loadId.current;
    if (incomplete) {
      setAccess("error");
      setStatus("Set both Supabase environment values.");
      return;
    }
    if (!configured) {
      setProducts(previewProducts());
      setOptions(previewOptions());
      setMessages(previewMessages());
      setAccess("admin");
      return;
    }
    try {
      const db = database();
      const {
        data: { session },
        error: sessionError,
      } = await db.auth.getSession();
      if (request !== loadId.current) return;
      if (sessionError) throw sessionError;
      if (!session) {
        setAccess("login");
        return;
      }
      const { data: staff, error } = await db.rpc("is_store_admin");
      if (request !== loadId.current) return;
      if (error) throw error;
      if (!staff) {
        setAccess("denied");
        return;
      }
      const [catalog, inbox, choices] = await Promise.all([
        db
          .from("products")
          .select("*")
          .order("created_at", { ascending: false })
          .order("id"),
        db
          .from("enquiries")
          .select("*")
          .order("created_at", { ascending: false }),
        db.from("catalog_options").select("*").order("name"),
      ]);
      if (request !== loadId.current) return;
      if (choices.error) throw choices.error;
      setOptions(choices.data);
      if (catalog.error || inbox.error) throw catalog.error || inbox.error;
      setProducts(catalog.data as Product[]);
      setMessages(inbox.data as Enquiry[]);
      setAccess("admin");
    } catch {
      if (request !== loadId.current) return;
      setAccess("error");
      setStatus(
        "Could not load store administration. Check the connection and Supabase schema.",
      );
    }
  }, [setStatus, setAccess, setProducts, setOptions, setMessages]);
  useEffect(() => {
    if (!configured) {
      const initial = requestAnimationFrame(() => void load());
      return () => cancelAnimationFrame(initial);
    }
    let pending: ReturnType<typeof setTimeout> | undefined;
    let sessionUser: string | undefined;
    const {
      data: { subscription },
    } = database().auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user.id;
      if (event === "SIGNED_OUT" || (sessionUser && sessionUser !== nextUser)) {
        clearTimeout(pending);
        loadId.current++;
        setAccess(nextUser ? "loading" : "login");
        setProducts([]);
        setMessages([]);
        setDraft(null);
        setOptions([]);
        setPhotos([]);
        setStatus("");
      }
      sessionUser = nextUser;
      if (event === "SIGNED_IN" || event === "INITIAL_SESSION") {
        clearTimeout(pending);
        pending = setTimeout(() => void load(), 0);
      }
    });
    return () => {
      clearTimeout(pending);
      subscription.unsubscribe();
    };
  }, [load]);
  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setStatus("");
    try {
      const { error } = await database().auth.signInWithPassword({
        email: String(data.get("email")).trim(),
        password: String(data.get("password")),
      });
      if (error) throw error;
    } catch (error) {
      setStatus(authErrorMessage(error, true));
    } finally {
      setBusy(false);
    }
  }
  async function updateEnquiry(message: Enquiry, action: EnquiryAction) {
    if (busy) return;
    const deleting = action === "delete";
    const archiving = action === "archive";
    if (
      archiving &&
      !(await ask({
        title: "Archive enquiry?",
        detail:
          "Remove this enquiry from the inbox and keep it in customer history.",
        action: "Archive",
      }))
    )
      return;
    if (
      deleting &&
      ((!message.completed && !message.cancelled) ||
        !(await ask({
          title: "Delete enquiry?",
          detail: `This permanently removes the enquiry from ${message.name} and its photos from both the inbox and customer history.`,
          action: "Delete enquiry",
        })))
    )
      return;

    const completed = action === "complete";
    setBusy(true);
    setStatus("");
    try {
      if (configured) {
        const table = database().from("enquiries");
        const change = deleting
          ? table.delete()
          : table.update(
              archiving
                ? { inbox_hidden: true }
                : { completed, cancelled: action === "cancel" },
            );
        const { error } = await change
          .eq("id", message.id)
          .eq("revision", message.revision ?? 0)
          .eq("inbox_hidden", Boolean(message.inbox_hidden))
          .eq("cancelled", Boolean(message.cancelled))
          .eq("completed", Boolean(message.completed))
          .select("id")
          .single();
        if (error) throw error;
      } else {
        updatePreviewEnquiry(message, action);
      }
      await load();
      if (archiving) {
        notify("Enquiry archived. History saved in Customers.");
        return;
      }
      const units =
        message.items?.reduce((sum, line) => sum + line.quantity, 0) ?? 0;
      if (action === "cancel") {
        notify("Enquiry cancelled. Stock unchanged.");
        return;
      }
      if (!deleting && units && (completed || message.stock_deducted))
        refresh();
      const count = units + (units === 1 ? " unit" : " units");
      notify(
        deleting
          ? "Enquiry deleted."
          : completed
            ? units
              ? `Enquiry completed. Stock reduced by ${count}.`
              : "Enquiry completed."
            : message.stock_deducted
              ? `Enquiry reopened. Restored ${count}.`
              : "Enquiry reopened.",
      );
    } catch (error) {
      await load();
      setStatus(
        (error as { code?: string })?.code === "P1001"
          ? "A size is missing or has insufficient stock. Check inventory and try again. No stock was changed."
          : "Could not update the enquiry. Check the refreshed inbox and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  function edit(product: Product) {
    window.scrollTo(0, 0);
    setDraft({ ...product, stock: { ...product.stock } });
    setPhotos([]);
    setStatus("");
  }
  async function deleteProduct(product: Product) {
    if (busy || !(await ask({
      title: "Delete product?",
      detail: `Permanently delete “${product.name}” and its stock? Past enquiries and images will remain, but enquiries containing this product cannot be reopened.`,
      action: "Delete product",
    }))) return;

    setBusy(true);
    setDeletingProduct(true);
    setStatus("");
    const pending = "Complete or cancel pending enquiries for this product before deleting it.";
    try {
      if (configured) {
        const { error } = await database().from("products").delete()
          .eq("id", product.id).select("id").single();
        if (error) throw error;
      } else {
        if (previewMessages().some((m) => !m.completed && !m.cancelled &&
          m.items?.some((line) => line.id === product.id))) {
          notify(pending);
          return;
        }
        savePreview(previewProducts().filter((p) => p.id !== product.id));
      }
      setDraft(null);
      setPhotos([]);
      await load();
      refresh();
      notify(`${product.name} deleted.`);
    } catch (error) {
      notify((error as { code?: string })?.code === "P1002"
        ? pending : "Could not delete the product. Refresh inventory and try again.");
    } finally {
      setDeletingProduct(false);
      setBusy(false);
    }
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || busy) return;
    if (!selectedSizes.length) {
      setStatus("Choose at least one size.");
      return;
    }
    const product = {
      ...draft,
      name: draft.name.trim(),
      color: draft.color.trim(),
      color_hex: draft.color_hex || shades[draft.color] || null,
      description: draft.description.trim(),
    };
    if (
      !product.name ||
      !product.category ||
      !product.color ||
      !product.description
    ) {
      setStatus("Complete the name, category, color and description.");
      return;
    }
    const images = [product.image, ...(product.gallery || [])].filter(Boolean);
    if (images.length + photos.length > 8) {
      setStatus("Choose up to eight product photos.");
      return;
    }
    if (
      photos.some(
        (photo) =>
          !["image/jpeg", "image/png", "image/webp"].includes(photo.type) ||
          photo.size > (configured ? 4 : 1) * 1024 * 1024,
      )
    ) {
      setStatus(
        "Choose JPEG, PNG or WebP images up to " +
          (configured ? 4 : 1) +
          " MB each.",
      );
      return;
    }
    const uploaded: string[] = [];
    setBusy(true);
    setStatus("");
    try {
      for (const photo of photos) {
        if (!configured) {
          images.push(await fileUrl(photo));
          continue;
        }
        const bucket = database().storage.from("product-images");
        const path =
          product.id +
          "/" +
          crypto.randomUUID() +
          "." +
          photo.type.split("/")[1];
        const { error } = await bucket.upload(path, photo, {
          contentType: photo.type,
        });
        if (error) throw error;
        uploaded.push(path);
        images.push(bucket.getPublicUrl(path).data.publicUrl);
      }
      product.image = images[0] || "/coat.jpg";
      product.gallery = images.slice(1);
      if (configured) {
        const { error } = await database().from("products").upsert(product);
        if (error) throw error;
        uploaded.length = 0;
      } else {
        const current = previewProducts();
        savePreview(
          current.some((p) => p.id === product.id)
            ? current.map((p) => (p.id === product.id ? product : p))
            : [product, ...current],
        );
      }
      setDraft(null);
      setPhotos([]);
      notify(
        products.some((p) => p.id === product.id)
          ? `${product.name} updated.`
          : `${product.name} created.`,
      );
      await load();
      refresh();
    } catch {
      if (uploaded.length)
        await database().storage.from("product-images").remove(uploaded);
      setStatus(
        "Changes could not be saved. Check the connection or try a smaller image.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (access !== "admin")
    return (
      <section className="access section">
        <Wordmark />
        <h1>
          Store administration<span>.</span>
        </h1>
        {access === "loading" && <p>Loading workspace…</p>}
        {access === "login" && (
          <form className="form-stack" onSubmit={signIn}>
            <label>
              Email address
              <input
                name="email"
                type="email"
                required
                autoComplete="username"
              />
            </label>
            <PasswordField mode="login" />
            <button className="solid" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
              <ArrowRight size={16} />
            </button>
          </form>
        )}
        {access === "denied" && (
          <>
            <p>This account needs a store administrator role.</p>
            <button
              className="outline"
              onClick={() => database().auth.signOut()}
            >
              Sign out
            </button>
          </>
        )}
        {access === "error" && (
          <button className="outline" onClick={load}>
            Retry connection
          </button>
        )}
        <p role="status">{status}</p>
      </section>
    );
  const tabs = [
    ["Products", Package],
    ["Categories", Tags],
    ["Colors", Palette],
    ["Sizes", Ruler],
    ["Customers", Users],
    ["Inbox", Inbox],
  ] as const;
  return (
    <div className="studio">
      <aside className="tw:text-sm">
        <Wordmark />
        <p className="studio-label">Store management</p>
        <nav aria-label="Store management">
          {tabs.map(([title, Icon]) => (
            <button
              key={title}
              className="tw:font-medium tw:transition-colors"
              disabled={busy}
              aria-pressed={tab === title}
              onClick={() => {
                setTab(title);
                setDraft(null);
                setStatus("");
              }}
            >
              <Icon size={17} />
              {title}
              {title === "Inbox" && folders.Active.length > 0 && (
                <span
                  className="inbox-count"
                  aria-label={`${folders.Active.length} active enquiries`}
                >
                  {folders.Active.length}
                </span>
              )}
            </button>
          ))}
        </nav>
        {configured ? (
          <button
            className="studio-signout"
            onClick={() => database().auth.signOut()}
          >
            <LogOut size={16} />
            Sign out
          </button>
        ) : (
          <small>Demo · Saved in this browser</small>
        )}
      </aside>
      <section className="workspace">
        <div className="section-title">
          <h1>
            {tab}
            <span>.</span>
          </h1>
          {tab === "Products" && !draft && (
            <button
              className="solid"
              onClick={() =>
                edit({ ...fresh(), category: categoryNames[0] || "" })
              }
            >
              <Plus size={16} />
              Add product
            </button>
          )}
        </div>
        <p role="status">{status}</p>
        {tab === "Products" && draft && (
          <form className="editor form-stack" onSubmit={save}>
            <div className="section-title">
              <h2>
                {products.some((p) => p.id === draft.id)
                  ? "Edit product"
                  : "New product"}
              </h2>
              <button
                type="button"
                aria-label="Close editor"
                className="icon"
                onClick={() => setDraft(null)}
                disabled={busy}
              >
                <X />
              </button>
            </div>
            <div className="form-pair">
              <label>
                Product name
                <input
                  value={draft.name}
                  required
                  maxLength={100}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              </label>
              <label>
                Category
                <select
                  value={draft.category}
                  required
                  onChange={(e) =>
                    setDraft({ ...draft, category: e.target.value })
                  }
                >
                  {!categoryNames.length && (
                    <option value="">Add a category first</option>
                  )}
                  {categoryNames.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="form-pair">
              <label>
                Price in USD
                <input
                  required
                  type="number"
                  min="0.01"
                  max="999999"
                  step="0.01"
                  value={draft.price || ""}
                  onChange={(e) =>
                    setDraft({ ...draft, price: Number(e.target.value) })
                  }
                />
              </label>
              <fieldset className="color-picker">
                <legend>Colors</legend>
                {!colors.size && <small>Add a color in Colors first.</small>}
                {Array.from(colors).map(([name, hex]) => {
                  const chosen = productColors(draft);
                  const active = chosen.includes(name);
                  return (
                    <button
                      type="button"
                      key={name}
                      aria-pressed={active}
                      onClick={() => {
                        const next = active
                          ? chosen.filter((c) => c !== name)
                          : [...chosen, name];
                        setDraft({
                          ...draft,
                          color: next[0] || "",
                          color_hex: colors.get(next[0]) || null,
                          extra_colors: Object.fromEntries(
                            next.slice(1).map((c) => [c, colors.get(c)!]),
                          ),
                        });
                      }}
                    >
                      <i className="swatch" style={{ backgroundColor: hex }} />
                      {name}
                    </button>
                  );
                })}
                <small>
                  The first selected color is the default. Colors share stock by
                  size.
                </small>
              </fieldset>
            </div>
            <label>
              Description
              <textarea
                required
                maxLength={1500}
                value={draft.description}
                onChange={(e) =>
                  setDraft({ ...draft, description: e.target.value })
                }
              />
            </label>
            <label>
              Product photos · JPEG, PNG or WebP
              <input
                type="file"
                multiple
                disabled={busy}
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  setPhotos([...photos, ...Array.from(e.target.files || [])]);
                  e.target.value = "";
                }}
              />
            </label>
            <small>
              Choose up to eight photos. The first is the cover. Without photos,
              the sample coat appears.
            </small>
            <div className="admin-photos">
              {[draft.image, ...(draft.gallery || [])]
                .filter(Boolean)
                .map((url, i, urls) => {
                  function changeImages(next: string[]) {
                    setDraft({
                      ...draft!,
                      image: next[0] || "",
                      gallery: next.slice(1),
                    });
                  }
                  return (
                    <div key={url}>
                      <span className="thumb">
                        <Photo src={url} alt={"Product photo " + (i + 1)} />
                      </span>
                      {i === 0 ? (
                        <small>Cover</small>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            changeImages([
                              url,
                              ...urls.filter((u) => u !== url),
                            ])
                          }
                        >
                          Make cover
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          if (
                            await ask({
                              title: "Remove product photo?",
                              detail:
                                "This photo will leave the gallery when you save the product.",
                              action: "Remove photo",
                            })
                          )
                            changeImages(urls.filter((u) => u !== url));
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  );
                })}
              {photos.map((photo, i) => (
                <div key={i}>
                  <small>{photo.name}</small>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        await ask({
                          title: "Remove photo?",
                          detail: `Remove ${photo.name} from this upload?`,
                          action: "Remove photo",
                        })
                      )
                        setPhotos(photos.filter((_, n) => n !== i));
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <fieldset className="color-picker size-picker">
              <legend>Available sizes</legend>
              {sizes.map((size) => {
                const chosen = Object.hasOwn(draft.stock, size);
                return (
                  <button
                    type="button"
                    key={size}
                    aria-pressed={chosen}
                    onClick={async () => {
                      const stock = { ...draft.stock };
                      if (chosen) {
                        if (
                          messages.some(
                            (m) =>
                              !m.cancelled &&
                              (!m.completed || m.stock_deducted) &&
                              m.items?.some(
                                (line) =>
                                  line.id === draft.id && line.size === size,
                              ),
                          )
                        ) {
                          setStatus(
                            "An enquiry uses this size. Set its stock to zero to stop new orders.",
                          );
                          return;
                        }
                        if (
                          stock[size] > 0 &&
                          !(await ask({
                            title: "Remove size " + size + "?",
                            detail:
                              "Saving will remove " +
                              stock[size] +
                              " units from this product. Other sizes will keep their stock.",
                            action: "Remove size",
                          }))
                        )
                          return;
                        delete stock[size];
                      } else stock[size] = 0;
                      setDraft({ ...draft, stock });
                      setStatus("");
                    }}
                  >
                    {chosen && <span aria-hidden="true">✓ </span>}
                    {size}
                  </button>
                );
              })}
              <small>Choose at least one size. Manage labels in Sizes.</small>
            </fieldset>
            <fieldset className="stock">
              <legend>Stock by size</legend>
              {selectedSizes.map((s) => (
                <label key={s}>
                  {s}
                  <input
                    type="number"
                    required
                    min="0"
                    max="99999"
                    value={draft.stock[s]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        stock: { ...draft.stock, [s]: Number(e.target.value) },
                      })
                    }
                  />
                </label>
              ))}
            </fieldset>
            <label className="check">
              <input
                type="checkbox"
                checked={draft.published}
                onChange={(e) =>
                  setDraft({ ...draft, published: e.target.checked })
                }
              />
              Published on the storefront
            </label>
            <button className="solid" disabled={busy}>
              {busy && !deletingProduct ? "Saving…" : "Save product"}
              <ArrowRight size={16} />
            </button>
            {savedProduct && (
              <button
                type="button"
                className="tw:flex tw:items-center tw:justify-center tw:gap-2 tw:min-h-11 tw:text-red-800 tw:hover:underline"
                disabled={busy}
                onClick={() => deleteProduct(savedProduct)}
              >
                <Trash2 size={16} />
                {deletingProduct ? "Deleting…" : "Delete product"}
              </button>
            )}
          </form>
        )}

        {tab === "Products" && !draft && (
          <Inventory
            products={products}
            edit={edit}
            reload={async () => {
              await load();
              refresh();
            }}
          />
        )}
        {(tab === "Categories" || tab === "Colors" || tab === "Sizes") && (
          <Options
            key={tab}
            sizes={sizes}
            kind={
              tab === "Sizes" ? "size" : tab === "Colors" ? "color" : "category"
            }
            colors={colors}
            categories={categoryNames}
            products={products}
            onEdit={(p) => {
              setTab("Products");
              edit(p);
            }}
            onChanged={async () => {
              await load();
              refresh();
            }}
          />
        )}
        {tab === "Customers" && (
          <Customers
            messages={messages}
            busy={busy}
            onDelete={(m) => updateEnquiry(m, "delete")}
          />
        )}
        {tab === "Inbox" && (
          <div className="inbox">
            <div className="filters">
              {(["Active", "Completed", "Cancelled"] as const).map((name) => (
                <button
                  key={name}
                  disabled={busy}
                  aria-pressed={folder === name}
                  onClick={() => {
                    setFolder(name);
                    setStatus("");
                  }}
                >
                  {name} ({folders[name].length})
                </button>
              ))}
            </div>
            {visibleMessages.length === 0 && (
              <p>No {folder.toLowerCase()} enquiries yet.</p>
            )}
            {visibleMessages.map((m) => {
              const missingProduct = folder !== "Active" && m.items?.some(
                (item) => !products.some((p) => p.id === item.id),
              );
              return (
              <article key={m.id} className="tw:shadow-xs">
                <div className="enquiry-actions tw:mb-4 tw:flex tw:flex-wrap tw:items-center tw:gap-3">
                  <button
                    className="outline"
                    disabled={
                      busy ||
                      missingProduct ||
                      Boolean(
                        m.cancelled &&
                        m.cancelled_items?.length &&
                        !m.items?.length,
                      )
                    }
                    title={
                      missingProduct ? "Product deleted" : m.stock_deducted
                        ? "Reopen and restore stock"
                        : folder === "Active" && m.items?.length
                          ? "Complete and deduct stock"
                          : undefined
                    }
                    onClick={() =>
                      updateEnquiry(
                        m,
                        folder === "Active" ? "complete" : "reopen",
                      )
                    }
                  >
                    {folder !== "Active" ? (
                      <>
                        <RotateCcw size={16} />
                        {missingProduct ? "Cannot reopen · Product deleted" : "Reopen"}
                      </>
                    ) : (
                      <>
                        <Check size={16} />
                        Complete
                      </>
                    )}
                  </button>
                  {folder === "Active" && (
                    <button
                      className="outline tw:text-wine"
                      disabled={busy}
                      onClick={() => updateEnquiry(m, "cancel")}
                    >
                      <X size={16} />
                      Cancel
                    </button>
                  )}
                  {folder !== "Active" && (
                    <button
                      className="text-link tw:min-h-11 tw:rounded-md tw:px-2 tw:hover:bg-wine/10"
                      disabled={busy}
                      onClick={() => updateEnquiry(m, "archive")}
                    >
                      <Archive size={16} />
                      Archive
                    </button>
                  )}
                </div>
                <small>
                  {new Date(m.created_at).toLocaleDateString()} · {m.subject}
                </small>
                <h3>{m.name}</h3>
                <a href={"mailto:" + m.email}>{m.email}</a>
                <p>{m.message}</p>
                <EnquiryItems items={m.items} />
                <CancelledItems items={m.cancelled_items} />
                <References images={m.attachments} />
              </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
