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
  teapotImage?: string;
  name: string;
  isFocused: boolean;
  isNight: boolean;
  visualScale?: number;
};

// 对齐 1254 基准坐标系，顶部留 140px、左右留 64px 安全余量确保悬空茶壶与热气永不裁切
const SIZE = 1254;
const PAD_TOP = 140;
const PAD_X = 64;
const TOTAL_W = SIZE + PAD_X * 2;
const TOTAL_H = SIZE + PAD_TOP;
const TAU = Math.PI * 2;
const { sin, cos } = Math;
const clamp = (v: number, max = 1) => Math.min(max, Math.max(0, v));
const random = (n: number) => (((sin(n * 137.2) * 4397.31) % 1) + 1) % 1;

// 左前方玫瑰花茶杯水面中心与悬空茶壶基准坐标（精准测绘自 island-cake-garden.webp）
const CUP_CX = 394;
const CUP_CY = 668;
const TEAPOT_X = 228;
const TEAPOT_Y = 432;
const TEAPOT_SIZE = 286;

// 右前方二人露天小餐桌与青花瓷瘦肉丸碗坐标
const MEATBALL_BOWL_X = 844;
const MEATBALL_BOWL_Y = 622;
const TABLE_CENTER_X = 842;
const TABLE_CENTER_Y = 696;
const LAMP_X = 908;
const LAMP_Y = 462;

// 从原画提取圆木餐桌+青花瓷瘦肉丸碗前景层，盖在坐于右椅的小冉身前，形成真实立体围坐层次
const TABLE_FRONT_PATH =
  "M730 656 Q775 588 852 576 Q924 584 958 648 L964 736 Q860 778 730 734 Z";

// 左椅靠背细边框，轻轻衬托在坐于左椅的小芦背后
const LEFT_CHAIR_BACK_PATH =
  "M658 656 Q692 648 726 704 L718 796 L658 784 Z";

// 三层草莓马卡龙大蛋糕上的 17 颗暖黄小串灯珠
const CAKE_LIGHTS: Array<[number, number]> = [
  [540, 310],
  [585, 326],
  [635, 324],
  [685, 306],
  [496, 444],
  [546, 466],
  [602, 474],
  [658, 468],
  [712, 448],
  [760, 424],
  [454, 578],
  [508, 600],
  [568, 616],
  [632, 622],
  [696, 612],
  [756, 594],
  [810, 566],
];

// 岩底 3 颗独立缓浮的水彩风小浮石
const FLOATING_STONES = [
  { x: 204, y: 1020, rx: 22, ry: 16, phase: 0.4, speed: 2.0 },
  { x: 868, y: 1068, rx: 25, ry: 19, phase: 2.2, speed: 1.85 },
  { x: 1034, y: 984, rx: 16, ry: 13, phase: 4.1, speed: 2.3 },
];

// 原画岩底 4 缕垂挂绿藤（保留根部固定随风轻摆）
const VINES = [
  { x: 200, y: 882, width: 46, height: 138, path: "M200 882 H246 V1020 H200 Z" },
  { x: 274, y: 886, width: 214, height: 220, path: "M274 886 H488 V1106 H274 Z" },
  { x: 766, y: 924, width: 204, height: 202, path: "M766 924 H970 V1126 H766 Z" },
  { x: 994, y: 884, width: 60, height: 154, path: "M994 884 H1054 V1038 H994 Z" },
];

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

  // 拷贝前景圆桌与青花瓷瘦肉丸碗（覆盖在右椅小冉身前，形成立体围坐）
  const tableFront = createHiResCanvas(artSize, artSize);
  tableFront.save();
  tableFront.scale(artScale, artScale);
  tableFront.clip(new Path2D(TABLE_FRONT_PATH));
  tableFront.drawImage(base.canvas, 0, 0, SIZE, SIZE);
  tableFront.restore();

  // 拷贝左椅木质靠背外框（用于贴合左椅小芦的坐姿层次）
  const leftChairBack = createHiResCanvas(artSize, artSize);
  leftChairBack.save();
  leftChairBack.scale(artScale, artScale);
  leftChairBack.clip(new Path2D(LEFT_CHAIR_BACK_PATH));
  leftChairBack.drawImage(base.canvas, 0, 0, SIZE, SIZE);
  leftChairBack.restore();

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

  return {
    baseMips: buildMipChain(base.canvas),
    tableFrontMips: buildMipChain(tableFront.canvas),
    leftChairBackMips: buildMipChain(leftChairBack.canvas),
    vineSprites,
  };
}

function drawSwayVines(c: Context, sprites: HTMLCanvasElement[], t: number, strength: number) {
  for (const [i, vine] of VINES.entries()) {
    const sway = (0.11 * sin(t * 2.1 + i * 1.9) + 0.03 * sin(t * 3.6 + i)) * strength;
    c.save();
    c.transform(1, 0, sway, 1, vine.x, vine.y);
    c.drawImage(sprites[i], 0, 0, vine.width, vine.height);
    c.restore();
  }
}

/**
 * 甜品美食岛专属奇幻浮空物：
 * 3 颗独立旋转缓浮的马卡龙甜点（草莓粉、薄荷青、柠檬黄，带奶油夹心，取代普通棕色土石！）
 */
function drawFloatingStones(c: Context, t: number, strength: number, night: boolean) {
  const ink = "#6a4738";
  const macarons = [
    { shell: "#ff9bb8", cream: "#fff6ec", highlight: "#ffd4e2" },
    { shell: "#9ee5d0", cream: "#fffdf2", highlight: "#d8faef" },
    { shell: "#ffe086", cream: "#fff9e8", highlight: "#fff5cc" },
  ];
  c.save();
  for (const [i, st] of FLOATING_STONES.entries()) {
    const dy = sin(t * st.speed + st.phase) * 15 * strength;
    const dx = cos(t * (st.speed * 0.6) + st.phase) * 5 * strength;
    const rot = sin(t * 1.45 + st.phase) * 0.16 * strength;
    const rx = st.rx * 1.15;
    const ry = st.ry * 0.72;
    const m = macarons[i % macarons.length];

    c.save();
    c.translate(st.x + dx, st.y + dy);
    c.rotate(rot);

    if (night) glow(c, 0, 2, rx * 2.1, m.shell, 0.34);

    // 底部圆饼壳
    c.fillStyle = m.shell;
    c.strokeStyle = ink;
    c.lineWidth = 2.2;
    c.beginPath();
    c.ellipse(0, ry * 0.52, rx, ry * 0.66, 0, 0, TAU);
    c.fill();
    c.stroke();

    // 中间蓬松白奶油夹心
    c.fillStyle = m.cream;
    c.beginPath();
    c.roundRect(-rx * 0.96, -ry * 0.18, rx * 1.92, ry * 0.68, ry * 0.34);
    c.fill();
    c.stroke();

    // 顶部圆润马卡龙盖
    c.fillStyle = m.shell;
    c.beginPath();
    c.ellipse(0, -ry * 0.42, rx, ry * 0.72, 0, 0, TAU);
    c.fill();
    c.stroke();

    // 甜点糖壳柔光
    c.fillStyle = m.highlight;
    c.beginPath();
    c.ellipse(-rx * 0.28, -ry * 0.62, rx * 0.34, ry * 0.22, -0.15, 0, TAU);
    c.fill();
    c.restore();
  }
  c.restore();
}

/**
 * 甜品岛岩底上沿垂挂的粉色草莓流心奶油糖霜裙边 + 餐桌旁眼巴巴馋瘦肉丸的胖橘猫！
 */
function drawFrostingEdgeAndCat(
  c: Context,
  t: number,
  eatJoy: number,
  strength: number,
  night: boolean,
) {
  const ink = "#6a4738";
  c.save();

  // 1) 岩壁前沿点缀柔和滴落感草莓奶油糖霜流心（与三层大蛋糕上下呼应！）
  const drips: Array<[number, number, number, number]> = [
    [258, 864, 34, 46],
    [352, 898, 42, 62],
    [458, 922, 46, 54],
    [572, 938, 48, 72],
    [688, 932, 44, 58],
    [796, 912, 42, 66],
    [906, 878, 38, 50],
  ];
  c.fillStyle = night ? "#e694b4" : "#ffb5cf";
  c.strokeStyle = "rgba(128, 70, 88, 0.58)";
  c.lineWidth = 2.2;
  for (const [idx, [dx, dy, w, h]] of drips.entries()) {
    const stretch = sin(t * 1.6 + idx * 1.1) * 2.5 * strength;
    c.beginPath();
    c.moveTo(dx - w * 0.5, dy);
    c.quadraticCurveTo(dx - w * 0.35, dy + h * 0.55, dx - w * 0.16, dy + h + stretch);
    c.arc(dx, dy + h + stretch, w * 0.16, Math.PI, 0, true);
    c.quadraticCurveTo(dx + w * 0.35, dy + h * 0.55, dx + w * 0.5, dy);
    c.closePath();
    c.fill();
    c.stroke();

    // 糖霜反光小水滴高光
    c.fillStyle = "rgba(255, 252, 255, 0.65)";
    c.beginPath();
    c.ellipse(dx - w * 0.08, dy + h * 0.65, 3.2, 6.5, 0.15, 0, TAU);
    c.fill();
    c.fillStyle = night ? "#e694b4" : "#ffb5cf";
  }

  // 2) 瘦肉丸餐桌旁摇尾巴眼巴巴瞅着大碗的圆滚滚胖橘猫（坐标约 x=642, y=826）
  const catX = 642;
  const catY = 826;
  const tailWag = sin(t * (3.6 + eatJoy * 5.2)) * 0.45;
  const headBob = sin(t * 2.6) * 2.2 + eatJoy * 5 * sin(t * 12);

  c.save();
  c.translate(catX, catY);

  // 草地淡影
  c.fillStyle = "rgba(56, 74, 42, 0.24)";
  c.beginPath();
  c.ellipse(0, 8, 22, 6.5, 0, 0, TAU);
  c.fill();

  // 翘起摇摆的橘猫大尾巴
  c.save();
  c.translate(-15, -4);
  c.rotate(-0.65 + tailWag);
  c.strokeStyle = "#f29d4b";
  c.lineWidth = 8.5;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(-12, -16, -4, -28);
  c.stroke();
  c.strokeStyle = ink;
  c.lineWidth = 1.8;
  c.stroke();
  c.restore();

  // 胖橘猫团子身子（奶白肚皮）
  c.fillStyle = "#f7ad5c";
  c.strokeStyle = ink;
  c.lineWidth = 2.1;
  c.beginPath();
  c.ellipse(0, -10, 18, 16, 0, 0, TAU);
  c.fill();
  c.stroke();
  c.fillStyle = "#fff5e6";
  c.beginPath();
  c.ellipse(4, -6, 10, 11, 0, 0, TAU);
  c.fill();

  // 圆圆橘猫脑袋（仰头望向右边瘦肉丸！）
  c.save();
  c.translate(7, -28 + headBob * 0.4);
  c.rotate(-0.12 - eatJoy * 0.14);
  // 双尖耳
  c.fillStyle = "#f7ad5c";
  c.beginPath();
  c.moveTo(-10, -8);
  c.lineTo(-13, -21);
  c.lineTo(-2, -12);
  c.moveTo(2, -12);
  c.lineTo(11, -21);
  c.lineTo(12, -8);
  c.fill();
  c.stroke();

  // 脸蛋
  c.beginPath();
  c.arc(0, 0, 13.5, 0, TAU);
  c.fill();
  c.stroke();

  // 额头三道虎斑小纹
  c.strokeStyle = "#c97428";
  c.lineWidth = 1.7;
  c.beginPath();
  c.moveTo(-3, -12);
  c.lineTo(-2, -7);
  c.moveTo(1, -12.5);
  c.lineTo(1, -7);
  c.moveTo(5, -11.5);
  c.lineTo(4, -7);
  c.stroke();

  // 亮晶晶大眼 + 粉鼻 + 馋嘴小微笑
  c.fillStyle = "#3f261d";
  c.beginPath();
  c.arc(3.5, -1, 2.3, 0, TAU);
  c.arc(10.5, -1.5, 2.1, 0, TAU);
  c.fill();
  c.fillStyle = "#ffffff";
  c.beginPath();
  c.arc(4.2, -1.8, 0.9, 0, TAU);
  c.arc(11.1, -2.2, 0.8, 0, TAU);
  c.fill();

  c.fillStyle = "#ff8fa8";
  c.beginPath();
  c.arc(7.6, 2.4, 1.8, 0, TAU);
  c.fill();
  c.restore();

  // 点击餐桌吃瘦肉丸时，小橘猫开心冒出「喵~♡」小气泡
  if (eatJoy > 0.12) {
    const a = clamp(eatJoy * 1.4);
    c.save();
    c.globalAlpha = a;
    c.translate(10, -64 - (1 - a) * 10);
    c.fillStyle = "rgba(255, 253, 246, 0.94)";
    c.strokeStyle = "#f2a052";
    c.lineWidth = 2.2;
    c.beginPath();
    c.roundRect(-36, -15, 72, 28, 14);
    c.fill();
    c.stroke();
    c.fillStyle = "#c96820";
    c.font = 'bold 17px "PingFang SC", "Microsoft YaHei", sans-serif';
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("喵~ ♡", 0, 1);
    c.restore();
  }

  c.restore();
  c.restore();
}

/**
 * 左侧魔法悬空玫瑰茶壶 + 真实流动琥珀热茶弧线 + 茶杯涟漪与爱心热气
 */
function drawMagicTeapotAndStream(
  c: Context,
  teapotImg: HTMLImageElement | null,
  t: number,
  pourBoost: number,
  strength: number,
  night: boolean,
) {
  const bobY = sin(t * 2.15) * 14 * strength;
  const driftX = cos(t * 1.4) * 7 * strength;
  const tilt = (0.045 * sin(t * 1.9 + 0.4) + pourBoost * 0.14) * strength;
  const px = TEAPOT_X + driftX;
  const py = TEAPOT_Y + bobY;

  // 壶嘴精确落点（随茶壶微倾实时跟踪）
  const spoutLocalX = TEAPOT_SIZE * 0.43;
  const spoutLocalY = TEAPOT_SIZE * 0.12;
  const spoutX = px + spoutLocalX * cos(tilt) - spoutLocalY * sin(tilt);
  const spoutY = py + spoutLocalX * sin(tilt) + spoutLocalY * cos(tilt);

  // 1) 晶莹流动的琥珀色热茶抛物线弧流（从壶嘴优雅落入茶杯中心）
  const midX = (spoutX + CUP_CX) * 0.5 + 16 + sin(t * 4.5) * 2.5;
  const midY = (spoutY + CUP_CY) * 0.5 - 24;
  const streamW = 9.5 + pourBoost * 4.5 + sin(t * 7.2) * 1.2;

  c.save();
  c.lineCap = "round";

  // 柔和外光晕
  const outerGrad = c.createLinearGradient(spoutX, spoutY, CUP_CX, CUP_CY);
  outerGrad.addColorStop(0, "rgba(255, 224, 138, 0.48)");
  outerGrad.addColorStop(0.5, "rgba(244, 174, 74, 0.56)");
  outerGrad.addColorStop(1, "rgba(232, 146, 52, 0.44)");
  c.strokeStyle = outerGrad;
  c.lineWidth = streamW + 6;
  c.beginPath();
  c.moveTo(spoutX, spoutY);
  c.quadraticCurveTo(midX, midY, CUP_CX, CUP_CY);
  c.stroke();

  // 琥珀茶水主柱
  const teaGrad = c.createLinearGradient(spoutX, spoutY, CUP_CX, CUP_CY);
  teaGrad.addColorStop(0, "#ffe49a");
  teaGrad.addColorStop(0.45, "#f0a943");
  teaGrad.addColorStop(1, "#d98229");
  c.strokeStyle = teaGrad;
  c.lineWidth = streamW;
  c.beginPath();
  c.moveTo(spoutX, spoutY);
  c.quadraticCurveTo(midX, midY, CUP_CX, CUP_CY);
  c.stroke();

  // 沿水柱向下奔涌的高光亮丝与微滴
  for (let i = 0; i < 6; i++) {
    const u = (t * (1.45 + pourBoost * 0.8) + i / 6) % 1;
    const mt = 1 - u;
    const gx = mt * mt * spoutX + 2 * mt * u * midX + u * u * CUP_CX;
    const gy = mt * mt * spoutY + 2 * mt * u * midY + u * u * CUP_CY;
    c.fillStyle = "rgba(255, 252, 232, 0.88)";
    c.beginPath();
    c.ellipse(gx - 1.5, gy, 2.6, 5.8, -0.2, 0, TAU);
    c.fill();
  }

  // 茶杯水面激起的荡漾同心涟漪 + 暖茶水花点
  for (let r = 0; r < 3; r++) {
    const p = (t * 0.95 + r / 3) % 1;
    c.save();
    c.globalAlpha = (1 - p) * 0.78;
    c.strokeStyle = "#fff3d0";
    c.lineWidth = 2.4 * (1 - p * 0.5);
    c.beginPath();
    c.ellipse(CUP_CX, CUP_CY, 10 + p * 52, 3.5 + p * 15, 0, 0, TAU);
    c.stroke();
    c.restore();
  }
  glow(c, CUP_CX, CUP_CY, 42 + pourBoost * 18, "#ffe29a", night ? 0.52 : 0.34);

  // 茶杯上方升腾的柔和奶白热气与淡粉小爱心
  for (let s = 0; s < 5; s++) {
    const p = (t * 0.42 + s / 5) % 1;
    const sx = CUP_CX + sin(t * 2.5 + s * 1.7) * 18 + (s - 2) * 12;
    const sy = CUP_CY - 12 - p * 105;
    const a = sin(p * Math.PI) * 0.65;
    c.save();
    c.globalAlpha = a;
    if (s % 2 === 0) {
      fleck(c, sx, sy, 6.5 + p * 4, "#ffb8d4", true);
    } else {
      glow(c, sx, sy, 18 + p * 14, "#fff8f0", 0.75);
    }
    c.restore();
  }

  // 2) 绘制独立悬浮的描金玫瑰白瓷茶壶
  c.save();
  c.translate(px, py);
  c.rotate(tilt);
  if (night || pourBoost > 0.1) {
    glow(c, 0, 0, 145, "#ffe4c8", (night ? 0.25 : 0) + pourBoost * 0.3);
  }
  if (teapotImg && teapotImg.complete && teapotImg.naturalWidth > 0) {
    c.drawImage(teapotImg, -TEAPOT_SIZE / 2, -TEAPOT_SIZE / 2, TEAPOT_SIZE, TEAPOT_SIZE);
  }
  c.restore();

  c.restore();
  return { x: px, y: py };
}

/**
 * 右前方露天餐桌核心恋爱场景：
 * - 右椅：粉裙小冉开心举着小勺品尝桌中央青花瓷碗里的瘦肉丸（身前被圆桌遮挡）
 * - 中层：圆木餐桌 + 蕾丝桌布 + 热腾腾冒白气的青花瓷大碗瘦肉丸汤
 * - 左椅：蓝衣小芦面对面温柔坐着微笑看她、轻轻点头递甜点
 */
function drawDiningCoupleScene(
  c: Context,
  tableFront: HTMLCanvasElement,
  leftChairBack: HTMLCanvasElement,
  t: number,
  eatJoy: number,
  night: boolean,
) {
  const ink = "#5f3e32";
  // 小冉吃瘦肉丸的开心节奏（舀起 -> 送到嘴边 -> 幸福晃头）
  const eatWave = 0.5 + 0.5 * sin(t * 2.6);
  const headHappy = sin(t * 4.4) * (0.045 + eatJoy * 0.08);
  const boyNod = sin(t * 2.2 + 0.8) * (0.04 + eatJoy * 0.05);

  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";

  // ==================== 1. 右椅女生小冉（坐于 x ≈ 964, y ≈ 684，面向左下方圆桌） ====================
  c.save();
  c.translate(962, 682);

  // 坐姿双腿（自然垂于椅子下沿，将被圆桌前景温柔遮住大半）
  c.fillStyle = "#ffece0";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(-24, 2, 10, 42, 4);
  c.roundRect(-10, 6, 10, 40, 4);
  c.fill();
  c.stroke();

  // 栗棕长发后披层
  c.fillStyle = "#72493d";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(4, -76);
  c.quadraticCurveTo(28, -56, 26, -12);
  c.quadraticCurveTo(10, -2, -2, -16);
  c.closePath();
  c.fill();
  c.stroke();

  // 樱花粉连衣裙上身与坐姿裙摆
  const dressGrad = c.createLinearGradient(-24, -46, 20, 12);
  dressGrad.addColorStop(0, "#ffc7dc");
  dressGrad.addColorStop(1, "#f28cb2");
  c.fillStyle = dressGrad;
  c.beginPath();
  c.moveTo(-12, -46);
  c.lineTo(12, -46);
  c.quadraticCurveTo(22, -16, 18, 12);
  c.quadraticCurveTo(-8, 18, -28, 6);
  c.quadraticCurveTo(-22, -20, -12, -46);
  c.closePath();
  c.fill();
  c.stroke();

  // 白色小蕾丝领口
  c.fillStyle = "#fffafc";
  c.beginPath();
  c.moveTo(-9, -46);
  c.quadraticCurveTo(-1, -38, 8, -46);
  c.closePath();
  c.fill();
  c.stroke();

  // 小冉头部（面对左下方餐桌和瘦肉丸，开心笑眼！）
  c.save();
  c.translate(-2, -62);
  c.rotate(-0.04 + headHappy);

  c.fillStyle = "#ffefe5";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, 0, 16.5, 0, TAU);
  c.fill();
  c.stroke();

  // 幸福粉红腮红 + 弯弯笑眼 + 开心小嘴
  c.fillStyle = "rgba(255, 130, 168, 0.48)";
  c.beginPath();
  c.ellipse(-8.5, 4, 4.2, 2.3, 0, 0, TAU);
  c.fill();

  c.strokeStyle = "#4d2f28";
  c.lineWidth = 2.1;
  c.beginPath();
  c.arc(-8.5, -1, 3.1, Math.PI * 1.12, Math.PI * 1.88);
  c.stroke();

  c.strokeStyle = "#d96285";
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(-10.5, 5.2, 3.2, 0.1 * Math.PI, 0.85 * Math.PI);
  c.stroke();

  // 栗棕空气刘海与柔美发冠
  c.fillStyle = "#744c3f";
  c.strokeStyle = ink;
  c.lineWidth = 1.9;
  c.beginPath();
  c.moveTo(-16, -2);
  c.quadraticCurveTo(-17, -18, 1, -19.5);
  c.quadraticCurveTo(18.5, -17.5, 17, 3);
  c.quadraticCurveTo(11, 13, 3, 10);
  c.lineTo(3, -3);
  c.lineTo(-4, -6.5);
  c.lineTo(-9, -1.5);
  c.lineTo(-14, -5.5);
  c.closePath();
  c.fill();
  c.stroke();

  // 招牌粉色大蝴蝶结
  c.save();
  c.translate(11.5, -10.5);
  c.rotate(0.36);
  c.fillStyle = "#ff85b2";
  c.strokeStyle = "#9c3e60";
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(-7.5, -4.8);
  c.lineTo(-6.5, 4.8);
  c.closePath();
  c.moveTo(0, 0);
  c.lineTo(7.5, -4.8);
  c.lineTo(6.5, 4.8);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = "#ffd6e6";
  c.beginPath();
  c.arc(0, 0, 2.6, 0, TAU);
  c.fill();
  c.restore();

  c.restore(); // 结束小冉头部

  // 小冉举起小白瓷勺品尝瘦肉丸的手臂（动态舀起举高！）
  const spoonAngle = 0.25 + eatWave * 0.55 + eatJoy * 0.42;
  c.save();
  c.translate(-10, -34);
  c.rotate(spoonAngle);
  c.fillStyle = "#ffb9d2";
  c.strokeStyle = ink;
  c.lineWidth = 1.9;
  c.beginPath();
  c.roundRect(-24, -4.5, 25, 9, 4.5);
  c.fill();
  c.stroke();
  // 小手与白瓷勺 + 一颗圆滚滚小瘦肉丸！
  c.fillStyle = "#ffece0";
  c.beginPath();
  c.arc(-25, 0, 4.5, 0, TAU);
  c.fill();
  c.stroke();
  c.strokeStyle = "#ffffff";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-25, -1);
  c.lineTo(-42, -5);
  c.stroke();
  c.fillStyle = "#d9a982";
  c.strokeStyle = ink;
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(-43, -7, 4.2, 0, TAU);
  c.fill();
  c.stroke();
  c.restore();

  c.restore(); // 结束小冉

  // ==================== 2. 前景圆木餐桌 + 青花瓷大碗瘦肉丸汤（盖在小冉身前！） ====================
  c.drawImage(tableFront, 0, 0, SIZE, SIZE);

  // 碗中热腾腾的瘦肉丸汤持续冒出袅袅暖白热气！
  const steamCount = eatJoy > 0.1 ? 7 : 5;
  for (let s = 0; s < steamCount; s++) {
    const p = (t * (0.48 + eatJoy * 0.3) + s / steamCount) % 1;
    const sx = MEATBALL_BOWL_X + sin(t * 2.8 + s * 1.9) * 14 + (s - 2) * 8;
    const sy = MEATBALL_BOWL_Y - 12 - p * (68 + eatJoy * 28);
    const a = sin(p * Math.PI) * (0.58 + eatJoy * 0.28);
    c.save();
    c.globalAlpha = a;
    c.strokeStyle = "#fffcf5";
    c.lineWidth = 3.2 - p * 1.2;
    c.beginPath();
    c.moveTo(sx, sy + 12);
    c.quadraticCurveTo(sx + sin(t * 4 + s) * 7, sy + 4, sx - sin(t * 4 + s) * 5, sy - 8);
    c.stroke();
    c.restore();
  }
  if (night || eatJoy > 0.1) {
    glow(c, MEATBALL_BOWL_X, MEATBALL_BOWL_Y, 55, "#ffe4a8", (night ? 0.34 : 0.15) + eatJoy * 0.3);
  }

  // ==================== 3. 左椅男生小芦（坐于 x ≈ 726, y ≈ 734，面对右上方餐桌温柔看小冉） ====================
  c.save();
  c.translate(722, 732);

  // 坐姿双腿（深灰牛仔长裤 + 小白鞋）
  c.fillStyle = "#485368";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(2, -2, 26, 13, 5);
  c.roundRect(14, 4, 12, 42, 4.5);
  c.roundRect(-2, 10, 11, 40, 4.5);
  c.fill();
  c.stroke();
  c.fillStyle = "#fff8f0";
  c.beginPath();
  c.ellipse(22, 47, 8, 4, 0, 0, TAU);
  c.ellipse(6, 51, 8, 4, 0, 0, TAU);
  c.fill();
  c.stroke();

  // 天蓝色水彩牛仔外套上身（微微前倾面对桌面）
  const coatGrad = c.createLinearGradient(-18, -48, 18, 8);
  coatGrad.addColorStop(0, "#97cbf8");
  coatGrad.addColorStop(1, "#629ee0");
  c.fillStyle = coatGrad;
  c.beginPath();
  c.moveTo(-14, -46);
  c.quadraticCurveTo(2, -52, 16, -44);
  c.lineTo(15, 6);
  c.quadraticCurveTo(0, 12, -16, 4);
  c.closePath();
  c.fill();
  c.stroke();

  // 奶白内搭小领口
  c.fillStyle = "#fffaf2";
  c.beginPath();
  c.moveTo(8, -46);
  c.lineTo(13, -34);
  c.lineTo(2, -42);
  c.closePath();
  c.fill();

  // 小芦头部（面向右上方微笑宠溺看着小冉）
  c.save();
  c.translate(3, -64);
  c.rotate(0.05 + boyNod);

  c.fillStyle = "#ffece0";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, 0, 17, 0, TAU);
  c.fill();
  c.stroke();

  // 侧颜温柔眼神 + 淡粉腮红 + 微笑
  c.fillStyle = "rgba(255, 146, 174, 0.34)";
  c.beginPath();
  c.ellipse(8.5, 4, 4, 2.2, 0, 0, TAU);
  c.fill();

  c.strokeStyle = "#482e26";
  c.lineWidth = 2.1;
  c.beginPath();
  c.arc(8.5, -1, 3.1, Math.PI * 1.12, Math.PI * 1.88);
  c.stroke();

  c.strokeStyle = "#8a5649";
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(10.5, 5.2, 3.1, 0.15 * Math.PI, 0.85 * Math.PI);
  c.stroke();

  // 深栗棕碎短发与高光
  c.fillStyle = "#513730";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(16.5, -2);
  c.quadraticCurveTo(18, -19, -1, -20.5);
  c.quadraticCurveTo(-20, -18.5, -19, 2);
  c.quadraticCurveTo(-15, 13, -5, 13);
  c.lineTo(-5, 1);
  c.lineTo(1, -5.5);
  c.lineTo(6.5, -1);
  c.lineTo(11, -6);
  c.lineTo(15, -1);
  c.closePath();
  c.fill();
  c.stroke();

  c.strokeStyle = "rgba(255, 224, 198, 0.48)";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(-1, -11, 9.5, Math.PI * 1.15, Math.PI * 1.8);
  c.stroke();
  c.restore(); // 结束小芦头部

  // 小芦轻放于餐桌边缘的温柔手臂（微微动一下回应小冉）
  c.save();
  c.translate(8, -32);
  c.rotate(-0.18 - eatJoy * 0.28);
  c.fillStyle = "#85bcf2";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(-2, -4.5, 30, 10, 5);
  c.fill();
  c.stroke();
  c.fillStyle = "#ffeae0";
  c.beginPath();
  c.arc(29, 0.5, 4.8, 0, TAU);
  c.fill();
  c.stroke();
  c.restore();

  c.restore(); // 结束小芦

  // 左椅最前景靠背轻衬，增强坐进椅子里的立体包裹感
  c.save();
  c.globalAlpha = 0.92;
  c.drawImage(leftChairBack, 0, 0, SIZE, SIZE);
  c.restore();

  // 互动点击餐桌时，小冉头顶短暂浮现可爱小气泡「瘦肉丸好香！」
  if (eatJoy > 0.08) {
    const a = clamp(eatJoy * 1.4);
    c.save();
    c.globalAlpha = a;
    c.translate(932, 542 - (1 - a) * 14);
    c.fillStyle = "rgba(255, 255, 255, 0.95)";
    c.strokeStyle = "#ff8bb4";
    c.lineWidth = 2.6;
    c.beginPath();
    c.roundRect(-84, -22, 168, 42, 21);
    c.fill();
    c.stroke();
    c.fillStyle = "#d94f82";
    c.font = 'bold 21px "PingFang SC", "Microsoft YaHei", sans-serif';
    c.textAlign = "center";
    c.fillText("♡ 瘦肉丸好香!", 0, 6);
    c.restore();
  }

  c.restore();
}

type FxParticle = Point & {
  vx: number;
  vy: number;
  life: number;
  color: string;
  radius: number;
  kind: "star" | "heart" | "trail";
};

type Region = "teapot" | "table" | "cake" | "enter" | "sky";

function hitRegion(p: Point, potPos: Point): Region {
  if (Math.hypot(p.x - potPos.x, p.y - potPos.y) < 140) return "teapot";
  if (Math.hypot(p.x - TABLE_CENTER_X, p.y - TABLE_CENTER_Y) < 165) return "table";
  if (p.x > 400 && p.x < 850 && p.y > 140 && p.y < 630) return "cake";
  if (p.x > 130 && p.x < 1130 && p.y > 540 && p.y < 1090) return "enter";
  return "sky";
}

function animateCakeIsland(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  teapotImg: HTMLImageElement,
  state: { current: { focused: boolean; night: boolean; visualScale: number } },
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const c = ctx;
  const { baseMips, tableFrontMips, leftChairBackMips, vineSprites } = rig(image);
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
    c.imageSmoothingQuality = "medium";
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const particles: FxParticle[] = [];
  let hovered: Region = "sky";
  let potPos: Point = { x: TEAPOT_X, y: TEAPOT_Y };

  let pourBoost = 0;
  let eatJoy = 0;
  let cakeSparkle = 0;

  let clock = performance.now() / 1000;
  let last = performance.now();
  let lastTrail = -1;
  let frame = 0;

  const emit = (p: Point, kind: FxParticle["kind"], count: number) => {
    for (let i = 0; i < count && particles.length < 34; i++) {
      const r = Math.random;
      const star = kind === "star";
      const heart = kind === "heart";
      const trail = kind === "trail";
      const ttl = trail ? 0.65 : heart ? 1.25 : 1.05;
      particles.push({
        x: p.x + (r() - 0.5) * (trail ? 8 : 34),
        y: p.y + (r() - 0.5) * (trail ? 8 : 34),
        kind,
        life: ttl,
        vx: (r() - 0.5) * (trail ? 90 : heart || star ? 420 : 260),
        vy: -(r() * (trail ? 65 : 210) + (heart ? 175 : star ? 115 : 18)),
        radius: (trail ? 6 : star ? 11.5 : heart ? 17 : 8) * (0.76 + r() * 0.48),
        color:
          star || trail
            ? r() < 0.5
              ? "#fff3aa"
              : "#ffd8e8"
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
    const area = hitRegion(p, potPos);
    const changed = area !== hovered;
    hovered = area;

    if (!pressed && event.type === "pointermove" && clock - lastTrail > 0.13) {
      lastTrail = clock;
      emit(p, "trail", 1);
    }

    if (area === "teapot" && (pressed || changed)) {
      if (pressed) event.stopPropagation();
      pourBoost = Math.min(1.1, pourBoost + (pressed ? 0.95 : 0.35));
      emit(potPos, "star", pressed ? 5 : 2);
    } else if (area === "table" && (pressed || changed)) {
      if (pressed) event.stopPropagation();
      eatJoy = Math.min(1.4, eatJoy + (pressed ? 1.25 : 0.32));
      if (pressed) {
        emit({ x: MEATBALL_BOWL_X, y: MEATBALL_BOWL_Y - 30 }, "heart", 4);
        emit({ x: MEATBALL_BOWL_X, y: MEATBALL_BOWL_Y - 20 }, "star", 4);
      }
    } else if (area === "cake" && pressed) {
      event.stopPropagation();
      cakeSparkle = 1.0;
      emit(p, "star", 5);
    }
  }

  const move = (e: PointerEvent) => interact(e, false);
  const click = (e: MouseEvent) => {
    interact(e, true);
    if ((e as PointerEvent).pointerType === "touch") leave();
  };
  const leave = () => {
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
    if (!shouldRenderIslandFrame(now, last, focused, 3)) return;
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

    // 统一轻柔的浮空岛上下起伏 + 轻微左右漂移
    const floatPhase = t * 1.56 + 0.7;
    const lift = (1 - cos(floatPhase)) / 2;
    const drift = sin(floatPhase) * 1.3 * strength;
    canvas.style.translate =
      drift.toFixed(2) + "% " + (-5.5 * lift * strength).toFixed(2) + "%";

    pourBoost *= Math.exp(-1.4 * dt);
    eatJoy *= Math.exp(-0.58 * dt);
    cakeSparkle *= Math.exp(-1.6 * dt);

    c.clearRect(-PAD_X, -PAD_TOP, TOTAL_W, TOTAL_H + 2);

    // 1) 岛底暖金浮空星尘（12 颗清爽耐看）
    for (let i = 0; i < 12; i++) {
      const p = (t * 0.5 + random(i + 30)) % 1;
      const x = 160 + random(i + 62) * 930 + 18 * sin(i + t * 2);
      const y = 1176 - p * 240 - Math.abs(x - 627) * 0.3 + lift * 38;
      c.globalAlpha = sin(p * Math.PI) * 0.82;
      glow(c, x, y, 28, "#ffdb78", 0.72);
      fleck(c, x, y, 7.5 + 3.5 * sin(t * 3.2 + i), "#fffdf0");
    }
    c.globalAlpha = 1;

    // 2) 岩底 3 颗独立缓浮的小浮石
    drawFloatingStones(c, t, strength, night);

    // 3) 扩建版美食茶花园浮空岛底图（Mipmap 锐利层） + 草莓糖霜流心裙边 + 馋猫 + 垂摆绿藤
    c.drawImage(pickMipCanvas(baseMips, currentBasePx), 0, 0, SIZE, SIZE);
    drawFrostingEdgeAndCat(c, t, eatJoy, strength, night);
    drawSwayVines(c, vineSprites, t, strength);

    // 4) 三层草莓大蛋糕上的 17 颗暖黄串灯珠柔和呼吸闪烁
    for (const [i, [lx, ly]] of CAKE_LIGHTS.entries()) {
      const pulse = (0.5 + 0.5 * cos(t * 4.2 - i * 0.75)) ** 2;
      const lit = clamp((night ? 0.45 : 0.16) + pulse * (night ? 0.55 : 0.32) + cakeSparkle * 0.48);
      glow(c, lx, ly, (night ? 32 : 18) + lit * 14, "#ffc448", lit * (night ? 0.82 : 0.42));
      c.fillStyle = "#fffef0";
      c.globalAlpha = 0.45 + 0.55 * lit;
      c.beginPath();
      c.arc(lx, ly, 4 + lit * 2, 0, TAU);
      c.fill();
      if (night && pulse > 0.78) fleck(c, lx, ly, 12 * (pulse - 0.7), "#ffffff");
      c.globalAlpha = 1;
    }

    // 蛋糕顶草莓清甜糖霜星芒闪烁
    const topTw = (0.5 + 0.5 * sin(t * 3.4)) ** 3;
    if (topTw > 0.2) {
      fleck(c, 588, 178, 12 * topTw + cakeSparkle * 8, "#fffdf5");
      fleck(c, 678, 226, 9 * topTw + cakeSparkle * 6, "#ffd8ea");
    }

    // 5) 餐桌旁复古欧式小路灯呼吸暖光（柔和融化灯罩底部，夜晚氛围感拉满）
    const lampPulse = 0.5 + 0.5 * sin(t * 3.8);
    glow(
      c,
      LAMP_X,
      LAMP_Y,
      (night ? 96 : 56) + lampPulse * 20,
      "#ffbe45",
      (night ? 0.58 : 0.24) + lampPulse * (night ? 0.34 : 0.14),
    );
    glow(c, LAMP_X, LAMP_Y, night ? 42 : 24, "#fffbe0", (night ? 0.88 : 0.52) * (0.75 + 0.25 * lampPulse));

    // 6) 左侧魔法悬空玫瑰茶壶 + 流动琥珀茶柱 + 茶杯涟漪与爱心热气
    potPos = drawMagicTeapotAndStream(c, teapotImg, t, pourBoost, strength, night);

    // 7) 右前方二人露天小餐桌：小芦与小冉面对面坐着吃热腾腾的青花瓷瘦肉丸！
    drawDiningCoupleScene(
      c,
      pickMipCanvas(tableFrontMips, currentBasePx),
      pickMipCanvas(leftChairBackMips, currentBasePx),
      t,
      eatJoy,
      night,
    );

    // 8) 克制清爽的交互微粒（左右边界提前停驻淡出，绝不裁切）
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= elapsed;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      const padding = p.radius * 2.4 + 2;
      const safeX = Math.max(-PAD_X + padding, Math.min(SIZE + PAD_X - padding, p.x));
      if (p.x !== safeX) {
        p.x = safeX;
        p.vx = 0;
        p.life = Math.min(p.life, 0.25);
      }
      p.y += p.vy * dt;
      p.vy += (p.kind === "trail" ? 45 : 220) * dt;
      p.vx *= Math.exp(-dt * 0.9);

      c.save();
      c.globalAlpha = clamp(p.life * 2.8) * 0.9;
      c.translate(p.x, p.y);
      c.rotate(p.life * (p.kind === "heart" ? 0.42 : 4.2));
      glow(c, 0, 0, p.radius * 2.1, "#fff7cf", 0.65);
      fleck(c, 0, 0, p.radius, p.color, p.kind === "heart");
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

export function CakeIsland({
  image,
  teapotImage = "/images/hub/cake-teapot.webp",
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

    const pImg = new Image();
    pImg.decoding = "async";
    pImg.src = teapotImage;

    let dispose: (() => void) | undefined;
    const start = () => {
      if (!dispose) dispose = animateCakeIsland(canvas, img, pImg, state);
    };

    if (img.complete && img.naturalWidth) start();
    else img.addEventListener("load", start);

    return () => {
      img.removeEventListener("load", start);
      dispose?.();
    };
  }, [image, teapotImage]);

  return (
    <>
      <img ref={art} src={image} alt={name} className="island-base-img" draggable={false} />
      <canvas
        ref={surface}
        aria-hidden="true"
        className="cake-scene"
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
