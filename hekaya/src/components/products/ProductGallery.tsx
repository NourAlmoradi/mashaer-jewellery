"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { ProductPhoto } from "@/components/ui/ProductPhoto";
import { useT } from "@/lib/useT";
import { cn } from "@/lib/utils";
import { ImageViewer, zoomSource } from "./ImageViewer";

const HOVER_ZOOM = 2.5;

/** Product photos: zoom inside the frame under the mouse, and a full-screen viewer on click or tap. */
export function ProductGallery({
  images,
  alt,
  placeholder,
}: {
  images: string[];
  alt: string;
  placeholder: ReactNode;
}) {
  const { t } = useT();
  const photos = images.slice(0, 4);
  const [active, setActive] = useState(0);
  const [viewerAt, setViewerAt] = useState<number | null>(null);
  const [canHover, setCanHover] = useState(false);
  const [sharp, setSharp] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const zoom = useRef({ s: 1, ts: 1, ox: 50, oy: 50, tox: 50, toy: 50, raf: 0 });

  useEffect(() => setCanHover(matchMedia("(hover: hover)").matches), []);

  const apply = () => {
    const z = zoom.current;
    const layer = layerRef.current;
    if (!layer) return;
    layer.style.transformOrigin = `${z.ox}% ${z.oy}%`;
    layer.style.transform = `scale(${z.s})`;
  };
  const tick = () => {
    const z = zoom.current;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    z.s += (z.ts - z.s) * (reduce ? 1 : 0.18);
    z.ox += (z.tox - z.ox) * (reduce ? 1 : 0.22);
    z.oy += (z.toy - z.oy) * (reduce ? 1 : 0.22);
    apply();
    const moving = Math.abs(z.ts - z.s) > 0.002 || Math.abs(z.tox - z.ox) > 0.05 || Math.abs(z.toy - z.oy) > 0.05;
    if (moving) z.raf = requestAnimationFrame(tick);
    else {
      z.raf = 0;
      Object.assign(z, { s: z.ts, ox: z.tox, oy: z.toy });
      apply();
    }
  };
  const kick = () => {
    if (!zoom.current.raf) zoom.current.raf = requestAnimationFrame(tick);
  };
  const aim = (e: React.PointerEvent) => {
    const r = stageRef.current!.getBoundingClientRect();
    const z = zoom.current;
    z.tox = Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100));
    z.toy = Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100));
  };

  // A new photo starts unzoomed.
  useEffect(() => {
    const z = zoom.current;
    cancelAnimationFrame(z.raf);
    Object.assign(z, { s: 1, ts: 1, ox: 50, oy: 50, tox: 50, toy: 50, raf: 0 });
    setSharp(false);
    if (layerRef.current) layerRef.current.style.transform = "scale(1)";
  }, [active]);
  useEffect(() => () => cancelAnimationFrame(zoom.current.raf), []);

  if (photos.length === 0) {
    return <div className="relative aspect-square overflow-hidden rounded-lg ring-1 ring-[var(--color-border)]">{placeholder}</div>;
  }

  const hint = canHover ? t("zoom_hint_hover") : t("zoom_hint_tap");
  const open = () => {
    const z = zoom.current;
    Object.assign(z, { ts: 1 });
    kick();
    setViewerAt(active);
  };

  return (
    <div>
      <div
        ref={stageRef}
        role="button"
        tabIndex={0}
        aria-label={`${alt} — ${hint}`}
        data-zoom-stage
        className="group relative aspect-square cursor-zoom-in overflow-hidden rounded-lg ring-1 ring-[var(--color-border)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
        onClick={open}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            open();
          }
        }}
        onPointerEnter={(e) => {
          if (e.pointerType !== "mouse") return;
          aim(e);
          Object.assign(zoom.current, { ox: zoom.current.tox, oy: zoom.current.toy, ts: HOVER_ZOOM });
          setSharp(true);
          kick();
        }}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse") return;
          aim(e);
          kick();
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== "mouse") return;
          zoom.current.ts = 1;
          kick();
        }}
      >
        <motion.div key={active} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }} className="absolute inset-0">
          <div ref={layerRef} className="absolute inset-0 will-change-transform" data-zoom-layer>
          <ProductPhoto src={photos[active]} alt={alt} sizes="(max-width: 1023px) 100vw, 576px" priority={active === 0} />
          {/* Loaded on the first hover only: the page photo is too small to stay sharp at 2.5x. */}
          {sharp && (
            // eslint-disable-next-line @next/next/no-img-element -- already an optimiser URL, scaled with the layer
            <img src={zoomSource(photos[active])} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
          )}
          </div>
        </motion.div>
        <span className="pointer-events-none absolute bottom-3 start-3 rounded-full bg-white/90 px-3 py-0.5 text-xs text-[var(--color-ink)] transition-opacity group-hover:opacity-0">
          {hint}
        </span>
      </div>

      {photos.length > 1 && (
        <div className="mt-3 grid grid-cols-4 gap-3">
          {photos.map((src, i) => (
            <button
              key={src}
              type="button"
              aria-label={`${alt} ${i + 1}`}
              aria-current={active === i}
              onClick={() => setActive(i)}
              className={cn(
                "relative aspect-square overflow-hidden rounded ring-1 transition",
                active === i
                  ? "ring-2 ring-[var(--color-primary)]"
                  : "ring-[var(--color-border)] hover:ring-[var(--color-primary)]",
              )}
            >
              <ProductPhoto src={src} alt={`${alt} ${i + 1}`} sizes="(max-width: 1023px) 20vw, 135px" />
            </button>
          ))}
        </div>
      )}

      {viewerAt !== null && (
        <ImageViewer
          photos={photos}
          start={viewerAt}
          from={stageRef.current}
          alt={alt}
          onIndex={setActive}
          onClose={() => setViewerAt(null)}
        />
      )}
    </div>
  );
}
