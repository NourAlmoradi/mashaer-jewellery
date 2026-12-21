"use client";

import NextImage from "next/image";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import emblem from "../../../public/brand/emblem.webp";
import gem from "../../../public/brand/emblem-gem.webp";
import star from "../../../public/brand/emblem-star.webp";
import { DRAWN_AT, EMBLEM_VIEW, GEM_CENTRE, STROKES } from "./emblemTimeline";
import styles from "./EmblemDivider.module.css";

const { x, y, width, height } = EMBLEM_VIEW;
const VIEW_BOX = `${x} ${y} ${width} ${height}`;
const BOX = { x, y, width, height };
const STAR_CENTRE = { x: 517, y: 208 };

function decoded(src: string): Promise<void> {
  const image = new Image();
  image.src = src;
  return image.decode();
}

/**
 * The seam between the bespoke invite and the QR section: gold dust runs along the line from both
 * edges and draws the brand emblem. Files load as it comes near; reduced motion gets the still emblem.
 */
export function EmblemDivider() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const run = useRef<typeof import("./emblemDust").runEmblemDust>(null);
  const [phase, setPhase] = useState<"waiting" | "still" | "playing">("waiting");
  const id = useId().replace(/\W/g, "");

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let mounted = true;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const reached = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        const fromBelow = entry.rootBounds !== null && entry.boundingClientRect.top < entry.rootBounds.top;
        setPhase((now) => (now !== "waiting" ? now : fromBelow ? "still" : "playing"));
      },
      // Starts in front of the visitor, not at the edge: below the header, above the last fifth of the screen.
      { threshold: 0.6, rootMargin: "-72px 0px -20% 0px" },
    );
    // It plays only on the way down: going back above the seam resets it, coming up from below never does.
    const above = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && entry.boundingClientRect.top > 0) setPhase("waiting");
    });
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        if (calm) {
          setPhase("still");
          return;
        }
        Promise.all([import("./emblemDust"), ...[emblem, gem, star].map((file) => decoded(file.src))]).then(
          ([dust]) => {
            if (!mounted) return;
            run.current = dust.runEmblemDust;
            reached.observe(el);
            above.observe(el);
          },
          () => {
            if (mounted) setPhase("still");
          },
        );
      },
      { rootMargin: "600px 0px" },
    );
    near.observe(el);

    return () => {
      mounted = false;
      near.disconnect();
      reached.disconnect();
      above.disconnect();
    };
  }, []);

  useEffect(() => {
    if (phase !== "playing" || !root.current || !canvas.current) return;
    return run.current?.(root.current, canvas.current);
  }, [phase]);

  const playing = phase === "playing";

  return (
    <div
      ref={root}
      className={styles.divider}
      data-phase={phase}
      style={{ "--drawn": `${DRAWN_AT}s` } as CSSProperties}
      aria-hidden="true"
    >
      <span className={styles.line} />
      <span className={styles.line} />
      {/* Outside the SVG: Chrome blurs an image that shares it with animated parts. */}
      {phase !== "waiting" && (
        <NextImage data-metal className={styles.emblem} src={emblem} alt="" unoptimized style={{ opacity: playing ? 0 : 1 }} />
      )}
      {phase !== "waiting" && (
        <svg className={styles.emblem} viewBox={VIEW_BOX}>
          <defs>
            <mask id={`${id}-wire`} maskUnits="userSpaceOnUse" {...BOX}>
              <g fill="none" stroke="#fff" strokeWidth="58">
                {STROKES.map((stroke) => (
                  <path key={stroke.d} data-stroke d={stroke.d} pathLength={1} strokeDasharray={1} strokeDashoffset={1} opacity={0} />
                ))}
              </g>
            </mask>
          </defs>
          {playing && (
            <g data-wire mask={`url(#${id}-wire)`}>
              <image href={emblem.src} {...BOX} />
            </g>
          )}
          <g transform={`translate(${GEM_CENTRE.x} ${GEM_CENTRE.y})`}>
            <image className={styles.gem} href={gem.src} x="-50" y="-50" width="100" height="100" />
            <path className={styles.glint} fill="#fff" d="M18-65Q21-22 64-19Q21-16 18 27Q15-16-28-19Q15-22 18-65Z" />
          </g>
          <g transform={`translate(${STAR_CENTRE.x} ${STAR_CENTRE.y})`}>
            <image className={styles.star} href={star.src} x="-60" y="-60" width="120" height="120" />
          </g>
        </svg>
      )}
      {playing && (
        <span
          className={`${styles.emblem} ${styles.sheen}`}
          style={{ maskImage: `url(${emblem.src})`, WebkitMaskImage: `url(${emblem.src})` }}
        />
      )}
      {playing && <canvas ref={canvas} className={styles.dust} />}
    </div>
  );
}
