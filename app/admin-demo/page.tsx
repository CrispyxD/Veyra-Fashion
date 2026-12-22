import { notFound } from "next/navigation";
import { AdminDemo } from "@/components/admin-demo";

export const metadata = {
  title: "Read-only admin demo",
  robots: { index: false },
};

export default function AdminDemoPage() {
  if (process.env.VEYRA_BUILD_SITE === "admin") notFound();
  return <AdminDemo />;
}
