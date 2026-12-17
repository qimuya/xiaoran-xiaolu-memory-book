import { useEffect, useRef } from "react";

type Point = { x: number; y: number };
type Context = CanvasRenderingContext2D;
type Props = { image: string; name: string; isFocused: boolean; isNight: boolean };

// Artwork coordinates. Allow space above the bow for the lid and airborne petals.
const SIZE = 1254;
const PAD = 180;
const tau = 2 * Math.PI;
const { sin, cos } = Math;
const clamp = (v: number, max = 1) => Math.min(max, Math.max(0, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const random = (n: number) => (((sin(n * 137.2) * 4397.31) % 1) + 1) % 1;
const bunches = [
  { x: 279, y: 619, cx: 236, cy: 441, row: "M100 290 H328 V521 L275 552 L245 576 H100Z" },
  { x: 1001, y: 624, cx: 1037, cy: 466, row: "M951 343 H1150 V602 H1046 L1015 562 L951 550Z" },
  { x: 872, y: 315, cx: 913, cy: 131, row: "M789 0 H1050 V310 H855 L855 204 L789 146Z" },
];
const lidPath =
  "M310 32 H786 L853 223 V304 L956 323 V420 L855 444 L808 421 L791 493 L769 465 L650 490 L516 463 L456 450 L330 425 Z";
const lights = [
  [372, 485],
  [423, 502],
  [540, 509],
  [603, 530],
  [697, 530],
  [750, 523],
  [860, 505],
  [908, 486],
];
const flowers = [
  [195, 658],
  [247, 640],
  [283, 663],
  [241, 701],
  [294, 716],
  [361, 678],
  [542, 754],
  [597, 733],
  [656, 756],
  [693, 735],
  [750, 750],
  [808, 879],
  [890, 685],
  [953, 665],
  [1007, 668],
  [1053, 681],
  [1020, 708],
  [571, 842],
  [780, 826],
  [238, 775],
];

const glowSprites = new Map<string, HTMLCanvasElement>();
function glow(c: Context, x: number, y: number, r: number, color: string, alpha: number) {
  let sprite = glowSprites.get(color);
  if (!sprite) {
    sprite = document.createElement("canvas");
    sprite.width = sprite.height = 96;
    const brush = sprite.getContext("2d")!;
    const g = brush.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, color);
    g.addColorStop(1, color + "00");
    brush.fillStyle = g;
    brush.fillRect(0, 0, 96, 96);
    glowSprites.set(color, sprite);
  }
  const oldAlpha = c.globalAlpha;
  c.globalAlpha *= alpha;
  c.drawImage(sprite, x - r, y - r, 2 * r, 2 * r);
  c.globalAlpha = oldAlpha;
}

function fleck(c: Context, x: number, y: number, r: number, color: string, heart = false) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  c.fillStyle = color;
  c.beginPath();
  if (heart) {
    c.moveTo(0, 0.95);
    c.bezierCurveTo(-2, -0.4, -0.62, -1.53, 0, -0.55);
    c.bezierCurveTo(0.62, -1.53, 2, -0.4, 0, 0.95);
  } else {
    c.moveTo(0, -1.35);
    for (let i = 0; i < 4; i++) {
      c.quadraticCurveTo(0.12, -0.12, 1.35, 0);
      c.rotate(Math.PI / 2);
    }
  }
  c.fill();
  c.restore();
}

// Separate rigid parts once at native resolution. The loose strings are drawn
// between moving knots and fixed anchors, independently of the painted house.
function rig(image: HTMLImageElement) {
  const layer = () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    return canvas.getContext("2d")!;
  };
  const base = layer();
  base.drawImage(image, 0, 0, SIZE, SIZE);
  const take = (d: string, x: number, y: number, w: number, h: number) => {
    const path = new Path2D(d);
    const part = layer();
    part.canvas.width = w;
    part.canvas.height = h;
    part.translate(-x, -y);
    part.clip(path);
    part.drawImage(base.canvas, 0, 0);
    base.save();
    base.clip(path);
    base.clearRect(0, 0, SIZE, SIZE);
    base.restore();
    return part.canvas;
  };
  const balloons = bunches.map(b => take(b.row, b.cx - 171, b.cy - 169, 342, 353));
  const lid = take(lidPath, 300, 0, 660, 504);
  return { base: base.canvas, balloons, lid };
}

function waterfall(c: Context, side: number, time: number, rush: number) {
  const x = side ? 985 : 311;
  const sign = side ? 1 : -1;
  const t = time + side * 0.73;
  c.save();
  c.lineCap = "round";
  // Flow from the stream, round the lip, then accelerate under gravity.
  const water = c.createLinearGradient(0, 800, 0, 1200);
  water.addColorStop(0, "rgba(74,183,209,0)");
  water.addColorStop(0.18, "rgba(98,203,242,0.65)");
  water.addColorStop(0.7, "rgba(163,226,255,0.55)");
  water.addColorStop(1, "rgba(224,246,255,0)");
  c.fillStyle = water;
  c.fillRect(x - 22, 803, 44, 394);
  for (let i = 0; i < 48; i++) {
    const q = (t * (0.76 + random(i) * 0.54) + random(i + 100)) % 1;
    const offset = (random(i + 12) - 0.5) * 43;
    const px = x + offset + sign * (5 * q + 5 * sin(q * 7 + t * 4 + i) * q);
    const py = 812 + 108 * q + 287 * q * q;
    const len = (12 + random(i + 51) * 40) * (0.5 + q);
    c.globalAlpha = Math.min(
      1,
      (0.36 + random(i + 9) * 0.6 + 0.35 * rush) * sin(Math.PI * q) ** 0.5,
    );
    c.strokeStyle = i % 4 ? "#f6ffff" : "#6dc8ee";
    c.lineWidth = 2 + random(i + 3) * 6;
    c.beginPath();
    c.moveTo(px - sign * 19 * Math.exp(-22 * q), py);
    c.quadraticCurveTo(px, py + len * 0.35, px + sin(t * 7 + i) * 3, py + len);
    c.stroke();
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 10; i++) {
    const p = (t * 1.3 + i * 0.1) % 1;
    const sx = x - sign * (1 - p) * (side ? 147 : 121);
    c.fillStyle = "rgba(235,255,255,0.88)";
    c.beginPath();
    c.ellipse(
      sx,
      (side ? 740 : 759) + (side ? 71 : 53) * p + sin(4 * i) * 9,
      12,
      3.5,
      sign * 0.42,
      0,
      tau,
    );
    c.fill();
  }
  for (let i = 0; i < 14; i++) {
    const f = (i / 14 + t * 0.91) % 1;
    glow(
      c,
      x + sign * 6 + sin(i * 4) * f * 59,
      1050 + 138 * f,
      24 + 47 * f,
      "#edfaff",
      0.58 * sin(f * Math.PI),
    );
  }
  for (let i = 0; i < 30; i++) {
    const p = (t * (0.8 + random(i + 5)) + random(i)) % 1;
    const sx = x + cos(17 * i) * (27 + p * (47 + 90 * rush));
    c.globalAlpha = sin(p * Math.PI);
    c.fillStyle = i % 2 ? "#fffeee" : "#b9f0ff";
    c.beginPath();
    c.arc(sx, 831 + 361 * p * p, 2 + random(i) * 4 + 3 * rush, 0, tau);
    c.fill();
  }
  c.restore();
}

function garden(c: Context, time: number, touch: Point | null, bends: number[]) {
  c.save();
  c.lineCap = "round";
  for (let i = 0; i < flowers.length; i++) {
    const [x, y] = flowers[i];
    const distance = touch ? Math.hypot(touch.x - x, touch.y - y) : Infinity;
    const lean = bends[i];
    const wind = sin(time * 2.9 + x * 0.013) * 9 + sin(time * 4.7 + i) * 3;
    const dx = wind + lean * 32;
    const h = 27 + random(i) * 22;
    for (let j = -2; j <= 2; j++) {
      c.strokeStyle = ["#668532", "#8ba546", "#c1cd64", "#8eb457", "#dce88a"][j + 2];
      c.lineWidth = 4.5;
      c.beginPath();
      c.moveTo(x + j * 7, y + 15);
      c.quadraticCurveTo(x + j * 11, y, x + dx + j * 15, y + 14 - h + Math.abs(j) * 10);
      c.stroke();
    }
    const fx = x + dx,
      fy = y + 13 - h + Math.abs(lean) * 12;
    c.translate(fx, fy);
    c.rotate(dx / 55);
    c.fillStyle = i % 3 ? "#ffb3bc" : "#fff3d6";
    for (let j = 0; j < 5; j++) {
      c.rotate(tau / 5);
      c.beginPath();
      c.ellipse(0, -8, 6, 9, 0, 0, tau);
      c.fill();
    }
    c.fillStyle = "#ffca4a";
    c.beginPath();
    c.arc(0, 0, 5, 0, tau);
    c.fill();
    c.rotate(-dx / 55);
    c.translate(-fx, -fy);
    if (distance < 110) glow(c, fx, fy, 62, "#fff89a", 0.63 * (1 - distance / 110));
  }
  c.restore();
}

// A lift, a short overshoot and a gentle closing bounce.
function opening(age: number) {
  if (age < 0 || age >= 2.8) return 0;
  const rise = smooth(age / 0.48);
  return rise * (1 - smooth((age - 1.95) / 0.76)) * (1 + 0.09 * sin(age * 14) * Math.exp(-age));
}

function drawGift(c: Context, lid: HTMLCanvasElement, t: number, amount: number, night: boolean) {
  const gap = amount * 162;
  c.save();
  if (gap > 0.2) {
    c.fillStyle = "#da8387";
    c.beginPath();
    c.moveTo(344, 421);
    c.lineTo(652, 347);
    c.lineTo(932, 422);
    c.lineTo(651, 493);
    c.closePath();
    c.fill();
    const inside = c.createRadialGradient(643, 424, 30, 643, 424, 288);
    inside.addColorStop(0, "#fffef2");
    inside.addColorStop(0.68, "#ffdb83");
    inside.addColorStop(1, "#fc8097");
    c.fillStyle = inside;
    c.beginPath();
    c.moveTo(361, 421);
    c.lineTo(652, 355);
    c.lineTo(917, 421);
    c.lineTo(651, 485);
    c.closePath();
    c.fill();
    glow(c, 640, 422, 310, "#ffe38a", Math.min(1, amount * 1.2));
    for (let i = 0; i < 12; i++) {
      const p = (t * 1.12 + i / 12) % 1;
      c.globalAlpha = sin(p * Math.PI) * amount;
      fleck(c, 425 + random(i + 8) * 435, 435 - gap * p, 10 + (i % 5), "#ffffec");
    }
    c.globalAlpha = 1;
  }
  c.translate(640, 425 - gap);
  c.rotate(-0.085 * amount + sin(t * 4) * 0.017 * amount);
  c.drawImage(lid, -340, -425);
  c.restore();
  for (const [i, [x, y]] of lights.entries()) {
    const a = 0.5 + 0.5 * sin(t * 3 - i * 0.84);
    glow(c, x, y, 38 + 23 * a, "#ffb539", (night ? 0.68 : 0.35) + a * 0.26);
    glow(c, x, y, 20, "#ffffe3", a);
  }
  if (night)
    for (const x of [395, 491, 598, 721, 881])
      glow(c, x, x === 491 ? 610 : 599, 83, "#ffd458", 0.57);
  const glint = (t % 4.6) / 4.6;
  if (glint < 0.45) {
    const a = sin((Math.PI * glint) / 0.45);
    glow(c, 629, 286 - gap, 80, "#fff4ce", a);
    fleck(c, 629, 286 - gap, a * 28, "#fffbe6");
  }
}

function letter(c: Context, age: number) {
  if (age < 0.22 || age > 2.4) return;
  const p = smooth((age - 0.22) / 0.56);
  const a = p * (1 - smooth((age - 1.7) / 0.7));
  c.save();
  c.translate(645 + sin(age * 4) * 32, 420 - p * 242 + sin(age * 5) * 12);
  c.rotate(sin(age * 6) * 0.15);
  c.scale(a, a);
  glow(c, 0, 0, 215, "#fff3a7", 0.95);
  c.fillStyle = "#fff8e6";
  c.strokeStyle = "#ba686c";
  c.lineWidth = 5;
  c.beginPath();
  if (c.roundRect) c.roundRect(-108, -69, 216, 138, 11);
  else c.rect(-108, -69, 216, 138);
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(-106, -62);
  c.lineTo(0, 15);
  c.lineTo(106, -62);
  c.moveTo(-105, 65);
  c.lineTo(-31, -6);
  c.moveTo(105, 65);
  c.lineTo(31, -6);
  c.stroke();
  fleck(c, 0, 7, 35, "#f45679", true);
  c.restore();
}

type Particle = Point & {
  vx: number;
  vy: number;
  life: number;
  color: string;
  radius: number;
  kind: "petal" | "star" | "heart" | "drop";
};
type Region = "lid" | "flowers" | "water" | "door" | "sky" | number;
function region({ x, y }: Point): Region {
  if (y > 797 && Math.min(Math.abs(x - 310), Math.abs(x - 985)) < 93) return "water";
  if (y > 500 && y < 750 && x > 390 && x < 578) return "door";
  if ((y > 694 && y < 940) || (y > 548 && y < 790 && (x < 427 || x > 845))) return "flowers";
  if (y < 320 && x > 813) return 2;
  if (y > 285 && y < 560 && x < 340) return 0;
  if (y > 319 && y < 560 && x > 936) return 1;
  if (x > 317 && x < 950 && y > -65 && y < 704) return "lid";
  return "sky";
}

function animateIsland(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  state: { current: { focused: boolean; night: boolean } },
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const c = ctx;
  const { base, balloons, lid } = rig(image);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const resize = () => {
    const width = Math.min(
      SIZE,
      Math.ceil(canvas.clientWidth * Math.max(2, window.devicePixelRatio)),
    );
    canvas.width = width;
    canvas.height = Math.ceil((width * (SIZE + PAD)) / SIZE);
    c.setTransform(width / SIZE, 0, 0, width / SIZE, 0, (PAD * width) / SIZE);
    c.imageSmoothingQuality = "medium";
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const particles: Particle[] = [];
  const gusts = bunches.map(() => ({ angle: 0, speed: 0 }));
  const bends = flowers.map(() => 0);
  let pointer: Point | null = null;
  let hovered: Region = "sky";
  let clock = performance.now() / 1000,
    last = performance.now(),
    opened = -10,
    lastPetal = -1;
  let splash = 0,
    peek = 0,
    frame = 0;
  const emit = (p: Point, kind: Particle["kind"], count: number) => {
    if (motion.matches) return;
    for (let i = 0; i < count && particles.length < 90; i++) {
      const r = Math.random,
        star = kind === "star",
        heart = kind === "heart",
        drop = kind === "drop";
      const ttl = heart ? 1.65 : drop ? 0.73 : 1.24;
      particles.push({
        ...p,
        kind,
        life: ttl,
        vx: (r() - 0.5) * (heart || star ? 940 : 440),
        vy: -(r() * 330 + (heart ? 295 : star ? 164 : 95)),
        radius: (drop ? 5 : star ? 14 : heart ? 22 : 12) * (0.7 + r() * 0.7),
        color: drop ? "#d6faff" : star ? "#fff2a8" : r() < 0.5 ? "#ff7596" : "#ffd0d9",
      });
    }
  };

  function interact(event: MouseEvent, pressed: boolean) {
    if (!state.current.focused) return;
    clock = performance.now() / 1000;
    const rect = canvas.getBoundingClientRect();
    const p = {
      x: ((event.clientX - rect.x) * SIZE) / rect.width,
      y: ((event.clientY - rect.y) * (SIZE + PAD)) / rect.height - PAD,
    };
    const area = region(p);
    const changed = area !== hovered;
    hovered = area;
    pointer = p;
    if (area === "door") return;
    // Only the door, label and dock navigate. Let side islands use the normal click handler.
    if (pressed) event.stopPropagation();
    if (typeof area === "number" && (pressed || changed)) {
      const b = gusts[area];
      b.speed = (area === 0 ? -1 : 1) * (pressed ? 4.8 : 2.5);
      emit(p, "star", pressed ? 12 : 5);
    } else if (area === "flowers" && (pressed || clock - lastPetal > 0.085)) {
      lastPetal = clock;
      emit(p, "petal", pressed ? 18 : 4);
      flowers.forEach(([x, y], i) => {
        if (Math.hypot(p.x - x, p.y - y) < 120)
          bends[i] = (p.x < x ? 1 : -1) * (pressed ? 1.65 : 1);
      });
    } else if (area === "water" && (pressed || changed)) {
      splash = 1;
      emit(p, "drop", pressed ? 20 : 9);
    } else if (area === "lid" && pressed && clock - opened > 0.44) {
      if (clock - opened < 1.9) opened = clock - 1.9;
      else {
        opened = clock;
        emit({ x: 630, y: 350 }, "heart", 14);
        emit({ x: 630, y: 317 }, "star", 22);
      }
    }
  }
  const move = (e: PointerEvent) => interact(e, false);
  const click = (e: MouseEvent) => {
    interact(e, true);
    if ((e as PointerEvent).pointerType === "touch") leave();
  };
  const leave = () => {
    pointer = null;
    hovered = "sky";
  };
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerdown", move);
  canvas.addEventListener("pointerleave", leave);
  canvas.addEventListener("pointercancel", leave);
  canvas.addEventListener("click", click);

  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    const { focused, night } = state.current;
    if (now - last < (focused ? 14 : 40)) return;
    const elapsed = (now - last) / 1000;
    const dt = Math.min(elapsed, 0.05);
    last = now;
    clock = now / 1000;
    if (!focused) {
      leave();
      opened = -10;
      particles.length = 0;
    }
    const reduced = motion.matches;
    const t = reduced ? 0 : clock;
    const age = Math.max(0, clock - opened);
    peek += ((hovered === "lid" && age > 2.8 ? 0.16 : 0) - peek) * dt * 10;
    const amount = reduced ? (age < 2.35 ? 0.75 : 0) : Math.max(peek, opening(age));
    c.clearRect(0, -PAD, SIZE, SIZE + PAD + 2);
    c.drawImage(base, 0, 0);
    for (let i = 0; i < bunches.length; i++) {
      const b = bunches[i],
        g = gusts[i];
      g.speed += (-55 * g.angle - 5 * g.speed) * dt;
      g.angle += g.speed * dt;
      const sway = sin(t * 1.95 + i * 2.7) * 0.17 + sin(t * 3 + i) * 0.048;
      const angle = reduced ? 0 : Math.max(-0.36, Math.min(0.36, sway + g.angle));
      c.save();
      c.translate(b.x, b.y);
      c.rotate(angle);
      c.translate(-b.x, -b.y);
      if (i !== 2) {
        c.strokeStyle = "#926733";
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(b.x, b.y);
        c.quadraticCurveTo(b.x + 5, b.y - 36, i === 0 ? 266 : 1015, i === 0 ? 547 : 554);
        c.stroke();
      }
      c.drawImage(balloons[i], b.cx - 171, b.cy - 169);
      glow(c, b.cx, b.cy, 110, "#fff8d0", 0.12 + Math.abs(g.angle));
      c.restore();
    }
    drawGift(c, lid, t, amount, night);
    waterfall(c, 0, t, splash);
    waterfall(c, 1, t, splash);
    splash *= Math.exp(-3 * dt);
    for (let i = 0; i < bends.length; i++) bends[i] *= Math.exp(-4 * dt);
    garden(c, t, hovered === "flowers" ? pointer : null, bends);
    if (hovered === "door") glow(c, 492, 616, 105, "#fff8b9", 0.87);
    for (let i = 0; i < 14; i++) {
      const p = (t * 0.33 + random(i + 53)) % 1;
      const x = 126 + random(i + 69) * 1000 + sin(t + i) * 28;
      const y = 780 - 275 * p + cos(4 * i) * 80;
      c.globalAlpha = sin(Math.PI * p);
      glow(c, x, y, 28, "#fff3a1", 0.78);
      fleck(c, x, y, 9 + sin(i + t * 4) * 4, "#fff8bf");
    }
    c.globalAlpha = 1;
    letter(c, reduced ? (age < 2.35 ? 1 : 4) : age);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= elapsed;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === "drop" ? 950 : 320) * dt;
      p.vx *= Math.exp(-dt * 0.8);
      c.save();
      c.globalAlpha = clamp(p.life * 3);
      c.translate(p.x, p.y);
      c.rotate(p.life * (p.kind === "heart" ? 0.42 : 5));
      if (p.kind === "petal" || p.kind === "drop") {
        c.fillStyle = p.color;
        c.beginPath();
        c.ellipse(0, 0, p.radius, p.radius * (0.2 + Math.abs(sin(p.x * 0.02)) * 0.5), 0, 0, tau);
        c.fill();
      } else {
        glow(c, 0, 0, p.radius * 2.4, "#fff7cf", 0.85);
        fleck(c, 0, 0, p.radius, p.color, p.kind === "heart");
      }
      c.restore();
    }
  }
  draw(last + 17);
  canvas.style.visibility = "visible";
  image.style.visibility = "hidden";
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerdown", move);
    canvas.removeEventListener("pointerleave", leave);
    canvas.removeEventListener("pointercancel", leave);
    canvas.removeEventListener("click", click);
    image.style.visibility = "";
    canvas.style.visibility = "";
  };
}

export function GiftIsland({ image, name, isFocused, isNight }: Props) {
  const art = useRef<HTMLImageElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const state = useRef({ focused: isFocused, night: isNight });
  useEffect(() => {
    state.current = { focused: isFocused, night: isNight };
  }, [isFocused, isNight]);
  useEffect(() => {
    const img = art.current,
      canvas = surface.current;
    if (!img || !canvas) return;
    let dispose: (() => void) | undefined;
    const start = () => {
      if (!dispose) dispose = animateIsland(canvas, img, state);
    };
    if (img.complete && img.naturalWidth) start();
    else img.addEventListener("load", start);
    return () => {
      img.removeEventListener("load", start);
      dispose?.();
    };
  }, [image]);
  return (
    <>
      <img ref={art} src={image} alt={name} className="island-base-img" draggable={false} />
      <canvas
        ref={surface}
        aria-hidden="true"
        className="gift-scene"
        style={{ top: (-PAD / SIZE) * 100 + "%", height: (1 + PAD / SIZE) * 100 + "%" }}
      />
    </>
  );
}
