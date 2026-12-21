import { useEffect, useRef } from "react";
import {
  buildMipChain,
  computeIslandCanvasWidth,
  createHiResCanvas,
  pickMipCanvas,
  shouldRenderIslandFrame,
} from "../utils/islandCanvas";

type Point = { x: number; y: number };
type Context = CanvasRenderingContext2D;
type Props = {
  image: string;
  name: string;
  isFocused: boolean;
  isNight: boolean;
  visualScale?: number;
};

// Artwork coordinates. Allow space above the bow for the lid and airborne petals.
const SIZE = 1254;
const PAD = 180;
const tau = 2 * Math.PI;
const { sin, cos } = Math;
const clamp = (v: number, max = 1) => Math.min(max, Math.max(0, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const random = (n: number) => (((sin(n * 137.2) * 4397.31) % 1) + 1) % 1;
const bunches = [
  {
    x: 279,
    y: 619,
    cx: 236,
    cy: 441,
    row: "M100 290 H328 V521 L275 552 L245 576 H100Z",
    ties: [
      [250, 559],
      [256, 550],
      [272, 550],
    ],
  },
  {
    x: 1001,
    y: 624,
    cx: 1037,
    cy: 466,
    row: "M951 343 H1150 V602 H1046 L1015 562 L951 550Z",
    ties: [
      [1008, 558],
      [1023, 570],
      [1038, 589],
    ],
  },
  {
    x: 872,
    y: 315,
    cx: 913,
    cy: 131,
    row: "M789 0 H1050 V297 H855 L855 204 L789 146Z",
    ties: [
      [871, 295],
      [883, 295],
      [890, 295],
    ],
  },
];
const lidPath =
  "M310 32 H786 L853 223 V304 L956 323 V420 L855 444 L808 421 L791 493 L769 465 L650 490 L516 463 L456 450 L330 425 Z";
// Cut the dangling ends from the illustration where they clear the rock face.
const vines = [
  { x: 110, y: 825, width: 69, height: 155, path: "M110 825 H166 L170 853 L179 885 V980 H110Z" },
  { x: 1099, y: 821, width: 44, height: 130, path: "M1099 821 H1143 V951 H1099Z" },
  { x: 795, y: 1012, width: 47, height: 74, path: "M808 1012 H842 V1086 H795 V1025Z" },
];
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
  const artSize = Math.max(SIZE, Math.min(2048, image.naturalWidth || SIZE));
  const artScale = artSize / SIZE;
  const base = createHiResCanvas(artSize, artSize);
  base.drawImage(image, 0, 0, artSize, artSize);
  const take = (d: string, x: number, y: number, w: number, h: number) => {
    const path = new Path2D(d);
    const part = createHiResCanvas(w * artScale, h * artScale);
    part.save();
    part.scale(artScale, artScale);
    part.translate(-x, -y);
    part.clip(path);
    part.drawImage(base.canvas, 0, 0, SIZE, SIZE);
    part.restore();
    base.save();
    base.scale(artScale, artScale);
    base.clip(path);
    base.clearRect(0, 0, SIZE, SIZE);
    base.restore();
    return part.canvas;
  };
  const balloons = bunches.map(b => take(b.row, b.cx - 171, b.cy - 169, 342, 353));
  const lid = take(lidPath, 300, 0, 660, 504);
  const vineSprites = vines.map(({ path, x, y, width, height }) => take(path, x, y, width, height));
  // Let the animated water break into spray instead of ending in a painted blob.
  base.save();
  base.scale(artScale, artScale);
  base.globalCompositeOperation = "destination-out";
  const fade = base.createLinearGradient(0, 961, 0, 1120);
  fade.addColorStop(0, "transparent");
  fade.addColorStop(1, "#000");
  base.fillStyle = fade;
  for (const x of [311, 985]) base.fillRect(x - 85, 961, 170, 293);
  base.restore();
  return { baseMips: buildMipChain(base.canvas), balloons, lid, vineSprites };
}

function swayVines(c: Context, sprites: HTMLCanvasElement[], t: number, strength: number) {
  for (const [i, vine] of vines.entries()) {
    const { x, y } = vine;
    const sway = (0.14 * sin(t * 1.6 + i * 1.9) + 0.035 * sin(t * 2.7 + i)) * strength;
    c.save();
    // Shear the hanging leaves horizontally, fixing the top row at the root.
    c.transform(1, 0, sway, 1, x, y);
    c.drawImage(sprites[i], 0, 0, vine.width, vine.height);
    c.restore();
  }
}

function balloon(
  c: Context,
  sprite: HTMLCanvasElement,
  i: number,
  t: number,
  gust: number,
  strength: number,
) {
  const b = bunches[i];
  const phase = t * (3.3 + i * 0.24) + i * 2.35;
  const sway = (0.215 * sin(phase) + 0.045 * sin(t * 5.3 + i)) * strength;
  const angle = Math.max(-0.41, Math.min(0.41, sway + gust));
  // The balloons catch the breeze before the anchored strings pull taut.
  const dx = (i === 0 ? -1 : 1) * (i === 2 ? 22 : 30) + sin(angle) * (b.y - b.cy);
  const dy = (cos(phase * 2 + i) * 12 + sin(t * 2.6 + i * 3) * 16) * strength - 22;
  const turn = angle * 0.77;
  c.save();
  c.strokeStyle = "#906534";
  c.lineWidth = 3;
  for (const [tx, ty] of b.ties) {
    const x = b.cx + dx + (tx - b.cx) * cos(turn) - (ty - b.cy) * sin(turn);
    const y = b.cy + dy + (ty - b.cy) * cos(turn) + (tx - b.cx) * sin(turn);
    c.beginPath();
    c.moveTo(b.x, b.y);
    c.quadraticCurveTo((b.x + x) / 2 + 13 * sin(phase - 0.7), (b.y + y) / 2, x, y - 2);
    c.stroke();
  }
  c.translate(b.cx + dx, b.cy + dy);
  c.rotate(turn);
  c.drawImage(sprite, -171, -169, 342, 353);
  glow(c, 0, 0, 110, "#fff8d0", 0.12 + Math.abs(gust));
  c.restore();
}

// Measured along the painted streams, from the garden to the vertical drop.
const streams = [
  [
    [438, 765],
    [381, 778],
    [345, 800],
    [319, 818],
    [312, 841],
  ],
  [
    [812, 738],
    [880, 750],
    [906, 770],
    [901, 786],
    [963, 802],
    [981, 818],
    [985, 841],
  ],
];

function waterfall(c: Context, side: number, time: number, rush: number) {
  const x = side ? 985 : 311;
  const sign = side ? 1 : -1;
  const t = time + side * 0.73;
  c.save();
  c.lineCap = "round";
  const stream = streams[side];
  for (let i = 0; i < 13; i++) {
    const p = (t * 1.35 + i / 13) % 1;
    const index = p * (stream.length - 1);
    const [ax, ay] = stream[Math.floor(index)];
    const [bx, by] = stream[Math.floor(index) + 1];
    const u = index % 1;
    c.globalAlpha = Math.sqrt(sin(Math.PI * p));
    c.fillStyle = i % 4 ? "#ffffff" : "#49b6d0";
    c.beginPath();
    c.ellipse(
      ax + (bx - ax) * u + 9 * sin(i * 4),
      ay + (by - ay) * u + 6 * cos(i * 3),
      14,
      4,
      Math.atan2(by - ay, bx - ax),
      0,
      tau,
    );
    c.fill();
  }
  c.globalAlpha = 1;

  // Follow the same accelerating curve for the translucent veil and the foam.
  const center = (p: number) =>
    x + sign * (-18 * Math.exp(-35 * p) + p * (7 + 7 * sin(10 * p - t * 6)));
  const height = (p: number) => 812 + 134 * p + 265 * p * p;
  const water = c.createLinearGradient(0, 810, 0, 1200);
  water.addColorStop(0, "#b1f6ff00");
  water.addColorStop(0.1, "#54bcdfc9");
  water.addColorStop(0.45, "#72cbf3d9");
  water.addColorStop(0.76, "#97eaffbb");
  water.addColorStop(1, "#ddfaff00");
  c.fillStyle = water;
  c.beginPath();
  for (const edge of [-1, 1]) {
    for (let j = 0; j <= 24; j++) {
      const p = edge === 1 ? j / 24 : 1 - j / 24;
      const width = 24 + 12 * p * p + 3 * sin(p * 21 - t * 9 + edge);
      c.lineTo(center(p) + edge * width, height(p));
    }
  }
  c.fill();

  for (let i = 0; i < 36; i++) {
    const p = (t * (0.94 + random(i) * 0.62) + random(i + 100)) % 1;
    const offset = (random(i + 12) - 0.5) * (43 + 20 * p);
    const end = p + (0.06 + 0.09 * random(i + 8)) * smooth((1 - p) * 6);
    c.globalAlpha = smooth(p * 9) * smooth((1 - p) * 4) * (0.85 + rush * 0.15);
    c.strokeStyle = i % 4 ? "#ffffff" : "#279acc";
    c.lineWidth = 4 + random(i + 3) * 8;
    c.beginPath();
    c.moveTo(center(p) + offset, height(p));
    c.quadraticCurveTo(
      center((p + end) / 2) + offset,
      height((p + end) / 2),
      center(end) + offset + 4 * sin(i + 8 * t),
      height(end),
    );
    c.stroke();
  }
  // Wider crests let the eye track the current even at phone size.
  for (let i = 0; i < 4; i++) {
    const p = (t * 1.06 + i / 4) % 1;
    const px = center(p),
      py = height(p);
    c.globalAlpha = smooth(p * 8) * smooth((1 - p) * 4);
    glow(c, px, py, 39, "#ebffff", 0.85);
    c.strokeStyle = "#faffff";
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(px - 21, py - 8);
    c.quadraticCurveTo(px + 3, py + 26, px + 20, py - 3);
    c.stroke();
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 11; i++) {
    const f = (i / 11 + t * 1.1) % 1;
    glow(
      c,
      x + sign * 6 + sin(i * 4) * f * 67,
      1030 + 150 * f,
      23 + 55 * f,
      "#e9fcff",
      0.7 * sin(f * Math.PI),
    );
  }
  for (let i = 0; i < 24; i++) {
    const p = (t * (0.8 + random(i + 5)) + random(i)) % 1;
    const sx = x + cos(17 * i) * (31 + p * (54 + 105 * rush));
    c.globalAlpha = sin(p * Math.PI);
    c.fillStyle = i % 2 ? "#fffef4" : "#acffff";
    c.beginPath();
    c.ellipse(sx, 830 + 366 * p * p, 3 + 3 * random(i), 5 + 8 * p + 4 * rush, 0, 0, tau);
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
  c.drawImage(lid, -340, -425, 660, 504);
  c.restore();
  // Dim the painted centres between pulses so the glow reads against daylight too.
  for (const [i, [x, y]] of lights.entries()) {
    const a = (0.5 + 0.5 * cos(t * 4.2 - i * 1.38)) ** 2;
    c.fillStyle = "#d78236";
    c.globalAlpha = 0.83 * (1 - a);
    c.beginPath();
    c.arc(x, y, 13, 0, tau);
    c.fill();
    c.globalAlpha = 1;
    glow(c, x, y, 44 + 46 * a, "#ffac22", (night ? 0.35 : 0.16) + 0.6 * a);
    glow(c, x, y, 36, "#ffffb9", a);
    c.globalAlpha = 0.27 + 0.73 * a;
    c.fillStyle = "#fffef0";
    c.beginPath();
    c.arc(x, y, 5 + 8 * a, 0, tau);
    c.fill();
    fleck(c, x, y, 25 * a ** 3, "#ffffff");
    c.globalAlpha = 1;
  }
  for (const x of [395, 491, 598, 721, 881]) {
    const warmth = 0.5 + 0.5 * sin(t * 2.5 - x * 0.016);
    const y = x === 491 ? 610 : x === 598 || x === 721 ? 613 : 576;
    glow(c, x, y, 68 + warmth * 31, "#ffb631", (night ? 0.35 : 0.08) + warmth * 0.42);
    glow(c, x, y, 49, "#fffac4", warmth * (night ? 0.9 : 0.6));
  }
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
  kind: "petal" | "star" | "heart" | "drop" | "trail";
};
type Region = "lid" | "flowers" | "water" | "door" | "sky" | number;
function region({ x, y }: Point): Region {
  if (y > 797 && Math.min(Math.abs(x - 310), Math.abs(x - 985)) < 93) return "water";
  if (y > 500 && y < 750 && x > 390 && x < 578) return "door";
  if ((y > 694 && y < 940) || (y > 548 && y < 790 && (x < 427 || x > 845))) return "flowers";
  if (y < 315 && x > 807) return 2;
  if (y > 245 && y < 560 && x < 340) return 0;
  if (y > 295 && y < 567 && x > 936) return 1;
  if (x > 317 && x < 950 && y > -65 && y < 704) return "lid";
  return "sky";
}

function drawGiftBaseAndRainbows(c: Context, t: number, strength: number, night: boolean) {
  c.save();
  // 1) 岩底垂下随风轻曳的 4 条粉金丝绸飘带流苏
  const ribbons: Array<[number, number, number, string]> = [
    [438, 976, 98, "#ff9cbc"],
    [568, 1044, 118, "#ffd479"],
    [712, 1036, 112, "#ff9cbc"],
    [836, 968, 92, "#ffd479"],
  ];
  c.lineCap = "round";
  for (const [idx, [rx, ry, len, col]] of ribbons.entries()) {
    const wave1 = sin(t * 2.4 + idx * 1.6) * 20 * strength;
    const wave2 = cos(t * 3.1 + idx * 1.2) * 12 * strength;
    c.strokeStyle = col;
    c.lineWidth = 7;
    c.globalAlpha = 0.88;
    c.beginPath();
    c.moveTo(rx, ry);
    c.bezierCurveTo(rx + wave1 * 0.5, ry + len * 0.38, rx - wave2 * 0.6, ry + len * 0.72, rx + wave1, ry + len);
    c.stroke();

    // 丝带金边高光
    c.strokeStyle = "rgba(255, 250, 232, 0.72)";
    c.lineWidth = 2;
    c.stroke();
  }
  c.globalAlpha = 1;

  // 2) 3 颗独立漂浮的粉金迷你小礼盒与爱心晶石（礼物岛专属浮饰）
  const charms = [
    { x: 218, y: 988, size: 28, phase: 0.4, speed: 1.9, kind: "box" as const, col: "#ff9ab8" },
    { x: 635, y: 1128, size: 22, phase: 2.1, speed: 2.2, kind: "heart" as const, col: "#ff7ba5" },
    { x: 1052, y: 954, size: 26, phase: 3.7, speed: 1.75, kind: "box" as const, col: "#ffd685" },
  ];
  for (const ch of charms) {
    const dy = sin(t * ch.speed + ch.phase) * 14 * strength;
    const dx = cos(t * ch.speed * 0.6 + ch.phase) * 5 * strength;
    const rot = sin(t * 1.4 + ch.phase) * 0.14 * strength;
    c.save();
    c.translate(ch.x + dx, ch.y + dy);
    c.rotate(rot);
    if (night) glow(c, 0, 0, ch.size * 1.8, "#ffe2a8", 0.34);

    if (ch.kind === "box") {
      const s = ch.size;
      c.fillStyle = ch.col;
      c.strokeStyle = "#7a4950";
      c.lineWidth = 2.2;
      c.beginPath();
      c.roundRect(-s / 2, -s / 2, s, s, 5);
      c.fill();
      c.stroke();
      // 十字丝带与顶部小蝴蝶结
      c.fillStyle = "#fff6dc";
      c.fillRect(-3.5, -s / 2, 7, s);
      c.fillRect(-s / 2, -3.5, s, 7);
      c.fillStyle = "#ff6f9b";
      c.beginPath();
      c.ellipse(-6, -s / 2 - 3, 6.5, 4, -0.35, 0, tau);
      c.ellipse(6, -s / 2 - 3, 6.5, 4, 0.35, 0, tau);
      c.fill();
    } else {
      glow(c, 0, 0, 34, "#ffb8d2", night ? 0.52 : 0.3);
      fleck(c, 0, 0, ch.size * 0.72, ch.col, true);
    }
    c.restore();
  }
  c.restore();
}

function drawWaterfallRainbowsAndButterflies(c: Context, t: number, night: boolean) {
  c.save();
  // 双瀑布水雾底部半透明小彩虹弧（白天更明亮，夜晚透出柔和月虹）
  const rainbowAlpha = night ? 0.22 : 0.44;
  const bands = ["#ff9bb4", "#ffd28a", "#fff49c", "#9fe8b8", "#9cd8ff", "#d2b4ff"];
  for (const [rx, ry, rBase] of [
    [314, 1098, 56],
    [982, 1084, 54],
  ]) {
    c.save();
    c.globalAlpha = rainbowAlpha * (0.85 + 0.15 * sin(t * 2.2 + rx));
    for (let i = 0; i < bands.length; i++) {
      c.strokeStyle = bands[i];
      c.lineWidth = 3.2;
      c.beginPath();
      c.arc(rx, ry, rBase - i * 3.1, Math.PI * 1.12, Math.PI * 1.88);
      c.stroke();
    }
    c.restore();
  }

  // 门前花径旁翩翩翻飞的 2 只暖金小蝴蝶
  for (let b = 0; b < 2; b++) {
    const bx = 485 + b * 240 + sin(t * (1.45 + b * 0.3) + b * 2.4) * 58;
    const by = 640 + b * 36 + cos(t * (1.9 + b * 0.25) + b) * 32;
    const flap = 0.32 + 0.68 * Math.abs(sin(t * 14.5 + b * 2.1));
    c.save();
    c.translate(bx, by);
    c.rotate(sin(t * 2.2 + b) * 0.28);
    if (night) glow(c, 0, 0, 20, "#ffe49e", 0.55);
    c.fillStyle = b === 0 ? "#ffe59c" : "#ffc6de";
    c.globalAlpha = 0.92;
    c.beginPath();
    c.ellipse(-6 * flap, -3, 8 * flap, 5, -0.35, 0, tau);
    c.ellipse(6 * flap, -3, 8 * flap, 5, 0.35, 0, tau);
    c.ellipse(-4.5 * flap, 3, 5 * flap, 3.2, 0.3, 0, tau);
    c.ellipse(4.5 * flap, 3, 5 * flap, 3.2, -0.3, 0, tau);
    c.fill();
    c.restore();
  }
  c.restore();
}

function animateIsland(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  state: { current: { focused: boolean; night: boolean; visualScale: number } },
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const c = ctx;
  const { baseMips, balloons, lid, vineSprites } = rig(image);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let appliedVisualScale = state.current.visualScale;
  let currentBasePx = SIZE;
  const resize = () => {
    appliedVisualScale = state.current.visualScale;
    const width = computeIslandCanvasWidth(canvas.clientWidth, SIZE, appliedVisualScale);
    canvas.width = width;
    canvas.height = Math.ceil((width * (SIZE + PAD)) / SIZE);
    currentBasePx = width;
    c.setTransform(width / SIZE, 0, 0, width / SIZE, 0, (PAD * width) / SIZE);
    c.imageSmoothingEnabled = true;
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
    lastPetal = -1,
    lastTrail = -1;
  let splash = 0,
    peek = 0,
    frame = 0;
  const emit = (p: Point, kind: Particle["kind"], count: number) => {
    for (let i = 0; i < count && particles.length < 90; i++) {
      const r = Math.random,
        star = kind === "star",
        heart = kind === "heart",
        drop = kind === "drop",
        trail = kind === "trail";
      const ttl = trail ? 0.85 : heart ? 1.65 : drop ? 0.73 : 1.24;
      particles.push({
        ...p,
        kind,
        life: ttl,
        vx: (r() - 0.5) * (trail ? 160 : heart || star ? 940 : 440),
        vy: -(r() * (trail ? 110 : 330) + (heart ? 295 : star ? 164 : trail ? 20 : 95)),
        radius: (trail ? 10 : drop ? 5 : star ? 18 : heart ? 32 : 12) * (0.7 + r() * 0.7),
        color: drop ? "#d6faff" : star || trail ? "#fff2a8" : r() < 0.5 ? "#ff7596" : "#ffd0d9",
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
    if (!pressed && event.type === "pointermove" && clock - lastTrail > 0.055) {
      lastTrail = clock;
      emit(p, "trail", 3);
    }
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
        emit({ x: 630, y: 350 }, "heart", 18);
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
    const { focused, night, visualScale } = state.current;
    if (Math.abs(appliedVisualScale - visualScale) > 0.02) {
      resize();
    }
    if (!shouldRenderIslandFrame(now, last, focused, 0)) return;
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
    // Gentle ambient movement still allows brief effects initiated by the visitor.
    const strength = reduced ? 0.54 : 1;
    const t = clock * (reduced ? 0.76 : 1);
    const age = Math.max(0, clock - opened);
    peek += ((hovered === "lid" && age > 2.8 ? 0.16 : 0) - peek) * dt * 10;
    const amount = Math.max(peek, opening(age) * (reduced ? 0.75 : 1));
    // Move the canvas itself so hit testing follows the island, leaving its label still.
    const floatPhase = t * 1.16;
    const lift = (1 - cos(floatPhase)) / 2;
    const drift = sin(floatPhase) * 1.35 * strength;
    canvas.style.translate = drift.toFixed(2) + "% " + (-5.9 * lift * strength).toFixed(2) + "%";
    c.clearRect(0, -PAD, SIZE, SIZE + PAD + 2);
    for (let i = 0; i < 16; i++) {
      const p = (t * 0.51 + random(i + 32)) % 1;
      const x = 140 + random(i + 65) * 960 + 23 * sin(i + t * 2);
      const y = 1198 - p * 265 - Math.abs(x - 627) * 0.32 + lift * 46;
      c.globalAlpha = sin(p * Math.PI);
      glow(c, x, y, 37, "#ffdb76", 0.85);
      fleck(c, x, y, 10 + 6 * sin(t * 3 + i), "#fffada");
    }
    c.globalAlpha = 1;
    c.drawImage(pickMipCanvas(baseMips, currentBasePx), 0, 0, SIZE, SIZE);
    drawGiftBaseAndRainbows(c, t, strength, night);
    swayVines(c, vineSprites, t, strength);
    for (let i = 0; i < bunches.length; i++) {
      const g = gusts[i];
      g.speed += (-55 * g.angle - 5 * g.speed) * dt;
      g.angle += g.speed * dt;
      balloon(c, balloons[i], i, t, reduced ? 0 : g.angle, strength);
    }
    drawGift(c, lid, t, amount, night);
    const waterTime = t * 0.77;
    waterfall(c, 0, waterTime, splash);
    waterfall(c, 1, waterTime, splash);
    drawWaterfallRainbowsAndButterflies(c, t, night);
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
    letter(c, age);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= elapsed;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      const glows = p.kind === "star" || p.kind === "trail" || p.kind === "heart";
      if (glows) {
        // Stop at the last fully visible position, then fade the entire particle.
        const padding = p.radius * 2.4 + 1; // Includes its halo.
        const safeX = Math.max(padding, Math.min(SIZE - padding, p.x));
        if (p.x !== safeX) {
          p.x = safeX;
          p.vx = 0;
          p.life = Math.min(p.life, 0.3);
        }
      }
      p.y += p.vy * dt;
      p.vy += (p.kind === "drop" ? 950 : p.kind === "trail" ? 60 : 320) * dt;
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
    canvas.style.translate = "";
    canvas.style.visibility = "";
  };
}

export function GiftIsland({ image, name, isFocused, isNight, visualScale = 1 }: Props) {
  const art = useRef<HTMLImageElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const state = useRef({ focused: isFocused, night: isNight, visualScale });
  useEffect(() => {
    state.current = { focused: isFocused, night: isNight, visualScale };
  }, [isFocused, isNight, visualScale]);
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
