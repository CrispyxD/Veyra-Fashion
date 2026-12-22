import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import "./globals.css";

export const metadata = {
  title: "Page not found | Veyra",
  icons: { icon: "/mark.svg" },
};

export default function NotFound() {
  return (
    <html lang="en">
      <body className="missing-page">
        <Link href="/" className="wordmark" aria-label="Veyra home">
          Veyra<span>.</span>
        </Link>
        <main aria-labelledby="missing-title">
          <div className="missing-code" aria-hidden="true">
            4
            <Image
              src="/walk.jpg"
              alt=""
              width={180}
              height={252}
              unoptimized
            />
            4
          </div>
          <h1 id="missing-title">
            <span className="tw:sr-only">404 — </span>
            Page <em>not found.</em>
          </h1>
          <p>The link may be out of date or the page may have moved.</p>
          <div className="missing-actions">
            {process.env.VEYRA_BUILD_SITE !== "admin" && <Link href="/products" className="solid">
              Shop the collection <ArrowRight size={16} aria-hidden />
            </Link>}
            <Link href="/" className="text-link">
              Back home
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
