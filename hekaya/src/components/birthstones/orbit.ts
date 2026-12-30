import { clamp, createDawnLight, curve } from "./dawnLight";

/** Months are named by their calendar index, 0 to 11. The stage may hold fewer than twelve. */
export type Orbit = { select: (month: number) => void; destroy: () => void };

export function mountOrbit(stage: HTMLElement, onSelect: (month: number) => void): Orbit {
  const buttons = Array.from(stage.querySelectorAll<HTMLButtonElement>("button[data-month]"));
  const calendar = buttons.map((button) => Number(button.dataset.month));
  const count = buttons.length;
  const wrap = (n: number) => ((n % count) + count) % count;
  const shortest = (n: number) => wrap(n + count / 2) - count / 2;
  // The arc is a ring: its seam sits half a step from the nearest stones at rest.
  const seam = count % 2 ? -count / 2 : (1 - count) / 2;
  /** Steps from the middle to a stone, on the side where it is seen. */
  const seen = (n: number) => wrap(n - seam) + seam;
  const canvas = stage.querySelector("canvas")!;
  const gem = stage.querySelector("a")!;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const sign = stage.dataset.rtl === "true" ? -1 : 1;
  let index = calendar.indexOf(Number(stage.dataset.index));
  let position = index;
  let mobile = false, spacing = .107, width = 0, height = 0;
  let light: ReturnType<typeof createDawnLight>;
  let image: HTMLImageElement | null = null;
  let frame = 0, visible = false, last = 0, elapsed = 0, entered = -1000;
  let start = 0, distance = 0, duration = 0, started = 0;
  let tilt = 0, lean = 0, preventClickUntil = 0;
  let drag: { id: number; x: number; y: number; prev: number; time: number; speed: number; moved: boolean } | null = null;

  function place(value: number) {
    position = wrap(value);
    buttons.forEach((button, i) => {
      const delta = seen(i - position);
      const x = delta * spacing * sign, dist = Math.abs(delta);
      // With few months the seam is in view, so a stone fades out before it changes side.
      const clear = clamp(3 * Math.min(delta - seam, seam + count - delta));
      const opacity = clamp((.49 - Math.abs(x)) * 16) * (1 - .049 * dist) * clear;
      button.inert = opacity < .18;
      button.style.visibility = opacity <= .01 ? "hidden" : "visible";
      if (opacity <= .01) return;
      const dx = x * width, dy = (curve(x) - .86) * height;
      button.style.transform = `translate(-50%,-50%) translate3d(${dx}px,${dy}px,0) scale(${1.07 - dist * .078})`;
      button.style.opacity = String(opacity);
      button.style.zIndex = String(20 + Math.round(Math.cos(delta * Math.PI / 6) * 6));
    });
  }

  function paint(now: number) {
    const still = motion.matches;
    if (!still) elapsed += Math.min(now - last, 60);
    last = now;
    const time = still ? 2 : elapsed / 1000;
    const progress = still ? 1 : clamp((now - entered) / 760);
    lean = still ? 0 : lean + (tilt - lean) * .039;
    const dy = still ? 0 : Math.sin(time * .84) * 3.4;
    gem.style.setProperty("--dx", lean * (mobile ? 1.45 : 3.7) + "px");
    gem.style.setProperty("--dy", dy + "px");
    light?.paint(time, calendar[index], image, lean, dy, progress, -sign * shortest(position - index) * spacing, now);
  }

  function tick(now: number) {
    if (duration > 0) {
      const q = clamp((now - started) / duration);
      place(start + distance * (1 - (1 - q) ** 4 * (1 + 2.65 * q)));
      if (q === 1) duration = 0;
    }
    if (now - last >= 30) paint(now);
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    const running = visible && !document.hidden && !motion.matches;
    stage.toggleAttribute("data-running", running);
    if (!running && !drag?.moved) {
      duration = 0;
      place(index);
    }
    if (!visible || document.hidden) return;
    paint(performance.now());
    if (running) frame = requestAnimationFrame(tick);
  }

  function onImageLoad() {
    if (visible && !frame) paint(performance.now());
  }
  function watchGem() {
    image?.removeEventListener("load", onImageLoad);
    image = gem.querySelector("img[data-gem]");
    image?.addEventListener("load", onImageLoad);
  }
  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    if (!width || !height) return;
    mobile = width <= 760;
    spacing = mobile ? .173 : .107;
    light = createDawnLight(canvas, width, height, mobile);
    place(position);
    sync();
  }

  function select(month: number) {
    const next = calendar.indexOf(month);
    if (next !== index) entered = performance.now();
    index = next;
    watchGem();
    start = position;
    distance = seen(index - start);
    started = performance.now();
    if (!frame || Math.abs(distance) < .003) {
      duration = 0;
      place(index);
      if (visible) paint(started);
    } else duration = 620 + Math.min(Math.abs(distance) * 84, 320);
  }

  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    preventClickUntil = 0;
    const bounds = stage.getBoundingClientRect();
    if (!motion.matches) light?.ripple(e.clientX - bounds.left, e.clientY - bounds.top, performance.now());
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, prev: e.clientX, time: performance.now(), speed: 0, moved: false };
  }
  function move(e: PointerEvent) {
    if (!e.isPrimary) return;
    if (e.pointerType === "mouse") tilt = clamp((e.clientX - stage.getBoundingClientRect().left) / width) * 2 - 1;
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved) {
      if (Math.abs(e.clientX - drag.x) < 5) return;
      if (Math.abs(e.clientY - drag.y) > Math.abs(e.clientX - drag.x)) { drag = null; return; }
      stage.setPointerCapture(e.pointerId);
      stage.dataset.drag = "";
      drag.moved = true;
      duration = 0;
    }
    const now = performance.now();
    const step = -sign * (e.clientX - drag.prev) / Math.max(45, width * spacing);
    drag.speed = .54 * drag.speed + .46 * step / Math.max(8, now - drag.time);
    drag.time = now;
    drag.prev = e.clientX;
    place(position + step);
  }
  function up(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return;
    const lastDrag = drag;
    drag = null;
    delete stage.dataset.drag;
    if (!lastDrag.moved) return;
    preventClickUntil = performance.now() + 165;
    const cancel = e.type !== "pointerup";
    const carry = motion.matches || performance.now() - lastDrag.time > 88 ? 0 :
      Math.min(1.65, Math.max(-1.65, lastDrag.speed * 106));
    const target = cancel ? index : wrap(Math.round(position + carry));
    if (target === index) select(calendar[index]);
    else onSelect(calendar[target]);
  }

  const controller = new AbortController();
  const { signal } = controller;
  stage.addEventListener("pointerdown", down, { signal });
  stage.addEventListener("pointermove", move, { signal });
  stage.addEventListener("pointerup", up, { signal });
  stage.addEventListener("pointercancel", up, { signal });
  // A finger is first captured by the stone it lands on. When the stage takes over, that stone's loss bubbles here.
  stage.addEventListener("lostpointercapture", (e) => { if (e.target === stage) up(e); }, { signal });
  stage.addEventListener("pointerleave", () => { tilt = 0; if (!drag?.moved) drag = null; }, { signal });
  stage.addEventListener("dragstart", (e) => e.preventDefault(), { signal });
  stage.addEventListener("click", (e) => {
    if (e.detail && performance.now() < preventClickUntil) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, { signal, capture: true });
  document.addEventListener("visibilitychange", sync, { signal });
  motion.addEventListener("change", sync, { signal });
  const sizeObserver = new ResizeObserver(resize);
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  watchGem();
  sizeObserver.observe(stage);
  intersection.observe(stage);
  return {
    select,
    destroy() {
      controller.abort();
      sizeObserver.disconnect();
      intersection.disconnect();
      image?.removeEventListener("load", onImageLoad);
      cancelAnimationFrame(frame);
    },
  };
}
