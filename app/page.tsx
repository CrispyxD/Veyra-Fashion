import { HomeStore } from "@/components/home-store";
import { Admin } from "@/components/admin";

export default function Home() {
  if (process.env.VEYRA_BUILD_SITE === "admin") return <Admin />;
  return <HomeStore />;
}
