"use client";

import Image from "next/image";
import { useState } from "react";
import { birthstones, type MonthEdition } from "@/lib/birthstones";

/**
 * A month's photo. If the admin's photo fails to load, the original takes its place.
 * `portrait`: the box is a 4:5 card, so an original is placed to show its big stone.
 */
export function MonthCover({ month, sizes, eager = false, portrait = false, quality = 90 }: {
  month: MonthEdition;
  sizes: string;
  eager?: boolean;
  portrait?: boolean;
  quality?: number;
}) {
  const [broken, setBroken] = useState("");
  const { cover, crop } = birthstones[month.index];
  const src = broken === month.cover ? cover : month.cover;
  return (
    <Image
      src={src}
      alt=""
      fill
      draggable={false}
      quality={quality}
      sizes={sizes}
      style={portrait && src === cover ? { objectPosition: `${crop}% 50%` } : undefined}
      loading={eager ? "eager" : "lazy"}
      onError={() => setBroken(month.cover)}
    />
  );
}
