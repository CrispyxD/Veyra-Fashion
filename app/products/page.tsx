import { Catalog } from "@/components/catalog";
import { notFound } from "next/navigation";
export const metadata = { title: "All products" };
export default function Products() {
  if (process.env.VEYRA_BUILD_SITE === "admin") notFound();
  return <Catalog />;
}
