"use client";
import { useConfirmation } from "./confirmation";
import Link from "next/link";
import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { configured, database, incomplete } from "@/lib/supabase";
import { previewMessages, type EnquiryItem } from "@/lib/preview";
import { EnquiryItems } from "./enquiry-items";
import { referencePhoto, References } from "./gallery";
import { Photo, useStore } from "./store-shell";

export function ContactForm() {
  return (
    <Suspense fallback={<p className="section">Opening the studio…</p>}>
      <ContactPageContent />
    </Suspense>
  );
}
function ContactPageContent() {
  const { bag, loading, error, user } = useStore();
  const params = useSearchParams();
  if (params.has("bag") && loading)
    return <p className="section">Loading your pieces…</p>;
  if (params.has("bag") && error)
    return (
      <p className="section" role="alert">
        {error}
      </p>
    );
  if (
    (params.has("bag") || params.get("subject") === "Product enquiry") &&
    !user
  ) {
    if (configured && user === undefined)
      return <p className="section">Checking account…</p>;
    return (
      <section className="access section">
        <h1>Product enquiries</h1>
        <p>
          Sign in or create an account to send your selection and track its
          status. Your bag is saved on this device.
        </p>
        <Link className="solid" href="/account">
          Sign in or create account
        </Link>
      </section>
    );
  }
  const pieces = params.has("bag")
    ? bag.map(({ product, size, quantity, color }) => ({
        id: product.id,
        name: product.name,
        category: product.category,
        image: product.image,
        gallery: product.gallery,
        description: product.description,
        color: color || product.color,
        size,
        quantity,
      }))
    : [];
  return (
    <StudioForm
      key={params.toString() + (user?.id ?? "guest")}
      pieces={pieces}
      initialSubject={
        params.get("subject") === "Product enquiry"
          ? "Product enquiry"
          : "General enquiry"
      }
    />
  );
}
function StudioForm({
  initialSubject,
  pieces,
}: {
  initialSubject: string;
  pieces: EnquiryItem[];
}) {
  const ask = useConfirmation();
  const { clearBag, notify, user } = useStore();
  const [subject, setSubject] = useState(initialSubject);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [attachments, setAttachments] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const item = {
      name: String(data.get("name")).trim(),
      email: String(data.get("email")).trim(),
      subject,
      message:
        message.trim() ||
        (pieces.length
          ? "I’d like to enquire about the selected products."
          : ""),
      items: pieces,
      attachments,
    };
    if (!item.name || !item.message) {
      setStatus("Enter your name and a message.");
      return;
    }
    setBusy(true);
    setStatus("");
    try {
      if (incomplete) throw new Error();
      if (configured) {
        const { error } = await database().from("enquiries").insert(item);
        if (error?.code === "P0001") {
          setStatus(
            "Availability changed. Refresh the shop and check your bag before sending again.",
          );
          return;
        }
        if (error) throw error;
      } else {
        localStorage.setItem(
          "veyra-demo-inbox",
          JSON.stringify([
            {
              ...item,
              id: crypto.randomUUID(),
              created_at: new Date().toISOString(),
            },
            ...previewMessages(),
          ]),
        );
      }
      form.reset();
      if (pieces.length) clearBag();
      notify(configured ? "Enquiry sent." : "Demo enquiry saved.");
      if (pieces.length || attachments.length) setSent(true);
      setSubject("General enquiry");
      setMessage("");
      setStatus(
        configured
          ? "Thank you. Your enquiry has reached the studio."
          : "Your sample enquiry was saved to this browser’s demo inbox.",
      );
    } catch {
      setStatus("Your message could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="contact-layout">
      <div className="contact-photo">
        <Photo
          src="/walk.jpg"
          alt="A long trench coat styled on a quiet city street"
          eager
        />
      </div>
      <div className="contact-content">
        <h1>
          Contact the <em>studio.</em>
        </h1>
        {sent ? (
          <>
            <p role="status">{status}</p>
            <References images={attachments} />
            {user && (
              <Link className="text-link tw:mb-5" href="/account">
                Track my enquiries
              </Link>
            )}
            <button
              className="outline"
              onClick={() => {
                setSent(false);
                setAttachments([]);
                setSubject(initialSubject);
                setStatus("");
              }}
            >
              Send another enquiry
            </button>
          </>
        ) : (
          <>
            <p>
              This is a demo. All products are fictional. Messages and photos
              are saved, so please use sample details and avoid personal photos.
            </p>
            <EnquiryItems items={pieces} />
            <form
              onSubmit={submit}
              className="form-stack tw:mx-auto tw:max-w-2xl tw:gap-5"
            >
              <div className="form-pair">
                <label>
                  Your name
                  <input
                    name="name"
                    key={user?.id ?? "guest-name"}
                    defaultValue={
                      typeof user?.user_metadata.full_name === "string"
                        ? user.user_metadata.full_name
                        : ""
                    }
                    required
                    maxLength={100}
                    autoComplete="name"
                  />
                </label>
                <label>
                  Email address
                  <input
                    name="email"
                    key={user?.email ?? "guest-email"}
                    defaultValue={user?.email}
                    readOnly={Boolean(user?.email)}
                    required
                    type="email"
                    maxLength={254}
                    autoComplete="email"
                  />
                </label>
              </div>
              <label>
                Subject
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                >
                  <option>General enquiry</option>
                  {user && <option>Product enquiry</option>}
                  <option>Sizing and fit</option>
                </select>
              </label>
              <label>
                Message
                <textarea
                  required={!pieces.length}
                  placeholder={
                    pieces.length
                      ? "Add a question about your selected pieces (optional)"
                      : undefined
                  }
                  maxLength={3000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={5}
                />
              </label>
              <label>
                Reference photos (optional)
                <input
                  type="file"
                  multiple
                  disabled={busy}
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const files = Array.from(e.target.files || []);
                    e.target.value = "";
                    if (files.length + attachments.length > 4) {
                      setStatus("Attach up to four photos.");
                      return;
                    }
                    setBusy(true);
                    setStatus("");
                    try {
                      const next = [...attachments];
                      for (const file of files)
                        next.push(await referencePhoto(file));
                      setAttachments(next);
                    } catch {
                      setStatus(
                        "Choose a smaller JPEG, PNG or WebP image, up to 8 MB each.",
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
                <small>Up to four JPEG, PNG or WebP photos, 8 MB each.</small>
              </label>
              <div className="filmstrip">
                {attachments.map((url, i) => (
                  <button
                    type="button"
                    disabled={busy}
                    key={i}
                    aria-label={"Remove photo " + (i + 1)}
                    onClick={async () => {
                      if (
                        await ask({
                          title: "Remove photo?",
                          detail: `Photo ${i + 1} will no longer be attached to your enquiry.`,
                          action: "Remove photo",
                        })
                      )
                        setAttachments(attachments.filter((_, n) => n !== i));
                    }}
                  >
                    <Photo src={url} alt="" />
                    <span>×</span>
                  </button>
                ))}
              </div>
              {!configured && !incomplete && (
                <small>
                  Demo mode saves enquiries in this browser. Use sample contact
                  details.
                </small>
              )}
              <button className="solid" disabled={busy}>
                {busy
                  ? "Sending…"
                  : configured
                    ? "Send enquiry"
                    : "Save demo enquiry"}
                <ArrowRight size={16} />
              </button>
              <p role="status">{status}</p>
            </form>
          </>
        )}
      </div>
    </section>
  );
}
