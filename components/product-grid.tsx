"use client";
import { Plus } from "lucide-react";
import { Photo, useStore } from "./store-shell";
import {
  money,
  productColors,
  colorHex,
  stockCount,
  type Product,
} from "@/lib/catalog";
export function ProductGrid({
  items,
  color,
}: {
  items: Product[];
  color?: string;
}) {
  const { view } = useStore();
  return (
    <div className="product-grid" id="products">
      {items.map((p) => (
        <button
          key={p.id}
          className="product-card tw:group tw:self-start"
          onClick={() => view(p, color)}
        >
          <span className="card-photo">
            <Photo
              src={p.image}
              alt={p.name + " in " + p.color}
              sizes="(max-width:700px) 48vw, 24vw"
            />
            {!stockCount(p) && (
              <span className="tw:absolute tw:top-3 tw:left-3 tw:rounded-full tw:bg-paper tw:px-3 tw:py-1 tw:text-xs">
                Sold out
              </span>
            )}
            <span className="quick tw:motion-safe:transition-colors tw:group-hover:bg-ink tw:group-hover:text-paper">
              <Plus size={16} />
            </span>
          </span>
          <span className="product-meta">
            <strong>{p.name}</strong>
            <span className="tw:shrink-0 tw:tabular-nums">
              {money(p.price)}
            </span>
          </span>
          <small className="tw:mt-1.5 tw:flex tw:flex-wrap tw:items-center tw:gap-y-1">
            {productColors(p).map((name) => (
              <i
                key={name}
                title={name}
                className="swatch"
                style={{ backgroundColor: colorHex(p, name) }}
              />
            ))}
            {color || p.color}
            {productColors(p).length > 1
              ? " +" + (productColors(p).length - 1)
              : ""}
          </small>
        </button>
      ))}
    </div>
  );
}
