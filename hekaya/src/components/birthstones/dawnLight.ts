import { birthstones } from "@/lib/birthstones";

type Brush = CanvasRenderingContext2D;
type Ripple = { x: number; y: number; time: number };

export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const curve = (x: number) => .86 - .061 * Math.sin(7.25 * x) - .29 * x * x;

function glow(ctx: Brush, x: number, y: number, w: number, h: number, color: string, alpha: number, beam = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w, h);
  ctx.globalAlpha = alpha;
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, color);
  gradient.addColorStop(beam ? .48 : .4, color + (beam ? "64" : "80"));
  gradient.addColorStop(1, color + "00");
  ctx.fillStyle = gradient;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function sparkle(ctx: Brush, x: number, y: number, size: number, opacity: number) {
  glow(ctx, x, y, size * 2, size * 2, "#ffc78e", opacity * .65);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.globalAlpha = opacity;
  ctx.fillStyle = "#fffffa";
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.quadraticCurveTo(0, 0, 0, -1);
  ctx.quadraticCurveTo(0, 0, 2, 0);
  ctx.quadraticCurveTo(0, 0, 0, 1);
  ctx.quadraticCurveTo(0, 0, -2, 0);
  ctx.fill();
  ctx.restore();
}

const beams = [[-87,108,.21],[-45,21,.19],[-13,44,.31],[18,13,.15],[56,49,.13]];

export function createDawnLight(canvas: HTMLCanvasElement, w: number, h: number, mobile: boolean) {
  const ratio = Math.min(1.65, window.devicePixelRatio, 2048 / w);
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const context = canvas.getContext("2d");
  if (!context) return;
  const ctx = context;
  ctx.scale(ratio, ratio);
  const x = w / 2, y = h * .311, surface = h * .535;
  const d = Math.min(w * (mobile ? .48 : .26), h * .42918);
  const radius = Math.min(h * .274, w * .346);
  const trail = new Path2D();
  for (let i = 0; i <= 156; i++) trail.lineTo(w * i / 156, h * curve(i / 156 - .5));
  const gold = ctx.createLinearGradient(0, 0, w, 0);
  ["#b7864b00","#d4a558","#ffedc3","#fbcc80","#fff2c7","#c69754","#d8984b00"]
    .forEach((color, i) => gold.addColorStop(i / 6, color));
  const horizon = ctx.createLinearGradient(x - d * 1.27, 0, x + d * 1.27, 0);
  ["#ffddab00","#fff2d870","#fff4d9eb","#ffdda45e","#ffdda300"]
    .forEach((color, i) => horizon.addColorStop(i / 4, color));
  const depth = ctx.createLinearGradient(0, surface, 0, h * .89);
  ["#0c091823","#0d0c1d86","#0b081446","#11091800"].forEach((c,i) => depth.addColorStop(i / 3, c));

  // Keep the reflection mask on a small surface, independent of the banner width.
  const mirror = document.createElement("canvas");
  const height = h * .224, width = d * 1.26;
  mirror.width = Math.ceil(width * ratio);
  mirror.height = Math.ceil(height * ratio);
  const pool = mirror.getContext("2d")!;
  const mist = pool.createLinearGradient(0, 0, 0, mirror.height);
  [[0,.995],[.19,.93],[.45,.72],[.72,.43],[.91,.12],[1,0]].forEach(([stop, a]) =>
    mist.addColorStop(stop, "rgba(0,0,0," + a + ")"));
  let seed = 90677;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const dust = Array.from({ length: mobile ? 435 : 985 }, () =>
    [random(), random() + random() + random() - 1.5, random(), random() * 2 * Math.PI, random()]);
  let ripples: Ripple[] = [];

  function reflection(img: HTMLImageElement, t: number, dx: number, dy: number, progress: number) {
    pool.clearRect(0, 0, mirror.width, mirror.height);
    const squeeze = Math.min(.65, height / (d * 1.028));
    const gap = (surface - y - dy - d * .5) * squeeze * ratio;
    const rw = d * (.998 + .007 * Math.cos(t * .75)) * ratio;
    const rh = d * squeeze * ratio;
    pool.save();
    pool.translate(mirror.width * .5, gap + rh);
    pool.scale(1, -1);
    pool.drawImage(img, -rw / 2, 0, rw, rh);
    pool.restore();
    pool.globalCompositeOperation = "destination-in";
    pool.fillStyle = mist;
    pool.fillRect(0, 0, mirror.width, mirror.height);
    pool.globalCompositeOperation = "source-over";
    ctx.globalAlpha = progress * .74;
    ctx.drawImage(mirror, x + dx - width / 2, surface, width, height);
    ctx.globalAlpha = 1;
  }

  return {
    ripple(px: number, py: number, time: number) {
      if (py > surface) ripples = [...ripples.slice(-3), { x: px, y: py, time }];
    },
    paint(t: number, index: number, image: HTMLImageElement | null, lean: number, dy: number, progress: number, shift: number, now: number) {
      const color = birthstones[index].accent;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#fff3ce";
      for (let j = 0; j < 65; j++) {
        const [v, r, s, b, z] = dust[j];
        ctx.globalAlpha = (.31 + .23 * Math.sin(t * .55 + b)) * z;
        ctx.fillRect(v * w, h * (.38 + r * .27), .49 + 1.14 * s, .49 + 1.14 * s);
      }
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, surface);
      ctx.clip();
      ctx.translate(x, y);
      ctx.scale(radius / 100, radius / 100);
      const rise = 1 - (1 - progress) ** 3;
      glow(ctx, 0, -3, 205, 123, color, .21 * rise, true);
      ctx.translate(lean * 1.95, 0);
      ctx.save();
      ctx.rotate(.42 + .09 * Math.sin(t * .58));
      for (const [u, span, opacity] of beams) {
        glow(ctx, u + 14 * Math.cos(t * .42), -84, span, 187, "#fff1ca", opacity * rise, true);
      }
      ctx.restore();
      glow(ctx, 0, 1, 137, 82, color, .31 * rise, true);
      glow(ctx, 1, 4, 83, 62, "#fff8d2", .28 * rise, true);
      ctx.restore();

      const shadow = surface - h * .014, scale = 1 + .062 * Math.sin(t * .84);
      glow(ctx, x, shadow, d * .9, d * .15, color, .14);
      glow(ctx, x, shadow, d * .57 * scale, d * .075, "#100618", .476);
      glow(ctx, x, shadow, d * .354 * scale, d * .033, "#0c0411", .7);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, surface, w, h - surface);
      ctx.clip();
      ctx.fillStyle = depth;
      ctx.fillRect(0, surface, w, h - surface);
      glow(ctx, x, surface, d * 1.47, h * .166, color, .29);
      glow(ctx, x, surface, d * .88, 5.2, "#ffd489", .43);
      ctx.globalAlpha = .51;
      ctx.fillStyle = horizon;
      ctx.fillRect(x - d * 1.27, surface, d * 2.54, .84);
      if (image?.naturalWidth) reflection(image, t, lean * (mobile ? 1.45 : 3.7), dy, progress);
      if (ripples.length) {
        ripples = ripples.filter((mark) => now - mark.time < 2600);
        for (const mark of ripples) {
          for (let j = 0; j < 3; j++) {
            const a = clamp((now - mark.time - j * 210) / 2140);
            if (a === 0 || a === 1) continue;
            const distance = d * 1.22 * a;
            ctx.globalAlpha = .45 * Math.sin(a * Math.PI) ** .6 * (1 - a);
            ctx.strokeStyle = j % 2 ? color : "#ffe8bf";
            ctx.lineWidth = .85;
            ctx.beginPath();
            ctx.ellipse(mark.x, mark.y, distance, distance * .23, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
      ctx.save();
      ctx.lineWidth = 1.13;
      ctx.strokeStyle = gold;
      ctx.globalAlpha = .89;
      ctx.stroke(trail);
      const sweep = .5 + .46 * Math.sin(t * .64 - .93);
      const sx = w * sweep, sy = h * curve(sweep - .5);
      ctx.globalCompositeOperation = "lighter";
      glow(ctx, sx, sy, h * .08, h * .023, "#f2ac4b", .32);
      for (let i = 0; i < dust.length; i++) {
        const [k, r, speed, spin, z] = dust[i];
        const v = (k + t * (.052 + .037 * speed) + 2 + shift * .14) % 1;
        const delta = Math.abs(v - sweep);
        const level = Math.exp(-((Math.min(delta, 1 - delta) * 13) ** 2));
        const offset = (mobile ? 3.4 : 5.7) * r * (.75 + 2.1 * level);
        const size = .51 + .97 * z ** 3 + level * .52;
        ctx.fillStyle = i % 3 ? "#ffcf79" : "#fff9e7";
        ctx.globalAlpha = clamp((.19 + .16 * Math.sin(spin + t * 2.34) + level * .57) * Math.min(1, v * 10, (1 - v) * 10));
        ctx.fillRect(w * v, h * curve(v - .5) + offset, size, size * .87);
      }
      ctx.restore();
      sparkle(ctx, sx, sy, mobile ? 4.5 : 6.2, .85);
      if (progress < 1) {
        const a = progress * progress * (3 - 2 * progress);
        const sign = Math.sign(shift) || 1;
        const from = h * curve(0);
        const px = x + sign * Math.sin(Math.PI * a) * d * .37;
        const py = from + (y - from) * a;
        sparkle(ctx, px, py, 6, Math.sin(a * Math.PI) * .73);
      }
    },
  };
}
