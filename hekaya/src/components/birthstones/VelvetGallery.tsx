"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import type { MonthEdition } from "@/lib/birthstones";
import { useT } from "@/lib/useT";
import { MonthCover } from "./MonthCover";
import styles from "./VelvetGallery.module.css";

/** Lights the page with the colours of the cards in view, and holds back those off the screen until they are scrolled to. */
function useGemEcho(order: string) {
  const grid = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const { locale } = useT();
  useEffect(() => {
    const container = grid.current;
    const surface = glow.current;
    if (!container || !surface) return;
    const cards = Array.from(container.children) as HTMLElement[];
    let frame = 0;
    const visible = new Set<HTMLElement>();
    const update = () => {
      frame = 0;
      const nearest = [Infinity, Infinity];
      const colors = ["", ""];
      const center = window.innerWidth / 2;
      for (const card of visible) {
        const bounds = card.getBoundingClientRect();
        const distance = Math.abs(bounds.top + bounds.height / 2 - window.innerHeight * 0.56);
        const side = Number(bounds.left + bounds.width / 2 > center + 1);
        if (distance < nearest[side]) {
          nearest[side] = distance;
          colors[side] = card.dataset.accent!;
        }
      }
      if (!visible.size) return;
      surface.style.setProperty("--left", colors[0] || colors[1]);
      surface.style.setProperty("--right", colors[1] || colors[0]);
    };
    const queue = () => {
      if (!frame && visible.size) frame = requestAnimationFrame(update);
    };
    const observer = new IntersectionObserver((entries) => {
      let delay = 0;
      for (const entry of entries) {
        const card = entry.target as HTMLElement;
        if (entry.isIntersecting) {
          visible.add(card);
          if (card.dataset.enter === "later") card.style.setProperty("--wait", Math.min(delay++, 4) * 83 + "ms");
          card.dataset.enter = "now";
        } else {
          visible.delete(card);
          if (!card.dataset.enter && !entry.intersectionRatio) card.dataset.enter = "later";
        }
      }
      queue();
    }, { threshold: 0.04 });
    cards.forEach((card) => observer.observe(card));
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      observer.disconnect();
    };
  }, [order, locale]);
  return { grid, glow };
}

function MonthPreview({ months, start, close }: {
  months: MonthEdition[];
  start: string;
  close: () => void;
}) {
  const { t, tx, dir } = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [slug, setSlug] = useState(start);
  const index = Math.max(0, months.findIndex((item) => item.slug === slug));
  const month = months[index];
  const move = (step: number) => setSlug(months[(index + step + months.length) % months.length].slug);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => {
      dialog.close();
      document.getElementById(start)?.focus({ preventScroll: true });
    };
  }, [start]);
  return (
    <dialog
      className={styles.preview}
      ref={ref}
      aria-labelledby="month-title"
      onCancel={close}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") move(dir === "rtl" ? -1 : 1);
        if (event.key === "ArrowLeft") move(dir === "rtl" ? 1 : -1);
      }}
    >
      <div style={{ background: month.velvet }}>
        <button type="button" className={styles.close} aria-label={t("birthstone_close")} onClick={close}>
          <X size={20} />
        </button>
        <div className={styles.photo}>
          <MonthCover key={month.slug} month={month} sizes="(max-width: 1150px) 94vw, 1080px" eager />
        </div>
        <div className={styles.summary}>
          <button type="button" aria-label={t("birthstone_prev")} onClick={() => move(-1)}>
            <ChevronLeft className="rtl:rotate-180" />
          </button>
          <div aria-live="polite">
            <p>{tx(month.month)}</p>
            <h2 id="month-title">{tx(month.name)}</h2>
            <p>{tx(month.description)}</p>
            {month.href && <Link href={month.href} prefetch={false}>{t("view_collection")} <ArrowRight size={16} className="rtl:rotate-180" /></Link>}
          </div>
          <button type="button" aria-label={t("birthstone_next")} onClick={() => move(1)}>
            <ChevronRight className="rtl:rotate-180" />
          </button>
        </div>
      </div>
    </dialog>
  );
}

/** `months` holds at least one. */
export function VelvetGallery({ months }: { months: MonthEdition[] }) {
  const { t, tx, locale } = useT();
  const { grid, glow } = useGemEcho(months.map((month) => month.slug).join());
  const [selected, setSelected] = useState<string | null>(null);
  const second = locale === "ar" ? "en" : "ar";
  const [first, next = first] = months;
  return (
    <section className={styles.maison} aria-labelledby="birthstone-title">
      <div className={styles.echo} ref={glow} aria-hidden="true" style={{
        "--left": (locale === "ar" ? next : first).accent,
        "--right": (locale === "ar" ? first : next).accent,
      } as CSSProperties} />
      <div className={styles.album}>
        <p className={styles.kicker}>{t("birthstone_collections")}</p>
        <h1 id="birthstone-title">{t("birthstone_maison")}</h1>
        <div ref={grid} className={styles.grid}>
          {months.map((month, i) => (
            <button
              type="button"
              key={month.slug}
              className={styles.card}
              data-accent={month.accent}
              id={month.slug}
              style={{ "--velvet": month.velvet, "--ray": month.accent, "--wait": Math.min(i, 4) * 83 + "ms" } as CSSProperties}
              aria-haspopup="dialog"
              aria-label={tx(month.month) + " · " + tx(month.name)}
              aria-describedby={month.slug + "-story"}
              onClick={() => setSelected(month.slug)}
            >
              <span className={styles.mount}>
                <span className={styles.photo}>
                  <MonthCover month={month} sizes="(max-width: 760px) 86vw, (max-width: 1700px) 41vw, 700px" eager={i === 0} />
                </span>
                <span className={styles.caption}>
                  <span className={styles.date}>
                    <span dir="ltr">{month.number}</span>
                    {tx(month.month)}
                  </span>
                  <span className={styles.info}>
                    <span className={styles.names}>
                      <strong>{tx(month.name)}</strong>
                      <em lang={second} dir={second === "ar" ? "rtl" : "ltr"}>{month.name[second]}</em>
                    </span>
                    <span id={month.slug + "-story"} className={styles.line}>{tx(month.description)}</span>
                  </span>
                  <ArrowRight className={styles.arrow} strokeWidth={1} aria-hidden="true" />
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
      {selected !== null && <MonthPreview start={selected} months={months} close={() => setSelected(null)} />}
    </section>
  );
}
