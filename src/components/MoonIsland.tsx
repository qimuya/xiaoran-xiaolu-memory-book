import { useEffect, useRef } from "react";
import {
  buildMipChain,
  computeIslandCanvasWidth,
  createHiResCanvas,
  pickMipCanvas,
} from "../utils/islandCanvas";

type Point = { x: number; y: number };
type Context = CanvasRenderingContext2D;
type Props = {
  image: string;
  daySunImage?: string;
  nightMoonImage?: string;
  name: string;
  isFocused: boolean;
  isNight: boolean;
  visualScale?: number;
};

// 对齐 1254 基准坐标系，顶部留 140px、左右留 48px 确保桃花树冠、昼夜地标与飘落花瓣永不裁切
const SIZE = 1254;
const PAD_TOP = 140;
const PAD_X = 48;
const TOTAL_W = SIZE + PAD_X * 2;
const TOTAL_H = SIZE + PAD_TOP;
const TAU = Math.PI * 2;
const { sin, cos } = Math;
const clamp = (v: number, max = 1) => Math.min(max, Math.max(0, v));
const random = (n: number) => (((sin(n * 137.2) * 4397.31) % 1) + 1) % 1;

// 左侧青石花坛基座（白天暖阳桃花花环 <-> 星夜鎏金大弯月 丝滑变形落座处）
const MONUMENT_CX = 374;
const MONUMENT_BOTTOM_Y = 678;
const MONUMENT_SIZE = 468;

// 桃花树水平花枝秋千挂点与男生站立点（精准测绘自 island-moon-garden.webp）
const SWING_PIVOT_X = 733;
const SWING_PIVOT_Y = 452;
const SWING_ROPE_LEN = 184;
const BOY_FOOT_X = 812;
const BOY_FOOT_Y = 682;

// 翡翠碧水荷花池安全游鱼与水波纹椭圆
const POND_CX = 620;
const POND_CY = 818;
const POND_RX = 216;
const POND_RY = 62;

// 2 盏暖光庭院小木灯笼
const LANTERNS: Array<[number, number]> = [
  [358, 774],
  [907, 738],
];

// 池中盛开的 4 朵粉白睡莲（夜晚微光呼应月华）
const LOTUS_FLOWERS: Array<[number, number]> = [
  [498, 795],
  [537, 814],
  [724, 756],
  [756, 816],
];

// 岩底 3 颗独立缓浮的水彩风小浮石
const FLOATING_STONES = [
  { x: 212, y: 1006, rx: 22, ry: 16, phase: 0.5, speed: 2.0 },
  { x: 856, y: 1054, rx: 25, ry: 19, phase: 2.4, speed: 1.85 },
  { x: 1022, y: 976, rx: 16, ry: 13, phase: 4.1, speed: 2.3 },
];

// 原画岩壁下方 4 缕垂挂绿藤（保留固定根部随风轻摆）
const VINES = [
  { x: 130, y: 780, width: 46, height: 148, path: "M130 780 H176 V928 H130 Z" },
  { x: 278, y: 882, width: 60, height: 172, path: "M278 882 H338 V1054 H278 Z" },
  { x: 940, y: 864, width: 62, height: 166, path: "M940 864 H1002 V1030 H940 Z" },
  { x: 1092, y: 778, width: 52, height: 132, path: "M1092 778 H1144 V910 H1092 Z" },
];

// 4 条水彩小锦鲤的初始属性与独立自然游动参数（在池塘荷叶间悠然巡游）
const KOI_PRESETS = [
  { body: "#ff6b57", accent: "#fff8f2", size: 1.0, baseSpeed: 31, startX: -72, startY: -10, heading: 0.25 },
  { body: "#ffad4d", accent: "#fff3cc", size: 0.88, baseSpeed: 27, startX: 64, startY: -14, heading: 2.6 },
  { body: "#fff7f0", accent: "#f25a6a", size: 0.84, baseSpeed: 29, startX: -48, startY: 22, heading: -0.55 },
  { body: "#ff8ea6", accent: "#fff4e6", size: 0.72, baseSpeed: 25, startX: 52, startY: 18, heading: 3.4 },
];

type KoiAgent = {
  body: string;
  accent: string;
  size: number;
  baseSpeed: number;
  x: number;
  y: number;
  heading: number;
  speed: number;
  tailPhase: number;
  turnRate: number;
  wanderTimer: number;
  fleeBoost: number;
};

function wrapAngle(a: number) {
  let r = a;
  while (r > Math.PI) r -= TAU;
  while (r < -Math.PI) r += TAU;
  return r;
}

function createKoiAgents(): KoiAgent[] {
  return KOI_PRESETS.map((k, idx) => ({
    body: k.body,
    accent: k.accent,
    size: k.size,
    baseSpeed: k.baseSpeed,
    x: POND_CX + k.startX,
    y: POND_CY + k.startY,
    heading: k.heading,
    speed: k.baseSpeed,
    tailPhase: idx * 1.7,
    turnRate: (idx % 2 === 0 ? 1 : -1) * 0.28,
    wanderTimer: 1.6 + idx * 0.75,
    fleeBoost: 0,
  }));
}

function updateKoiAgents(
  kois: KoiAgent[],
  dt: number,
  pondTouch: Point | null,
  strength: number,
) {
  const safeRx = POND_RX * 0.78;
  const safeRy = POND_RY * 0.72;

  for (let i = 0; i < kois.length; i++) {
    const koi = kois[i];
    // 悠然游弋的柔和随机转向
    koi.wanderTimer -= dt;
    if (koi.wanderTimer <= 0) {
      koi.wanderTimer = 2.0 + Math.random() * 2.6;
      koi.turnRate = (Math.random() - 0.5) * 0.62;
    }

    // 温和衰减受惊提速，回到舒缓慢游
    koi.fleeBoost *= Math.exp(-1.55 * dt);

    let desiredTurn = koi.turnRate * dt;

    // 鼠标轻滑靠近某条鱼时，仅该鱼温柔提速并平滑弧线绕开指尖（绝不瞬移或抽搐乱窜）
    if (pondTouch) {
      const dx = koi.x - pondTouch.x;
      const dy = koi.y - pondTouch.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 96 && dist > 1) {
        const proximity = 1 - dist / 96;
        const awayAngle = Math.atan2(dy, dx);
        const diff = wrapAngle(awayAngle - koi.heading);
        const maxSteer = (1.55 + proximity * 1.45) * dt;
        desiredTurn = Math.max(-maxSteer, Math.min(maxSteer, diff * (2.6 * dt)));
        koi.fleeBoost = Math.max(koi.fleeBoost, 0.22 + proximity * 0.42);
      }
    }

    // 靠近池塘边缘时，平滑柔顺地弧线拐回池内安全水域
    const nx = (koi.x - POND_CX) / safeRx;
    const ny = (koi.y - POND_CY) / safeRy;
    const radial = Math.hypot(nx, ny);
    if (radial > 0.78) {
      const inwardAngle = Math.atan2(POND_CY - koi.y, POND_CX - koi.x);
      const diff = wrapAngle(inwardAngle - koi.heading);
      const edgeWeight = Math.min(1, (radial - 0.78) / 0.35);
      const maxEdgeSteer = (1.7 + edgeWeight * 1.6) * dt;
      desiredTurn = Math.max(-maxEdgeSteer, Math.min(maxEdgeSteer, diff * (3.1 * dt)));
    }

    koi.heading = wrapAngle(koi.heading + desiredTurn);

    // 速度平滑过渡：最高仅提升约 1.55 倍，保持池塘观赏锦鲤的优雅从容
    const targetSpeed = koi.baseSpeed * (1 + Math.min(0.6, koi.fleeBoost * 0.65));
    koi.speed += (targetSpeed - koi.speed) * Math.min(1, dt * 3.8);

    const step = koi.speed * dt * strength;
    koi.x += cos(koi.heading) * step;
    koi.y += sin(koi.heading) * step;

    // 兜底硬约束在池塘椭圆内
    const cnx = (koi.x - POND_CX) / (POND_RX * 0.88);
    const cny = (koi.y - POND_CY) / (POND_RY * 0.84);
    const cr = Math.hypot(cnx, cny);
    if (cr > 1) {
      koi.x = POND_CX + (cnx / cr) * POND_RX * 0.88;
      koi.y = POND_CY + (cny / cr) * POND_RY * 0.84;
    }

    // 连续递增摆尾相位（随实际游速平缓变化，绝无跳跃）
    const wagRate = 4.6 + (koi.speed / koi.baseSpeed - 1) * 4.2;
    koi.tailPhase += wagRate * dt * strength;
  }
}

const glowSprites = new Map<string, HTMLCanvasElement>();
function glow(c: Context, x: number, y: number, r: number, color: string, alpha: number) {
  if (alpha <= 0.005 || r <= 1) return;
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
  if (r <= 0.4) return;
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

function rig(image: HTMLImageElement) {
  const artSize = Math.max(SIZE, Math.min(2048, image.naturalWidth || SIZE));
  const artScale = artSize / SIZE;

  const base = createHiResCanvas(artSize, artSize);
  base.drawImage(image, 0, 0, artSize, artSize);

  const vineSprites = VINES.map(({ path, x, y, width, height }) => {
    const p2d = new Path2D(path);
    const part = createHiResCanvas(width * artScale, height * artScale);
    part.save();
    part.scale(artScale, artScale);
    part.translate(-x, -y);
    part.clip(p2d);
    part.drawImage(base.canvas, 0, 0, SIZE, SIZE);
    part.restore();

    base.save();
    base.scale(artScale, artScale);
    base.clip(p2d);
    base.clearRect(0, 0, SIZE, SIZE);
    base.restore();
    return part.canvas;
  });

  return { baseMips: buildMipChain(base.canvas), vineSprites };
}

function drawSwayVines(c: Context, sprites: HTMLCanvasElement[], t: number, strength: number) {
  for (const [i, vine] of VINES.entries()) {
    const sway = (0.14 * sin(t * 2.35 + i * 1.8) + 0.035 * sin(t * 3.9 + i)) * strength;
    c.save();
    c.transform(1, 0, sway, 1, vine.x, vine.y);
    c.drawImage(sprites[i], 0, 0, vine.width, vine.height);
    c.restore();
  }
}

function drawFloatingStones(c: Context, t: number, strength: number, night: boolean) {
  const ink = "#6a4738";
  c.save();
  for (const [i, st] of FLOATING_STONES.entries()) {
    const dy = sin(t * st.speed + st.phase) * 15 * strength;
    const dx = cos(t * (st.speed * 0.6) + st.phase) * 4.5 * strength;
    const rot = sin(t * 1.45 + st.phase) * 0.08 * strength;
    const { rx, ry } = st;

    c.save();
    c.translate(st.x + dx, st.y + dy);
    c.rotate(rot);

    if (night) glow(c, 0, 4, rx * 1.9, "#d8c2ff", 0.24);

    const grad = c.createLinearGradient(-rx, -ry, rx, ry);
    grad.addColorStop(0, night ? "#b8a096" : "#d9b08e");
    grad.addColorStop(0.55, night ? "#886a66" : "#a97d63");
    grad.addColorStop(1, night ? "#5d464c" : "#7c5848");
    c.fillStyle = grad;
    c.strokeStyle = ink;
    c.lineWidth = 2.6;
    c.lineJoin = "round";

    c.beginPath();
    c.moveTo(-rx * 0.85, -ry * 0.25);
    c.lineTo(-rx * 0.2, -ry * 0.92);
    c.lineTo(rx * 0.72, -ry * 0.52);
    c.lineTo(rx * 0.96, ry * 0.15);
    c.lineTo(rx * 0.28, ry * 0.92);
    c.lineTo(-rx * 0.62, ry * 0.62);
    c.closePath();
    c.fill();
    c.stroke();

    c.fillStyle = "rgba(255, 240, 214, 0.32)";
    c.beginPath();
    c.moveTo(-rx * 0.72, -ry * 0.2);
    c.lineTo(-rx * 0.18, -ry * 0.78);
    c.lineTo(rx * 0.45, -ry * 0.35);
    c.lineTo(-rx * 0.05, ry * 0.08);
    c.closePath();
    c.fill();

    if (i !== 2) {
      c.fillStyle = night ? "#7f9e66" : "#a5c767";
      c.beginPath();
      c.ellipse(-rx * 0.08, -ry * 0.62, rx * 0.42, ry * 0.2, -0.15, 0, TAU);
      c.fill();
    }
    c.restore();
  }
  c.restore();
}

/**
 * 昼夜无缝变形左侧地标：
 * - 白天（nightBlend -> 0）：鎏金桃花暖阳花环 + 中央琉璃棱镜闪烁 + 柔和暖阳光环
 * - 星夜（nightBlend -> 1）：奶油鎏金星河大弯月 + 月华星光晕 + 垂坠星星微光
 */
function drawDayNightMonument(
  c: Context,
  sunImg: HTMLImageElement | null,
  moonImg: HTMLImageElement | null,
  nightBlend: number,
  t: number,
  strength: number,
) {
  const breatheY = sin(t * 1.8) * 5 * strength;
  const cx = MONUMENT_CX;
  const baseY = MONUMENT_BOTTOM_Y + breatheY;
  const topY = baseY - MONUMENT_SIZE;
  const centerY = topY + MONUMENT_SIZE * 0.48;

  // 柔和氛围背光晕（白天暖日金，夜晚梦幻月华紫金）
  const dayAlpha = clamp(1 - nightBlend);
  const nightAlpha = clamp(nightBlend);

  if (dayAlpha > 0.01) {
    glow(c, cx, centerY, 215, "#ffe8a6", (0.28 + 0.1 * sin(t * 2.6)) * dayAlpha);
  }
  if (nightAlpha > 0.01) {
    glow(c, cx, centerY, 245, "#d6b8ff", (0.36 + 0.1 * sin(t * 2.2)) * nightAlpha);
    glow(c, cx, centerY, 175, "#fff2bd", (0.42 + 0.12 * sin(t * 3.0)) * nightAlpha);
  }

  // 切换瞬间微微放大再归位，形成有仪式感的魔法变形感
  const morphCurve = sin(nightBlend * Math.PI);
  const morphScale = 1 + morphCurve * 0.045;

  c.save();
  c.translate(cx, baseY);
  c.scale(morphScale, morphScale);

  // 白天：暖阳桃花花环
  if (dayAlpha > 0.01 && sunImg && sunImg.complete && sunImg.naturalWidth > 0) {
    c.save();
    c.globalAlpha = dayAlpha;
    c.drawImage(sunImg, -MONUMENT_SIZE / 2, -MONUMENT_SIZE, MONUMENT_SIZE, MONUMENT_SIZE);
    // 琉璃水晶吊坠晶莹日光闪点
    const prismFlash = (0.5 + 0.5 * sin(t * 4.4)) ** 2;
    glow(c, 0, -MONUMENT_SIZE * 0.62, 34, "#fffbe0", 0.45 * prismFlash * dayAlpha);
    fleck(c, 0, -MONUMENT_SIZE * 0.62, 12 * prismFlash, "#ffffff");
    c.restore();
  }

  // 星夜：鎏金星河大弯月
  if (nightAlpha > 0.01 && moonImg && moonImg.complete && moonImg.naturalWidth > 0) {
    c.save();
    c.globalAlpha = nightAlpha;
    c.drawImage(moonImg, -MONUMENT_SIZE / 2, -MONUMENT_SIZE, MONUMENT_SIZE, MONUMENT_SIZE);
    // 月尖垂坠三颗金星轻闪
    const starPts: Array<[number, number]> = [
      [54, -MONUMENT_SIZE * 0.65],
      [88, -MONUMENT_SIZE * 0.56],
      [114, -MONUMENT_SIZE * 0.64],
    ];
    starPts.forEach(([sx, sy], idx) => {
      const tw = (0.5 + 0.5 * sin(t * 4.2 + idx * 1.7)) ** 2;
      glow(c, sx, sy, 26, "#ffe99e", (0.4 + 0.5 * tw) * nightAlpha);
      fleck(c, sx, sy, 8 + 7 * tw, "#fffdf0");
    });
    c.restore();
  }

  // 昼夜变形瞬间爆发柔和星光环
  if (morphCurve > 0.05) {
    glow(c, 0, -MONUMENT_SIZE * 0.5, 220 * morphCurve, "#fff7d6", 0.55 * morphCurve);
  }

  c.restore();
}

/**
 * 翡翠碧水荷花池动态层：
 * - 夜晚月华水面柔和倒影
 * - 4 条水彩小锦鲤 5 段柔性 S 形摆尾游动（鼠标交互可灵动响应）
 * - 实时扩散同心圆水波纹
 */
type Ripple = { x: number; y: number; r: number; maxR: number; alpha: number };

function drawPondLife(
  c: Context,
  t: number,
  kois: KoiAgent[],
  ripples: Ripple[],
  nightBlend: number,
) {
  c.save();

  // 1) 柔和裁剪在池塘翡翠水面椭圆内部，保证锦鲤和波纹绝不游出池岸！
  c.beginPath();
  c.ellipse(POND_CX, POND_CY, POND_RX, POND_RY, 0, 0, TAU);
  c.clip();

  // 夜晚水面温柔月华波光倒影
  if (nightBlend > 0.02) {
    const moonRefX = POND_CX - 110 + sin(t * 1.4) * 8;
    const moonRefY = POND_CY - 8;
    glow(c, moonRefX, moonRefY, 125, "#fff0ba", 0.34 * nightBlend);
    c.save();
    c.globalAlpha = 0.26 * nightBlend;
    c.strokeStyle = "#fff8d8";
    c.lineWidth = 3;
    for (let k = 0; k < 5; k++) {
      const ry = moonRefY - 22 + k * 11;
      const rw = 36 - k * 4 + sin(t * 3.2 + k) * 9;
      c.beginPath();
      c.moveTo(moonRefX - rw, ry);
      c.quadraticCurveTo(moonRefX, ry + sin(t * 4 + k) * 3, moonRefX + rw, ry);
      c.stroke();
    }
    c.restore();
  }

  // 2) 4 条水彩小锦鲤优雅游弋（独立连续物理状态，柔和摆尾，自然灵动）
  for (let idx = 0; idx < kois.length; idx++) {
    const k = kois[idx];
    const s = k.size;
    const tailWag = sin(k.tailPhase);

    c.save();
    c.translate(k.x, k.y);
    c.rotate(k.heading);
    c.scale(s, s);

    // 水下柔和倒影
    c.fillStyle = "rgba(18, 72, 78, 0.24)";
    c.beginPath();
    c.ellipse(-2, 7, 22, 7.5, 0, 0, TAU);
    c.fill();

    // 半透明水彩胸鳍
    c.fillStyle = "rgba(255, 250, 240, 0.7)";
    for (const side of [-1, 1]) {
      c.save();
      c.translate(5, side * 5.5);
      c.rotate(side * (0.65 + tailWag * 0.14));
      c.beginPath();
      c.ellipse(0, side * 5, 7.5, 3.2, side * 0.3, 0, TAU);
      c.fill();
      c.restore();
    }

    // 柔和摆动双叉丝带尾鳍
    const tailX = -22;
    const tailY = tailWag * 6.5;
    c.fillStyle = k.accent;
    c.globalAlpha = 0.88;
    c.beginPath();
    c.moveTo(-14, 0);
    c.quadraticCurveTo(tailX - 4, tailY - 9, tailX - 13, tailY - 7);
    c.quadraticCurveTo(tailX - 5, tailY, tailX - 13, tailY + 7);
    c.quadraticCurveTo(tailX - 4, tailY + 9, -14, 0);
    c.closePath();
    c.fill();
    c.globalAlpha = 1;

    // 锦鲤流线身体（含尾部轻弯）
    c.fillStyle = k.body;
    c.strokeStyle = "rgba(116, 62, 50, 0.55)";
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(19, 0);
    c.quadraticCurveTo(9, -8.5, -6, -4.5 + tailY * 0.25);
    c.quadraticCurveTo(-15, tailY * 0.55, -21, tailY * 0.72);
    c.quadraticCurveTo(-15, tailY * 0.55 + 3.5, -6, 4.5 + tailY * 0.25);
    c.quadraticCurveTo(9, 8.5, 19, 0);
    c.closePath();
    c.fill();
    c.stroke();

    // 锦鲤背部花斑（丹顶/云斑）
    c.fillStyle = k.accent;
    c.beginPath();
    c.ellipse(3, -1, 6.2, 3.5, 0.15, 0, TAU);
    c.ellipse(-7, tailY * 0.18, 4.2, 2.4, -0.1, 0, TAU);
    c.fill();

    // 水面淡淡高光点
    c.fillStyle = "rgba(255, 255, 255, 0.65)";
    c.beginPath();
    c.ellipse(9, -2.2, 4, 1.4, -0.1, 0, TAU);
    c.fill();

    c.restore();
  }

  // 3) 池面柔和扩散的同心圆发光水波纹（花瓣落水 / 游鱼跃水 / 鼠标互动）
  for (const rp of ripples) {
    const progress = rp.r / rp.maxR;
    const a = rp.alpha * (1 - progress) * Math.min(1, progress * 5);
    if (a <= 0.01) continue;
    c.save();
    c.globalAlpha = a;
    c.strokeStyle = nightBlend > 0.5 ? "#e6f6ff" : "#ffffff";
    c.lineWidth = 2.2 * (1 - progress * 0.55);
    c.beginPath();
    c.ellipse(rp.x, rp.y, rp.r, rp.r * 0.34, 0, 0, TAU);
    c.stroke();

    if (rp.r > 16) {
      c.globalAlpha = a * 0.55;
      c.lineWidth = 1.4;
      c.beginPath();
      c.ellipse(rp.x, rp.y, rp.r * 0.62, rp.r * 0.21, 0, 0, TAU);
      c.stroke();
    }
    c.restore();
  }

  c.restore();
}

/**
 * 最核心的浪漫场景：桃花树下，男生（小芦）站在秋千后方，温柔推着坐在秋千上的女生（小冉）！
 * - 秋千挂在桃花树横枝 (733, 452)
 * - swingAngle < 0：小冉欢快向前（左侧池塘上方）荡高
 * - swingAngle > 0：小冉向后（右侧）荡回小芦身前，小芦自然倾身抬手轻推一下！
 */
function drawCoupleSwingScene(
  c: Context,
  t: number,
  swingAngle: number,
  swingVel: number,
  nightBlend: number,
) {
  const ink = "#5f3e32";
  // 计算推秋千的联动力度（当秋千向后荡到右侧靠近小芦时，小芦顺势伸手轻推！）
  const pushFactor = clamp((swingAngle - 0.06) / 0.26);

  // 秋千木板端点位置
  const seatX = SWING_PIVOT_X + sin(swingAngle) * SWING_ROPE_LEN;
  const seatY = SWING_PIVOT_Y + cos(swingAngle) * SWING_ROPE_LEN;

  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";

  // ==================== 1. 秋千后方站立的男生（小芦，位于右侧草地 x ≈ 812） ====================
  c.save();
  c.translate(BOY_FOOT_X, BOY_FOOT_Y);

  // 脚下柔和草地阴影
  c.fillStyle = "rgba(56, 76, 42, 0.24)";
  c.beginPath();
  c.ellipse(0, 3, 24, 7.5, 0, 0, TAU);
  c.fill();

  // 双腿（微弓步面向左侧秋千，深灰蓝牛仔长裤 + 白鞋）
  c.strokeStyle = ink;
  c.lineWidth = 2.2;
  // 后腿
  c.fillStyle = "#414a5c";
  c.beginPath();
  c.moveTo(2, -48);
  c.lineTo(13, -4);
  c.lineTo(2, -3);
  c.lineTo(-6, -46);
  c.closePath();
  c.fill();
  c.stroke();
  // 前腿（略向前迈出支撑推秋千重心）
  c.fillStyle = "#4d586e";
  c.beginPath();
  c.moveTo(-4, -48);
  c.lineTo(-15, -4);
  c.lineTo(-4, -3);
  c.lineTo(4, -46);
  c.closePath();
  c.fill();
  c.stroke();

  // 小白鞋
  c.fillStyle = "#fff8f0";
  c.beginPath();
  c.ellipse(-12, -2, 9, 4.2, 0, 0, TAU);
  c.ellipse(6, -2, 8.5, 4.0, 0, 0, TAU);
  c.fill();
  c.stroke();

  // 上半身随推秋千动作自然微微前倾（向左倾斜）
  c.save();
  c.translate(-2, -46);
  c.rotate(-0.07 - pushFactor * 0.14);

  // 后臂（配合前臂一起伸向秋千方向轻推）
  const armReach = -0.35 - pushFactor * 0.58;
  c.save();
  c.translate(-6, -34);
  c.rotate(armReach - 0.08);
  c.fillStyle = "#6aa5e2";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(-24, -5, 26, 10, 5);
  c.fill();
  c.stroke();
  c.fillStyle = "#ffe6d8";
  c.beginPath();
  c.arc(-25, 0, 4.6, 0, TAU);
  c.fill();
  c.stroke();
  c.restore();

  // 天蓝色水彩牛仔外套上身
  const coatGrad = c.createLinearGradient(-14, -44, 14, 2);
  coatGrad.addColorStop(0, "#97cbf8");
  coatGrad.addColorStop(1, "#629ee0");
  c.fillStyle = coatGrad;
  c.strokeStyle = ink;
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(-12, -42);
  c.quadraticCurveTo(0, -47, 13, -40);
  c.lineTo(15, 2);
  c.quadraticCurveTo(0, 6, -14, 1);
  c.closePath();
  c.fill();
  c.stroke();

  // 白色内搭衣领细节
  c.fillStyle = "#fffaf2";
  c.beginPath();
  c.moveTo(-10, -42);
  c.lineTo(-12, -31);
  c.lineTo(-4, -39);
  c.closePath();
  c.fill();

  // 男生头部（温柔侧颜面向左侧荡秋千的小冉）
  c.save();
  c.translate(-2, -59);
  c.rotate(-0.04 - pushFactor * 0.06);

  // 脖子
  c.fillStyle = "#f9dcd0";
  c.fillRect(-4, 10, 8, 9);

  // 侧颜脸型
  c.fillStyle = "#ffece0";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, 0, 15.5, 0, TAU);
  c.fill();
  c.stroke();

  // 温柔侧颜笑眼 + 淡腮红 + 微笑
  c.fillStyle = "rgba(255, 146, 174, 0.34)";
  c.beginPath();
  c.ellipse(-7, 4, 3.6, 2, 0, 0, TAU);
  c.fill();

  c.strokeStyle = "#482e26";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(-7.5, -0.5, 3, Math.PI * 1.12, Math.PI * 1.88);
  c.stroke();

  c.strokeStyle = "#8a5649";
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(-9.5, 5.5, 3.2, 0.1 * Math.PI, 0.72 * Math.PI);
  c.stroke();

  // 深栗棕色层次感碎短发（含高光）
  c.fillStyle = "#513730";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-15.5, -2);
  c.quadraticCurveTo(-17, -18, 1, -19.5);
  c.quadraticCurveTo(18.5, -17.5, 17.5, 1);
  c.quadraticCurveTo(15, 11, 5, 12);
  c.lineTo(6, 2);
  c.lineTo(0, -5);
  c.lineTo(-4.5, -1);
  c.lineTo(-9, -6.5);
  c.lineTo(-13.5, -1);
  c.closePath();
  c.fill();
  c.stroke();

  c.strokeStyle = "rgba(255, 224, 198, 0.48)";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(1, -10.5, 9, Math.PI * 1.15, Math.PI * 1.8);
  c.stroke();
  c.restore();

  // 前臂（向秋千方向伸出轻推的右手）
  c.save();
  c.translate(2, -33);
  c.rotate(armReach);
  c.fillStyle = "#85bcf2";
  c.strokeStyle = ink;
  c.lineWidth = 2.1;
  c.beginPath();
  c.roundRect(-27, -5.2, 30, 10.5, 5);
  c.fill();
  c.stroke();
  c.fillStyle = "#ffeae0";
  c.beginPath();
  c.arc(-28, 0, 5, 0, TAU);
  c.fill();
  c.stroke();
  c.restore();

  c.restore(); // 结束小芦上半身
  c.restore(); // 结束小芦

  // ==================== 2. 桃花枝秋千绳索、缠绕小桃花与坐在秋千上的女生（小冉） ====================
  // 地面微弱流动秋千投影
  c.fillStyle = "rgba(56, 76, 42, 0.16)";
  c.beginPath();
  c.ellipse(seatX, 688, 26 - Math.abs(swingAngle) * 18, 6.5, 0, 0, TAU);
  c.fill();

  // 后侧秋千麻绳
  const backTopX = SWING_PIVOT_X - 16;
  const backTopY = SWING_PIVOT_Y;
  const backBotX = seatX - 15 * cos(swingAngle);
  const backBotY = seatY + 15 * sin(swingAngle);
  c.strokeStyle = "#8a6042";
  c.lineWidth = 3.2;
  c.beginPath();
  c.moveTo(backTopX, backTopY);
  c.lineTo(backBotX, backBotY);
  c.stroke();

  // 秋千木板与坐在上面的女生小冉（围绕木板中心同步倾斜）
  c.save();
  c.translate(seatX, seatY);
  c.rotate(-swingAngle * 0.78);

  // 木板座椅
  c.fillStyle = "#d9a574";
  c.strokeStyle = ink;
  c.lineWidth = 2.3;
  c.beginPath();
  c.roundRect(-23, -3, 46, 10, 4);
  c.fill();
  c.stroke();

  // 女生小冉（面朝左前方，开心荡秋千）
  // 随摆动轻抬舒展的双小腿与小白鞋
  const legLift = -0.35 - swingAngle * 1.15;
  c.save();
  c.translate(-12, 3);
  c.rotate(legLift);
  c.fillStyle = "#ffece0";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  // 双腿
  c.beginPath();
  c.roundRect(-26, -3, 28, 7.5, 4);
  c.fill();
  c.stroke();
  c.beginPath();
  c.roundRect(-24, 3, 25, 7, 3.5);
  c.fill();
  c.stroke();
  // 粉色玛丽珍小鞋
  c.fillStyle = "#ff92b6";
  c.beginPath();
  c.ellipse(-26, 0.5, 5.5, 4, 0, 0, TAU);
  c.ellipse(-24, 6.5, 5.2, 3.8, 0, 0, TAU);
  c.fill();
  c.stroke();
  c.restore();

  // 樱花粉飘逸连衣裙（裙摆随荡秋千速度向后轻扬！）
  const skirtSway = clamp(-swingVel * 14, 18) - clamp(swingVel * 14, 18);
  const dressGrad = c.createLinearGradient(-18, -42, 22, 6);
  dressGrad.addColorStop(0, "#ffc7dc");
  dressGrad.addColorStop(1, "#f28cb2");
  c.fillStyle = dressGrad;
  c.strokeStyle = ink;
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(-9, -40);
  c.lineTo(8, -40);
  c.quadraticCurveTo(18 + skirtSway * 0.4, -18, 22 + skirtSway * 0.65, 4);
  c.quadraticCurveTo(0, 9, -22, 4);
  c.quadraticCurveTo(-16, -18, -9, -40);
  c.closePath();
  c.fill();
  c.stroke();

  // 腰间粉色丝带蝴蝶结
  c.fillStyle = "#ff7aa8";
  c.beginPath();
  c.ellipse(11, -17, 6.5, 3.5, 0.3, 0, TAU);
  c.fill();
  c.stroke();

  // 随风大幅飘扬的栗棕色长发后披层！
  const hairTrail = 18 + Math.max(-10, Math.min(26, -swingVel * 24 + sin(t * 5.2) * 4));
  c.fillStyle = "#72493d";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(4, -64);
  c.quadraticCurveTo(22 + hairTrail * 0.5, -52, 24 + hairTrail, -24);
  c.quadraticCurveTo(14 + hairTrail * 0.6, -15, 6, -24);
  c.quadraticCurveTo(2, -40, 4, -64);
  c.closePath();
  c.fill();
  c.stroke();

  // 小冉头部（面朝左前方开心甜笑）
  c.save();
  c.translate(-1, -55);
  c.rotate(0.05 + swingAngle * 0.2);

  c.fillStyle = "#ffefe5";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, 0, 14.8, 0, TAU);
  c.fill();
  c.stroke();

  // 桃粉腮红 + 弯弯笑眼 + 开心甜笑
  c.fillStyle = "rgba(255, 130, 168, 0.45)";
  c.beginPath();
  c.ellipse(-7, 3.6, 3.6, 2, 0, 0, TAU);
  c.fill();

  c.strokeStyle = "#4d2f28";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(-7.5, -0.8, 2.8, Math.PI * 1.12, Math.PI * 1.88);
  c.stroke();

  c.strokeStyle = "#d96285";
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(-9.2, 4.8, 3.1, 0.1 * Math.PI, 0.78 * Math.PI);
  c.stroke();

  // 栗棕刘海与头顶天使高光
  c.fillStyle = "#744c3f";
  c.strokeStyle = ink;
  c.lineWidth = 1.9;
  c.beginPath();
  c.moveTo(-14.5, -2);
  c.quadraticCurveTo(-15.5, -16.5, 1, -18);
  c.quadraticCurveTo(16.5, -16, 15.5, 3);
  c.quadraticCurveTo(10, 12, 3, 9);
  c.lineTo(3, -3);
  c.lineTo(-3, -6);
  c.lineTo(-8, -1.5);
  c.lineTo(-12.5, -5.5);
  c.closePath();
  c.fill();
  c.stroke();

  // 招牌粉色大蝴蝶结发饰
  c.save();
  c.translate(10.5, -9.5);
  c.rotate(0.35);
  c.fillStyle = "#ff85b2";
  c.strokeStyle = "#9c3e60";
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(-7, -4.5);
  c.lineTo(-6, 4.5);
  c.closePath();
  c.moveTo(0, 0);
  c.lineTo(7, -4.5);
  c.lineTo(6, 4.5);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = "#ffd6e6";
  c.beginPath();
  c.arc(0, 0, 2.5, 0, TAU);
  c.fill();
  c.stroke();
  c.restore();

  c.restore(); // 结束小冉头部

  // 小冉向前轻扶前侧秋千绳的手臂
  c.fillStyle = "#ffb9d2";
  c.strokeStyle = ink;
  c.lineWidth = 1.9;
  c.beginPath();
  c.roundRect(-12, -33, 18, 8.5, 4);
  c.fill();
  c.stroke();
  c.fillStyle = "#ffece0";
  c.beginPath();
  c.arc(7, -29, 4.2, 0, TAU);
  c.fill();
  c.stroke();

  c.restore(); // 结束木板与小冉

  // 前侧秋千麻绳（盖在小冉身侧，并点缀 3 朵攀缘小桃花！）
  const frontTopX = SWING_PIVOT_X + 16;
  const frontTopY = SWING_PIVOT_Y + 2;
  const frontBotX = seatX + 15 * cos(swingAngle);
  const frontBotY = seatY - 15 * sin(swingAngle);
  c.strokeStyle = "#8a6042";
  c.lineWidth = 3.4;
  c.beginPath();
  c.moveTo(frontTopX, frontTopY);
  c.lineTo(frontBotX, frontBotY);
  c.stroke();

  // 绳上缠绕的 3 朵精致水彩小桃花
  for (const frac of [0.22, 0.48, 0.72]) {
    const fx = frontTopX + (frontBotX - frontTopX) * frac;
    const fy = frontTopY + (frontBotY - frontTopY) * frac;
    c.fillStyle = "#ffb8cf";
    c.strokeStyle = "#8e5166";
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(fx, fy, 4.6, 0, TAU);
    c.fill();
    c.stroke();
    c.fillStyle = "#ffe58f";
    c.beginPath();
    c.arc(fx, fy, 1.6, 0, TAU);
    c.fill();
  }

  // 夜晚给荡秋千的两人加一缕温柔微弱月光背晕
  if (nightBlend > 0.05) {
    glow(c, (seatX + BOY_FOOT_X) * 0.5, 625, 115, "#ffe4f2", 0.22 * nightBlend);
  }

  c.restore();
}

type FallingPetal = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  rotSpd: number;
  phase: number;
  color: string;
};

type FxParticle = Point & {
  vx: number;
  vy: number;
  life: number;
  color: string;
  radius: number;
  kind: "petal" | "star" | "heart" | "drop" | "trail";
};

type Region = "monument" | "swing" | "pond" | "tree" | "enter" | "sky";

function hitRegion(p: Point): Region {
  if (Math.hypot(p.x - SWING_PIVOT_X, p.y - 600) < 135) return "swing";
  const pondDist = ((p.x - POND_CX) / POND_RX) ** 2 + ((p.y - POND_CY) / POND_RY) ** 2;
  if (pondDist <= 1.08) return "pond";
  if (p.x > 165 && p.x < 575 && p.y > 210 && p.y < 685) return "monument";
  if (p.x > 520 && p.x < 1155 && p.y > 125 && p.y < 495) return "tree";
  if (p.x > 130 && p.x < 1120 && p.y > 520 && p.y < 1070) return "enter";
  return "sky";
}

function animateMoonIsland(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  sunImg: HTMLImageElement,
  moonImg: HTMLImageElement,
  state: { current: { focused: boolean; night: boolean; visualScale: number } },
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const c = ctx;
  const { baseMips, vineSprites } = rig(image);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let appliedVisualScale = state.current.visualScale;
  let currentBasePx = SIZE;
  const resize = () => {
    appliedVisualScale = state.current.visualScale;
    const width = computeIslandCanvasWidth(canvas.clientWidth, TOTAL_W, appliedVisualScale);
    const scale = width / TOTAL_W;
    canvas.width = width;
    canvas.height = Math.ceil(TOTAL_H * scale);
    currentBasePx = SIZE * scale;
    c.setTransform(scale, 0, 0, scale, PAD_X * scale, PAD_TOP * scale);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const kois = createKoiAgents();

  // 初始化 22 片桃花树冠飘落花瓣
  const petalColors = ["#ffb5cd", "#ffd4e3", "#ff96b8", "#fff0f6"];
  const spawnPetal = (randomY = false): FallingPetal => ({
    x: 560 + Math.random() * 540,
    y: randomY ? 180 + Math.random() * 640 : 195 + Math.random() * 210,
    vx: -28 - Math.random() * 34,
    vy: 38 + Math.random() * 36,
    size: 6.5 + Math.random() * 5.2,
    rot: Math.random() * TAU,
    rotSpd: (Math.random() - 0.5) * 3.4,
    phase: Math.random() * TAU,
    color: petalColors[Math.floor(Math.random() * petalColors.length)],
  });
  const fallingPetals: FallingPetal[] = Array.from({ length: 22 }, () => spawnPetal(true));

  const ripples: Ripple[] = [];
  const particles: FxParticle[] = [];
  let pointer: Point | null = null;
  let hovered: Region = "sky";

  // 昼夜平滑过渡值（0=暖阳花环，1=星夜大弯月）
  let nightBlend = state.current.night ? 1 : 0;
  let swingPhase = 0.6;
  let swingBoost = 0;
  let autoRippleTimer = 0.4;

  let clock = performance.now() / 1000;
  let last = performance.now();
  let lastTrail = -1;
  let lastRipple = -1;
  let lastTreeShake = -1;
  let frame = 0;

  const addRipple = (x: number, y: number, maxR = 46, alpha = 0.78) => {
    if (ripples.length > 22) ripples.shift();
    ripples.push({ x, y, r: 4, maxR, alpha });
  };

  const emit = (p: Point, kind: FxParticle["kind"], count: number) => {
    for (let i = 0; i < count && particles.length < 34; i++) {
      const r = Math.random;
      const star = kind === "star";
      const heart = kind === "heart";
      const drop = kind === "drop";
      const trail = kind === "trail";
      const ttl = trail ? 0.65 : drop ? 0.68 : heart ? 1.25 : 1.1;
      particles.push({
        x: p.x + (r() - 0.5) * (trail ? 8 : 34),
        y: p.y + (r() - 0.5) * (trail ? 8 : 34),
        kind,
        life: ttl,
        vx: (r() - 0.5) * (trail ? 90 : heart || star ? 420 : 260),
        vy: -(r() * (trail ? 65 : 210) + (heart ? 175 : star ? 110 : drop ? 140 : 65)),
        radius: (trail ? 6 : drop ? 4.5 : star ? 11.5 : heart ? 17 : 8.5) * (0.76 + r() * 0.48),
        color: drop
          ? "#d6faff"
          : star || trail
            ? r() < 0.5
              ? "#fff3aa"
              : "#d6eeff"
            : r() < 0.5
              ? "#ff84ad"
              : "#ffd4e2",
      });
    }
  };

  function interact(event: MouseEvent, pressed: boolean) {
    if (!state.current.focused) return;
    clock = performance.now() / 1000;
    const rect = canvas.getBoundingClientRect();
    const p = {
      x: ((event.clientX - rect.x) * TOTAL_W) / rect.width - PAD_X,
      y: ((event.clientY - rect.y) * TOTAL_H) / rect.height - PAD_TOP,
    };
    const area = hitRegion(p);
    const changed = area !== hovered;
    hovered = area;
    pointer = p;

    if (!pressed && event.type === "pointermove" && clock - lastTrail > 0.13) {
      lastTrail = clock;
      emit(p, "trail", 1);
    }

    if (area === "swing" && (pressed || changed)) {
      if (pressed) event.stopPropagation();
      swingBoost = Math.min(1.0, swingBoost + (pressed ? 0.78 : 0.25));
      emit({ x: SWING_PIVOT_X, y: 600 }, "petal", pressed ? 5 : 2);
      if (pressed) emit({ x: SWING_PIVOT_X + 20, y: 565 }, "heart", 3);
    } else if (area === "pond" && (pressed || clock - lastRipple > 0.16)) {
      if (pressed) event.stopPropagation();
      lastRipple = clock;
      addRipple(p.x, p.y, pressed ? 64 : 42, pressed ? 0.88 : 0.6);
      if (pressed) {
        // 轻点水面：仅离点击处较近的锦鲤温柔摆尾滑开一小段，绝不惊慌乱窜
        for (const koi of kois) {
          const dx = koi.x - p.x;
          const dy = koi.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 130 && dist > 1) {
            const away = Math.atan2(dy, dx);
            const diff = wrapAngle(away - koi.heading);
            koi.heading = wrapAngle(koi.heading + diff * 0.42);
            koi.fleeBoost = Math.max(koi.fleeBoost, 0.52 * (1 - dist / 130) + 0.2);
          }
        }
        emit(p, "drop", 5);
      }
    } else if (area === "tree" && (pressed || clock - lastTreeShake > 0.18)) {
      if (pressed) event.stopPropagation();
      lastTreeShake = clock;
      emit(p, "petal", pressed ? 6 : 2);
    } else if (area === "monument" && pressed) {
      event.stopPropagation();
      emit({ x: MONUMENT_CX, y: 450 }, "star", 5);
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
    if (now - last < (focused ? 14 : 40)) return;
    const elapsed = (now - last) / 1000;
    const dt = Math.min(elapsed, 0.05);
    last = now;
    clock = now / 1000;

    if (!focused) {
      leave();
      particles.length = 0;
    }

    const reduced = motion.matches;
    const strength = reduced ? 0.58 : 1;
    const t = clock * (reduced ? 0.8 : 1);

    // 丝滑昼夜变形插值
    const targetNight = night ? 1 : 0;
    nightBlend += (targetNight - nightBlend) * Math.min(1, dt * 4.2);

    // 1) 轻柔统一的浮空岛上下起伏 + 轻微左右漂移
    const floatPhase = t * 1.52 + 2.6;
    const lift = (1 - cos(floatPhase)) / 2;
    const drift = sin(floatPhase) * 1.3 * strength;
    canvas.style.translate =
      drift.toFixed(2) + "% " + (-5.4 * lift * strength).toFixed(2) + "%";

    // 更新秋千摆动物理、4 条锦鲤自然游动物理与池塘波纹
    const swingFreq = 2.05;
    swingPhase += swingFreq * dt;
    swingBoost *= Math.exp(-1.1 * dt);

    updateKoiAgents(kois, dt, hovered === "pond" ? pointer : null, strength);

    const swingAmp = (0.24 + swingBoost * 0.22) * strength;
    const swingAngle = sin(swingPhase) * swingAmp;
    const swingVel = cos(swingPhase) * swingAmp * swingFreq;

    autoRippleTimer -= dt;
    if (autoRippleTimer <= 0) {
      autoRippleTimer = 0.65 + Math.random() * 0.85;
      const ang = Math.random() * TAU;
      const rad = Math.random() * 0.72;
      addRipple(POND_CX + cos(ang) * POND_RX * rad, POND_CY + sin(ang) * POND_RY * rad, 36 + Math.random() * 24, 0.58);
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += 34 * dt;
      if (rp.r >= rp.maxR) ripples.splice(i, 1);
    }

    c.clearRect(-PAD_X, -PAD_TOP, TOTAL_W, TOTAL_H + 2);

    // 2) 岛底柔和浮空星尘（克制清爽 12 颗）
    for (let i = 0; i < 12; i++) {
      const p = (t * 0.5 + random(i + 24)) % 1;
      const x = 165 + random(i + 58) * 920 + 18 * sin(i + t * 2);
      const y = 1168 - p * 235 - Math.abs(x - 627) * 0.3 + lift * 38;
      c.globalAlpha = sin(p * Math.PI) * 0.82;
      glow(c, x, y, 28, nightBlend > 0.5 ? "#d8c4ff" : "#ffe18c", 0.72);
      fleck(c, x, y, 7.5 + 3.5 * sin(t * 3.2 + i), "#fffdf0");
    }
    c.globalAlpha = 1;

    // 3) 岩底 3 颗独立缓浮小浮石
    drawFloatingStones(c, t, strength, nightBlend > 0.5);

    // 4) 桃花池塘浮空岛底图（Mipmap 锐利层） + 垂摆绿藤
    c.drawImage(pickMipCanvas(baseMips, currentBasePx), 0, 0, SIZE, SIZE);
    drawSwayVines(c, vineSprites, t, strength);

    // 5) 左侧青石花坛上的昼夜变形地标（白天暖阳桃花花环 <-> 星夜鎏金大弯月）
    drawDayNightMonument(c, sunImg, moonImg, nightBlend, t, strength);

    // 6) 翡翠碧水荷花池：自然巡游小锦鲤 + 扩散水波纹 + 月光倒影
    drawPondLife(c, t, kois, ripples, nightBlend);

    // 7) 池塘边 2 盏暖光小木灯笼 + 4 朵睡莲呼吸微光
    for (const [i, [lx, ly]] of LANTERNS.entries()) {
      const pulse = 0.5 + 0.5 * sin(t * 3.8 + i * 2.1);
      glow(c, lx, ly, 44 + nightBlend * 34 + pulse * 14, "#ffb83c", (0.2 + nightBlend * 0.42) + pulse * 0.24);
      glow(c, lx, ly, 20 + nightBlend * 12, "#fffad2", (0.45 + nightBlend * 0.42) * (0.75 + 0.25 * pulse));
    }
    if (nightBlend > 0.08) {
      for (const [i, [fx, fy]] of LOTUS_FLOWERS.entries()) {
        const lp = 0.5 + 0.5 * sin(t * 2.4 + i * 1.5);
        glow(c, fx, fy, 36 + lp * 12, "#ffc2de", (0.24 + lp * 0.22) * nightBlend);
      }
    }

    // 8) 核心恋爱场景：桃花树下，男生（小芦）在后方轻推坐在秋千上的女生（小冉）！
    drawCoupleSwingScene(c, t, swingAngle, swingVel, nightBlend);

    // 9) 桃花树冠持续飘落的立体翻卷桃花瓣（落入池塘水面时激起晶莹水波纹！）
    for (const pt of fallingPetals) {
      pt.x += (pt.vx + sin(t * 2.4 + pt.phase) * 24) * dt * strength;
      pt.y += pt.vy * dt * strength;
      pt.rot += pt.rotSpd * dt * strength;

      // 判断是否轻落到池塘水面
      const inPond = ((pt.x - POND_CX) / (POND_RX * 0.92)) ** 2 + ((pt.y - POND_CY) / (POND_RY * 0.92)) ** 2 <= 1;
      if (inPond && pt.y > POND_CY - 12 && Math.random() < 0.08) {
        addRipple(pt.x, pt.y, 34, 0.72);
        Object.assign(pt, spawnPetal(false));
        continue;
      }
      if (pt.y > 920 || pt.x < 160) {
        Object.assign(pt, spawnPetal(false));
        continue;
      }

      const fade = clamp((pt.y - 180) / 80) * clamp((920 - pt.y) / 110);
      c.save();
      c.globalAlpha = 0.88 * fade;
      c.translate(pt.x, pt.y);
      c.rotate(pt.rot);
      const flip = 0.32 + 0.68 * Math.abs(sin(t * 3.8 + pt.phase));
      c.fillStyle = pt.color;
      c.beginPath();
      c.ellipse(0, 0, pt.size, pt.size * 0.56 * flip, 0, 0, TAU);
      c.fill();
      c.restore();
    }

    // 10) 3 只在桃花与池畔翩翩起舞的发光小蝴蝶（白天柔粉白，夜晚星河蓝紫发光！）
    for (let b = 0; b < 3; b++) {
      const bx = 540 + b * 145 + sin(t * (1.25 + b * 0.25) + b * 2.2) * 85;
      const by = 480 + b * 75 + cos(t * (1.6 + b * 0.2) + b * 1.4) * 52;
      const flap = 0.32 + 0.68 * Math.abs(sin(t * 14 + b * 2));
      const wingCol = nightBlend > 0.5
        ? b % 2 === 0 ? "#a8d8ff" : "#e2baff"
        : b % 2 === 0 ? "#ffd0e4" : "#fff5cf";

      c.save();
      c.translate(bx, by);
      c.rotate(sin(t * 2 + b) * 0.25);
      if (nightBlend > 0.2) {
        glow(c, 0, 0, 22, wingCol, 0.55 * nightBlend);
      }
      c.fillStyle = wingCol;
      c.globalAlpha = 0.92;
      c.beginPath();
      c.ellipse(-6 * flap, -3, 8 * flap, 5, -0.35, 0, TAU);
      c.ellipse(6 * flap, -3, 8 * flap, 5, 0.35, 0, TAU);
      c.ellipse(-4.5 * flap, 3, 5 * flap, 3.4, 0.3, 0, TAU);
      c.ellipse(4.5 * flap, 3, 5 * flap, 3.4, -0.3, 0, TAU);
      c.fill();
      c.restore();
    }

    // 11) 克制清爽的交互微粒（左右边界提前停驻淡出，绝不裁切）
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
        const padding = p.radius * 2.4 + 2;
        const safeX = Math.max(-PAD_X + padding, Math.min(SIZE + PAD_X - padding, p.x));
        if (p.x !== safeX) {
          p.x = safeX;
          p.vx = 0;
          p.life = Math.min(p.life, 0.25);
        }
      }
      p.y += p.vy * dt;
      p.vy += (p.kind === "drop" ? 680 : p.kind === "trail" ? 45 : 220) * dt;
      p.vx *= Math.exp(-dt * 0.9);

      c.save();
      c.globalAlpha = clamp(p.life * 2.8) * 0.9;
      c.translate(p.x, p.y);
      c.rotate(p.life * (p.kind === "heart" ? 0.42 : 4.2));
      if (p.kind === "petal" || p.kind === "drop") {
        c.fillStyle = p.color;
        c.beginPath();
        c.ellipse(0, 0, p.radius, p.radius * (p.kind === "drop" ? 0.72 : 0.45), 0, 0, TAU);
        c.fill();
      } else {
        glow(c, 0, 0, p.radius * 2.1, "#fff7cf", 0.65);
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

export function MoonIsland({
  image,
  daySunImage = "/images/hub/moon-day-sunring.webp",
  nightMoonImage = "/images/hub/moon-night-crescent.webp",
  name,
  isFocused,
  isNight,
  visualScale = 1,
}: Props) {
  const art = useRef<HTMLImageElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const state = useRef({ focused: isFocused, night: isNight, visualScale });

  useEffect(() => {
    state.current = { focused: isFocused, night: isNight, visualScale };
  }, [isFocused, isNight, visualScale]);

  useEffect(() => {
    const img = art.current;
    const canvas = surface.current;
    if (!img || !canvas) return;

    const sImg = new Image();
    sImg.decoding = "async";
    sImg.src = daySunImage;

    const mImg = new Image();
    mImg.decoding = "async";
    mImg.src = nightMoonImage;

    let dispose: (() => void) | undefined;
    const start = () => {
      if (!dispose) dispose = animateMoonIsland(canvas, img, sImg, mImg, state);
    };

    if (img.complete && img.naturalWidth) start();
    else img.addEventListener("load", start);

    return () => {
      img.removeEventListener("load", start);
      dispose?.();
    };
  }, [image, daySunImage, nightMoonImage]);

  return (
    <>
      <img ref={art} src={image} alt={name} className="island-base-img" draggable={false} />
      <canvas
        ref={surface}
        aria-hidden="true"
        className="moon-scene"
        style={{
          position: "absolute",
          zIndex: 1,
          left: (-PAD_X / SIZE) * 100 + "%",
          width: (TOTAL_W / SIZE) * 100 + "%",
          top: (-PAD_TOP / SIZE) * 100 + "%",
          height: (TOTAL_H / SIZE) * 100 + "%",
        }}
      />
    </>
  );
}
