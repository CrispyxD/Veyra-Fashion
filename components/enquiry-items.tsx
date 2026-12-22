import type { EnquiryItem } from "@/lib/preview";
import { Gallery } from "./gallery";

export function EnquiryStatus({
  completed,
  cancelled,
}: {
  completed?: boolean;
  cancelled?: boolean;
}) {
  const status = completed ? "Accepted" : cancelled ? "Cancelled" : "Pending";
  return (
    <span className="enquiry-status" data-status={status}>
      {status}
    </span>
  );
}

export function CancelledItems({ items }: { items?: EnquiryItem[] }) {
  return items?.length ? (
    <details className="cancelled-pieces">
      <summary>Cancelled pieces ({items.length})</summary>
      <EnquiryItems items={items} />
    </details>
  ) : null;
}

export function EnquiryItems({
  items,
  onCancel,
  busy,
}: {
  items?: EnquiryItem[];
  onCancel?: (index: number) => void;
  busy?: boolean;
}) {
  if (!items?.length) return null;
  return (
    <ul className="enquiry-items" aria-label="Selected products">
      {items.map((item, index) => (
        <li key={JSON.stringify([item.id, item.size, item.color])}>
          <Gallery
            name={item.name}
            images={[item.image, ...(item.gallery || [])]}
          />
          <div>
            <small>{item.category}</small>
            <strong>{item.name}</strong>
            {item.description && <p>{item.description}</p>}
            <small>
              {item.color} · {item.size} · Qty {item.quantity}
            </small>
            {onCancel && (
              <button
                className="text-link tw:mt-2"
                disabled={busy}
                onClick={() => onCancel(index)}
              >
                Cancel this piece
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
