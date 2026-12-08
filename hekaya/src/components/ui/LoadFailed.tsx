"use client";

import { useState, type ReactNode } from "react";
import { useT } from "@/lib/useT";
import { cn } from "@/lib/utils";

/**
 * Says a first read failed and offers a retry. `onRetry` re-reads only, so
 * nothing typed elsewhere on the page is lost. `compact` is a one-line banner.
 */
export function LoadFailed({
  onRetry,
  body,
  dark,
  compact,
  className,
  children,
}: {
  onRetry: () => Promise<unknown>;
  body?: string;
  dark?: boolean;
  compact?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);

  const retry = async () => {
    setBusy(true);
    try {
      await onRetry();
    } catch {
      // The store's own state shows whether the retry worked.
    } finally {
      setBusy(false);
    }
  };

  const button = (
    <button
      type="button"
      onClick={retry}
      disabled={busy}
      aria-busy={busy}
      className={cn(
        "inline-flex items-center justify-center gap-2 disabled:cursor-wait disabled:opacity-70",
        dark
          ? "rounded-md bg-[#c9a96e] px-4 py-2 text-sm font-semibold text-[#1a1a1a] transition hover:bg-[#b8944d]"
          : "btn btn-gold btn-md",
        !compact && "mt-5 w-full",
      )}
    >
      {busy && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {t("try_again")}
    </button>
  );

  if (compact) {
    return (
      <div
        role="alert"
        className={cn(
          "flex flex-wrap items-center justify-between gap-3 rounded-xl px-5 py-4",
          dark
            ? "bg-[#1f1712] text-white ring-1 ring-rose-400/25"
            : "bg-white ring-1 ring-[var(--color-border)]",
          className,
        )}
      >
        <div className="min-w-0">
          <p className="font-semibold">{t("load_failed_title")}</p>
          <p className={cn("text-sm", dark ? "text-white/60" : "text-[var(--color-ink-muted)]")}>
            {body ?? t("load_failed_body")}
          </p>
        </div>
        {button}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={cn(
        "mx-auto max-w-sm rounded-xl p-8 text-center",
        dark
          ? "bg-[#141414] text-white ring-1 ring-white/10"
          : "bg-white shadow-md ring-1 ring-[var(--color-border)]",
        className,
      )}
    >
      <h2 className="font-display text-xl font-semibold">{t("load_failed_title")}</h2>
      <p className={cn("mt-2 text-sm", dark ? "text-white/60" : "text-[var(--color-ink-muted)]")}>
        {body ?? t("load_failed_body")}
      </p>
      {button}
      {children}
    </div>
  );
}
