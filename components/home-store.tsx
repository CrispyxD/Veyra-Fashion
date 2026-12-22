"use client";
import { useState } from "react";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Plus,
} from "lucide-react";
import { ProductGrid } from "./product-grid";
import Link from "next/link";
import { Photo, useStore } from "./store-shell";

const campaigns = [
  {
    first: "The City",
    last: "Edit.",
    image: "/coat.jpg",
    alt: "A woman wearing a cognac coat and dark sunglasses on a city street",
    description:
      "Sculpted coats, soft tailoring, and everyday pieces for life in motion.",
    label: "City layers",
    category: "All pieces",
  },
  {
    first: "Soft",
    last: "Structure.",
    image: "/blazer.jpg",
    alt: "A relaxed blazer styled against a textured wall",
    description:
      "Roomy shoulders and clean lines. A softer approach to the tailored silhouette.",
    label: "Soft tailoring",
    category: "Tailoring",
  },
  {
    first: "Finishing",
    last: "Touches.",
    image: "/bag.jpg",
    alt: "A structured brown handbag with a curved flap",
    description:
      "Sculptural shapes and deep tones to bring the whole look together.",
    label: "Accessories",
    category: "Accessories",
  },
];

export function HomeStore() {
  const [slide, setSlide] = useState(0);
  const [filter, setFilter] = useState("All pieces");
  const [expanded, setExpanded] = useState(false);
  const { products, error, loading, refresh } = useStore();
  const active = campaigns[slide];
  const matches = products.filter(
    (p) => filter === "All pieces" || p.category === filter,
  );
  const shown = expanded ? matches : matches.slice(0, 4);
  function select(category: string) {
    setFilter(
      products.some((p) => p.category === category) ? category : "All pieces",
    );
    setExpanded(false);
  }
  return (
    <>
      <section className={`hero hero-${slide}`} aria-label="Seasonal campaigns">
        <div
          className="hero-echo"
          aria-hidden="true"
          style={{ backgroundImage: `url("${active.image}")` }}
        />
        <div className="hero-photo" key={active.image}>
          <Photo src={active.image} alt={active.alt} sizes="85vw" eager />
        </div>
        <div className="hero-shade" />
        <div className="hero-content" aria-live="polite">
          <h1 key={active.label}>
            {active.first}
            <br />
            <em>{active.last}</em>
          </h1>
          <p key={active.description}>{active.description}</p>
          <a
            className="hero-cta"
            href="#collection"
            onClick={() => select(active.category)}
          >
            Shop the collection <ArrowUpRight size={16} />
          </a>
        </div>
        <div className="hero-foot">
          <span className="season">Autumn / Winter 2026</span>
          <div className="pager">
            <button
              onClick={() => setSlide((slide + 2) % 3)}
              aria-label="Previous campaign"
            >
              <ArrowLeft size={16} />
            </button>
            <span aria-label={`Campaign ${slide + 1} of 3`}>
              <b>0{slide + 1}</b> / 03
            </span>
            <button
              onClick={() => setSlide((slide + 1) % 3)}
              aria-label="Next campaign"
            >
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </section>
      <section className="collection section" id="collection">
        <div className="section-title">
          <h2>
            The collection<span>.</span>
          </h2>
          <Link href="/products" className="text-link">
            View all pieces <ArrowUpRight size={15} />
          </Link>
        </div>
        <div className="filters" aria-label="Product categories">
          {["All pieces", ...new Set(products.map((p) => p.category))].map(
            (c) => (
              <button
                key={c}
                aria-pressed={filter === c}
                onClick={() => select(c)}
              >
                {c}
              </button>
            ),
          )}
        </div>
        <ProductGrid items={shown} />
        {loading && <p role="status">Loading pieces…</p>}
        {error && (
          <p role="alert">
            {error}{" "}
            <button className="text-link" onClick={refresh}>
              Retry
            </button>
          </p>
        )}
        {!error && !loading && !matches.length && (
          <p>There are no published pieces in this selection yet.</p>
        )}
        {!expanded && matches.length > 4 && (
          <button className="outline more" onClick={() => setExpanded(true)}>
            Show {matches.length - 4} more pieces <Plus size={16} />
          </button>
        )}
      </section>
      <section id="lookbook" className="lookbook section">
        <div className="section-title">
          <h2>
            Seasonal lookbook<span>.</span>
          </h2>
          <ArrowDownRight size={28} strokeWidth={1} />
        </div>
        <div className="look-grid">
          {[
            { name: "On the street", image: "city", category: "Tailoring" },
            { name: "Out of town", image: "silhouette", category: "Outerwear" },
          ].map((look) => (
            <a
              href="#collection"
              className="look"
              key={look.name}
              onClick={() => select(look.category)}
            >
              <Photo
                src={`/${look.image}.jpg`}
                alt={
                  look.name === "On the street"
                    ? "Tailored layers on a monochrome city crossing"
                    : "Camel outerwear in a sunlit open landscape"
                }
              />
              <span>
                <em>{look.name}</em>
                <ArrowUpRight size={26} />
              </span>
            </a>
          ))}
        </div>
      </section>
      <section className="about-studio section" id="about" aria-labelledby="about-title">
        <div className="studio-portrait">
          <Photo
            src="/campaign.jpg"
            alt="A woman in dark wool layers and sunglasses on a sunlit city street"
            sizes="(max-width: 760px) 92vw, 47vw"
          />
        </div>
        <div className="studio-story">
          <span>About us</span>
          <h2 id="about-title">Veyra <em>Studio.</em></h2>
          <p>
            We start each collection with a familiar question. What will you
            reach for again tomorrow?
          </p>
          <p>
            For us, it’s a coat with room for a knit, a blazer that works with
            denim, or a bag that goes with both. We bring those pieces together
            at Veyra so you can build on the wardrobe you already love.
          </p>
          <Link href="/contact" className="text-link">
            Contact the studio <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>
    </>
  );
}
