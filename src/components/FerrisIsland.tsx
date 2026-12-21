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
  balloonImage?: string;
  name: string;
  isFocused: boolean;
  isNight: boolean;
  visualScale?: number;
};

// 对齐 GiftIsland 的 1254 基准坐标系；顶部留 180px，左右各留 64px 安全余量确保左侧热气球绝不裁切
const SIZE = 1254;
const PAD_TOP = 180;
const PAD_X = 64;
const TOTAL_W = SIZE + PAD_X * 2;
const TOTAL_H = SIZE + PAD_TOP;
const TAU = Math.PI * 2;
const { sin, cos } = Math;
const clamp = (v: number, max = 1) => Math.min(max, Math.max(0, v));
const random = (n: number) => (((sin(n * 137.2) * 4397.31) % 1) + 1) % 1;

// 正面朝向屏幕的摩天轮轴心与大轮尺寸（精准测绘自 island-ferris-park.webp）
const WHEEL_CX = 505;
const WHEEL_CY = 393;
const WHEEL_R = 236;
const CABIN_COUNT = 12;

// 从原画中提取前景 A 字支架与顶部鎏金中心轴，使旋转的摩天轮轮盘自然夹在支架后方、轴心盖在最前方
const A_FRAME_PATH =
  "M468 358 H542 V428 L602 646 H564 L548 538 H462 L442 664 H406 L468 428 Z";

// 右侧正面朝向屏幕的童话风车轴心与 4 片木格风车叶片
const WINDMILL_CX = 919;
const WINDMILL_CY = 490;
const BLADE_LEN = 166;

// 岛旁独立漂浮的马卡龙热气球（模仿参考图放在岛屿左侧、木栈桥正上方，与右侧风车左右呼应）
const BALLOON_X = 162;
const BALLOON_Y = 452;
const BALLOON_SIZE = 316;
const BALLOON_ANCHOR: Point = { x: 103, y: 758 };

// 岩底 3 颗独立缓浮的水彩风小浮石（烘托云端失重浮空感）
const FLOATING_STONES = [
  { x: 224, y: 1024, rx: 22, ry: 17, phase: 0.2, speed: 2.05 },
  { x: 878, y: 1064, rx: 26, ry: 20, phase: 2.1, speed: 1.85 },
  { x: 1028, y: 984, rx: 16, ry: 13, phase: 4.0, speed: 2.35 },
];

// 原画岩壁下方 4 缕垂挂绿藤（保留固定根部随风轻摆）
const VINES = [
  { x: 276, y: 944, width: 60, height: 146, path: "M276 944 H336 V1090 H276 Z" },
  { x: 786, y: 948, width: 70, height: 140, path: "M786 948 H856 V1088 H786 Z" },
  { x: 966, y: 940, width: 52, height: 112, path: "M966 940 H1018 V1052 H966 Z" },
  { x: 1092, y: 784, width: 54, height: 178, path: "M1092 784 H1146 V962 H1092 Z" },
];

// 木栈桥与草坪木桩上的三角形彩旗串（在 2K 视口下清晰可见、迎风灵动飘摆）
const FLAG_SPANS: Array<{
  a: Point;
  b: Point;
  sag: number;
  count: number;
  flagW: number;
  flagH: number;
}> = [
  // 左栈桥左柱 -> 桥前角 -> 桥右柱（外围主彩旗）
  { a: { x: 103, y: 758 }, b: { x: 214, y: 806 }, sag: 24, count: 5, flagW: 26, flagH: 38 },
  { a: { x: 214, y: 806 }, b: { x: 342, y: 752 }, sag: 24, count: 5, flagW: 26, flagH: 38 },
  // 栈桥下方悬空弧形彩旗帘（天空背景衬托下最显眼灵动）
  { a: { x: 104, y: 818 }, b: { x: 340, y: 824 }, sag: 52, count: 7, flagW: 28, flagH: 42 },
  // 栈桥内柱 -> 左侧欧式路灯的迎宾斜拉彩旗（为左柱留出热气球缆绳空间，清爽不打架）
  { a: { x: 236, y: 736 }, b: { x: 312, y: 632 }, sag: 22, count: 4, flagW: 22, flagH: 33 },
  // 前缘草坪 4 根木桩连线彩旗
  { a: { x: 342, y: 754 }, b: { x: 425, y: 780 }, sag: 18, count: 3, flagW: 24, flagH: 34 },
  { a: { x: 425, y: 780 }, b: { x: 496, y: 792 }, sag: 18, count: 3, flagW: 24, flagH: 34 },
  { a: { x: 496, y: 792 }, b: { x: 572, y: 800 }, sag: 18, count: 3, flagW: 24, flagH: 34 },
];

const FLAG_PALETTE = [
  "#ff8fae", // 明快草莓粉
  "#ffe06e", // 暖鹅黄
  "#7ecbff", // 清透天蓝
  "#8de2b5", // 薄荷绿
  "#d5adff", // 梦幻丁香紫
];

// 3 盏复古欧式路灯灯头坐标
const STREET_LAMPS: Array<[number, number]> = [
  [313, 608],
  [684, 558],
  [725, 636],
];

// 风车小屋暖光窗户坐标（二楼 3 窗 + 一楼 2 窗 + 拱门玻璃）
const COTTAGE_WINDOWS: Array<[number, number]> = [
  [854, 545],
  [919, 550],
  [983, 545],
  [850, 678],
  [918, 678],
  [988, 678],
];

// 草坪可交互摇曳花丛点位
const FLOWERS: Array<[number, number]> = [
  [388, 822],
  [456, 836],
  [526, 852],
  [596, 858],
  [654, 850],
  [712, 838],
  [768, 822],
  [838, 814],
  [952, 788],
  [1028, 764],
  [648, 718],
  [784, 712],
];

// 马卡龙座舱配色（圆润饱满，与水彩原画柔和统一）
const CABIN_STYLES = [
  { body: "#f9a7bc", roof: "#e67c99", rim: "#fff3f6" }, // 草莓粉
  { body: "#9fd4f2", roof: "#6faed9", rim: "#f2faff" }, // 晴空蓝
  { body: "#fce08e", roof: "#e4b956", rim: "#fffbe8" }, // 奶油黄
  { body: "#d5b8f4", roof: "#ad87d8", rim: "#faf4ff" }, // 丁香紫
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

/**
 * 一次性在原画分辨率上拆层：
 * - base: 去除垂藤后的浮空岛主体
 * - aFrame: 原画 A 字摩天轮支架与中心鎏金轴（叠在旋转大转轮前方，形成真实空间遮挡）
 * - vineSprites: 4 缕独立垂藤，固定顶部根部随风轻摆
 */
function rig(image: HTMLImageElement) {
  const artSize = Math.max(SIZE, Math.min(2048, image.naturalWidth || SIZE));
  const artScale = artSize / SIZE;

  const base = createHiResCanvas(artSize, artSize);
  base.drawImage(image, 0, 0, artSize, artSize);

  const aFrame = createHiResCanvas(artSize, artSize);
  aFrame.save();
  aFrame.scale(artScale, artScale);
  aFrame.clip(new Path2D(A_FRAME_PATH));
  aFrame.drawImage(base.canvas, 0, 0, SIZE, SIZE);
  aFrame.restore();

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
    aFrameMips: buildMipChain(aFrame.canvas),
    vineSprites,
  };
}

function drawSwayVines(c: Context, sprites: HTMLCanvasElement[], t: number, strength: number) {
  for (const [i, vine] of VINES.entries()) {
    const sway = (0.145 * sin(t * 2.55 + i * 1.8) + 0.04 * sin(t * 4.2 + i)) * strength;
    c.save();
    c.transform(1, 0, sway, 1, vine.x, vine.y);
    c.drawImage(sprites[i], 0, 0, vine.width, vine.height);
    c.restore();
  }
}

/**
 * 摩天轮游乐园岛专属底座：
 * - 岩底咬合慢转的 2 枚童话黄铜/暖木机械小齿轮
 * - 3 颗漂浮游乐场彩色星星灯球（取代千篇一律的棕色石头！）
 */
function drawFloatingStones(c: Context, t: number, strength: number, night: boolean) {
  const ink = "#6a4738";
  const drawGear = (cx: number, cy: number, r: number, teeth: number, angle: number, col: string) => {
    c.save();
    c.translate(cx, cy);
    c.rotate(angle);
    c.fillStyle = col;
    c.strokeStyle = ink;
    c.lineWidth = 2.4;
    c.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * TAU;
      const a1 = ((i + 0.32) / teeth) * TAU;
      const a2 = ((i + 0.5) / teeth) * TAU;
      const a3 = ((i + 0.82) / teeth) * TAU;
      const rOut = r + 7;
      if (i === 0) c.moveTo(cos(a0) * r, sin(a0) * r);
      else c.lineTo(cos(a0) * r, sin(a0) * r);
      c.lineTo(cos(a1) * rOut, sin(a1) * rOut);
      c.lineTo(cos(a2) * rOut, sin(a2) * rOut);
      c.lineTo(cos(a3) * r, sin(a3) * r);
    }
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = "#fff6de";
    c.beginPath();
    c.arc(0, 0, r * 0.34, 0, TAU);
    c.fill();
    c.stroke();
    c.restore();
  };

  c.save();
  // 1) 岩底双咬合慢转童话齿轮
  drawGear(548, 1028, 28, 8, t * 0.65 * strength, "#e8bd72");
  drawGear(602, 1068, 21, 7, -t * 0.86 * strength + 0.3, "#d89c6a");

  // 2) 3 颗漂浮彩色星星灯球（配纤细垂坠星穗）
  const orbColors = ["#ff9bb8", "#9ad8ff", "#ffe084"];
  for (const [i, st] of FLOATING_STONES.entries()) {
    const dy = sin(t * st.speed + st.phase) * 16 * strength;
    const dx = cos(t * (st.speed * 0.6) + st.phase) * 5 * strength;
    const r = st.rx * 0.92;
    const col = orbColors[i % orbColors.length];

    c.save();
    c.translate(st.x + dx, st.y + dy);
    glow(c, 0, 0, r * (night ? 2.6 : 1.7), col, night ? 0.55 : 0.25);

    // 底部轻摆小流苏丝
    c.strokeStyle = "#fff4d2";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, r);
    c.quadraticCurveTo(sin(t * 3 + i) * 6, r + 14, sin(t * 3 + i) * 9, r + 24);
    c.stroke();

    // 彩色玻璃灯球本体
    const g = c.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.42, col);
    g.addColorStop(1, "#7c5870");
    c.fillStyle = g;
    c.strokeStyle = ink;
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fill();
    c.stroke();

    // 球心小星星高光
    fleck(c, 0, 0, r * 0.42, "#fffef2");
    c.restore();
  }
  c.restore();
}

/**
 * 摩天轮岩底悬挂的游乐场彩色暖光灯链（9 颗呼吸灯泡）
 */
function drawParkUnderGarland(c: Context, t: number, strength: number, night: boolean) {
  c.save();
  const pts: Array<[number, number]> = [
    [298, 916],
    [455, 998],
    [625, 1028],
    [795, 992],
    [958, 906],
  ];
  c.strokeStyle = "#7a533c";
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const mx = (pts[i - 1][0] + pts[i][0]) / 2;
    const my = (pts[i - 1][1] + pts[i][1]) / 2 + 18 + sin(t * 2.2 + i) * 4 * strength;
    c.quadraticCurveTo(mx, my, pts[i][0], pts[i][1]);
  }
  c.stroke();

  const bulbCols = ["#ffe28a", "#ffa2be", "#9be2ff", "#ffd480"];
  for (let i = 0; i < 9; i++) {
    const u = (i + 0.5) / 9;
    const x = 316 + u * 624;
    const y = 926 + sin(u * Math.PI) * 108 + sin(t * 2.4 + i) * 3 * strength;
    const pulse = 0.5 + 0.5 * sin(t * 4.2 + i * 0.9);
    const col = bulbCols[i % bulbCols.length];
    glow(c, x, y, (night ? 32 : 18) + pulse * 10, col, (night ? 0.58 : 0.24) + pulse * 0.26);
    c.fillStyle = "#fffef2";
    c.beginPath();
    c.arc(x, y, 4.5 + pulse * 1.5, 0, TAU);
    c.fill();
  }
  c.restore();
}

/**
 * 绘制正面朝向屏幕的精致手绘水彩质感摩天轮大轮盘 + 12 个放大约 12% 的竖直马卡龙座舱 + 昼夜灯串
 */
function drawFerrisWheel(
  c: Context,
  angle: number,
  t: number,
  night: boolean,
  sparkleBoost: number,
) {
  const ink = "#734a39";
  const ivory = "#fff8eb";
  const gold = "#e5b664";

  c.save();
  c.translate(WHEEL_CX, WHEEL_CY);

  // 1) 随轮盘同步旋转的双环与花瓣辐条结构
  c.save();
  c.rotate(angle);

  for (let i = 0; i < CABIN_COUNT; i++) {
    const a = (i / CABIN_COUNT) * TAU;
    const ca = cos(a);
    const sa = sin(a);
    const midA = a + TAU / (CABIN_COUNT * 2);

    // 细副辐条
    c.strokeStyle = "rgba(115, 74, 57, 0.42)";
    c.lineWidth = 2.8;
    c.beginPath();
    c.moveTo(cos(midA) * 34, sin(midA) * 34);
    c.lineTo(cos(midA) * (WHEEL_R - 18), sin(midA) * (WHEEL_R - 18));
    c.stroke();

    // 主辐条（暖棕描边 + 象牙白内芯）
    c.strokeStyle = ink;
    c.lineWidth = 6.8;
    c.beginPath();
    c.moveTo(ca * 26, sa * 26);
    c.lineTo(ca * WHEEL_R, sa * WHEEL_R);
    c.stroke();

    c.strokeStyle = ivory;
    c.lineWidth = 3.6;
    c.beginPath();
    c.moveTo(ca * 26, sa * 26);
    c.lineTo(ca * WHEEL_R, sa * WHEEL_R);
    c.stroke();

    // 复古童话拱形花边装饰弧
    const nextA = ((i + 1) / CABIN_COUNT) * TAU;
    const ctrlA = (a + nextA) / 2;
    const rArch = WHEEL_R * 0.62;
    c.strokeStyle = "rgba(182, 128, 84, 0.78)";
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(cos(a) * rArch, sin(a) * rArch);
    c.quadraticCurveTo(
      cos(ctrlA) * (rArch + 26),
      sin(ctrlA) * (rArch + 26),
      cos(nextA) * rArch,
      sin(nextA) * rArch,
    );
    c.stroke();
  }

  // 三层加厚质感轮圈（在亮色晚霞天空下轮廓依然温润清晰）
  const rings: Array<{ r: number; outerW: number; innerW: number; innerCol: string }> = [
    { r: WHEEL_R * 0.38, outerW: 8.2, innerW: 4.2, innerCol: gold },
    { r: WHEEL_R * 0.84, outerW: 11.2, innerW: 6.2, innerCol: ivory },
    { r: WHEEL_R, outerW: 14.5, innerW: 8.6, innerCol: ivory },
  ];
  for (const ring of rings) {
    c.strokeStyle = ink;
    c.lineWidth = ring.outerW;
    c.beginPath();
    c.arc(0, 0, ring.r, 0, TAU);
    c.stroke();

    c.strokeStyle = ring.innerCol;
    c.lineWidth = ring.innerW;
    c.beginPath();
    c.arc(0, 0, ring.r, 0, TAU);
    c.stroke();
  }

  // 主外圈细腻鎏金内高光线
  c.strokeStyle = "rgba(232, 184, 102, 0.85)";
  c.lineWidth = 2.2;
  c.beginPath();
  c.arc(0, 0, WHEEL_R - 4.2, 0, TAU);
  c.stroke();

  // 外环 24 颗跑马灯珠
  const bulbCount = 24;
  for (let i = 0; i < bulbCount; i++) {
    const ba = (i / bulbCount) * TAU;
    const bx = cos(ba) * WHEEL_R;
    const by = sin(ba) * WHEEL_R;
    const pulse = (0.5 + 0.5 * cos(t * 5.2 - i * 0.62)) ** 2;
    const lit = clamp((night ? 0.44 : 0.18) + pulse * (night ? 0.56 : 0.34) + sparkleBoost * 0.48);
    const bulbColor = i % 3 === 0 ? "#ffe596" : i % 3 === 1 ? "#ffb5cf" : "#b8e6ff";
    if (night || sparkleBoost > 0.08 || pulse > 0.65) {
      glow(c, bx, by, (night ? 22 : 13) + sparkleBoost * 8, bulbColor, lit * (night ? 0.85 : 0.46));
    }
    c.fillStyle = "#fffef2";
    c.globalAlpha = 0.48 + 0.52 * lit;
    c.beginPath();
    c.arc(bx, by, 3.8 + lit * 1.4, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
  }

  c.restore();

  // 2) 12 个略放大（+12%）且始终受重力竖直向下微晃的圆润马卡龙玻璃座舱
  for (let i = 0; i < CABIN_COUNT; i++) {
    const a = angle + (i / CABIN_COUNT) * TAU;
    const px = cos(a) * WHEEL_R;
    const py = sin(a) * WHEEL_R;
    const style = CABIN_STYLES[i % CABIN_STYLES.length];
    const swing =
      sin(t * 2.8 + i * 1.4) * 0.052 + sin(a) * (0.028 + sparkleBoost * 0.085);

    c.save();
    c.translate(px, py);

    // 轮圈连接金色圆销钉
    c.fillStyle = gold;
    c.strokeStyle = ink;
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(0, 0, 6.8, 0, TAU);
    c.fill();
    c.stroke();

    c.rotate(swing);

    // 悬挂短杆
    c.strokeStyle = ink;
    c.lineWidth = 3.4;
    c.beginPath();
    c.moveTo(0, 4);
    c.lineTo(0, 15);
    c.stroke();

    // 放大 ~12% 的马卡龙座舱尺寸
    const w = 25;
    const hTop = 14;
    const hBot = 55;

    if (night || sparkleBoost > 0.1) {
      glow(c, 0, 34, 36, "#ffdf96", (night ? 0.48 : 0.12) + sparkleBoost * 0.32);
    }

    const bodyGrad = c.createLinearGradient(-w, hTop, w, hBot);
    bodyGrad.addColorStop(0, style.rim);
    bodyGrad.addColorStop(0.42, style.body);
    bodyGrad.addColorStop(1, style.roof);
    c.fillStyle = bodyGrad;
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-w + 4, hTop + 10);
    c.lineTo(w - 4, hTop + 10);
    c.quadraticCurveTo(w + 2.5, hTop + 29, w - 5, hBot - 3);
    c.quadraticCurveTo(0, hBot + 6, -w + 5, hBot - 3);
    c.quadraticCurveTo(-w - 2.5, hTop + 29, -w + 4, hTop + 10);
    c.closePath();
    c.fill();
    c.stroke();

    // 晶莹观景玻璃窗
    const winGrad = c.createLinearGradient(0, hTop + 13, 0, hTop + 31);
    if (night) {
      winGrad.addColorStop(0, "#fff9d4");
      winGrad.addColorStop(1, "#ffca6e");
    } else {
      winGrad.addColorStop(0, "#ffffff");
      winGrad.addColorStop(1, "#d2eeff");
    }
    c.fillStyle = winGrad;
    c.strokeStyle = ink;
    c.lineWidth = 2;
    c.beginPath();
    if (c.roundRect) c.roundRect(-w + 5.5, hTop + 13, (w - 5.5) * 2, 17, 5.5);
    else c.rect(-w + 5.5, hTop + 13, (w - 5.5) * 2, 17);
    c.fill();
    c.stroke();

    // 窗格竖棱
    c.beginPath();
    c.moveTo(-4.8, hTop + 13);
    c.lineTo(-4.8, hTop + 30);
    c.moveTo(4.8, hTop + 13);
    c.lineTo(4.8, hTop + 30);
    c.stroke();

    // 圆拱童话屋顶盖
    c.fillStyle = style.roof;
    c.strokeStyle = ink;
    c.lineWidth = 2.8;
    c.beginPath();
    c.moveTo(-w - 1.5, hTop + 12);
    c.quadraticCurveTo(0, hTop - 3, w + 1.5, hTop + 12);
    c.closePath();
    c.fill();
    c.stroke();

    // 底部鎏金饰边
    c.strokeStyle = "#fff6db";
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(-w + 8, hBot - 6);
    c.quadraticCurveTo(0, hBot - 0.5, w - 8, hBot - 6);
    c.stroke();

    c.restore();
  }

  c.restore();
}

/**
 * 绘制正面朝向屏幕的 4 片手绘木格风车帆叶（迎风轻快旋转）
 */
function drawWindmillBlades(c: Context, angle: number, night: boolean) {
  const ink = "#6e4635";
  const woodLight = "#d9a978";
  const woodMid = "#b57d50";
  const sailLight = night ? "#e6dbc8" : "#fff8ea";
  const sailEdge = night ? "#c9b79c" : "#f0dec0";

  c.save();
  c.translate(WINDMILL_CX, WINDMILL_CY);
  c.rotate(angle);

  for (let i = 0; i < 4; i++) {
    c.save();
    c.rotate((i * Math.PI) / 2);

    const startR = 30;
    const endR = BLADE_LEN;
    const sailW = 36;

    const sailGrad = c.createLinearGradient(0, -startR, sailW, -endR);
    sailGrad.addColorStop(0, sailLight);
    sailGrad.addColorStop(1, sailEdge);
    c.fillStyle = sailGrad;
    c.globalAlpha = 0.88;
    c.beginPath();
    c.moveTo(4, -startR);
    c.lineTo(sailW, -startR - 8);
    c.lineTo(sailW + 4, -endR);
    c.lineTo(4, -endR);
    c.closePath();
    c.fill();
    c.globalAlpha = 1;

    c.strokeStyle = ink;
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(4, -startR);
    c.lineTo(sailW, -startR - 8);
    c.lineTo(sailW + 4, -endR);
    c.lineTo(4, -endR);
    c.closePath();
    c.stroke();

    c.strokeStyle = woodMid;
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(sailW * 0.52, -startR - 4);
    c.lineTo(sailW * 0.54 + 2, -endR);
    c.stroke();

    for (let r = 1; r <= 5; r++) {
      const f = r / 6;
      const yLeft = -startR - (endR - startR) * f;
      const yRight = -startR - 8 - (endR - startR - 8) * f;
      const xRight = sailW + 4 * f;
      c.beginPath();
      c.moveTo(4, yLeft);
      c.lineTo(xRight, yRight);
      c.stroke();
    }

    c.fillStyle = woodLight;
    c.strokeStyle = ink;
    c.lineWidth = 2.8;
    c.beginPath();
    if (c.roundRect) c.roundRect(-5, -endR - 4, 10, endR - 4, 4);
    else c.rect(-5, -endR - 4, 10, endR - 4);
    c.fill();
    c.stroke();

    c.restore();
  }

  const hubGrad = c.createRadialGradient(-4, -5, 2, 0, 0, 21);
  hubGrad.addColorStop(0, "#fff0c4");
  hubGrad.addColorStop(0.55, "#d8a066");
  hubGrad.addColorStop(1, "#8d5836");
  c.fillStyle = hubGrad;
  c.strokeStyle = ink;
  c.lineWidth = 3;
  c.beginPath();
  c.arc(0, 0, 19, 0, TAU);
  c.fill();
  c.stroke();

  c.fillStyle = "#fff5d6";
  c.beginPath();
  c.arc(0, 0, 6.5, 0, TAU);
  c.fill();

  c.restore();
}

/**
 * 绘制左前木栈桥与草坪木桩上的三角形彩旗（明显提速，迎风轻快波浪翻飞）
 */
function drawBuntingFlags(
  c: Context,
  t: number,
  windGust: number,
  strength: number,
  night: boolean,
) {
  const ropeColor = "#7a513d";
  let globalIdx = 0;

  c.save();
  for (const span of FLAG_SPANS) {
    const { a, b, sag, count, flagW, flagH } = span;
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2 + sag + sin(t * 4.2 + globalIdx) * 3.4 * strength;

    c.strokeStyle = ropeColor;
    c.lineWidth = 3.4;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.quadraticCurveTo(midX, midY, b.x, b.y);
    c.stroke();

    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      const mt = 1 - u;
      const px = mt * mt * a.x + 2 * mt * u * midX + u * u * b.x;
      const py = mt * mt * a.y + 2 * mt * u * midY + u * u * b.y;
      const tx = 2 * mt * (midX - a.x) + 2 * u * (b.x - midX);
      const ty = 2 * mt * (midY - a.y) + 2 * u * (b.y - midY);
      const ropeAngle = Math.atan2(ty, tx);

      // 提速后的欢快波浪风场
      const wave =
        (sin(t * 6.8 - globalIdx * 0.65) * 0.46 +
          sin(t * 11.2 - globalIdx * 1.15) * 0.16) *
          strength +
        windGust * 0.68 * sin(t * 14 - globalIdx * 0.5);
      const flutterScale = 0.76 + 0.24 * cos(t * 8.4 - globalIdx * 0.9);
      const color = FLAG_PALETTE[globalIdx % FLAG_PALETTE.length];

      c.save();
      c.translate(px, py);
      c.rotate(ropeAngle);

      const tipX = sin(wave) * flagH * 1.08;
      const tipY = cos(wave * 0.65) * flagH * flutterScale;
      const halfW = flagW * 0.5;

      c.fillStyle = color;
      c.strokeStyle = "#7a513d";
      c.lineWidth = 2.4;
      c.lineJoin = "round";
      c.beginPath();
      c.moveTo(-halfW, 0);
      c.lineTo(halfW, 0);
      c.quadraticCurveTo(tipX * 0.58 + halfW * 0.36, tipY * 0.5, tipX, tipY);
      c.quadraticCurveTo(tipX * 0.42 - halfW * 0.36, tipY * 0.5, -halfW, 0);
      c.closePath();
      c.fill();
      c.stroke();

      c.strokeStyle = "rgba(255, 255, 255, 0.65)";
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-halfW + 3, 2.5);
      c.lineTo(halfW - 3, 2.5);
      c.stroke();

      if (night && i % 2 === 0) {
        glow(c, 0, 2, 18, "#ffe7a0", 0.52 + 0.28 * sin(t * 4.2 + globalIdx));
      }

      c.restore();
      globalIdx++;
    }
  }
  c.restore();
}

/**
 * 绘制岛屿左侧木栈桥上方的漂浮马卡龙热气球 + 拴在木栈桥左柱的随风细缆绳
 */
function drawFloatingBalloon(
  c: Context,
  balloonImg: HTMLImageElement | null,
  t: number,
  gust: number,
  hovered: boolean,
  strength: number,
  night: boolean,
) {
  const bobY = (sin(t * 1.85 + 0.5) * 19 + sin(t * 2.95) * 4.5) * strength;
  const driftX = (cos(t * 1.28 + 0.3) * 13 + gust * 20) * strength;
  const tilt = (sin(t * 1.55 + 1.1) * 0.068 + gust * 0.15) * strength;
  const cx = BALLOON_X + driftX;
  const cy = BALLOON_Y + bobY;

  // 计算吊篮底部挂绳点（随热气球微倾同步摆动）
  const basketOffsetY = BALLOON_SIZE * 0.43;
  const ropeEndX = cx - sin(tilt) * basketOffsetY;
  const ropeEndY = cy + cos(tilt) * basketOffsetY;

  // 1) 随风松紧弯曲的手绘系泊细缆绳（连接木栈桥左柱顶端 -> 热气球吊篮底）
  const midX = (BALLOON_ANCHOR.x + ropeEndX) / 2 - 14 + sin(t * 2.4) * 9 * strength;
  const midY = (BALLOON_ANCHOR.y + ropeEndY) / 2 + 12;
  c.save();
  c.strokeStyle = "#84583c";
  c.lineWidth = 2.8;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(BALLOON_ANCHOR.x, BALLOON_ANCHOR.y);
  c.quadraticCurveTo(midX, midY, ropeEndX, ropeEndY);
  c.stroke();

  // 栈桥柱顶绕绳小结
  c.fillStyle = "#b88255";
  c.strokeStyle = "#6d452f";
  c.lineWidth = 1.8;
  c.beginPath();
  c.arc(BALLOON_ANCHOR.x, BALLOON_ANCHOR.y, 4.8, 0, TAU);
  c.fill();
  c.stroke();
  c.restore();

  // 2) 绘制马卡龙热气球本体与燃烧器暖火呼吸光
  c.save();
  c.translate(cx, cy);
  c.rotate(tilt);

  const burnerPulse = 0.5 + 0.5 * sin(t * 6.4 + sin(t * 2.1));
  if (night || hovered) {
    glow(c, 0, -16, 150, "#ffd7ea", (night ? 0.24 : 0) + (hovered ? 0.28 : 0));
  }

  if (balloonImg && balloonImg.complete && balloonImg.naturalWidth > 0) {
    c.drawImage(
      balloonImg,
      -BALLOON_SIZE / 2,
      -BALLOON_SIZE / 2,
      BALLOON_SIZE,
      BALLOON_SIZE,
    );
    glow(
      c,
      0,
      BALLOON_SIZE * 0.22,
      (night ? 48 : 28) + burnerPulse * 18,
      "#ffbf57",
      (night ? 0.52 : 0.24) + burnerPulse * 0.36,
    );
    glow(c, 0, BALLOON_SIZE * 0.22, 16, "#fffbe0", 0.55 + burnerPulse * 0.4);
  }

  c.restore();
  return { x: cx, y: cy };
}

function drawGarden(c: Context, time: number, touch: Point | null, bends: number[]) {
  c.save();
  c.lineCap = "round";
  for (let i = 0; i < FLOWERS.length; i++) {
    const [x, y] = FLOWERS[i];
    const distance = touch ? Math.hypot(touch.x - x, touch.y - y) : Infinity;
    const lean = bends[i];
    const wind = sin(time * 4.2 + x * 0.013) * 8.5 + sin(time * 6.6 + i) * 2.6;
    const dx = wind + lean * 26;
    const h = 22 + random(i) * 16;

    for (let j = -1; j <= 1; j++) {
      c.strokeStyle = ["#72943b", "#96b854", "#c5d66e"][j + 1];
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(x + j * 6, y + 12);
      c.quadraticCurveTo(x + j * 9, y, x + dx + j * 12, y + 10 - h + Math.abs(j) * 7);
      c.stroke();
    }

    const fx = x + dx;
    const fy = y + 9 - h + Math.abs(lean) * 10;
    c.save();
    c.translate(fx, fy);
    c.rotate(dx / 56);
    c.fillStyle = i % 3 === 0 ? "#fff3d6" : "#ffb5c4";
    for (let j = 0; j < 5; j++) {
      c.rotate(TAU / 5);
      c.beginPath();
      c.ellipse(0, -6.5, 4.8, 7.2, 0, 0, TAU);
      c.fill();
    }
    c.fillStyle = "#ffcb4c";
    c.beginPath();
    c.arc(0, 0, 4, 0, TAU);
    c.fill();
    c.restore();

    if (distance < 100) {
      glow(c, fx, fy, 46, "#fff89a", 0.45 * (1 - distance / 100));
    }
  }
  c.restore();
}

function drawWarmLights(c: Context, t: number, night: boolean) {
  // 路灯与风车小屋暖光呼吸提速，更有活气
  for (const [i, [x, y]] of STREET_LAMPS.entries()) {
    const pulse = 0.5 + 0.5 * sin(t * 4.4 + i * 1.9);
    glow(
      c,
      x,
      y,
      (night ? 76 : 42) + pulse * 18,
      "#ffb83b",
      (night ? 0.5 : 0.16) + pulse * (night ? 0.34 : 0.15),
    );
    glow(c, x, y, night ? 34 : 20, "#fffad0", (night ? 0.85 : 0.42) * (0.7 + 0.3 * pulse));
    if (night && pulse > 0.72) {
      fleck(c, x, y, (pulse - 0.72) * 32, "#fffef0");
    }
  }

  for (const [i, [x, y]] of COTTAGE_WINDOWS.entries()) {
    const warmth = 0.5 + 0.5 * sin(t * 3.8 - i * 0.9);
    glow(
      c,
      x,
      y,
      (night ? 58 : 34) + warmth * 18,
      "#ffb83a",
      (night ? 0.38 : 0.1) + warmth * (night ? 0.32 : 0.15),
    );
    glow(c, x, y, 28, "#fff9c2", warmth * (night ? 0.68 : 0.32));
  }
}

type Particle = Point & {
  vx: number;
  vy: number;
  life: number;
  color: string;
  radius: number;
  kind: "petal" | "star" | "heart" | "trail";
};

type Region = "wheel" | "windmill" | "flags" | "balloon" | "flowers" | "enter" | "sky";

function hitRegion(p: Point, balloonPos: Point): Region {
  if (Math.hypot(p.x - balloonPos.x, p.y - balloonPos.y) < 156) return "balloon";
  if (Math.hypot(p.x - WINDMILL_CX, p.y - WINDMILL_CY) < 155) return "windmill";
  if (Math.hypot(p.x - WHEEL_CX, p.y - WHEEL_CY) < WHEEL_R + 28) return "wheel";
  if (p.x > 85 && p.x < 595 && p.y > 720 && p.y < 865) return "flags";
  if (p.x > 360 && p.x < 1055 && p.y > 760 && p.y < 915) return "flowers";
  if (p.x > 110 && p.x < 1140 && p.y > 420 && p.y < 1080) return "enter";
  return "sky";
}

function animateFerrisIsland(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  balloonImg: HTMLImageElement | null,
  state: { current: { focused: boolean; night: boolean; visualScale: number } },
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const c = ctx;
  const { baseMips, aFrameMips, vineSprites } = rig(image);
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

  const particles: Particle[] = [];
  const bends = FLOWERS.map(() => 0);
  let pointer: Point | null = null;
  let hovered: Region = "sky";
  let balloonPos: Point = { x: BALLOON_X, y: BALLOON_Y };

  let wheelAngle = 0.25;
  let wheelBoost = 0;
  let windmillAngle = 0.35;
  let windmillBoost = 0;
  let flagGust = 0;
  let balloonGust = 0;
  let balloonVel = 0;

  let clock = performance.now() / 1000;
  let last = performance.now();
  let lastTrail = -1;
  let lastPetal = -1;
  let frame = 0;

  // 精简克制的交互微粒：上限 36 颗，半径更小更通透，绝不糊挡画面主体
  const emit = (p: Point, kind: Particle["kind"], count: number) => {
    for (let i = 0; i < count && particles.length < 36; i++) {
      const r = Math.random;
      const star = kind === "star";
      const heart = kind === "heart";
      const trail = kind === "trail";
      const ttl = trail ? 0.68 : heart ? 1.25 : 1.05;
      particles.push({
        x: p.x + (r() - 0.5) * (trail ? 8 : 36),
        y: p.y + (r() - 0.5) * (trail ? 8 : 36),
        kind,
        life: ttl,
        vx: (r() - 0.5) * (trail ? 95 : heart || star ? 480 : 280),
        vy: -(r() * (trail ? 70 : 220) + (heart ? 185 : star ? 120 : trail ? 18 : 75)),
        radius: (trail ? 6.5 : star ? 12 : heart ? 18 : 9) * (0.76 + r() * 0.48),
        color:
          star || trail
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
    const area = hitRegion(p, balloonPos);
    const changed = area !== hovered;
    hovered = area;
    pointer = p;

    // 鼠标划过仅保留极轻盈的一缕星光微点
    if (!pressed && event.type === "pointermove" && clock - lastTrail > 0.13) {
      lastTrail = clock;
      emit(p, "trail", 1);
    }

    if (area === "balloon") {
      if (changed || pressed) {
        balloonVel += pressed ? 2.8 : 1.5;
        emit(balloonPos, "star", pressed ? 4 : 2);
        if (pressed) emit(balloonPos, "heart", 3);
      }
      return;
    }

    if (area === "wheel" && (pressed || changed)) {
      if (pressed) event.stopPropagation();
      wheelBoost = Math.min(1.5, wheelBoost + (pressed ? 1.15 : 0.35));
      emit(p, "star", pressed ? 5 : 2);
      if (pressed) emit({ x: WHEEL_CX, y: WHEEL_CY }, "heart", 3);
    } else if (area === "windmill" && (pressed || changed)) {
      if (pressed) event.stopPropagation();
      windmillBoost = Math.min(2.6, windmillBoost + (pressed ? 2.1 : 0.75));
      emit(p, "petal", pressed ? 5 : 2);
      if (pressed) emit({ x: WINDMILL_CX, y: WINDMILL_CY }, "star", 3);
    } else if (area === "flags" && (pressed || clock - lastPetal > 0.16)) {
      if (pressed) event.stopPropagation();
      lastPetal = clock;
      flagGust = Math.min(1.5, flagGust + (pressed ? 1.15 : 0.45));
      emit(p, "petal", pressed ? 4 : 2);
    } else if (area === "flowers" && (pressed || clock - lastPetal > 0.16)) {
      lastPetal = clock;
      emit(p, "petal", pressed ? 4 : 1);
      FLOWERS.forEach(([x, y], i) => {
        if (Math.hypot(p.x - x, p.y - y) < 120) {
          bends[i] = (p.x < x ? 1 : -1) * (pressed ? 1.5 : 0.9);
        }
      });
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
    if (!shouldRenderIslandFrame(now, last, focused, 1)) return;
    const elapsed = (now - last) / 1000;
    const dt = Math.min(elapsed, 0.05);
    last = now;
    clock = now / 1000;

    if (!focused) {
      leave();
      particles.length = 0;
    }

    const reduced = motion.matches;
    const strength = reduced ? 0.54 : 1;
    const t = clock * (reduced ? 0.76 : 1);

    // 1) 更轻快的动态悬浮节奏（约 3.8s 周期上下起伏 + 轻微左右漂移，画面与点击热区同步平移）
    const floatPhase = t * 1.66 + 1.4;
    const lift = (1 - cos(floatPhase)) / 2;
    const drift = sin(floatPhase) * 1.35 * strength;
    canvas.style.translate =
      drift.toFixed(2) + "% " + (-5.6 * lift * strength).toFixed(2) + "%";

    // 摩天轮与风车明显提速后的流畅转动
    wheelAngle += (0.46 + wheelBoost * 1.05) * dt * (reduced ? 0.65 : 1);
    windmillAngle += (1.85 + windmillBoost * 2.6) * dt * (reduced ? 0.65 : 1);
    wheelBoost *= Math.exp(-1.55 * dt);
    windmillBoost *= Math.exp(-1.75 * dt);
    flagGust *= Math.exp(-2.4 * dt);

    balloonVel += (-34 * balloonGust - 4.2 * balloonVel) * dt;
    balloonGust += balloonVel * dt;

    c.clearRect(-PAD_X, -PAD_TOP, TOTAL_W, TOTAL_H + 2);

    // 2) 岛底柔和升腾的浮空微光星尘（精简至 12 颗，清爽耐看）
    for (let i = 0; i < 12; i++) {
      const p = (t * 0.54 + random(i + 28)) % 1;
      const x = 160 + random(i + 61) * 930 + 20 * sin(i + t * 2.2);
      const y = 1188 - p * 250 - Math.abs(x - 627) * 0.32 + lift * 40;
      c.globalAlpha = sin(p * Math.PI) * 0.85;
      glow(c, x, y, 30, "#ffdb76", 0.72);
      fleck(c, x, y, 8 + 4 * sin(t * 3.4 + i), "#fffada");
    }
    c.globalAlpha = 1;

    // 3) 浮空岛主体（Mipmap 锐利层）、游乐场岩底双齿轮/星星球与暖光串灯链 + 垂摆绿藤
    c.drawImage(pickMipCanvas(baseMips, currentBasePx), 0, 0, SIZE, SIZE);
    drawFloatingStones(c, t, strength, night);
    drawParkUnderGarland(c, t, strength, night);
    drawSwayVines(c, vineSprites, t, strength);

    // 5) 正面真旋转摩天轮大轮盘 & 12 个放大约 12% 的竖直马卡龙座舱，前景 A 字支架与鎏金轴遮挡
    drawFerrisWheel(c, wheelAngle, t, night, wheelBoost);
    c.drawImage(pickMipCanvas(aFrameMips, currentBasePx), 0, 0, SIZE, SIZE);

    const hubPulse = 0.5 + 0.5 * sin(t * 3.8);
    glow(
      c,
      WHEEL_CX,
      WHEEL_CY,
      (night ? 46 : 28) + wheelBoost * 20,
      "#ffe8a3",
      (night ? 0.5 : 0.2) + hubPulse * 0.24 + wheelBoost * 0.28,
    );

    // 6) 右侧正面真旋转 4 叶木格风车
    drawWindmillBlades(c, windmillAngle, night);

    // 7) 路灯与风车小屋暖光呼吸
    drawWarmLights(c, t, night);

    // 8) 草坪鲜花微风轻拂 + 栈桥及木桩三角形彩旗迎风飘摆
    for (let i = 0; i < bends.length; i++) bends[i] *= Math.exp(-4 * dt);
    drawGarden(c, t, hovered === "flowers" ? pointer : null, bends);
    drawBuntingFlags(c, t, flagGust, strength, night);

    // 9) 左侧木栈桥正上方漂浮的马卡龙热气球 + 系泊细缆绳
    balloonPos = drawFloatingBalloon(
      c,
      balloonImg,
      t,
      balloonGust,
      hovered === "balloon",
      strength,
      night,
    );

    // 10) 游乐园空中点缀少量柔和萤火（精简至 8 颗）
    for (let i = 0; i < 8; i++) {
      const p = (t * 0.34 + random(i + 47)) % 1;
      const x = 160 + random(i + 79) * 930 + sin(t + i) * 24;
      const y = 740 - 300 * p + cos(4 * i) * 65;
      c.globalAlpha = sin(Math.PI * p) * (night ? 0.88 : 0.6);
      glow(c, x, y, 22, i % 2 === 0 ? "#fff3a1" : "#c6e6ff", 0.68);
      fleck(c, x, y, 7 + sin(i + t * 4) * 3, "#fff8cf");
    }
    c.globalAlpha = 1;

    // 11) 清爽精简的交互粒子（带左右边界停驻淡出保护，绝不被画布裁切）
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
      p.vy += (p.kind === "trail" ? 45 : 260) * dt;
      p.vx *= Math.exp(-dt * 0.9);

      c.save();
      c.globalAlpha = clamp(p.life * 2.8) * 0.9;
      c.translate(p.x, p.y);
      c.rotate(p.life * (p.kind === "heart" ? 0.42 : 4.6));
      if (p.kind === "petal") {
        c.fillStyle = p.color;
        c.beginPath();
        c.ellipse(0, 0, p.radius, p.radius * (0.24 + Math.abs(sin(p.x * 0.02)) * 0.48), 0, 0, TAU);
        c.fill();
      } else {
        glow(c, 0, 0, p.radius * 2.1, "#fff7cf", 0.68);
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

export function FerrisIsland({
  image,
  balloonImage = "/images/hub/ferris-balloon.webp",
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

    const bImg = new Image();
    bImg.decoding = "async";
    bImg.src = balloonImage;

    let dispose: (() => void) | undefined;
    const start = () => {
      if (!dispose) dispose = animateFerrisIsland(canvas, img, bImg, state);
    };

    if (img.complete && img.naturalWidth) start();
    else img.addEventListener("load", start);

    return () => {
      img.removeEventListener("load", start);
      dispose?.();
    };
  }, [image, balloonImage]);

  return (
    <>
      <img ref={art} src={image} alt={name} className="island-base-img" draggable={false} />
      <canvas
        ref={surface}
        aria-hidden="true"
        className="ferris-scene"
        style={{
          left: (-PAD_X / SIZE) * 100 + "%",
          width: (TOTAL_W / SIZE) * 100 + "%",
          top: (-PAD_TOP / SIZE) * 100 + "%",
          height: (TOTAL_H / SIZE) * 100 + "%",
        }}
      />
    </>
  );
}
