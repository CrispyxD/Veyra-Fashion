import type { Metadata } from "next";
import "./globals.css";
import { StoreShell } from "@/components/store-shell";

export const metadata: Metadata = {
  title: {
    default: process.env.VEYRA_BUILD_SITE === "admin" ? "Store administration | Veyra" : "Veyra — The City Edit",
    template: "%s | Veyra",
  },
  robots: process.env.VEYRA_BUILD_SITE === "admin" ? { index: false, follow: false } : undefined,
  description:
    "Explore Veyra’s seasonal edit of outerwear, tailoring and accessories.",
  icons: { icon: "/mark.svg" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <StoreShell>{children}</StoreShell>
      </body>
    </html>
  );
}
