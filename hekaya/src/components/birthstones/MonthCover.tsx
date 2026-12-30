"use client";

import Image from "next/image";
import { useState } from "react";
import { birthstones, type MonthEdition } from "@/lib/birthstones";

/** A month's photo. If the admin's photo fails to load, the original takes its place. */
export function MonthCover({ month, sizes, eager = false }: {
  month: MonthEdition;
  sizes: string;
  eager?: boolean;
}) {
  const [broken, setBroken] = useState("");
  return (
    <Image
      src={broken === month.cover ? birthstones[month.index].cover : month.cover}
      alt=""
      fill
      draggable={false}
      quality={90}
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      onError={() => setBroken(month.cover)}
    />
  );
}
