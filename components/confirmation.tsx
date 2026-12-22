"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AlertCircle, Trash2 } from "lucide-react";

type Prompt = {
  title: string;
  detail: string;
  action: string;
  dismiss?: string;
  reset?: boolean;
};
const Confirmation = createContext<
  ((prompt: Prompt) => Promise<boolean>) | null
>(null);

export function useConfirmation() {
  const ask = useContext(Confirmation);
  if (!ask) throw new Error("Missing ConfirmationProvider");
  return ask;
}

export function ConfirmationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const pending = useRef<((answer: boolean) => void) | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  useEffect(
    () => () => {
      pending.current?.(false);
      pending.current = null;
      dialog.current?.close();
    },
    [pathname],
  );

  function ask(options: Prompt) {
    if (pending.current || !dialog.current) return Promise.resolve(false);
    return new Promise<boolean>((resolve) => {
      pending.current = resolve;
      setPrompt(options);
    });
  }

  useEffect(() => {
    if (prompt && pending.current) dialog.current?.showModal();
  }, [prompt]);

  function finish(answer: boolean) {
    dialog.current?.close();
    pending.current?.(answer);
    pending.current = null;
    setPrompt(null);
  }

  const Icon = prompt?.reset ? AlertCircle : Trash2;
  return (
    <Confirmation.Provider value={ask}>
      {children}
      <dialog
        ref={dialog}
        aria-labelledby="confirm-title"
        aria-describedby="confirm-detail"
        className="confirmation tw:m-auto tw:w-[min(26rem,92vw)] tw:rounded-2xl tw:border-0 tw:bg-paper tw:p-0 tw:text-ink tw:shadow-2xl tw:backdrop:bg-black/45 tw:backdrop:backdrop-blur-xs"
        onCancel={(event) => {
          event.preventDefault();
          finish(false);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) finish(false);
        }}
      >
        <div className="tw:p-6 tw:sm:p-8">
          <div className="tw:mb-5 tw:grid tw:size-11 tw:place-items-center tw:rounded-full tw:bg-wine/10 tw:text-wine">
            <Icon size={21} aria-hidden />
          </div>
          <h2 id="confirm-title" className="tw:text-[1.75rem] tw:leading-tight">
            {prompt?.title}
          </h2>
          <p
            id="confirm-detail"
            className="tw:mt-3 tw:text-sm tw:leading-6 tw:text-muted tw:wrap-anywhere"
          >
            {prompt?.detail}
          </p>
          <div className="tw:mt-7 tw:flex tw:flex-wrap tw:justify-end tw:gap-3 tw:text-sm tw:font-medium">
            <button
              type="button"
              className="tw:min-h-11 tw:rounded-lg tw:border tw:border-solid tw:border-rule tw:px-4 tw:hover:bg-black/5"
              onClick={() => finish(false)}
            >
              {prompt?.dismiss ?? "Cancel"}
            </button>
            <button
              type="button"
              className="tw:min-h-11 tw:rounded-lg tw:bg-wine tw:px-4 tw:text-white tw:hover:bg-[#592920]"
              onClick={() => finish(true)}
            >
              {prompt?.action}
            </button>
          </div>
        </div>
      </dialog>
    </Confirmation.Provider>
  );
}
