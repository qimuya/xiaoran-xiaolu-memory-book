import { useEffect, useRef } from "react";

interface SweetGardenCanvasProps {
  isNight: boolean;
  /** 小橘猫是否在村落里自由奔跑撒欢（false = 在木箱上原画态睡觉呼吸） */
  catRunning: boolean;
  /** 外部递增此信号时，在樱花拱门处绽放一阵樱花雨 */
  blossomBurstKey: number;
  /** 外部递增此信号时，在胖橘猫旁冒出一串爱心星尘 */
  catBurstKey: number;
  /** 当前悬停的建筑 ID，用于增强该建筑微光 */
  hoveredId: string | null;
  /** 是否暂停后台动画（进入全屏子馆时轻度暂停省性能） */
  paused?: boolean;
}

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  flipPhase: number;
  flipSpeed: number;
  swayPhase: number;
  swayAmp: number;
  spriteIdx: number;
  alpha: number;
  depth: number;
  burst?: boolean;
}

interface Bubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
  alpha: number;
}

interface RisingSmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  rot: number;
  scale0: number;
}

interface Firefly {
  bx: number;
  by: number;
  phase: number;
  speed: number;
  radius: number;
  size: number;
}

interface TrailDot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  kind: "spark" | "petal" | "heart";
  rot: number;
  hue: string;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  len: number;
}

interface SleepZzz {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  size: number;
}

interface SwayFlower {
  x: number;
  y: number;
  size: number;
  phase: number;
  speed: number;
  colorIdx: number;
}

const TAU = Math.PI * 2;
const sin = Math.sin;
const cos = Math.cos;

/** 与 GiftIsland.tsx 一致的确定性伪随机与平滑函数 */
function hashRand(i: number): number {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function smooth(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

/** 离屏预渲染缺口水彩樱花瓣 */
function createPetalSprites(): HTMLCanvasElement[] {
  const palettes = [
    ["#fff2f6", "#ffc2d8", "#f38bb1"],
    ["#fff6f9", "#ffd0e0", "#f69fc0"],
    ["#fff0f4", "#ffb5cf", "#eb7ea7"],
    ["#fff8fb", "#ffe0eb", "#f9b8d0"],
  ];
  return palettes.map(([c0, c1, c2]) => {
    const c = document.createElement("canvas");
    c.width = 48;
    c.height = 48;
    const ctx = c.getContext("2d")!;
    ctx.translate(24, 24);
    const grad = ctx.createRadialGradient(-2, -6, 2, 0, 2, 20);
    grad.addColorStop(0, c0);
    grad.addColorStop(0.62, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.bezierCurveTo(-14, 10, -17, -6, -6, -15);
    ctx.quadraticCurveTo(-2, -17, 0, -11);
    ctx.quadraticCurveTo(2, -17, 6, -15);
    ctx.bezierCurveTo(17, -6, 14, 10, 0, 16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 1;
    ctx.stroke();
    return c;
  });
}

/** 离屏预渲染可随微风摇曳的精致五瓣水彩小花 */
function createFlowerSprites(): HTMLCanvasElement[] {
  const palettes = [
    { outer: "#ff9fc0", inner: "#ffe4ee", core: "#ffd56b" },
    { outer: "#ff88a8", inner: "#ffd6e3", core: "#ffe28a" },
    { outer: "#ffb8c8", inner: "#fff2f6", core: "#f8c864" },
  ];
  return palettes.map(({ outer, inner, core }) => {
    const c = document.createElement("canvas");
    c.width = 56;
    c.height = 56;
    const ctx = c.getContext("2d")!;
    ctx.translate(28, 28);
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate((i * TAU) / 5);
      const grad = ctx.createRadialGradient(0, -8, 2, 0, -11, 13);
      grad.addColorStop(0, inner);
      grad.addColorStop(1, outer);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, -11, 7.5, 11, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, TAU);
    ctx.fill();
    return c;
  });
}

/** 离屏预渲染物理折射七彩泡泡 */
function createBubbleSprite(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext("2d")!;
  const cx = 48;
  const cy = 48;
  const r = 40;
  const base = ctx.createRadialGradient(cx - 10, cy - 10, 4, cx, cy, r);
  base.addColorStop(0, "rgba(255,255,255,0.08)");
  base.addColorStop(0.72, "rgba(210,235,255,0.14)");
  base.addColorStop(0.88, "rgba(255,186,232,0.34)");
  base.addColorStop(0.96, "rgba(170,235,255,0.55)");
  base.addColorStop(1, "rgba(255,255,255,0.72)");
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();
  const rim = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  rim.addColorStop(0, "rgba(255,220,245,0.85)");
  rim.addColorStop(0.35, "rgba(180,245,255,0.65)");
  rim.addColorStop(0.7, "rgba(255,240,185,0.62)");
  rim.addColorStop(1, "rgba(215,195,255,0.8)");
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.ellipse(cx - 14, cy - 15, 10, 5.5, -0.65, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.arc(cx + 15, cy + 16, 4.2, 0, TAU);
  ctx.fill();
  return c;
}

/** 离屏预渲染暖金 / 柔粉 / 星蓝光晕 */
function createGlowSprite(r: number, g: number, b: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  grad.addColorStop(0, "rgba(255, 253, 240, 0.96)");
  grad.addColorStop(0.28, `rgba(${r}, ${g}, ${b}, 0.52)`);
  grad.addColorStop(0.68, `rgba(${r}, ${g}, ${b}, 0.12)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return c;
}

/** 建筑夜间极克制呼吸灯点（仅贴合真实路灯与灯罩，不遮盖室内内容） */
const NIGHT_LAMP_ANCHORS: Array<[number, number, number, number]> = [
  [0.264, 0.082, 0.028, 0.0], // 赏味榜亭皇冠星芒
  [0.581, 0.088, 0.018, 2.2], // 美食足迹风向标星点
  [0.184, 0.884, 0.018, 2.6], // 记忆小馆餐桌烛灯
  [0.425, 0.323, 0.022, 0.3], // 上层桥左灯
  [0.443, 0.320, 0.022, 1.7], // 上层桥右灯
  [0.399, 0.860, 0.026, 0.9], // 前景桥灯1
  [0.507, 0.948, 0.026, 2.1], // 前景桥灯2
  [0.644, 0.822, 0.026, 0.5], // 前景桥灯3
  [0.736, 0.896, 0.026, 1.4], // 前景桥灯4
  [0.637, 0.748, 0.022, 2.5], // 阶梯石灯左
  [0.763, 0.778, 0.022, 3.0], // 阶梯石灯右
];

/** 建筑悬停柔和暖光中心（无框线） */
const BUILDING_GLOW_CENTERS: Record<string, [number, number, number]> = {
  memory: [0.165, 0.68, 0.15],
  wishlist: [0.405, 0.67, 0.115],
  ranking: [0.265, 0.27, 0.135],
  footprint: [0.58, 0.28, 0.125],
  report: [0.80, 0.35, 0.14],
  gacha: [0.842, 0.72, 0.10],
};

/** 摇曳花朵锚点 */
const SWAY_FLOWER_ANCHORS: Array<[number, number, number, number]> = [
  [0.042, 0.885, 22, 0],
  [0.085, 0.935, 20, 1],
  [0.132, 0.960, 18, 2],
  [0.675, 0.618, 18, 0],
  [0.715, 0.578, 20, 1],
  [0.758, 0.612, 18, 2],
  [0.775, 0.675, 17, 0],
  [0.860, 0.938, 21, 1],
  [0.925, 0.945, 23, 0],
  [0.968, 0.905, 20, 2],
  [0.945, 0.535, 20, 1],
  [0.910, 0.492, 18, 0],
  [0.048, 0.545, 19, 1],
  [0.448, 0.902, 17, 2],
];

/** 上游小溪精准路径（源自 4K grid_falls.png 测量） */
const CREEK_PATHS: Array<Array<[number, number]>> = [
  [
    [0.440, 0.502],
    [0.465, 0.524],
    [0.493, 0.543],
    [0.506, 0.566],
    [0.503, 0.584],
  ],
  [
    [0.478, 0.525],
    [0.504, 0.542],
    [0.528, 0.562],
    [0.535, 0.586],
  ],
];

/**
 * 100% 复刻 GiftIsland.tsx 真实物理重力瀑布技法：
 * - 重力加速抛物线半透明水青渐变水幕（带正弦流动波动边缘）
 * - 蓝白交替弯曲加速泡沫流丝
 * - 可追踪流速的横向浪峰（crests）
 * - 底部翻涌白浪花、飞溅水珠与扩散水雾
 */
function drawGiftStyleWaterfall(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: {
    xTop: number;
    xBottom: number;
    yTop: number;
    yBottom: number;
    halfWidthTop: number;
    halfWidthBottom: number;
    streamsCount: number;
    crestCount: number;
    time: number;
    seedOffset: number;
    night: boolean;
    mistGlow: HTMLCanvasElement;
  },
) {
  const {
    xTop,
    xBottom,
    yTop,
    yBottom,
    halfWidthTop,
    halfWidthBottom,
    streamsCount,
    crestCount,
    time,
    seedOffset,
    night,
    mistGlow,
  } = opts;

  const t = time + seedOffset * 0.73;
  const x0 = xTop * w;
  const x1 = xBottom * w;
  const y0 = yTop * h;
  const y1 = yBottom * h;
  const dy = y1 - y0;
  const hw0 = halfWidthTop * w;
  const hw1 = halfWidthBottom * w;

  const center = (p: number) =>
    x0 + (x1 - x0) * p + sin(9.5 * p - t * 5.6 + seedOffset) * (hw0 * 0.12) * p;
  // 重力加速垂直位置曲线：上部平缓越过崖口，中下部自然加速垂落
  const posY = (p: number) => y0 + dy * (0.42 * p + 0.58 * p * p);
  const halfW = (p: number, edge: number) =>
    hw0 + (hw1 - hw0) * p * p + sin(p * 18 - t * 8.5 + edge + seedOffset) * (hw0 * 0.08);

  ctx.save();
  ctx.lineCap = "round";

  // 1. 丝滑半透明青蓝水幕（贴合原画水彩质感，绝不生硬）
  const veil = ctx.createLinearGradient(0, y0, 0, y1);
  if (night) {
    veil.addColorStop(0, "rgba(170, 232, 255, 0)");
    veil.addColorStop(0.14, "rgba(88, 178, 224, 0.42)");
    veil.addColorStop(0.55, "rgba(122, 206, 245, 0.52)");
    veil.addColorStop(0.84, "rgba(182, 236, 255, 0.45)");
    veil.addColorStop(1, "rgba(225, 248, 255, 0)");
  } else {
    veil.addColorStop(0, "rgba(180, 246, 255, 0)");
    veil.addColorStop(0.14, "rgba(84, 188, 226, 0.44)");
    veil.addColorStop(0.55, "rgba(116, 208, 246, 0.54)");
    veil.addColorStop(0.84, "rgba(176, 238, 255, 0.48)");
    veil.addColorStop(1, "rgba(232, 252, 255, 0)");
  }
  ctx.fillStyle = veil;
  ctx.beginPath();
  for (const edge of [-1, 1]) {
    for (let j = 0; j <= 18; j++) {
      const p = edge === 1 ? j / 18 : 1 - j / 18;
      const px = center(p) + edge * halfW(p, edge);
      const py = posY(p);
      if (edge === -1 && j === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  ctx.fill();

  // 2. 蓝白交替重力加速弯曲水流丝（复刻 GiftIsland.tsx L303-319）
  for (let i = 0; i < streamsCount; i++) {
    const k = i + seedOffset * 41;
    const p = (t * (0.82 + hashRand(k) * 0.55) + hashRand(k + 100)) % 1;
    const uLane = (hashRand(k + 12) - 0.5) * 1.75;
    const offset = uLane * (hw0 + (hw1 - hw0) * p * 0.72);
    const end = Math.min(1, p + (0.07 + 0.1 * hashRand(k + 8)) * smooth((1 - p) * 5.5));
    const mid = (p + end) * 0.5;
    ctx.globalAlpha = smooth(p * 8) * smooth((1 - p) * 4.2) * (night ? 0.68 : 0.82);
    ctx.strokeStyle = i % 4 ? "#ffffff" : "#3ba8d8";
    ctx.lineWidth = Math.max(1.2, (hw0 * 0.08) + hashRand(k + 3) * (hw0 * 0.14));
    ctx.beginPath();
    ctx.moveTo(center(p) + offset, posY(p));
    ctx.quadraticCurveTo(
      center(mid) + offset,
      posY(mid),
      center(end) + offset + sin(k + 7.5 * t) * (hw0 * 0.08),
      posY(end),
    );
    ctx.stroke();
  }

  // 3. 横向流动宽浪峰（让肉眼清晰感受到顺滑下落的流水韵律）
  for (let i = 0; i < crestCount; i++) {
    const k = i + seedOffset * 19;
    const p = (t * (0.72 + (i % 3) * 0.12) + i / crestCount) % 1;
    const cy = posY(p);
    const cx = center(p) + (hashRand(k + 5) - 0.5) * hw0 * 0.65;
    const rx = (hw0 * 0.34 + hw1 * 0.18 * p) * (0.75 + hashRand(k + 9) * 0.4);
    const ry = Math.max(1.6, dy * 0.016);
    ctx.globalAlpha = smooth(p * 6) * smooth((1 - p) * 4.5) * (night ? 0.42 : 0.58);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    ctx.fill();
  }

  // 4. 底部翻涌白浪花泡泡 + 柔和扩散水雾
  for (let i = 0; i < 10; i++) {
    const k = i + seedOffset * 31;
    const ph = (t * (1.25 + hashRand(k) * 0.7) + hashRand(k + 17)) % 1;
    const bx = x1 + (hashRand(k + 3) - 0.5) * hw1 * 2.1 + sin(ph * 4 + k) * hw1 * 0.25;
    const by = y1 - sin(ph * Math.PI) * (dy * 0.09) + (hashRand(k + 7) - 0.3) * (dy * 0.05);
    const br = (hw1 * 0.14 + hashRand(k + 11) * hw1 * 0.16) * sin(ph * Math.PI);
    ctx.globalAlpha = sin(ph * Math.PI) * (night ? 0.55 : 0.74);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(bx, by, Math.max(1, br), 0, TAU);
    ctx.fill();
  }

  const mistW = hw1 * 3.6;
  ctx.globalAlpha = (night ? 0.34 : 0.44) + 0.12 * sin(t * 2.2 + seedOffset);
  ctx.drawImage(mistGlow, x1 - mistW * 0.5, y1 - mistW * 0.34, mistW, mistW * 0.52);

  ctx.restore();
}

/** 小橘猫村落巡游路径点（沿着下层石板广场与记忆小馆餐桌欢快小跑） */
const CAT_ROUTE: Array<{ x: number; y: number; pauseSec?: number }> = [
  { x: 0.895, y: 0.848 },
  { x: 0.785, y: 0.822 },
  { x: 0.688, y: 0.775, pauseSec: 1.4 },
  { x: 0.585, y: 0.838 },
  { x: 0.435, y: 0.852, pauseSec: 1.2 },
  { x: 0.275, y: 0.892, pauseSec: 2.0 },
  { x: 0.425, y: 0.868 },
  { x: 0.618, y: 0.848 },
  { x: 0.795, y: 0.865, pauseSec: 1.1 },
];

/**
 * 100% 原画胖橘猫拆骨奔跑绘制：
 * 直接使用从 4K 原画抠出的 `cat-body.webp`（暖橘虎斑身躯）+ `cat-head.webp`（原画弯弯笑脸大圆头），
 * 搭配完全一致的暖橘色/奶白色/深棕手绘描边四只小短爪与摇摆虎斑大尾巴！
 */
function drawOriginalRiggedRunningCat(
  ctx: CanvasRenderingContext2D,
  headImg: HTMLImageElement,
  bodyImg: HTMLImageElement,
  x: number,
  y: number,
  scale: number,
  facingRight: boolean,
  stridePhase: number,
  isPaused: boolean,
  t: number,
  night: boolean,
) {
  ctx.save();
  ctx.translate(x, y);

  // 地面柔影
  ctx.fillStyle = night ? "rgba(28, 22, 52, 0.34)" : "rgba(96, 62, 52, 0.24)";
  ctx.beginPath();
  ctx.ellipse(0, 18 * scale, 28 * scale, 7.5 * scale, 0, 0, TAU);
  ctx.fill();

  const bounce = isPaused ? sin(t * 3.8) * 1.6 * scale : Math.abs(sin(stridePhase)) * -8.0 * scale;
  ctx.translate(0, bounce);

  // 原画猫头和身子默认朝左，向右奔跑时水平镜像，100% 保持原画比例与笔触！
  if (facingRight) {
    ctx.scale(-1, 1);
  }
  ctx.scale(scale, scale);

  // 1. 同款原画色与深棕描边的虎斑摇摆尾巴（位于右侧屁股后方）
  const tailWag = sin(t * (isPaused ? 4.2 : 11.0)) * 0.32;
  ctx.save();
  ctx.translate(22, -4);
  ctx.rotate(0.45 + tailWag);
  // 深棕手绘描边底
  ctx.strokeStyle = "#523020";
  ctx.lineWidth = 10.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(16, -12, 10, -26);
  ctx.stroke();
  // 暖橘内填
  ctx.strokeStyle = "#f4a149";
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(16, -12, 10, -26);
  ctx.stroke();
  // 虎斑小条纹
  ctx.strokeStyle = "#d46e24";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(6, -6);
  ctx.lineTo(10, -9);
  ctx.moveTo(10, -14);
  ctx.lineTo(14, -17);
  ctx.stroke();
  ctx.restore();

  // 2. 四只原画同款奶白小短爪（带深棕手绘描边，交替迈步）
  const swing = isPaused ? 0 : sin(stridePhase) * 10.5;
  const drawPaw = (px: number, offset: number, back: boolean) => {
    ctx.save();
    ctx.translate(px + offset * 0.65, 11 - Math.max(0, offset * 0.28));
    ctx.rotate(offset * 0.045);
    // 橘色小腿
    ctx.fillStyle = back ? "#df8838" : "#f5a54e";
    ctx.strokeStyle = "#523020";
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.ellipse(0, -1, 5.2, 7.6, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // 原画同款圆滚滚奶白小肉垫爪尖
    ctx.fillStyle = "#fff7eb";
    ctx.beginPath();
    ctx.ellipse(-1, 5.2, 5.0, 3.3, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  // 后侧两只爪
  drawPaw(-12, -swing, true);
  drawPaw(14, swing, true);

  // 3. 原画 4K 虎斑胖橘身躯贴图（100% 原画水彩纹理！）
  ctx.save();
  ctx.rotate(isPaused ? 0 : sin(stridePhase) * 0.055);
  ctx.drawImage(bodyImg, -22, -22, 54, 42);
  ctx.restore();

  // 前侧两只爪
  drawPaw(-15, swing, false);
  drawPaw(11, -swing, false);

  // 4. 原画 4K 胖橘笑脸大圆头（停歇时还会可爱歪头，奔跑时轻微点头！）
  ctx.save();
  ctx.translate(-18, -6);
  ctx.rotate(isPaused ? sin(t * 2.5) * 0.13 : sin(stridePhase) * 0.06);
  ctx.drawImage(headImg, -24, -24, 44, 44);
  ctx.restore();

  ctx.restore();
}

export function SweetGardenCanvas({
  isNight,
  catRunning,
  blossomBurstKey,
  catBurstKey,
  hoveredId,
  paused = false,
}: SweetGardenCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    isNight,
    catRunning,
    hoveredId,
    paused,
    mouseX: -1000,
    mouseY: -1000,
    lastTrailAt: 0,
  });

  stateRef.current.isNight = isNight;
  stateRef.current.catRunning = catRunning;
  stateRef.current.hoveredId = hoveredId;
  stateRef.current.paused = paused;

  const burstCallbacksRef = useRef<{
    triggerBlossom?: () => void;
    triggerCat?: () => void;
  }>({});

  useEffect(() => {
    if (blossomBurstKey > 0) {
      burstCallbacksRef.current.triggerBlossom?.();
    }
  }, [blossomBurstKey]);

  useEffect(() => {
    if (catBurstKey > 0) {
      burstCallbacksRef.current.triggerCat?.();
    }
  }, [catBurstKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    // 加载 4K 原画拆层透明精灵（心形烟、睡猫、原画猫头、原画猫身）
    const loadSprite = (src: string) => {
      const img = new Image();
      img.decoding = "async";
      img.src = src;
      return img;
    };
    const smokeImg = loadSprite("/images/food/chimney-heart-smoke.webp?v=4k4");
    const catSleepImg = loadSprite("/images/food/cat-sleep.webp?v=4k4");
    const catHeadImg = loadSprite("/images/food/cat-head.webp?v=4k4");
    const catBodyImg = loadSprite("/images/food/cat-body.webp?v=4k4");

    const petalSprites = createPetalSprites();
    const flowerSprites = createFlowerSprites();
    const bubbleSprite = createBubbleSprite();
    const warmGlow = createGlowSprite(255, 198, 92);
    const pinkGlow = createGlowSprite(255, 168, 210);
    const starGlow = createGlowSprite(195, 228, 255);

    let width = 1280;
    let height = 720;
    let dpr = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(320, rect.width);
      height = Math.max(180, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 1.35);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    // 1. 多层次 3D 翻转水彩樱花瓣
    const petals: Petal[] = Array.from({ length: 34 }, (_, i) => {
      const depth = 0.55 + Math.random() * 0.95;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (-0.28 - Math.random() * 0.48) * depth,
        vy: (0.38 + Math.random() * 0.56) * depth,
        size: (9 + Math.random() * 12) * depth,
        rot: Math.random() * TAU,
        vrot: (Math.random() - 0.5) * 0.036,
        flipPhase: Math.random() * TAU,
        flipSpeed: 1.5 + Math.random() * 2.2,
        swayPhase: i * 0.7,
        swayAmp: 0.45 + Math.random() * 0.65,
        spriteIdx: i % petalSprites.length,
        alpha: 0.62 + Math.random() * 0.34,
        depth,
      };
    });

    // 2. 摇曳花朵实例
    const swayFlowers: SwayFlower[] = SWAY_FLOWER_ANCHORS.map(([x, y, size, colorIdx], idx) => ({
      x,
      y,
      size,
      phase: idx * 1.13,
      speed: 1.35 + (idx % 4) * 0.25,
      colorIdx,
    }));

    // 3. 白昼七彩泡泡
    const bubbles: Bubble[] = Array.from({ length: 10 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -0.2 - Math.random() * 0.26,
      r: 10 + Math.random() * 16,
      phase: i * 1.1,
      alpha: 0.48 + Math.random() * 0.3,
    }));

    // 4. 从原画心形烟顶部袅袅飘出的同款粉色小爱心烟团
    const risingPuffs: RisingSmokePuff[] = [];
    let nextPuffAt = performance.now() + 900;

    // 5. 星辰萤火虫
    const fireflies: Firefly[] = Array.from({ length: 22 }, (_, i) => ({
      bx: 0.06 + Math.random() * 0.88,
      by: 0.36 + Math.random() * 0.56,
      phase: i * 0.9 + Math.random() * 3,
      speed: 0.6 + Math.random() * 0.7,
      radius: 0.015 + Math.random() * 0.025,
      size: 12 + Math.random() * 12,
    }));

    // 6. 睡觉态 Zzz & 奔跑态胖橘猫状态机
    const sleepZzzs: SleepZzz[] = [];
    let nextZzzAt = performance.now() + 600;
    const catState = {
      x: CAT_ROUTE[0].x,
      y: CAT_ROUTE[0].y,
      waypointIdx: 1,
      pauseLeft: 0,
      facingRight: false,
      stridePhase: 0,
      lastPawAt: 0,
    };

    const trails: TrailDot[] = [];
    const stars: ShootingStar[] = [];
    let nextStarAt = performance.now() + 2600;

    burstCallbacksRef.current.triggerBlossom = () => {
      const originX = width * 0.715;
      const originY = height * 0.62;
      for (let i = 0; i < 34; i++) {
        const ang = -Math.PI * 0.95 + Math.random() * Math.PI * 0.95;
        const speed = 1.5 + Math.random() * 3.4;
        petals.push({
          x: originX + (Math.random() - 0.5) * width * 0.09,
          y: originY + (Math.random() - 0.5) * height * 0.08,
          vx: cos(ang) * speed * 0.85,
          vy: sin(ang) * speed * 0.58 - 0.45,
          size: 12 + Math.random() * 13,
          rot: Math.random() * TAU,
          vrot: (Math.random() - 0.5) * 0.09,
          flipPhase: Math.random() * 6,
          flipSpeed: 2.5 + Math.random() * 2.5,
          swayPhase: Math.random() * 6,
          swayAmp: 0.65 + Math.random() * 0.55,
          spriteIdx: i % petalSprites.length,
          alpha: 0.96,
          depth: 1.1,
          burst: true,
        });
      }
    };

    burstCallbacksRef.current.triggerCat = () => {
      const originX = width * (stateRef.current.catRunning ? catState.x : 0.914);
      const originY = height * (stateRef.current.catRunning ? catState.y - 0.02 : 0.798);
      for (let i = 0; i < 16; i++) {
        const ang = -Math.PI * 0.88 + Math.random() * Math.PI * 0.76;
        const spd = 0.8 + Math.random() * 2.0;
        trails.push({
          x: originX + (Math.random() - 0.5) * 28,
          y: originY + (Math.random() - 0.5) * 14,
          vx: cos(ang) * spd,
          vy: sin(ang) * spd - 0.9,
          size: 7 + Math.random() * 5,
          life: 0,
          maxLife: 1.35 + Math.random() * 0.6,
          kind: i % 2 === 0 ? "heart" : "spark",
          rot: (Math.random() - 0.5) * 0.4,
          hue: i % 2 === 0 ? "#ff7aa8" : "#ffe082",
        });
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (stateRef.current.paused) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      stateRef.current.mouseX = x;
      stateRef.current.mouseY = y;

      const now = performance.now();
      if (now - stateRef.current.lastTrailAt > 36 && trails.length < 75) {
        stateRef.current.lastTrailAt = now;
        const night = stateRef.current.isNight;
        trails.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 0.7,
          vy: -0.3 - Math.random() * 0.6,
          size: 4.5 + Math.random() * 5.5,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.45,
          kind: Math.random() < 0.42 ? "petal" : "spark",
          rot: Math.random() * TAU,
          hue: night ? "#ffe49e" : "#ffb5d3",
        });
      }
    };

    const handlePointerLeave = () => {
      stateRef.current.mouseX = -1000;
      stateRef.current.mouseY = -1000;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerleave", handlePointerLeave);

    let rafId = 0;
    let lastTime = performance.now();

    const drawMiniHeart = (x: number, y: number, s: number, color: string, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.45);
      ctx.bezierCurveTo(-s, -s * 0.2, -s * 0.9, -s, -s * 0.35, -s * 0.9);
      ctx.bezierCurveTo(-s * 0.1, -s * 0.85, 0, -s * 0.55, 0, -s * 0.45);
      ctx.bezierCurveTo(0, -s * 0.55, s * 0.1, -s * 0.85, s * 0.35, -s * 0.9);
      ctx.bezierCurveTo(s * 0.9, -s, s, -s * 0.2, 0, s * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (stateRef.current.paused) return;

      const t = now * 0.001;
      const night = stateRef.current.isNight;
      const running = stateRef.current.catRunning;
      const hovered = stateRef.current.hoveredId;
      const mx = stateRef.current.mouseX;
      const my = stateRef.current.mouseY;
      const scaleRef = width / 1440;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // (A) 礼物岛同款真实水流系统：上游溪流波纹 + 全部 3 处重力加速瀑布
      // 1. 上游蜿蜒小溪流动水波椭圆（复刻 GiftIsland.tsx L259-279）
      ctx.save();
      for (let sIdx = 0; sIdx < CREEK_PATHS.length; sIdx++) {
        const path = CREEK_PATHS[sIdx];
        for (let i = 0; i < 11; i++) {
          const p = (t * 0.65 + sIdx * 0.37 + i / 11) % 1;
          const segPos = p * (path.length - 1);
          const idx = Math.min(path.length - 2, Math.floor(segPos));
          const u = segPos - idx;
          const [ax, ay] = path[idx];
          const [bx, by] = path[idx + 1];
          const cx = (ax + (bx - ax) * u) * width + sin(i * 4.1) * 5 * scaleRef;
          const cy = (ay + (by - ay) * u) * height + cos(i * 3.3) * 3 * scaleRef;
          const ang = Math.atan2((by - ay) * height, (bx - ax) * width);
          ctx.globalAlpha = Math.sqrt(sin(Math.PI * p)) * (night ? 0.56 : 0.76);
          ctx.fillStyle = i % 3 ? "#ffffff" : "#56bde0";
          ctx.beginPath();
          ctx.ellipse(cx, cy, 9.5 * scaleRef, 2.7 * scaleRef, ang, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();

      // 2. 中央双股主瀑布（左股 + 右股，精准绕开中间石头，100% 复刻礼物岛抛物线水幕 + 泡沫流丝 + 浪花！）
      drawGiftStyleWaterfall(ctx, width, height, {
        xTop: 0.502,
        xBottom: 0.509,
        yTop: 0.582,
        yBottom: 0.688,
        halfWidthTop: 0.0095,
        halfWidthBottom: 0.0155,
        streamsCount: 24,
        crestCount: 7,
        time: t,
        seedOffset: 1.1,
        night,
        mistGlow: starGlow,
      });
      drawGiftStyleWaterfall(ctx, width, height, {
        xTop: 0.535,
        xBottom: 0.539,
        yTop: 0.585,
        yBottom: 0.686,
        halfWidthTop: 0.0085,
        halfWidthBottom: 0.0135,
        streamsCount: 20,
        crestCount: 6,
        time: t,
        seedOffset: 2.7,
        night,
        mistGlow: starGlow,
      });

      // 3. 左侧浮空岛瀑布 + 右侧远山瀑布
      drawGiftStyleWaterfall(ctx, width, height, {
        xTop: 0.074,
        xBottom: 0.075,
        yTop: 0.300,
        yBottom: 0.428,
        halfWidthTop: 0.0085,
        halfWidthBottom: 0.011,
        streamsCount: 18,
        crestCount: 5,
        time: t,
        seedOffset: 4.3,
        night,
        mistGlow: starGlow,
      });
      drawGiftStyleWaterfall(ctx, width, height, {
        xTop: 0.976,
        xBottom: 0.977,
        yTop: 0.294,
        yBottom: 0.390,
        halfWidthTop: 0.007,
        halfWidthBottom: 0.009,
        streamsCount: 14,
        crestCount: 4,
        time: t,
        seedOffset: 6.1,
        night,
        mistGlow: starGlow,
      });

      // (B) 原画粉色心形烟囱烟本身活起来（锚定烟囱口柔韧摇曳 + 呼吸舒展 + 飘升同款柔粉烟泡）
      if (smokeImg.complete && smokeImg.naturalWidth > 0) {
        const smW = width * (230 / 3840);
        const smH = height * (230 / 2160);
        // 锚点：烟囱口烟根 (412/3840, 952/2160)
        const anchorX = width * (412 / 3840);
        const anchorY = height * (952 / 2160);
        const localAx = smW * (172 / 230);
        const localAy = smH * (227 / 230);

        const swayShear = sin(t * 1.45) * 0.11 + sin(t * 2.7) * 0.035;
        const stretchY = 1.0 + sin(t * 1.9 + 0.6) * 0.055;
        const stretchX = 1.0 - sin(t * 1.9 + 0.6) * 0.03;

        ctx.save();
        ctx.globalAlpha = night ? 0.88 : 0.98;
        ctx.translate(anchorX, anchorY);
        ctx.transform(stretchX, 0, swayShear, stretchY, 0, 0);
        ctx.drawImage(smokeImg, -localAx, -localAy, smW, smH);
        ctx.restore();

        // 每隔片刻从心形烟顶端袅袅飘出一缕淡粉原画同款爱心烟团升向天空
        if (now >= nextPuffAt) {
          nextPuffAt = now + 1850 + Math.random() * 800;
          risingPuffs.push({
            x: width * 0.088,
            y: height * 0.362,
            vx: -14 - Math.random() * 10,
            vy: -22 - Math.random() * 10,
            age: 0,
            maxAge: 3.4,
            rot: (Math.random() - 0.5) * 0.25,
            scale0: 0.42 + Math.random() * 0.14,
          });
        }
        for (let i = risingPuffs.length - 1; i >= 0; i--) {
          const pf = risingPuffs[i];
          pf.age += dt;
          if (pf.age >= pf.maxAge) {
            risingPuffs.splice(i, 1);
            continue;
          }
          const p = pf.age / pf.maxAge;
          pf.x += (pf.vx + sin(t * 1.5 + i) * 8) * dt;
          pf.y += pf.vy * dt;
          const sc = pf.scale0 * (1 + p * 0.65);
          const al = (p < 0.22 ? p / 0.22 : 1 - (p - 0.22) / 0.78) * (night ? 0.34 : 0.46);
          ctx.save();
          ctx.globalAlpha = Math.max(0, al);
          ctx.translate(pf.x, pf.y);
          ctx.rotate(pf.rot + sin(t + i) * 0.14);
          ctx.drawImage(smokeImg, (-smW * sc) * 0.5, (-smH * sc) * 0.5, smW * sc, smH * sc);
          ctx.restore();
        }
      }

      // (C) 建筑机关动态：赏味榜亭皇冠星芒 + 美食足迹风向标转动
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const crownPulse = (night ? 0.44 : 0.30) + 0.2 * sin(t * 2.5);
      const crownSize = width * (night ? 0.045 : 0.036);
      ctx.globalAlpha = crownPulse;
      ctx.drawImage(
        warmGlow,
        width * 0.264 - crownSize * 0.5,
        height * 0.082 - crownSize * 0.5,
        crownSize,
        crownSize,
      );
      const vaneX = width * 0.581;
      const vaneY = height * 0.085;
      const vaneSpin = cos(t * 1.35);
      ctx.globalAlpha = 0.42 + 0.30 * Math.abs(vaneSpin);
      ctx.strokeStyle = "rgba(255, 246, 200, 0.88)";
      ctx.lineWidth = Math.max(1.4, width * 0.0013);
      ctx.beginPath();
      ctx.moveTo(vaneX - vaneSpin * width * 0.014, vaneY);
      ctx.lineTo(vaneX + vaneSpin * width * 0.014, vaneY);
      ctx.stroke();
      ctx.restore();

      // (D) 悬停建筑极轻柔暖光（无硬矩形边框，不遮室内内容）
      if (hovered && BUILDING_GLOW_CENTERS[hovered]) {
        const [bx, by, br] = BUILDING_GLOW_CENTERS[hovered];
        const pulse = 0.14 + 0.05 * sin(t * 3.4);
        const rad = br * width;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = pulse;
        ctx.drawImage(
          hovered === "gacha" ? pinkGlow : warmGlow,
          bx * width - rad * 0.5,
          by * height - rad * 0.5,
          rad,
          rad * 0.82,
        );
        ctx.restore();
      }

      // (E) 随微风轻柔摇曳的前景 & 花门花朵
      for (const fl of swayFlowers) {
        const fx = fl.x * width;
        const fy = fl.y * height;
        const dist = Math.hypot(fx - mx, fy - my);
        const mouseGust = dist < 130 ? ((130 - dist) / 130) * 0.36 * sin(t * 10 + fl.phase) : 0;
        const rot = sin(t * fl.speed + fl.phase) * 0.16 + mouseGust;
        const fsz = fl.size * scaleRef;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(rot);
        ctx.globalAlpha = night ? 0.82 : 0.92;
        ctx.drawImage(flowerSprites[fl.colorIdx], -fsz * 0.5, -fsz * 0.5, fsz, fsz);
        ctx.restore();
      }

      // (F) 100% 原画胖橘猫双态动画：木箱原画呼吸睡觉 ↔ 原画拆骨奔跑巡游！
      if (!running) {
        if (catSleepImg.complete && catSleepImg.naturalWidth > 0) {
          const cw = width * (276 / 3840);
          const ch = height * (152 / 2160);
          const cx = width * (3372 / 3840) + cw * 0.5;
          const cyBottom = height * (1814 / 2160);
          // 温柔自然的呼吸起伏（肚皮贴木箱稳稳不动，背脊轻柔起伏）
          const breath = sin(t * 2.15);
          const sx = 1.0 + breath * 0.018;
          const sy = 1.0 - breath * 0.032;
          ctx.save();
          ctx.translate(cx, cyBottom);
          ctx.scale(sx, sy);
          if (night) {
            ctx.filter = "brightness(0.92) saturate(0.96)";
          }
          ctx.drawImage(catSleepImg, -cw * 0.5, -ch, cw, ch);
          ctx.restore();
        }

        // 飘升可爱 z z z 睡眠气泡
        if (now >= nextZzzAt) {
          nextZzzAt = now + 1400;
          sleepZzzs.push({
            x: width * 0.905,
            y: height * 0.778,
            age: 0,
            maxAge: 2.8,
            size: 13 + Math.random() * 5,
          });
        }
        for (let i = sleepZzzs.length - 1; i >= 0; i--) {
          const z = sleepZzzs[i];
          z.age += dt;
          if (z.age >= z.maxAge) {
            sleepZzzs.splice(i, 1);
            continue;
          }
          const p = z.age / z.maxAge;
          const zx = z.x + sin(p * 4.5) * 8 * scaleRef + p * 18 * scaleRef;
          const zy = z.y - p * 44 * scaleRef;
          const al = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;
          ctx.save();
          ctx.globalAlpha = al * 0.88;
          ctx.font = `700 ${Math.round((z.size + p * 6) * scaleRef)}px "Georgia", serif`;
          ctx.fillStyle = night ? "#ffe9b5" : "#fffaf4";
          ctx.strokeStyle = night ? "rgba(62, 42, 92, 0.7)" : "rgba(148, 92, 74, 0.65)";
          ctx.lineWidth = 3 * scaleRef;
          ctx.strokeText("z", zx, zy);
          ctx.fillText("z", zx, zy);
          ctx.restore();
        }
      } else {
        // 原画胖橘猫已离开干净修补好的木箱，在石板广场欢快奔跑！
        const target = CAT_ROUTE[catState.waypointIdx];
        if (catState.pauseLeft > 0) {
          catState.pauseLeft -= dt;
        } else {
          const dx = target.x - catState.x;
          const dy = target.y - catState.y;
          const dist = Math.hypot(dx, dy);
          const speed = 0.086;
          if (dist < 0.01) {
            catState.pauseLeft = target.pauseSec ?? 0;
            catState.waypointIdx = (catState.waypointIdx + 1) % CAT_ROUTE.length;
          } else {
            catState.facingRight = dx >= 0;
            catState.x += (dx / dist) * speed * dt;
            catState.y += (dy / dist) * speed * dt;
            catState.stridePhase += dt * 13.5;

            if (now - catState.lastPawAt > 280 && trails.length < 75) {
              catState.lastPawAt = now;
              trails.push({
                x: catState.x * width,
                y: (catState.y + 0.012) * height,
                vx: (Math.random() - 0.5) * 0.3,
                vy: -0.25,
                size: 4.5,
                life: 0,
                maxLife: 0.9,
                kind: "heart",
                rot: 0,
                hue: "#ff9bb8",
              });
            }
          }
        }

        if (
          catHeadImg.complete &&
          catHeadImg.naturalWidth > 0 &&
          catBodyImg.complete &&
          catBodyImg.naturalWidth > 0
        ) {
          drawOriginalRiggedRunningCat(
            ctx,
            catHeadImg,
            catBodyImg,
            catState.x * width,
            catState.y * height,
            1.16 * scaleRef,
            catState.facingRight,
            catState.stridePhase,
            catState.pauseLeft > 0,
            t,
            night,
          );
        }
      }

      // (G) 星辰主题专属：克制灯火呼吸 + 萤火虫 + 浪漫许愿流星
      if (night) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (const [ax, ay, ar, phase] of NIGHT_LAMP_ANCHORS) {
          const pulse = 0.13 + 0.09 * sin(t * 2.1 + phase);
          const sz = ar * width;
          ctx.globalAlpha = pulse;
          ctx.drawImage(warmGlow, ax * width - sz * 0.5, ay * height - sz * 0.5, sz, sz);
        }
        // 上层桥灯串微光轻荡
        for (let i = 0; i < 11; i++) {
          const u = i / 10;
          const sway = sin(t * 1.4 + u * Math.PI) * 0.0022;
          const sx = (0.352 + u * 0.15) * width;
          const sy = (0.312 + sin(u * Math.PI) * 0.035 - u * 0.006 + sway) * height;
          const sz = width * (0.009 + 0.003 * sin(t * 2.6 + i * 0.9));
          ctx.globalAlpha = 0.22 + 0.18 * sin(t * 2.3 + i * 1.1);
          ctx.drawImage(warmGlow, sx - sz * 0.5, sy - sz * 0.5, sz, sz);
        }
        // 暖金萤火虫漫游
        for (const f of fireflies) {
          const fx = (f.bx + sin(t * f.speed + f.phase) * f.radius) * width;
          const fy = (f.by + cos(t * f.speed * 0.8 + f.phase) * f.radius * 0.65) * height;
          const blink = 0.18 + 0.46 * (0.5 + 0.5 * sin(t * 2.4 + f.phase * 1.7));
          const fsz = f.size * scaleRef;
          ctx.globalAlpha = blink;
          ctx.drawImage(warmGlow, fx - fsz * 0.5, fy - fsz * 0.5, fsz, fsz);
        }
        // 许愿流星
        if (now >= nextStarAt) {
          nextStarAt = now + 4000 + Math.random() * 4400;
          stars.push({
            x: width * (0.25 + Math.random() * 0.65),
            y: height * (0.03 + Math.random() * 0.14),
            vx: -250 - Math.random() * 140,
            vy: 90 + Math.random() * 60,
            life: 0,
            maxLife: 1.55 + Math.random() * 0.45,
            len: 100 + Math.random() * 55,
          });
        }
        for (let i = stars.length - 1; i >= 0; i--) {
          const st = stars[i];
          st.life += dt;
          if (st.life >= st.maxLife) {
            stars.splice(i, 1);
            continue;
          }
          st.x += st.vx * dt;
          st.y += st.vy * dt;
          const p = st.life / st.maxLife;
          const al = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;
          const norm = Math.hypot(st.vx, st.vy) || 1;
          const tx = st.x - (st.vx / norm) * st.len;
          const ty = st.y - (st.vy / norm) * st.len;
          const grad = ctx.createLinearGradient(st.x, st.y, tx, ty);
          grad.addColorStop(0, `rgba(255, 252, 238, ${al * 0.92})`);
          grad.addColorStop(0.4, `rgba(210, 232, 255, ${al * 0.45})`);
          grad.addColorStop(1, "rgba(210, 232, 255, 0)");
          ctx.globalAlpha = 1;
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2.0 * scaleRef;
          ctx.beginPath();
          ctx.moveTo(st.x, st.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        // (H) 晨曦白昼专属：可轻推的物理折射七彩泡泡
        for (const b of bubbles) {
          b.x += (b.vx + sin(t * 0.9 + b.phase) * 0.25) * (dt * 60);
          b.y += b.vy * (dt * 60);
          const dx = b.x - mx;
          const dy = b.y - my;
          const dist = Math.hypot(dx, dy);
          if (dist < 115 && dist > 1) {
            const push = ((115 - dist) / 115) * 1.45;
            b.x += (dx / dist) * push;
            b.y += (dy / dist) * push;
          }
          if (b.y < -b.r * 2) {
            b.y = height + b.r * 2;
            b.x = Math.random() * width;
          }
          if (b.x < -b.r * 2) b.x = width + b.r;
          if (b.x > width + b.r * 2) b.x = -b.r;
          const rad = b.r * scaleRef;
          ctx.save();
          ctx.globalAlpha = b.alpha;
          ctx.drawImage(bubbleSprite, b.x - rad, b.y - rad, rad * 2, rad * 2);
          ctx.restore();
        }
      }

      // (I) 全天候 3D 翻转飘落水彩樱花瓣
      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        p.swayPhase += dt * 1.85;
        p.flipPhase += dt * p.flipSpeed;
        p.x += (p.vx + sin(p.swayPhase) * p.swayAmp) * (dt * 60);
        p.y += p.vy * (dt * 60);
        const dx = p.x - mx;
        const dy = p.y - my;
        const dist = Math.hypot(dx, dy);
        if (dist < 100 && dist > 1) {
          const wind = ((100 - dist) / 100) * 1.25;
          p.x += (dx / dist) * wind;
          p.y += (dy / dist) * wind * 0.6;
        }
        if (p.burst) {
          p.vy += dt * 1.45;
          p.alpha -= dt * 0.24;
          if (p.alpha <= 0.02 || p.y > height + 32) {
            petals.splice(i, 1);
            continue;
          }
        } else if (p.y > height + 24 || p.x < -28) {
          p.x = Math.random() * width * 1.15;
          p.y = -20 - Math.random() * 40;
        }
        p.rot += p.vrot * (dt * 60);
        const sz = p.size * scaleRef;
        const flipScaleY = 0.45 + 0.55 * Math.abs(cos(p.flipPhase));
        ctx.save();
        ctx.globalAlpha = p.alpha * (night ? 0.8 : 0.94);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, flipScaleY);
        ctx.drawImage(petalSprites[p.spriteIdx], -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }

      // (J) 鼠标魔法拖尾 & 撸猫爱心爆发
      for (let i = trails.length - 1; i >= 0; i--) {
        const tr = trails[i];
        tr.life += dt;
        if (tr.life >= tr.maxLife) {
          trails.splice(i, 1);
          continue;
        }
        tr.x += tr.vx * (dt * 60);
        tr.y += tr.vy * (dt * 60);
        const ratio = 1 - tr.life / tr.maxLife;
        if (tr.kind === "heart") {
          drawMiniHeart(tr.x, tr.y, tr.size * (0.7 + (1 - ratio) * 0.5) * scaleRef, tr.hue, ratio * 0.92);
        } else if (tr.kind === "petal") {
          ctx.save();
          ctx.globalAlpha = ratio * 0.85;
          ctx.translate(tr.x, tr.y);
          ctx.rotate(tr.rot + tr.life * 2.5);
          const s = tr.size * 1.5 * scaleRef;
          ctx.drawImage(petalSprites[i % petalSprites.length], -s * 0.5, -s * 0.5, s, s);
          ctx.restore();
        } else {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = ratio * 0.85;
          const s = tr.size * 2.6 * scaleRef;
          ctx.drawImage(night ? warmGlow : pinkGlow, tr.x - s * 0.5, tr.y - s * 0.5, s, s);
          ctx.restore();
        }
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className="sg-fx-canvas" aria-hidden="true" />;
}
