import { ContactForm } from "@/components/contact-form";
import { notFound } from "next/navigation";
export const metadata = { title: "Contact the studio" };
export default function ContactPage() {
  if (process.env.VEYRA_BUILD_SITE === "admin") notFound();
  return <ContactForm />;
}
