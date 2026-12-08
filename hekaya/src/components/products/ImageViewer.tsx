"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { ProductPhoto } from "@/components/ui/ProductPhoto";
import { useT } from "@/lib/useT";
import styles from "./ImageViewer.module.css";

const MAX_ZOOM = 4;
const TAP_ZOOM = 2.5;
const OPEN_MS = 450;

/** The source used while zoomed: Next's optimiser at 2048 px (one more copy per photo). `data:` photos are used as they are. */
export function zoomSource(src: string): string {
  if (/^(data|blob):/.test(src)) return src;
  return `/_next/image?url=${encodeURIComponent(src)}&w=2048&q=95`;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

type Props = {
  photos: string[];
  start: number;
  /** The photo on the page the viewer grows from and returns to. */
  from: HTMLElement | null;
  alt: string;
  onIndex: (index: number) => void;
  onClose: () => void;
};

/** Full-screen photo viewer: pinch, double-tap, wheel up to 4x, swipe between photos, swipe down to close, Esc and arrows. */
export function ImageViewer({ photos, start, from, alt, onIndex, onClose }: Props) {
  const { t, dir } = useT();
  const [index, setIndex] = useState(start);
  const [shown, setShown] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const indexRef = useRef(start);
  const api = useRef<{ close: () => void; go: (i: number) => void }>({ close: onClose, go: () => {} });

  useEffect(() => {
    const root = rootRef.current!;
    const box = boxRef.current!;
    const img = imgRef.current!;
    const rtl = dir === "rtl";
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lastFocus = document.activeElement as HTMLElement | null;
    let s = 1, tx = 0, ty = 0, size = 0, closing = false, lastTap = 0, closeTimer = 0;
    let lastXY: [number, number] = [0, 0];
    type Gesture =
      | { type: "one"; x0: number; y0: number; tx0: number; ty0: number; moved: boolean; onBackdrop: boolean }
      | { type: "pinch"; d0: number; s0: number; mx0: number; my0: number; tx0: number; ty0: number };
    let g: Gesture | null = null;
    const pts = new Map<number, [number, number]>();

    const layout = () => {
      const W = innerWidth, H = innerHeight, top = 70, bottom = 110;
      size = Math.max(160, Math.min(W - 32, H - top - bottom));
      Object.assign(box.style, { width: `${size}px`, height: `${size}px`, left: `${(W - size) / 2}px`, top: `${top + (H - top - bottom - size) / 2}px` });
    };
    const apply = (animate: boolean) => {
      img.style.transition = animate && !reduce ? "transform .32s var(--ease)" : "none";
      img.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
    };
    const clampPan = () => {
      const m = (size * (s - 1)) / 2;
      tx = clamp(tx, -m, m);
      ty = clamp(ty, -m, m);
    };
    const center = (): [number, number] => {
      const b = box.getBoundingClientRect();
      return [b.left + b.width / 2, b.top + b.height / 2];
    };
    const resetZoom = (animate: boolean) => {
      s = 1; tx = 0; ty = 0;
      apply(animate);
    };
    const flipFrom = (el: HTMLElement) => {
      const r = el.getBoundingClientRect(), b = box.getBoundingClientRect();
      return `translate(${r.left + r.width / 2 - (b.left + b.width / 2)}px, ${r.top + r.height / 2 - (b.top + b.height / 2)}px) scale(${r.width / b.width})`;
    };
    const go = (i: number) => {
      const next = (i + photos.length) % photos.length;
      indexRef.current = next;
      setIndex(next);
      onIndex(next);
      resetZoom(false);
    };
    const close = () => {
      if (closing) return;
      closing = true;
      resetZoom(true);
      if (!reduce && from && from.getBoundingClientRect().width > 0) {
        box.style.transition = `transform ${OPEN_MS}ms var(--ease)`;
        box.style.transform = flipFrom(from);
      }
      setShown(false);
      setTimeout(() => {
        onClose();
        lastFocus?.focus?.({ preventScroll: true });
      }, reduce ? 0 : OPEN_MS - 20);
    };
    api.current = { close, go };
    const zoomAt = (x: number, y: number) => {
      if (s > 1) return resetZoom(true);
      const [cx, cy] = center();
      tx = (x - cx) * (1 - TAP_ZOOM);
      ty = (y - cy) * (1 - TAP_ZOOM);
      s = TAP_ZOOM;
      clampPan();
      apply(true);
    };

    // Open: grow from the photo on the page.
    const html = document.documentElement;
    const overflow = html.style.overflow;
    html.style.overflow = "hidden";
    layout();
    box.style.transition = "none";
    box.style.transform = reduce || !from ? "none" : flipFrom(from);
    const raf = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        box.style.transition = reduce ? "none" : `transform ${OPEN_MS}ms var(--ease)`;
        box.style.transform = "none";
        setShown(true);
      }),
    );
    closeRef.current?.focus({ preventScroll: true });

    const onResize = () => { layout(); resetZoom(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") go(indexRef.current + (rtl ? 1 : -1));
      if (e.key === "ArrowRight") go(indexRef.current + (rtl ? -1 : 1));
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const [cx, cy] = center();
      const px = e.clientX - cx, py = e.clientY - cy;
      const ns = clamp(s * Math.exp(-e.deltaY * 0.0015), 1, MAX_ZOOM);
      tx = px - (px - tx) * (ns / s);
      ty = py - (py - ty) * (ns / s);
      s = ns;
      if (s === 1) { tx = 0; ty = 0; }
      clampPan();
      apply(false);
    };
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("button")) return;
      try {
        root.setPointerCapture(e.pointerId);
      } catch {
        // A pointer the browser no longer tracks cannot be captured; the gesture still works.
      }
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 1) g = { type: "one", x0: e.clientX, y0: e.clientY, tx0: tx, ty0: ty, moved: false, onBackdrop: e.target === root };
      else if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        g = { type: "pinch", d0: Math.hypot(a[0] - b[0], a[1] - b[1]), s0: s, mx0: (a[0] + b[0]) / 2, my0: (a[1] + b[1]) / 2, tx0: tx, ty0: ty };
      }
    };
    const onMove = (e: PointerEvent) => {
      if (!pts.has(e.pointerId) || !g) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (g.type === "pinch" && pts.size === 2) {
        const [a, b] = [...pts.values()];
        const ns = clamp((g.s0 * Math.hypot(a[0] - b[0], a[1] - b[1])) / g.d0, 1, MAX_ZOOM);
        const [cx, cy] = center();
        const mx = (a[0] + b[0]) / 2 - cx, my = (a[1] + b[1]) / 2 - cy;
        tx = mx - (g.mx0 - cx - g.tx0) * (ns / g.s0);
        ty = my - (g.my0 - cy - g.ty0) * (ns / g.s0);
        s = ns;
        clampPan();
        apply(false);
      } else if (g.type === "one") {
        const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
        if (Math.hypot(dx, dy) > 8) g.moved = true;
        if (s > 1) {
          tx = g.tx0 + dx;
          ty = g.ty0 + dy;
          clampPan();
          apply(false);
        } else if (g.moved) {
          img.style.transition = "none";
          img.style.transform = `translate(${dx}px, ${Math.max(0, dy) * 0.6}px)`;
          root.style.background = dy > 0 ? `rgba(20, 14, 10, ${Math.max(0.5, 0.96 - dy / 600)})` : "";
        }
      }
    };
    const onEnd = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      if (!g) return;
      root.style.background = "";
      if (g.type === "pinch") {
        if (pts.size === 1) {
          const [p] = [...pts.values()];
          g = { type: "one", x0: p[0], y0: p[1], tx0: tx, ty0: ty, moved: true, onBackdrop: false };
        } else {
          if (s < 1.05) resetZoom(true);
          g = null;
        }
        return;
      }
      const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
      if (e.type === "pointercancel") {
        if (s === 1) resetZoom(true);
        g = null;
        return;
      }
      if (!g.moved) {
        const now = Date.now();
        if (now - lastTap < 300 && Math.hypot(e.clientX - lastXY[0], e.clientY - lastXY[1]) < 30) {
          clearTimeout(closeTimer);
          zoomAt(e.clientX, e.clientY);
          lastTap = 0;
        } else {
          lastTap = now;
          lastXY = [e.clientX, e.clientY];
          // A single tap on the dark backdrop closes, unless a second tap makes it a double-tap.
          if (g.onBackdrop && s === 1) closeTimer = window.setTimeout(close, 310);
        }
      } else if (s === 1) {
        if (dy > 110 && Math.abs(dy) > Math.abs(dx)) close();
        else if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) go(indexRef.current + ((rtl ? dx > 0 : dx < 0) ? 1 : -1));
        else resetZoom(true);
      }
      g = null;
    };

    addEventListener("resize", onResize);
    addEventListener("keydown", onKey);
    root.addEventListener("wheel", onWheel, { passive: false });
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerup", onEnd);
    root.addEventListener("pointercancel", onEnd);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(closeTimer);
      html.style.overflow = overflow;
      removeEventListener("resize", onResize);
      removeEventListener("keydown", onKey);
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onEnd);
      root.removeEventListener("pointercancel", onEnd);
    };
    // Mounted once per opening; the props of an open viewer do not change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return createPortal(
    <div
      ref={rootRef}
      className={`${styles.viewer} ${shown ? styles.open : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={t("viewer_label")}
      data-image-viewer
    >
      <div ref={boxRef} className={styles.box}>
        {/* eslint-disable-next-line @next/next/no-img-element -- transformed by hand; its source is already an optimiser URL */}
        <img ref={imgRef} className={styles.img} src={zoomSource(photos[index])} alt={`${alt} ${index + 1}`} draggable={false} />
      </div>
      <div className={styles.ui}>
        <div className={styles.top}>
          <span aria-live="polite">{`${index + 1} / ${photos.length}`}</span>
          <button ref={closeRef} type="button" className={styles.btn} aria-label={t("viewer_close")} onClick={() => api.current.close()}>
            <X className="h-5 w-5" strokeWidth={1.8} />
          </button>
        </div>
        {photos.length > 1 && (
          <>
            <button type="button" className={`${styles.btn} ${styles.prev}`} aria-label={t("viewer_prev")} onClick={() => api.current.go(indexRef.current - 1)}>
              <ChevronLeft className="h-5 w-5" strokeWidth={1.8} />
            </button>
            <button type="button" className={`${styles.btn} ${styles.next}`} aria-label={t("viewer_next")} onClick={() => api.current.go(indexRef.current + 1)}>
              <ChevronRight className="h-5 w-5" strokeWidth={1.8} />
            </button>
          </>
        )}
        <div className={styles.tip}>{t("viewer_tip")}</div>
        {photos.length > 1 && (
          <div className={styles.thumbs}>
            {photos.map((src, i) => (
              <button
                key={src}
                type="button"
                aria-label={`${t("viewer_photo")} ${i + 1}`}
                aria-current={i === index}
                onClick={() => api.current.go(i)}
              >
                <ProductPhoto src={src} alt="" sizes="54px" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
