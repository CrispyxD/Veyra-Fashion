import { Admin } from "@/components/admin";
import { notFound } from "next/navigation";
export const metadata = {
  title: "Store administration",
  robots: { index: false, follow: false },
};
export default function AdminPage() {
  if (process.env.VEYRA_BUILD_SITE !== "combined") notFound();
  return <Admin />;
}
