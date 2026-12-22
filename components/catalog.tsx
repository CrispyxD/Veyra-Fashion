"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useStore } from "./store-shell";
import { ProductGrid } from "./product-grid";
import { searchProduct, stockCount, productColors } from "@/lib/catalog";

const pageSizes = [4, 8, 12, 16, 24, 48];
const pageSizeKey = "veyra-products-per-page";

export function Catalog() {
  const { products, loading, error, refresh } = useStore();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [color, setColor] = useState("");
  const [available, setAvailable] = useState(false);
  const [sort, setSort] = useState("Newest first");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const results = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const saved = Number(localStorage.getItem(pageSizeKey));
        if (pageSizes.includes(saved)) setPageSize(saved);
      } catch {
        // Keep the default when browser storage is unavailable.
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const items = products.filter(
    (p) =>
      searchProduct(p, query) &&
      (!category || category === p.category) &&
      (!color || productColors(p).includes(color)) &&
      (!available || stockCount(p) > 0),
  );
  // Both data sources return newest first, including legacy demo items without timestamps.
  switch (sort) {
    case "Oldest first":
      items.reverse();
      break;
    case "Price low to high":
      items.sort((a, b) => a.price - b.price);
      break;
    case "Price high to low":
      items.sort((a, b) => b.price - a.price);
      break;
    case "Name A–Z":
      items.sort((a, b) => a.name.localeCompare(b.name));
      break;
  }
  const pageCount = Math.ceil(items.length / pageSize);
  const current = Math.min(page, pageCount || 1);
  const start = (current - 1) * pageSize;
  const visible = items.slice(start, start + pageSize);
  const firstPage = Math.max(1, Math.min(current - 2, pageCount - 4));

  function goToPage(next: number) {
    setPage(next);
    results.current?.focus({ preventScroll: true });
    results.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }
  function clear() {
    setPage(1);
    setQuery("");
    setCategory("");
    setColor("");
    setAvailable(false);
  }
  return (
    <section className="section browse">
      <div className="section-title">
        <h1>
          All products<span>.</span>
        </h1>
        <span role="status">
          {loading
            ? "Loading…"
            : pageCount > 1
              ? `${start + 1}–${start + visible.length} of ${items.length} pieces`
              : items.length === 1
                ? "1 piece"
                : items.length + " pieces"}
        </span>
      </div>
      <div
        className="catalog-tools tw:rounded-xl tw:bg-[#efebe5] tw:p-3 tw:md:p-4"
        onChange={() => setPage(1)}
      >
        <label className="find tw:text-muted">
          <Search size={18} />
          <input
            type="search"
            aria-label="Search products"
            placeholder="Search pieces, colors or categories"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select
          aria-label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All categories</option>
          {Array.from(new Set(products.map((p) => p.category)))
            .sort()
            .map((c) => (
              <option key={c}>{c}</option>
            ))}
        </select>
        <select
          aria-label="Color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
        >
          <option value="">All colors</option>
          {Array.from(new Set(products.flatMap(productColors)))
            .sort()
            .map((c) => (
              <option key={c}>{c}</option>
            ))}
        </select>
        <select
          aria-label="Sort products"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          {[
            "Newest first",
            "Oldest first",
            "Price low to high",
            "Price high to low",
            "Name A–Z",
          ].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Products per page"
          value={pageSize}
          onChange={(e) => {
            setPageSize(Number(e.target.value));
            try {
              localStorage.setItem(pageSizeKey, e.target.value);
            } catch {
              // The selection still applies to this visit.
            }
          }}
        >
          {pageSizes.map((size) => (
            <option key={size} value={size}>
              {size} per page
            </option>
          ))}
        </select>
        <label>
          <input
            type="checkbox"
            checked={available}
            onChange={(e) => setAvailable(e.target.checked)}
          />{" "}
          In stock
        </label>
        {(query || category || color || available) && (
          <button className="text-link" onClick={clear}>
            Clear filters
          </button>
        )}
      </div>
      {error ? (
        <p role="alert">
          {error}{" "}
          <button className="text-link" onClick={refresh}>
            Retry
          </button>
        </p>
      ) : !loading && !items.length ? (
        <p>No products match this selection.</p>
      ) : (
        <div
          ref={results}
          role="region"
          aria-label={`Products, page ${current} of ${pageCount || 1}`}
          tabIndex={-1}
          className="catalog-results"
        >
          <ProductGrid
            key={sort + category + color}
            items={visible}
            color={color}
          />
          {!loading && pageCount > 1 && (
            <nav className="catalog-pages" aria-label="Product pages">
              <button
                aria-label="Previous page"
                disabled={current === 1}
                onClick={() => goToPage(current - 1)}
              >
                <ChevronLeft size={18} />
              </button>
              {Array.from({ length: Math.min(5, pageCount) }, (_, i) => {
                const number = firstPage + i;
                return (
                  <button
                    key={number}
                    aria-label={`Page ${number}`}
                    aria-current={current === number ? "page" : undefined}
                    onClick={() => goToPage(number)}
                  >
                    {number}
                  </button>
                );
              })}
              <button
                aria-label="Next page"
                disabled={current === pageCount}
                onClick={() => goToPage(current + 1)}
              >
                <ChevronRight size={18} />
              </button>
            </nav>
          )}
        </div>
      )}
    </section>
  );
}
