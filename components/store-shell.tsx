"use client";
import { ConfirmationProvider, useConfirmation } from "./confirmation";

import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { Gallery } from "./gallery";
import { ImageCredits } from "./image-credits";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  CircleCheck,
  CloudOff,
  Menu,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  UserRound,
  X,
} from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  money,
  samples,
  sizeEntries,
  productColors,
  colorHex,
  searchProduct,
  type Product,
} from "@/lib/catalog";
import { previewKey, previewProducts, readLocal } from "@/lib/preview";
import { configured, database, incomplete } from "@/lib/supabase";

type Line = { color?: string; id: string; size: string; quantity: number };
type Panel = "search" | "bag" | "product" | "menu" | "credits" | null;
const Store = createContext<{
  user: User | null | undefined;
  recovering: boolean;
  finishRecovery: () => void;
  products: Product[];
  bag: (Line & { product: Product })[];
  clearBag: () => void;
  notify: (message: string) => void;
  loading: boolean;
  error: string;
  refresh: () => void;
  view: (item: Product, color?: string) => void;
}>({
  user: undefined,
  recovering: false,
  finishRecovery: () => {},
  products: [],
  bag: [],
  clearBag: () => {},
  notify: () => {},
  loading: false,
  error: "",
  refresh: () => {},
  view: () => {},
});
export const useStore = () => useContext(Store);
export function Wordmark() {
  return (
    <Link className="wordmark" aria-label="Veyra home" href="/">
      Veyra<span>.</span>
    </Link>
  );
}
export function Photo({
  src,
  alt,
  className,
  sizes = "50vw",
  eager = false,
}: {
  src: string;
  alt: string;
  className?: string;
  sizes?: string;
  eager?: boolean;
}) {
  return (
    <Image
      fill
      src={src}
      alt={alt}
      sizes={sizes}
      className={className}
      loading={eager ? "eager" : "lazy"}
      unoptimized
    />
  );
}
export const navigation = [
  ["Home", "/"],
  ["Products", "/products"],
  ["Contact", "/contact"],
];

export function StoreShell({ children }: { children: React.ReactNode }) {
  // The public tour uses only bundled samples, without a session or shopping bag.
  if (usePathname() === "/admin-demo") return <main id="main">{children}</main>;
  return (
    <ConfirmationProvider>
      <StoreContent>{children}</StoreContent>
    </ConfirmationProvider>
  );
}

function StoreContent({ children }: { children: React.ReactNode }) {
  const ask = useConfirmation();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>();
  const [recovering, setRecovering] = useState(false);
  useEffect(() => {
    if (!configured) return;
    const {
      data: { subscription },
    } = database().auth.onAuthStateChange((event, session) => {
      setUser(session?.user.is_anonymous ? null : (session?.user ?? null));
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      if (!session) setRecovering(false);
    });
    return () => subscription.unsubscribe();
  }, []);
  const isAdmin = process.env.VEYRA_BUILD_SITE === "admin" || pathname === "/admin";
  const [products, setProducts] = useState<Product[]>(
    configured || incomplete ? [] : samples,
  );
  const [loading, setLoading] = useState(configured);
  const [error, setError] = useState("");
  const [fallback, setFallback] = useState(false);
  const [checking, setChecking] = useState(false);
  const checkingRef = useRef(false);
  const [sampleLines, setSampleLines] = useState<Line[]>([]);
  const [lines, setLines] = useState<Line[]>([]);
  const [panel, setPanel] = useState<Panel>(null);
  const [notice, setNotice] = useState<{ message: string; id: number } | null>(
    null,
  );
  const noticeId = useRef(0);
  const notify = useCallback((message: string) => {
    setNotice({ message, id: ++noticeId.current });
  }, []);
  const dismiss = useCallback(() => setNotice(null), []);
  const [searchScroll, setSearchScroll] = useState<number | null>(null);
  const [selectedColor, setSelectedColor] = useState("");
  const [selected, setSelected] = useState<Product | null>(null);
  const [size, setSize] = useState("");
  const [query, setQuery] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const refresh = useCallback(async () => {
    if (isAdmin) return;
    if (incomplete) {
      setError("Store configuration is incomplete.");
      return;
    }
    if (!configured) {
      setProducts(previewProducts().filter((p) => p.published));
      return;
    }
    if (checkingRef.current) return;
    checkingRef.current = true;
    setChecking(true);
    if (!fallback) setLoading(true);
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const request = database()
        .from("products")
        .select("*")
        .eq("published", true)
        .order("created_at", { ascending: false })
        .order("id")
        .abortSignal(controller.signal);
      const { data, error } = await Promise.race([
        request,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            controller.abort();
            reject(new Error("Catalog timeout"));
          }, 8000);
        }),
      ]);
      if (error) throw error;
      setProducts(data as Product[]);
      if (fallback) {
        setFallback(false);
        setPanel(null);
        setSampleLines([]);
        notify("Live collection restored. Your original bag is back.");
      }
      setError("");
    } catch {
      if (!fallback) {
        setPanel(null);
        setProducts(samples.filter((p) => p.published));
        setFallback(true);
      }
    } finally {
      clearTimeout(timer);
      checkingRef.current = false;
      setChecking(false);
      setLoading(false);
    }
  }, [isAdmin, fallback, notify]);
  useEffect(() => {
    if (!fallback || isAdmin) return;
    const retry = () => {
      if (!document.hidden) void refresh();
    };
    window.addEventListener("online", retry);
    document.addEventListener("visibilitychange", retry);
    const timer = window.setInterval(retry, 60000);
    return () => {
      window.removeEventListener("online", retry);
      document.removeEventListener("visibilitychange", retry);
      window.clearInterval(timer);
    };
  }, [fallback, isAdmin, refresh]);
  const checkedPath = useRef("");
  useEffect(() => {
    if (isAdmin) return;
    const initial = requestAnimationFrame(() => {
      if (checkedPath.current === pathname) return;
      checkedPath.current = pathname;
      if (!fallback) void refresh();
      setLines(readLocal<Line[]>("veyra-bag", []));
    });
    function sync(event: StorageEvent) {
      if (event.key === previewKey) void refresh();
      if (event.key === "veyra-bag")
        setLines(readLocal<Line[]>("veyra-bag", []));
    }
    window.addEventListener("catalog-change", refresh);
    window.addEventListener("storage", sync);
    return () => {
      cancelAnimationFrame(initial);
      window.removeEventListener("catalog-change", refresh);
      window.removeEventListener("storage", sync);
    };
  }, [refresh, isAdmin, pathname, fallback]);
  useEffect(() => {
    if (panel && !dialog.current?.open) dialog.current?.showModal();
    if (panel === "search" && searchScroll !== null && dialog.current) {
      dialog.current.scrollTop = searchScroll;
    }
    if (!panel && dialog.current?.open) dialog.current.close();
    if (panel) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [panel, searchScroll]);
  function view(p: Product, color?: string) {
    setSearchScroll(
      panel === "search" ? (dialog.current?.scrollTop ?? 0) : null,
    );
    setSelectedColor(color || p.color);
    setSelected(p);
    setSize(sizeEntries(p).find(([,n]) => n > 0)?.[0] || "");
    setPanel("product");
  }
  function update(next: Line[]) {
    if (fallback) {
      setSampleLines(next);
      return;
    }
    setLines(next);
    try {
      localStorage.setItem("veyra-bag", JSON.stringify(next));
    } catch {
      /* Bag remains available in this tab. */
    }
  }
  const bag: (Line & { color: string; product: Product })[] = [];
  function reserved(id: string, size: string) {
    return bag.reduce(
      (total, line) =>
        line.id === id && line.size === size ? total + line.quantity : total,
      0,
    );
  }
  for (const line of fallback ? sampleLines : lines) {
    const product = products.find((p) => p.id === line.id);
    if (!product) continue;
    const color = line.color || product.color;
    if (!productColors(product).includes(color)) continue;
    const quantity = Math.min(
      line.quantity,
      product.stock[line.size] - reserved(line.id, line.size),
    );
    if (quantity > 0) bag.push({ ...line, quantity, product, color });
  }
  const count = bag.reduce((n, line) => n + line.quantity, 0);
  const atLimit =
    !!selected && reserved(selected.id, size) >= selected.stock[size];
  function change(p: Product, s: string, color: string, amount: number) {
    if (amount > 0 && reserved(p.id, s) >= p.stock[s]) return;
    const next = bag.map(({ id, size, quantity, color }) => ({
      id,
      size,
      quantity,
      color,
    }));
    const match = next.find(
      (line) => line.id === p.id && line.size === s && line.color === color,
    );
    if (match) match.quantity += amount;
    else if (amount > 0)
      next.push({ id: p.id, size: s, quantity: amount, color });
    update(next.filter((l) => l.quantity > 0));
    if (amount > 0) notify(`${p.name} added to bag.`);
    else if (match?.quantity === 0) notify(`${p.name} removed from bag.`);
  }
  const results = products.filter((p) => searchProduct(p, query));
  const close = () => setPanel(null);
  const needsService = pathname === "/account" || pathname === "/contact";
  const retryButton = (
    <button className="text-link" disabled={checking} onClick={refresh}>
      {checking ? "Checking…" : "Try again"}
    </button>
  );
  const navLinks = navigation.map(([name, href], index) => (
    <Link
      key={name}
      href={href}
      aria-current={pathname === href ? "page" : undefined}
      style={{ animationDelay: `${60 + index * 35}ms` }}
      className="tw:transition-colors tw:aria-[current=page]:text-wine"
      onClick={close}
    >
      {name}
    </Link>
  ));
  const toast = notice && (
    <Toast key={notice.id} message={notice.message} dismiss={dismiss} />
  );
  return (
    <Store.Provider
      value={{
        user,
        recovering,
        finishRecovery: () => setRecovering(false),
        products,
        bag,
        clearBag: () => update([]),
        notify,
        loading,
        error,
        refresh,
        view,
      }}
    >
      {!isAdmin && (
        <p className="demo-notice">
          <span>Demo project by <a href="https://crispyxd.vercel.app/" target="_blank" rel="noopener noreferrer">crispyxd</a>.</span>{" "}
          <span>All products are fictional and unavailable for purchase.</span>
          {" "}<Link href="/admin-demo">Explore admin demo</Link>
        </p>
      )}
      {!isAdmin && (
        <header className="header">
          <Wordmark />
          <nav
            className="desktop-nav"
            aria-label="Main navigation"
          >
            {navLinks}
          </nav>
          <div className="tools">
            <Link
              href="/account"
              className="account-link"
              aria-label={user ? "My account" : "Customer account"}
              title={user ? "My account" : "Sign in or create account"}
              aria-current={pathname === "/account" ? "page" : undefined}
            >
              <UserRound />
            </Link>
            <button
              aria-label="Search collection"
              onClick={() => {
                setQuery("");
                setSearchScroll(null);
                setPanel("search");
              }}
            >
              <Search />
            </button>
            <button
              className="bag-button tw:relative"
              aria-label={`Shopping bag, ${count} items`}
              onClick={() => setPanel("bag")}
            >
              <ShoppingBag key={count} />
              {count > 0 && (
                <b className="tw:absolute tw:top-0 tw:right-0 tw:grid tw:min-w-4 tw:place-items-center tw:rounded-full tw:bg-wine tw:px-0.5 tw:text-[10px] tw:text-white tw:min-[761px]:hidden">
                  {count}
                </b>
              )}
              <span>Bag ({count})</span>
            </button>
            <button
              className="mobile-menu"
              aria-label="Open navigation"
              onClick={() => setPanel("menu")}
            >
              <Menu />
            </button>
          </div>
        </header>
      )}
      <main id="main" key={pathname}>
        {fallback && !isAdmin && !needsService && (
          <div className="sample-notice" role="status">
            <CloudOff size={18} aria-hidden />
            <span>Sample collection · We can’t reach the store right now. Sign-in and enquiries are temporarily unavailable.</span>
            {retryButton}
          </div>
        )}
        {needsService && fallback ? (
          <section className="access section service-pause">
            <CloudOff size={28} aria-hidden />
            <h1>{pathname === "/account" ? "Accounts" : "Enquiries"} <em>temporarily unavailable.</em></h1>
            <p role="status">We can’t reach the store right now. Sign-in and enquiries are paused, but you can still browse the sample collection.</p>
            <Link className="solid" href="/products">Browse sample pieces <ArrowRight size={16} /></Link>
            {retryButton}
          </section>
        ) : needsService && loading && !products.length ? (
          <p className="section" role="status">Connecting to the store…</p>
        ) : children}
      </main>
      {!isAdmin && (
        <footer>
          <Link href="/" className="wordmark">
            Veyra.
          </Link>
          <span>
            © 2026 Veyra Studio
            <span className="footer-credits">
              <a
                className="tw:text-wine"
                href="https://crispyxd.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Made by crispy
              </a>
              <button aria-haspopup="dialog" onClick={() => setPanel("credits")}>
                Image credits
              </button>
            </span>
          </span>
          <nav aria-label="Footer navigation">
            <Link href="/#about">About us</Link>
            <Link href="/admin-demo">Admin demo</Link>
            <Link href="/products">Products</Link>
            <Link href="/contact">Contact</Link>
          </nav>
        </footer>
      )}
      <dialog
        ref={dialog}
        className={panel === "product" ? "drawer product-view" : "drawer"}
        aria-labelledby="drawer-title"
        onCancel={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        onClose={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        onClick={(e) => {
          if (
            e.target === dialog.current &&
            e.clientX < dialog.current.getBoundingClientRect().left
          )
            close();
        }}
      >
        <div className="drawer-head">
          <h2 id="drawer-title">
            {panel === "bag"
              ? "Shopping bag"
              : panel === "product"
                ? "Piece details"
                : panel === "menu"
                  ? "Menu"
                  : panel === "credits"
                    ? "Image credits"
                    : "Search"}
          </h2>
          <button className="icon" onClick={close} aria-label="Close panel">
            <X />
          </button>
        </div>
        {panel === "credits" && <ImageCredits />}
        {panel === "menu" && (
          <nav className="drawer-nav">
            {navLinks}
            <Link href="/account" onClick={close}>
              My account
            </Link>
          </nav>
        )}
        {panel === "search" && (
          <>
            <label className="field">
              Search the collection
              <input
                autoFocus={searchScroll === null}
                type="search"
                placeholder="Try coat, sand, or tailoring"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <div className="result-list">
              {results.map((p) => (
                <button
                  className="result"
                  key={p.id}
                  autoFocus={searchScroll !== null && selected?.id === p.id}
                  onClick={() => view(p)}
                >
                  <span className="thumb">
                    <Photo src={p.image} alt="" />
                  </span>
                  <span>
                    {p.name}
                    <small>
                      {p.category} · {productColors(p).join(", ")}
                    </small>
                  </span>
                  <b>{money(p.price)}</b>
                </button>
              ))}
              {results.length === 0 && (
                <p>
                  {loading
                    ? "Loading the collection…"
                    : error || "No pieces match your search."}
                </p>
              )}
            </div>
          </>
        )}
        {panel === "product" && selected && (
          <div className="product-spread">
            <Gallery
              key={selected.id}
              images={[selected.image, ...(selected.gallery || [])]}
              name={selected.name}
            />
            <div className="piece-copy">
              <small>{selected.category}</small>
              <div className="detail-title">
                <h3>{selected.name}</h3>
                <b>{money(selected.price)}</b>
              </div>
              <p>{selected.description}</p>
              <fieldset className="color-picker">
                <legend>Choose color</legend>
                {productColors(selected).map((name) => (
                  <button
                    key={name}
                    aria-pressed={selectedColor === name}
                    onClick={() => setSelectedColor(name)}
                  >
                    <i
                      className="swatch"
                      style={{ backgroundColor: colorHex(selected, name) }}
                    />
                    {name}
                  </button>
                ))}
              </fieldset>
              <fieldset className="sizes">
                <legend>
                  {selected.category === "Footwear" && Object.keys(selected.stock).every(s=>/^\d+$/.test(s)) ? "Choose size (EU)" : "Choose size"}
                </legend>
                {sizeEntries(selected).map(([s, n]) => (
                  <button
                    type="button"
                    key={s}
                    aria-pressed={size === s}
                    disabled={n < 1}
                    onClick={() => setSize(s)}
                  >
                    {s}
                  </button>
                ))}
              </fieldset>
              <button
                className="solid wide"
                disabled={!size || Boolean(atLimit)}
                onClick={() => {
                  change(selected, size, selectedColor, 1);
                  setPanel(searchScroll === null ? null : "search");
                }}
              >
                {!size
                  ? "Sold out"
                  : atLimit
                    ? "All available units in bag"
                    : "Add to bag"}{" "}
                <Plus size={17} />
              </button>
            </div>
          </div>
        )}
        {panel === "bag" && (
          <>
            {bag.length ? (
              <>
                {bag.map((line) => (
                  <div
                    className="result bag-line"
                    key={JSON.stringify([line.id, line.size, line.color])}
                  >
                    <span className="thumb">
                      <Photo src={line.product.image} alt="" />
                    </span>
                    <div>
                      {line.product.name}
                      <small>{line.product.category}</small>
                      <small>
                        {line.size} · {line.color}
                      </small>
                      <div className="qty tw:mt-2 tw:w-fit tw:rounded-full tw:border tw:border-solid tw:border-rule tw:px-1 tw:tabular-nums">
                        <button
                          aria-label={`Remove one ${line.product.name}`}
                          onClick={async () => {
                            if (
                              line.quantity === 1 &&
                              !(await ask({
                                title: "Remove from bag?",
                                detail: `${line.product.name} · ${line.color} · ${line.size}`,
                                action: "Remove item",
                              }))
                            )
                              return;
                            change(line.product, line.size, line.color, -1);
                          }}
                        >
                          <Minus size={14} />
                        </button>
                        {line.quantity}
                        <button
                          aria-label={`Add one ${line.product.name}`}
                          disabled={
                            reserved(line.id, line.size) >=
                            line.product.stock[line.size]
                          }
                          onClick={() =>
                            change(line.product, line.size, line.color, 1)
                          }
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                    <b>{money(line.quantity * line.product.price)}</b>
                  </div>
                ))}
                <div className="total">
                  <span>Subtotal</span>
                  <strong>
                    {money(
                      bag.reduce((n, l) => n + l.product.price * l.quantity, 0),
                    )}
                  </strong>
                </div>
                <p className="demo-reminder">Demo only. No payment or order will be processed.</p>
                {fallback ? (
                  <p role="status">This sample bag is temporary. Your original bag will return when the store reconnects. Enquiries are paused.</p>
                ) : <Link
                  href={
                    user
                      ? "/contact?subject=Product%20enquiry&bag=1"
                      : "/account"
                  }
                  className="solid wide"
                  onClick={close}
                >
                  {user ? "Enquire about these pieces" : "Sign in to enquire"}{" "}
                  <ArrowRight size={16} />
                </Link>}
              </>
            ) : (
              <>
                <p>Your bag is empty.</p>
                <Link className="solid" href="/products" onClick={close}>
                  Explore the collection <ArrowRight size={16} />
                </Link>
              </>
            )}
          </>
        )}
        <div role="status" aria-atomic="true">
          {panel && toast}
        </div>
      </dialog>
      <div role="status" aria-atomic="true">
        {!panel && toast}
      </div>
    </Store.Provider>
  );
}

function Toast({ message, dismiss }: { message: string; dismiss: () => void }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (hovered || focused) return;
    const timer = window.setTimeout(dismiss, 3500);
    return () => window.clearTimeout(timer);
  }, [dismiss, hovered, focused]);
  return (
    <div
      className="store-toast"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <CircleCheck size={20} aria-hidden />
      <span>{message}</span>
      <button type="button" aria-label="Dismiss notification" onClick={dismiss}>
        <X size={17} />
      </button>
    </div>
  );
}
