"use client";

import type { CSSProperties, ReactNode } from "react";
import { useT } from "@/lib/useT";
import { cn } from "@/lib/utils";

/** One shimmering block; size and round it with `className`. */
export function Skeleton({
  className,
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return <div aria-hidden className={cn("sk", className)} style={style} />;
}

/** Stands in for one piece of content while it loads. Invisible for its first 0.2 s. */
export function SkeletonGroup({
  children,
  className,
  dark,
}: {
  children: ReactNode;
  className?: string;
  dark?: boolean;
}) {
  const { t } = useT();
  return (
    <div
      role="status"
      aria-label={t("loading")}
      data-skeleton
      className={cn("sk-delayed", dark && "sk-dark", className)}
    >
      {children}
    </div>
  );
}

/** The shape of a `ProductCard`: photo, category, name, price. */
export function ProductCardSkeleton({ tileClassName = "rounded-xl" }: { tileClassName?: string }) {
  return (
    <div>
      <Skeleton className={cn("aspect-square", tileClassName)} />
      <div className="space-y-2.5 px-1 pt-4">
        <Skeleton className="h-2.5 w-1/3" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3.5 w-1/4" />
      </div>
    </div>
  );
}

/** Placeholder items for an admin list on a phone. */
export function ListSkeletonItems({ rows = 4 }: { rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }, (_, r) => (
        <li
          key={r}
          aria-hidden
          data-skeleton
          className="sk-delayed sk-dark flex items-center gap-3 p-4"
        >
          <Skeleton className="h-12 w-12 shrink-0 rounded-md" />
          <div className="w-full space-y-2.5">
            <Skeleton className="h-3.5 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </li>
      ))}
    </>
  );
}

/** Placeholder rows for an admin table body. */
export function TableSkeletonRows({
  rows = 4,
  cols,
}: {
  rows?: number;
  cols: number;
}) {
  return (
    <>
      {Array.from({ length: rows }, (_, r) => (
        <tr key={r} aria-hidden data-skeleton className="sk-delayed sk-dark">
          {Array.from({ length: cols }, (_, c) => (
            <td key={c} className="px-4 py-5">
              <Skeleton
                className="h-3"
                style={{ width: `${c === 0 ? 70 : 40 + ((r + c) % 3) * 12}%` }}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
