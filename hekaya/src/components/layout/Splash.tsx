"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { useT } from "@/lib/useT";
import { SPLASH_SUB, SPLASH_WORD } from "./splashMarks";
import styles from "./Splash.module.css";

/** How long the splash stays, counted from when it first painted (owner's choice 2026-12-08). */
const SHOW_MS = 3000;
/** Matches the CSS: when the splash leaves without JavaScript, and how long that fade lasts. */
const FALLBACK_MS = 5000;
const FALLBACK_FADE_MS = 700;
const EXIT_MS = 900;

/** Milliseconds since the splash painted, read from its own CSS animation clock (0 if unavailable). */
function paintedFor(root: HTMLElement | null): number {
  const time = root?.firstElementChild?.getAnimations?.()[0]?.currentTime;
  return typeof time === "number" ? time : 0;
}

const subscribeNever = () => () => {};
const wordMask = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SPLASH_WORD.w} ${SPLASH_WORD.h}"><path d="${SPLASH_WORD.d}"/></svg>`,
)}")`;

type Phase = "show" | "exit" | "gone";

/** Where the logo flies: the header logo's centre and size, relative to the logo's own. */
function flightTo(logo: HTMLElement | null): CSSProperties {
  const target = document.querySelector<HTMLElement>("header [data-site-logo]");
  if (!logo || !target) return {};
  const from = logo.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  return {
    "--dx": `${to.left + to.width / 2 - (from.left + from.width / 2)}px`,
    "--dy": `${to.top + to.height / 2 - (from.top + from.height / 2)}px`,
    "--s": String(Math.max(0.15, to.width / from.width)),
  } as CSSProperties;
}

/** The logo over the blurred page on a full page load. It leaves at a fixed time; without JavaScript the CSS alone does it. */
export function Splash() {
  const { t } = useT();
  // True only while the server HTML hydrates, so a client-side navigation never starts it.
  const hydrating = useSyncExternalStore(subscribeNever, () => false, () => true);
  const [phase, setPhase] = useState<Phase>(() => (hydrating ? "show" : "gone"));
  const [flight, setFlight] = useState<CSSProperties>({});
  const logoRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const showing = phase === "show";

  const leave = useCallback(() => {
    setFlight(flightTo(logoRef.current));
    setPhase("exit");
  }, []);

  useEffect(() => {
    if (!showing) return;
    // Timed from the paint, not from navigation: a slow first load hydrates late but still shows it in full.
    const elapsed = paintedFor(rootRef.current);
    if (elapsed < FALLBACK_MS) {
      const timer = setTimeout(leave, Math.max(0, SHOW_MS - elapsed));
      return () => clearTimeout(timer);
    }
    // The CSS fallback is already fading it; switching now would restart that fade.
    const timer = setTimeout(() => setPhase("gone"), Math.max(0, FALLBACK_MS + FALLBACK_FADE_MS - elapsed));
    return () => clearTimeout(timer);
  }, [showing, leave]);

  useEffect(() => {
    if (phase !== "exit") return;
    const timer = setTimeout(() => setPhase("gone"), EXIT_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  if (phase === "gone") return null;
  return (
    <>
      <div ref={rootRef} className={styles.root} data-splash={phase} style={flight} aria-hidden>
        <div className={styles.veil} />
        <div ref={logoRef} className={styles.logo}>
          <svg className={styles.thread} viewBox="0 0 240 90">
            <defs>
              <linearGradient id="splash-gold" x1="0" y1="0" x2="1" y2="0">
                <stop className={styles.goldA} offset="0" />
                <stop className={styles.goldB} offset=".5" />
                <stop className={styles.goldC} offset="1" />
              </linearGradient>
              <linearGradient id="splash-rose" x1="0" y1="0" x2="1" y2="1">
                <stop stopColor="#f6c3b8" offset="0" />
                <stop stopColor="#c97f72" offset="1" />
              </linearGradient>
            </defs>
            <path
              className={styles.line}
              pathLength={1}
              d="M6 72 C 54 72, 88 72, 110 62 C 84 42, 92 14, 108 16 C 116 17, 120 26, 120 32 C 120 26, 124 17, 132 16 C 148 14, 156 42, 130 62 C 152 72, 186 72, 234 72"
            />
            <path
              className={styles.gem}
              d="M120 49 C 110 42, 111 31, 116 31.5 C 118.4 31.8, 120 34, 120 35.4 C 120 34, 121.6 31.8, 124 31.5 C 129 31, 130 42, 120 49 Z"
            />
            <path
              className={styles.star}
              d="M162 3 L163.8 9.2 L170 11 L163.8 12.8 L162 19 L160.2 12.8 L154 11 L160.2 9.2 Z"
            />
          </svg>
          <div className={styles.word}>
            <div
              className={styles.wordmark}
              style={{
                width: `${SPLASH_WORD.w / 1000}em`,
                aspectRatio: `${SPLASH_WORD.w} / ${SPLASH_WORD.h}`,
                maskImage: wordMask,
                WebkitMaskImage: wordMask,
              }}
            />
            <div className={styles.sub}>
              <i />
              <svg viewBox={`0 0 ${SPLASH_SUB.w} ${SPLASH_SUB.h}`} style={{ height: `${SPLASH_SUB.h / 1000}em` }}>
                <path d={SPLASH_SUB.d} />
              </svg>
              <i />
            </div>
          </div>
        </div>
      </div>
      {/* Client-only: the server HTML has no skip, so a page without JavaScript shows no dead button. */}
      {showing && !hydrating && (
        <button type="button" className={styles.skip} onClick={leave} data-splash-skip>
          {t("splash_skip")}
        </button>
      )}
    </>
  );
}
