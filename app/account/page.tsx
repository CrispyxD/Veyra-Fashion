import { Account } from "@/components/account";
import { notFound } from "next/navigation";

export const metadata = {
  title: "My account",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  if (process.env.VEYRA_BUILD_SITE === "admin") notFound();
  return <Account />;
}
