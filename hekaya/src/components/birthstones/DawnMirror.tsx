"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Waves } from "lucide-react";
import { birthstones, type MonthEdition, type MonthSetup } from "@/lib/birthstones";
import { useMonths } from "@/lib/useMonths";
import { useT } from "@/lib/useT";
import type { Orbit } from "./orbit";
import styles from "./DawnMirror.module.css";

/** One month's photo and stone. The last layer is the chosen month; those under it are leaving. */
type Layer = { id: number; month: number };

const MOST_LAYERS = 5;
/** A photo's fade-in, with a margin. The layers under it can go after that. */
const COVERED_AFTER = 1050;

function Panorama({ month, onReady }: { month: number; onReady: () => void }) {
  const [loaded, setLoaded] = useState(false);
  const { cover, focus } = birthstones[month];
  const show = () => {
    setLoaded(true);
    onReady();
  };
  return (
    <div className={styles.panorama} data-ready={loaded} style={{ "--focus": focus + "%" } as CSSProperties}>
      <Image
        src={cover}
        alt=""
        fill
        draggable={false}
        quality={75}
        sizes="(max-width: 760px) 1000px, 100vw"
        loading="eager"
        onLoad={show}
        onError={show}
      />
    </div>
  );
}

export function DawnMirror({ setup }: { setup: MonthSetup }) {
  const months = useMonths(setup);
  return months.length > 0 ? <Scene months={months} /> : null;
}

function Scene({ months }: { months: MonthEdition[] }) {
  const { t, tx, dir, locale } = useT();
  const [month, setMonth] = useState(0);
  const [near, setNear] = useState(false);
  const [layers, setLayers] = useState<Layer[]>([]);
  const [loadedLayer, setLoadedLayer] = useState(0);
  const [still, setStill] = useState(false);
  const focusMonth = useRef(false);
  const scene = useRef<HTMLDivElement>(null);
  const orbit = useRef<Orbit | null>(null);
  // The chosen month, or the next one shown when the admin has hidden it.
  const index = Math.max(0, months.findIndex((item) => item.index >= month));
  const stone = months[index];
  const order = months.map((item) => item.slug).join();
  const top = layers.at(-1);
  const second = locale === "ar" ? "en" : "ar";
  const link = "/collections#" + stone.slug;

  if (near && top?.month !== stone.index) {
    setLayers([
      ...layers.slice(0, 1),
      ...layers.slice(1).slice(2 - MOST_LAYERS),
      { id: (top?.id ?? 0) + 1, month: stone.index },
    ]);
  }

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNear(true);
        observer.disconnect();
      }
    }, { rootMargin: "480px 0px" });
    observer.observe(scene.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    let disposed = false;
    const stage = scene.current!;
    import("./orbit").then(
      ({ mountOrbit }) => {
        if (disposed) return;
        setStill(false);
        orbit.current = mountOrbit(stage, setMonth);
      },
      () => {
        if (!disposed) setStill(true);
      },
    );
    return () => {
      disposed = true;
      orbit.current?.destroy();
      orbit.current = null;
    };
  }, [near, dir, order]);

  useEffect(() => {
    if (!top) return;
    orbit.current?.select(top.month);
    if (focusMonth.current) {
      scene.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
      focusMonth.current = false;
    }
  }, [top]);

  useEffect(() => {
    if (!top || loadedLayer !== top.id) return;
    const timeout = window.setTimeout(() => setLayers((list) => list.slice(-1)), COVERED_AFTER);
    return () => window.clearTimeout(timeout);
  }, [loadedLayer, top]);

  function choose(next: number) {
    setMonth(next);
    if (next === stone.index) orbit.current?.select(next);
  }

  return (
    <section
      className={styles.mirror}
      aria-labelledby="birthstone-heading"
      style={{ "--accent": stone.accent, "--tone": stone.tone, "--rgb": stone.rgb } as CSSProperties}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        // Alt+Left and its like belong to the browser.
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        focusMonth.current = event.target instanceof HTMLButtonElement;
        const step = (event.key === "ArrowRight") === (dir === "ltr") ? 1 : -1;
        choose(months[(index + step + months.length) % months.length].index);
      }}
    >
      <div
        className={styles.scene}
        ref={scene}
        data-index={stone.index}
        data-rtl={dir === "rtl"}
        data-near={near}
        data-still={still}
      >
        <div className={styles.backdrop}>
          {layers.map((layer) => (
            <Panorama
              key={layer.id}
              month={layer.month}
              onReady={() => setLoadedLayer((latest) => Math.max(latest, layer.id))}
            />
          ))}
        </div>
        <canvas aria-hidden="true" />
        <Link
          href={link}
          className={styles.gem}
          prefetch={false}
          aria-label={t("birthstone_maison") + " · " + tx(stone.month)}
        >
          {layers.map((layer) => {
            const { gem, rgb } = birthstones[layer.month];
            return (
              <span
                key={layer.id}
                className={styles.stone}
                data-leaving={layer !== top}
                style={{ "--cut": `url("${gem}")`, "--rgb": rgb } as CSSProperties}
              >
                <span className={styles.cut}>
                  <Image
                    data-gem={layer === top ? "" : undefined}
                    src={gem}
                    alt=""
                    fill
                    unoptimized
                    loading="eager"
                    draggable={false}
                  />
                </span>
              </span>
            );
          })}
        </Link>
        <div role="group" aria-label={t("birthstone_collections")} className={styles.rail}>
          {months.map((item) => (
            <button
              key={item.slug}
              type="button"
              data-month={item.index}
              className={styles.month}
              aria-pressed={item === stone}
              aria-label={tx(item.month) + " · " + tx(item.name)}
              style={{ "--position": (item.index / 11) * 100 + "%", "--tint": item.rgb } as CSSProperties}
              onClick={() => choose(item.index)}
            >
              <span className={styles.satellite} />
              <span className={styles.label}>{tx(item.month)}</span>
            </button>
          ))}
        </div>
      </div>
      <div className={styles.text} aria-live="polite" aria-atomic="true">
        <div key={stone.slug} className={styles.words}>
          <p className={styles.eyebrow}><span aria-hidden="true">✦</span>{t("birthstone_month")} {tx(stone.month)}</p>
          <h2 id="birthstone-heading" data-long={tx(stone.name).length > 11}>
            <Link href={link} prefetch={false}>
              {tx(stone.name)}
              {/* Its font belongs to the other language, so it waits until the scene is near. */}
              {near && <em lang={second} dir={second === "ar" ? "rtl" : "ltr"}>{stone.name[second]}</em>}
            </Link>
          </h2>
          <p className={styles.story}>{tx(stone.story)}</p>
        </div>
        {months.length > 1 && (
          <p className={styles.hint}><Waves size={16} strokeWidth={1.4} aria-hidden="true" />{t("birthstone_hint")}</p>
        )}
      </div>
    </section>
  );
}
