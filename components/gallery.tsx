"use client";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { Photo } from "./store-shell";

export function Gallery({ images, name }: { images: string[]; name: string }) {
  const [index, setIndex] = useState(0);
  const viewer = useRef<HTMLDialogElement>(null);
  const src = images[index] || images[0];
  function step(direction: number) {
    setIndex(
      (current) => (current + direction + images.length) % images.length,
    );
  }
  if (!src) return null;
  return (
    <div className="gallery">
      <button
        type="button"
        className="main-photo"
        aria-label={"Enlarge " + name}
        onClick={() => viewer.current?.showModal()}
      >
        <Photo key={src} src={src} alt={name} />
        <Expand size={20} />
      </button>
      {images.length > 1 && (
        <div className="filmstrip">
          {images.map((url, i) => (
            <button
              type="button"
              key={i}
              aria-label={"Show photo " + (i + 1)}
              aria-pressed={index === i}
              onClick={() => setIndex(i)}
            >
              <Photo src={url} alt="" sizes="60px" />
            </button>
          ))}
        </div>
      )}
      <dialog
        className="viewer"
        aria-label={name}
        ref={viewer}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}
      >
        {images.length > 1 && (
          <button
            type="button"
            aria-label="Previous photo"
            onClick={() => step(-1)}
          >
            <ChevronLeft />
          </button>
        )}
        <div className="full-photo">
          <Photo key={src} src={src} alt={name} sizes="100vw" />
        </div>
        {images.length > 1 && (
          <button type="button" aria-label="Next photo" onClick={() => step(1)}>
            <ChevronRight />
          </button>
        )}
        <button
          type="button"
          className="close-viewer"
          aria-label="Close enlarged view"
          onClick={() => viewer.current?.close()}
        >
          <X />
        </button>
      </dialog>
    </div>
  );
}

export function References({ images }: { images?: string[] }) {
  if (!images?.length) return null;
  return (
    <section className="references">
      <strong>Customer photos</strong>
      <Gallery images={images} name="Customer reference" />
    </section>
  );
}

export async function referencePhoto(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 8 * 1024 * 1024
  )
    throw new Error();
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [0.84, 0.68, 0.5, 0.35]) {
    const url = canvas.toDataURL("image/jpeg", quality);
    if (url.length <= 400000) return url;
  }
  throw new Error();
}
