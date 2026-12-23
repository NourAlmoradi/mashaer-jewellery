import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * A product photo filling its box (the parent must be positioned), served by
 * Next's optimiser at quality 95. `sizes` is the width the box is shown at.
 */
export function ProductPhoto({
  src,
  alt,
  sizes,
  priority,
  className,
}: {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      quality={95}
      priority={priority}
      // A bespoke offer photo is private, so it never enters the shared optimiser cache.
      unoptimized={src.startsWith("/api/")}
      className={cn("object-cover", className)}
    />
  );
}
