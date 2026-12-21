import { DRAWN_AT, DRAW_FROM, EMBLEM_VIEW, GEM_CENTRE, STROKES } from "./emblemTimeline";

type Point = readonly [x: number, y: number];

const GOLD = ["#c9a050", "#b08a3f", "#e2c684", "#d3ac5e"];
const ROSE = ["#d99a94", "#c67f7a", "#edc0b8"];
const FLIGHT = 1.5;
const SAMPLES = 70;
const CENTRE = { x: EMBLEM_VIEW.x + EMBLEM_VIEW.width / 2, y: EMBLEM_VIEW.y + EMBLEM_VIEW.height / 2 };

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const ease = (p: number) => p * p * (3 - 2 * p);
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
/** Bell-shaped, within ±1. */
const spread = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 2;

/** When a stroke passes `position` (0–1 of its length), in seconds from the start of the scene. */
function passesAt(stroke: (typeof STROKES)[number], position: number): number {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 14; i++) {
    const middle = (low + high) / 2;
    if (ease(middle) < position) low = middle;
    else high = middle;
  }
  return DRAW_FROM + stroke.start + stroke.duration * low;
}

/** Points along a path, relative to the emblem's centre. */
function sample(path: SVGPathElement): Point[] {
  const length = path.getTotalLength();
  return Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const { x, y } = path.getPointAtLength((length * i) / SAMPLES);
    return [x - CENTRE.x, y - CENTRE.y] as const;
  });
}

function along(line: Point[], position: number): Point {
  const at = clamp(position) * SAMPLES;
  const i = Math.min(SAMPLES - 1, Math.floor(at));
  const [ax, ay] = line[i];
  const [bx, by] = line[i + 1];
  return [ax + (bx - ax) * (at - i), ay + (by - ay) * (at - i)];
}

/** Gold grains that run along the seam from both edges, then climb to a spot on the emblem as its stroke gets there. */
function createGrains(lines: Point[][], total: number) {
  const travel = STROKES.reduce((sum, stroke) => sum + stroke.duration, 0);
  const flight = () => ({
    side: Math.random() < 0.5 ? -1 : 1,
    lag: Math.random(),
    lift: spread() * 11,
    radius: 0.7 + Math.random() * 0.9,
  });
  const gold = STROKES.flatMap((stroke, i) =>
    Array.from({ length: Math.round((total * stroke.duration) / travel) }, () => {
      const position = Math.random();
      const [x, y] = along(lines[i], position);
      return { ...flight(), x: x + spread() * 18, y: y + spread() * 18, landsAt: passesAt(stroke, position), color: pick(GOLD) };
    }),
  );
  const rose = Array.from({ length: Math.round(total * 0.06) }, () => {
    const angle = Math.random() * Math.PI * 2;
    const reach = Math.sqrt(Math.random()) * 38;
    return {
      ...flight(),
      x: GEM_CENTRE.x - CENTRE.x + Math.cos(angle) * reach,
      y: GEM_CENTRE.y - CENTRE.y + Math.sin(angle) * reach,
      landsAt: DRAWN_AT - 0.1 - Math.random() * 0.8,
      color: pick(ROSE),
    };
  });
  return [...gold, ...rose];
}

const createSparks = () =>
  STROKES.flatMap((stroke, line) =>
    Array.from({ length: Math.round(stroke.duration * 26) }, () => {
      const position = Math.random();
      return {
        line,
        position,
        bornAt: passesAt(stroke, position),
        vx: (Math.random() - 0.5) * 170,
        vy: -25 - Math.random() * 110,
        life: 0.5 + Math.random() * 0.7,
        radius: 0.5 + Math.random(),
      };
    }),
  );

const createMotes = (total: number) =>
  Array.from({ length: total }, (_, i) => ({
    x: spread() * 0.58,
    lift: spread() * 14,
    radius: 0.5 + Math.random() ** 3 * 2.1,
    phase: Math.random() * Math.PI * 2,
    speed: 0.5 + Math.random(),
    color: pick(GOLD),
    star: i % 19 === 0,
    pushX: 0,
    pushY: 0,
  }));

/**
 * Plays the scene once: the seam's dust draws the emblem, then a few motes settle along the line.
 * Returns the function that stops it and removes every listener.
 */
export function runEmblemDust(root: HTMLElement, canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext("2d");
  const strokes = [...root.querySelectorAll<SVGPathElement>("[data-stroke]")];
  const wire = root.querySelector<SVGGElement>("[data-wire]");
  const metal = root.querySelector<HTMLElement>("[data-metal]");
  if (!ctx || !wire || !metal) return () => {};

  const small = root.clientWidth < 700;
  const lines = strokes.map(sample);
  const grains = createGrains(lines, small ? 460 : 820);
  const sparks = createSparks();
  const motes = createMotes(small ? 70 : 170);
  const pointer = { x: -999, y: -999 };

  let width = 0;
  let height = 0;
  let scale = 1;
  let startedAt = 0;
  let leftAt: number | null = null;
  let lastFrame = 0;
  let frame = 0;
  let visible = false;
  let drawn = false;

  const dot = (x: number, y: number, radius: number) => {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  };

  const star = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fill();
  };

  const resize = () => {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    scale = metal.clientHeight / EMBLEM_VIEW.height;
  };

  const drawMotes = (t: number) => {
    const shown = clamp((t - DRAWN_AT + 1) / 1.5);
    if (!shown) return;
    for (const mote of motes) {
      const x = width / 2 + mote.x * width + Math.sin(t * 0.25 * mote.speed + mote.phase) * 9;
      const y = height / 2 + mote.lift + Math.cos(t * 0.3 * mote.speed + mote.phase) * 2;
      const dx = x - pointer.x;
      const dy = y - pointer.y;
      const distance = Math.hypot(dx, dy) || 1;
      const push = distance < 90 ? (90 - distance) * 0.5 : 0;
      mote.pushX += ((dx / distance) * push - mote.pushX) * 0.08;
      mote.pushY += ((dy / distance) * push - mote.pushY) * 0.08;

      const twinkle = 0.5 + 0.5 * Math.sin(t * mote.speed * 1.6 + mote.phase);
      // Fades out over the emblem so nothing floats in front of the metal.
      const clear = clamp(Math.hypot((x - width / 2) / (270 * scale), (y - height / 2) / (310 * scale)) * 3 - 2.6);
      ctx.globalAlpha = shown * clear * (0.25 + 0.75 * twinkle);
      ctx.fillStyle = mote.color;
      if (mote.star) star(x + mote.pushX, y + mote.pushY, 3 + mote.radius * 2 + twinkle * 3);
      else dot(x + mote.pushX, y + mote.pushY, mote.radius);
    }
  };

  const drawGrains = (t: number) => {
    for (const grain of grains) {
      const p = clamp((t - grain.landsAt + FLIGHT) / FLIGHT);
      const alpha = clamp(p / 0.12) * (1 - clamp((t - grain.landsAt - 0.05) / 0.35));
      if (alpha <= 0) continue;
      const run = 1 - (1 - p) ** 1.7;
      const climb = ease(clamp((p - 0.62) / 0.38));
      const seamX = width / 2 + grain.side * ((width / 2 + grain.lag * 60) * (1 - run) + 20 * (1 - climb));
      const seamY = height / 2 + grain.lift * (1 - p) + Math.sin(p * 9 + grain.lag * 6) * 2.5;
      const x = seamX * (1 - climb) + (width / 2 + grain.x * scale) * climb;
      const y = seamY * (1 - climb) + (height / 2 + grain.y * scale) * climb;
      const radius = grain.radius * (1.2 - 0.35 * p);

      ctx.fillStyle = grain.color;
      if (p < 0.6) {
        ctx.globalAlpha = alpha * 0.3;
        ctx.fillRect(grain.side > 0 ? x : x - 22 * (1 - p), y - radius / 3, 22 * (1 - p), radius / 1.5);
      }
      ctx.globalAlpha = alpha;
      dot(x, y, radius);
    }
  };

  const drawSparks = (t: number) => {
    ctx.fillStyle = "#d9a94a";
    for (const spark of sparks) {
      const age = t - spark.bornAt;
      if (age < 0 || age > spark.life) continue;
      const [x, y] = along(lines[spark.line], spark.position);
      ctx.globalAlpha = (1 - age / spark.life) * 0.95;
      dot(width / 2 + (x + spark.vx * age) * scale, height / 2 + (y + spark.vy * age + 180 * age * age) * scale, spark.radius);
    }
  };

  const drawPenTips = (t: number) => {
    STROKES.forEach((stroke, i) => {
      const p = (t - DRAW_FROM - stroke.start) / stroke.duration;
      if (p <= 0 || p >= 1) return;
      const [sx, sy] = along(lines[i], ease(p));
      const x = width / 2 + sx * scale;
      const y = height / 2 + sy * scale;
      const radius = 52 * scale;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, "rgba(255,252,235,1)");
      glow.addColorStop(0.22, "rgba(255,226,150,.85)");
      glow.addColorStop(1, "rgba(240,190,90,0)");
      ctx.globalAlpha = Math.min(1, p * 8, (1 - p) * 8);
      ctx.fillStyle = glow;
      dot(x, y, radius);
    });
  };

  const drawWire = (t: number) => {
    STROKES.forEach((stroke, i) => {
      const p = clamp((t - DRAW_FROM - stroke.start) / stroke.duration);
      strokes[i].style.strokeDashoffset = String(1 - ease(p));
      strokes[i].style.opacity = p > 0 ? "1" : "0";
    });
    const settled = clamp((t - DRAWN_AT) / 0.4);
    metal.style.opacity = String(settled);
    if (settled === 1) {
      wire.style.display = "none";
      drawn = true;
    }
  };

  const tick = (now: number) => {
    frame = visible ? requestAnimationFrame(tick) : 0;
    // Drifting motes do not need more than 30 frames a second.
    const t = (now - startedAt) / 1000;
    const idle = drawn && t > DRAWN_AT + 1.5;
    if (idle && now - lastFrame < 32) return;
    lastFrame = now;

    ctx.clearRect(0, 0, width, height);
    drawMotes(t);
    if (!idle) {
      drawGrains(t);
      drawSparks(t);
      drawPenTips(t);
    }
    if (!drawn) drawWire(t);
    ctx.globalAlpha = 1;
  };

  const onPointerMove = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    pointer.x = event.clientX - box.left;
    pointer.y = event.clientY - box.top;
  };
  const onPointerLeave = () => {
    pointer.x = pointer.y = -999;
  };

  const resizes = new ResizeObserver(resize);
  const sight = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    root.toggleAttribute("data-offscreen", !visible);
    if (!visible) {
      leftAt ??= performance.now();
      return;
    }
    // Keeps this clock level with the CSS animations, which data-offscreen pauses.
    if (leftAt !== null) startedAt += performance.now() - leftAt;
    leftAt = null;
    if (!frame) frame = requestAnimationFrame(tick);
  });

  resize();
  startedAt = performance.now();
  resizes.observe(canvas);
  sight.observe(root);
  root.addEventListener("pointermove", onPointerMove, { passive: true });
  root.addEventListener("pointerleave", onPointerLeave);

  return () => {
    cancelAnimationFrame(frame);
    visible = false;
    resizes.disconnect();
    sight.disconnect();
    root.removeAttribute("data-offscreen");
    root.removeEventListener("pointermove", onPointerMove);
    root.removeEventListener("pointerleave", onPointerLeave);
  };
}
