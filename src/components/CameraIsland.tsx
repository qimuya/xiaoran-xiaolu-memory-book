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

// 对齐 1254 基准坐标系，顶部留 140px、左右留 74px 安全余量确保立体公转金色胶片环绝不裁切
const SIZE = 1254;
const PAD_TOP = 140;
const PAD_X = 74;
const TOTAL_W = SIZE + PAD_X * 2;
const TOTAL_H = SIZE + PAD_TOP;
const TAU = Math.PI * 2;
const { sin, cos } = Math;
const clamp = (v: number, max = 1) => Math.min(max, Math.max(0, v));
const random = (n: number) => (((sin(n * 137.2) * 4397.31) % 1) + 1) % 1;

// 核心地标精准锚点（测绘自 island-camera-garden.webp）
const ALBUM_CX = 582;
const ALBUM_CY = 388;
const BOY_X = 486;
const BOY_Y = 774;
const GIRL_X = 862;
const GIRL_Y = 792;
const GRAMOPHONE_X = 1030;
const GRAMOPHONE_Y = 668;

// 2 盏暖光灯具
const LAMPS: Array<[number, number, number]> = [
  [268, 762, 0.78], // 左前小木灯笼
  [1058, 526, 1.15], // 右侧复古欧式路灯
];

// 围绕整座岛屿立体公转的金色电影胶片环参数
const FILM_CX = 627;
const FILM_CY = 612;
const FILM_RX = 592;
const FILM_RY = 224;
const FILM_TILT = -0.17;
const FILM_FRAMES = 32;

// 岩底 3 颗独立缓浮的水彩风小浮石
const FLOATING_STONES = [
  { x: 204, y: 1004, rx: 22, ry: 16, phase: 0.3, speed: 2.0 },
  { x: 882, y: 1060, rx: 25, ry: 19, phase: 2.3, speed: 1.85 },
  { x: 1034, y: 976, rx: 16, ry: 13, phase: 4.2, speed: 2.3 },
];

// 原画岩底 4 缕垂挂绿藤（保留固定根部随风轻摆）
const VINES = [
  { x: 112, y: 740, width: 60, height: 252, path: "M112 740 H172 V992 H112 Z" },
  { x: 274, y: 804, width: 60, height: 252, path: "M274 804 H334 V1056 H274 Z" },
  { x: 786, y: 834, width: 80, height: 260, path: "M786 834 H866 V1094 H786 Z" },
  { x: 1094, y: 762, width: 52, height: 206, path: "M1094 762 H1146 V968 H1094 Z" },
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
    const sway = (0.12 * sin(t * 2.15 + i * 1.8) + 0.03 * sin(t * 3.7 + i)) * strength;
    c.save();
    c.transform(1, 0, sway, 1, vine.x, vine.y);
    c.drawImage(sprites[i], 0, 0, vine.width, vine.height);
    c.restore();
  }
}

/**
 * 时光影册岛专属奇幻底座：
 * - 岩底正下方悬垂一座金色时光流沙沙漏（玻璃腔体金沙实时滴落！）
 * - 3 处漂浮的发光小折纸鹤与泛黄情书页（取代普通棕色浮石！）
 */
function drawFloatingStones(c: Context, t: number, strength: number, night: boolean) {
  const ink = "#6a4738";
  c.save();

  // 1) 岩底正下方悬垂的金色时光流沙沙漏（随风极轻微摆动）
  const hgSway = sin(t * 1.65) * 0.065 * strength;
  c.save();
  c.translate(626, 1022);
  c.rotate(hgSway);

  // 悬链
  c.strokeStyle = "#d9a955";
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(0, -10);
  c.lineTo(0, 14);
  c.stroke();

  c.translate(0, 56);
  glow(c, 0, 0, night ? 74 : 46, "#ffe09a", night ? 0.44 : 0.2);

  // 玻璃双腔
  c.fillStyle = "rgba(255, 250, 236, 0.34)";
  c.strokeStyle = "#cfa052";
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(-22, -32);
  c.quadraticCurveTo(-22, -6, -3, 0);
  c.quadraticCurveTo(-22, 6, -22, 32);
  c.lineTo(22, 32);
  c.quadraticCurveTo(22, 6, 3, 0);
  c.quadraticCurveTo(22, -6, 22, -32);
  c.closePath();
  c.fill();
  c.stroke();

  // 实时流动的金色时光沙粒
  const sandP = (t * 0.14) % 1;
  const topH = (1 - sandP) * 20;
  const botH = 4 + sandP * 20;
  c.fillStyle = "#ffd670";
  // 上腔余沙
  if (topH > 1) {
    c.beginPath();
    c.moveTo(-topH * 0.85, -3 - topH);
    c.lineTo(topH * 0.85, -3 - topH);
    c.lineTo(0, -2);
    c.closePath();
    c.fill();
  }
  // 下腔堆积沙丘
  c.beginPath();
  c.moveTo(-19, 31);
  c.quadraticCurveTo(0, 31 - botH * 1.25, 19, 31);
  c.closePath();
  c.fill();
  // 中央细沙流柱与闪点
  c.strokeStyle = "#fff2a8";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, -1);
  c.lineTo(0, 31 - botH * 0.7);
  c.stroke();

  // 上下金色雕花边框帽
  c.fillStyle = "#e4b35c";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(-27, -39, 54, 8, 4);
  c.roundRect(-27, 31, 54, 8, 4);
  c.fill();
  c.stroke();
  c.restore();

  // 2) 3 处漂浮发光小折纸鹤 + 泛黄情书页（取代普通棕色浮石）
  for (const [i, st] of FLOATING_STONES.entries()) {
    const dy = sin(t * st.speed + st.phase) * 16 * strength;
    const dx = cos(t * (st.speed * 0.6) + st.phase) * 6 * strength;
    const rot = sin(t * 1.5 + st.phase) * 0.14 * strength;

    c.save();
    c.translate(st.x + dx, st.y + dy);
    c.rotate(rot);
    glow(c, 0, 0, night ? 44 : 26, "#ffe4a8", night ? 0.42 : 0.18);

    if (i === 1) {
      // 飘浮泛黄腊封情书页
      c.fillStyle = "#fff4dc";
      c.strokeStyle = "#946c50";
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(-22, -16, 44, 32, 4);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(-20, -13);
      c.lineTo(0, 3);
      c.lineTo(20, -13);
      c.stroke();
      c.fillStyle = "#f06d8c";
      c.beginPath();
      c.arc(0, 3, 4.5, 0, TAU);
      c.fill();
    } else {
      // 灵动振翅的金色/柔粉小折纸鹤
      const flap = sin(t * 5.2 + i * 2.1) * 7 * strength;
      c.fillStyle = i === 0 ? "#fff7e4" : "#ffe2ee";
      c.strokeStyle = "#8a6250";
      c.lineWidth = 1.9;
      c.lineJoin = "round";
      // 后翼
      c.beginPath();
      c.moveTo(-2, 0);
      c.lineTo(-10, -20 + flap);
      c.lineTo(8, -2);
      c.closePath();
      c.fill();
      c.stroke();
      // 身体与头尾
      c.beginPath();
      c.moveTo(-20, -4);
      c.lineTo(0, 6);
      c.lineTo(18, -6);
      c.lineTo(24, -2);
      c.lineTo(14, 2);
      c.lineTo(0, 10);
      c.closePath();
      c.fill();
      c.stroke();
      // 前翼
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.moveTo(-4, 2);
      c.lineTo(4, -22 - flap);
      c.lineTo(10, 1);
      c.closePath();
      c.fill();
      c.stroke();
    }
    c.restore();
  }
  c.restore();
}

/**
 * 围绕整座岛屿立体公转的复古金色电影胶片环（half: "back" 在岛屿背后，"front" 在岛屿前方！）
 */
function drawOrbitingFilmstrip(
  c: Context,
  orbitAngle: number,
  half: "back" | "front",
  night: boolean,
  albumBoost: number,
) {
  const cosT = cos(FILM_TILT);
  const sinT = sin(FILM_TILT);
  const project = (ang: number, rOff = 0) => {
    const lx = cos(ang) * (FILM_RX + rOff);
    const ly = sin(ang) * (FILM_RY + rOff * 0.42);
    return {
      x: FILM_CX + lx * cosT - ly * sinT,
      y: FILM_CY + lx * sinT + ly * cosT,
      depth: sin(ang), // < 0 后半环, >= 0 前半环
    };
  };

  c.save();
  for (let i = 0; i < FILM_FRAMES; i++) {
    const a0 = orbitAngle + (i / FILM_FRAMES) * TAU;
    const a1 = orbitAngle + ((i + 1) / FILM_FRAMES) * TAU;
    const midA = (a0 + a1) * 0.5;
    const midDepth = sin(midA);

    if (half === "back" && midDepth >= 0) continue;
    if (half === "front" && midDepth < 0) continue;

    // 胶片宽度随纵深微调，前方更立体清晰，后方柔美淡远
    const depth01 = (midDepth + 1) * 0.5;
    const bandHalfH = 19 + depth01 * 14;
    const p0 = project(a0);
    const p1 = project(a1);
    const alpha =
      half === "back"
        ? 0.42 + depth01 * 0.24
        : 0.72 + depth01 * 0.22;

    // 计算每一格胶片的法向偏置，绘制复古金棕胶片框与奶油回忆画格
    const segAngle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    const nx = -sin(segAngle);
    const ny = cos(segAngle);

    c.save();
    c.globalAlpha = clamp(alpha + albumBoost * 0.14);

    // 复古鎏金胶片外带
    c.fillStyle = night ? "#c89652" : "#e2b26c";
    c.strokeStyle = "#7a5138";
    c.lineWidth = 2.0;
    c.beginPath();
    c.moveTo(p0.x - nx * bandHalfH, p0.y - ny * bandHalfH);
    c.lineTo(p1.x - nx * bandHalfH, p1.y - ny * bandHalfH);
    c.lineTo(p1.x + nx * bandHalfH, p1.y + ny * bandHalfH);
    c.lineTo(p0.x + nx * bandHalfH, p0.y + ny * bandHalfH);
    c.closePath();
    c.fill();
    c.stroke();

    // 胶片中央暖光回忆画面格
    const innerH = bandHalfH * 0.64;
    const mx0 = p0.x + (p1.x - p0.x) * 0.12;
    const my0 = p0.y + (p1.y - p0.y) * 0.12;
    const mx1 = p0.x + (p1.x - p0.x) * 0.88;
    const my1 = p0.y + (p1.y - p0.y) * 0.88;
    c.fillStyle =
      i % 3 === 0
        ? "#fff7df"
        : i % 3 === 1
          ? "#ffe4ee"
          : "#e6f4ff";
    c.beginPath();
    c.moveTo(mx0 - nx * innerH, my0 - ny * innerH);
    c.lineTo(mx1 - nx * innerH, my1 - ny * innerH);
    c.lineTo(mx1 + nx * innerH, my1 + ny * innerH);
    c.lineTo(mx0 + nx * innerH, my0 + ny * innerH);
    c.closePath();
    c.fill();

    // 上下电影胶片小齿孔
    const cx = (p0.x + p1.x) * 0.5;
    const cy = (p0.y + p1.y) * 0.5;
    c.fillStyle = "#fffcf2";
    for (const side of [-0.82, 0.82]) {
      c.beginPath();
      c.arc(cx + nx * bandHalfH * side, cy + ny * bandHalfH * side, 2.3 + depth01 * 1.1, 0, TAU);
      c.fill();
    }

    // 夜晚与点击时隔格亮起温润映画光晕
    if ((night || albumBoost > 0.15) && i % 4 === 0 && half === "front") {
      glow(c, cx, cy, 34, "#ffe296", (night ? 0.36 : 0.14) + albumBoost * 0.25);
    }

    c.restore();
  }
  c.restore();
}

/**
 * 摊开的精装回忆相簿动态层：暖金书光、周期性轻翻发光页、飞出的小纸鸟 & 留声机音符
 */
function drawAlbumAndGramophoneFx(
  c: Context,
  t: number,
  albumBoost: number,
  night: boolean,
) {
  // 1) 相簿书页上方温柔脉动的暖金书光
  const pulse = 0.5 + 0.5 * sin(t * 2.6);
  glow(
    c,
    ALBUM_CX,
    ALBUM_CY,
    (night ? 185 : 130) + albumBoost * 55,
    "#ffe4a2",
    (night ? 0.44 : 0.22) + pulse * 0.14 + albumBoost * 0.28,
  );

  // 2) 魔法翻页动效（周期性从右向左轻翻起一页晶莹奶油纸）
  const turnCycle = ((t * (0.28 + albumBoost * 0.35)) % 1);
  if (turnCycle < 0.38) {
    const p = turnCycle / 0.38;
    const sweep = cos(p * Math.PI); // 1(右页) -> -1(左页)
    const arch = sin(p * Math.PI) * 58;
    const spineX = 588;
    const spineTopY = 285;
    const spineBotY = 472;
    const pageW = 132;
    const tipX = spineX + sweep * pageW;

    c.save();
    c.globalAlpha = sin(p * Math.PI) * 0.88;
    c.fillStyle = "#fffaf0";
    c.strokeStyle = "#b08258";
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(spineX, spineTopY);
    c.quadraticCurveTo(spineX + sweep * pageW * 0.55, spineTopY - arch, tipX, spineTopY - arch * 0.45);
    c.lineTo(tipX + sweep * 12, spineBotY - arch * 0.45);
    c.quadraticCurveTo(spineX + sweep * pageW * 0.55, spineBotY - arch * 0.7, spineX, spineBotY);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }

  // 3) 书页上方优雅飞出的 2 只小发光纸鸟
  for (let b = 0; b < 2; b++) {
    const bp = (t * 0.32 + b * 0.5) % 1;
    const bx = ALBUM_CX - 30 + b * 70 + bp * 95 + sin(t * 3 + b) * 14;
    const by = ALBUM_CY - 20 - bp * 155;
    const flap = sin(t * 14 + b * 2.1) * 7;
    const a = sin(bp * Math.PI) * 0.88;
    c.save();
    c.globalAlpha = a;
    c.translate(bx, by);
    c.rotate(-0.25);
    c.fillStyle = b === 0 ? "#fffef6" : "#ffe6f0";
    c.strokeStyle = "#9e7254";
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(10, 0);
    c.lineTo(-8, -7 + flap);
    c.lineTo(-3, 0);
    c.lineTo(-8, 7 - flap);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }

  // 4) 右侧复古黄铜留声机喇叭口缓缓飘出的 3 枚暖金小音符
  for (let n = 0; n < 3; n++) {
    const np = (t * 0.38 + n / 3) % 1;
    const nx = GRAMOPHONE_X - 18 - np * 42 + sin(t * 3.5 + n * 2) * 10;
    const ny = GRAMOPHONE_Y - 12 - np * 92;
    c.save();
    c.globalAlpha = sin(np * Math.PI) * 0.85;
    c.fillStyle = night ? "#ffe79e" : "#d98256";
    c.font = 'bold 20px "Georgia", serif';
    c.fillText(n % 2 === 0 ? "♪" : "♫", nx, ny);
    c.restore();
  }
}

/**
 * 核心恋爱互动场景：石板径上的蓝衣男生（小芦）举着复古小相机，给玫瑰花拱门下的粉裙女生（小冉）拍照！
 */
type FlyingPolaroid = {
  p: number;
  startX: number;
  startY: number;
  tilt: number;
};

function drawPhotoShootScene(
  c: Context,
  t: number,
  shutterFlash: number,
  poseSeed: number,
  polaroids: FlyingPolaroid[],
  night: boolean,
) {
  const ink = "#5f3e32";
  const breath = sin(t * 2.8) * 1.6;
  const girlSway = sin(t * 2.3) * 0.04;

  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";

  // ==================== 1. 右前玫瑰花门下的女生（小冉，站在 (862, 792) 摆可爱拍照姿势！） ====================
  c.save();
  c.translate(GIRL_X, GIRL_Y);

  // 脚下草地柔和投影
  c.fillStyle = "rgba(56, 76, 42, 0.22)";
  c.beginPath();
  c.ellipse(0, 4, 24, 7.5, 0, 0, TAU);
  c.fill();

  // 轻盈双腿 + 粉红小鞋（俏皮微微交叉拍照站姿）
  c.strokeStyle = ink;
  c.lineWidth = 2.1;
  c.fillStyle = "#ffece0";
  c.beginPath();
  c.roundRect(-10, -44, 8, 42, 4);
  c.roundRect(2, -44, 8, 42, 4);
  c.fill();
  c.stroke();
  c.fillStyle = "#ff8db5";
  c.beginPath();
  c.ellipse(-8, -1, 7.5, 4, 0, 0, TAU);
  c.ellipse(6, 0, 7.5, 4, 0, 0, TAU);
  c.fill();
  c.stroke();

  // 随微风轻摆的栗棕色长发后披层
  const hairWave = sin(t * 3.6) * 4;
  c.fillStyle = "#72493d";
  c.beginPath();
  c.moveTo(-14, -96);
  c.quadraticCurveTo(-24, -64, -18 + hairWave * 0.4, -36);
  c.quadraticCurveTo(4 + hairWave * 0.5, -28, 22 + hairWave, -40);
  c.quadraticCurveTo(26 + hairWave * 0.4, -68, 14, -96);
  c.closePath();
  c.fill();
  c.stroke();

  // 樱花粉连衣裙（微微倾斜轻提裙摆）
  c.save();
  c.translate(0, -42 + breath * 0.5);
  c.rotate(girlSway);

  const dressGrad = c.createLinearGradient(-22, -46, 22, 12);
  dressGrad.addColorStop(0, "#ffc7dc");
  dressGrad.addColorStop(1, "#f28cb2");
  c.fillStyle = dressGrad;
  c.beginPath();
  c.moveTo(-9, -46);
  c.lineTo(9, -46);
  c.quadraticCurveTo(20, -18, 25, 10);
  c.quadraticCurveTo(0, 16, -25, 10);
  c.quadraticCurveTo(-20, -18, -9, -46);
  c.closePath();
  c.fill();
  c.stroke();

  // 白色蕾丝小领口
  c.fillStyle = "#fffafc";
  c.beginPath();
  c.moveTo(-7, -46);
  c.quadraticCurveTo(0, -39, 7, -46);
  c.closePath();
  c.fill();
  c.stroke();

  // 右手轻提粉裙摆
  c.fillStyle = "#ffb9d2";
  c.beginPath();
  c.roundRect(10, -36, 9, 26, 4.5);
  c.fill();
  c.stroke();
  c.fillStyle = "#ffece0";
  c.beginPath();
  c.arc(16, -8, 4.4, 0, TAU);
  c.fill();
  c.stroke();

  // 左手对着镜头俏皮比耶「✌」（拍照瞬间欢快微抬！）
  c.save();
  c.translate(-10, -34);
  c.rotate(0.55 + (poseSeed % 2 === 0 ? 0.25 : -0.1) + shutterFlash * 0.25);
  c.fillStyle = "#ffb9d2";
  c.beginPath();
  c.roundRect(-24, -4.2, 24, 8.4, 4.2);
  c.fill();
  c.stroke();
  c.fillStyle = "#ffece0";
  c.beginPath();
  c.arc(-26, 0, 4.5, 0, TAU);
  c.fill();
  c.stroke();
  // 可爱剪刀手两根小手指
  c.strokeStyle = "#ffece0";
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(-27, -2);
  c.lineTo(-32, -9);
  c.moveTo(-26, -2);
  c.lineTo(-24, -10);
  c.stroke();
  c.restore();

  // 小冉头部（面朝左前方镜头甜美歪头微笑）
  c.save();
  c.translate(-1, -60);
  c.rotate(-0.08 + sin(t * 2.1) * 0.05);

  c.fillStyle = "#ffefe5";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, 0, 15.5, 0, TAU);
  c.fill();
  c.stroke();

  c.fillStyle = "rgba(255, 130, 168, 0.48)";
  c.beginPath();
  c.ellipse(-7, 3.6, 3.6, 2, 0, 0, TAU);
  c.ellipse(5, 3.6, 3.2, 1.8, 0, 0, TAU);
  c.fill();

  c.strokeStyle = "#4d2f28";
  c.lineWidth = 2;
  for (const ex of [-6.5, 2.5]) {
    c.beginPath();
    c.arc(ex, -0.5, 2.6, Math.PI * 1.12, Math.PI * 1.88);
    c.stroke();
  }
  c.strokeStyle = "#d96285";
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(-2.5, 5, 3, 0.12 * Math.PI, 0.88 * Math.PI);
  c.stroke();

  // 栗棕刘海与标志性粉蝴蝶结
  c.fillStyle = "#744c3f";
  c.strokeStyle = ink;
  c.lineWidth = 1.9;
  c.beginPath();
  c.moveTo(-15.5, 1);
  c.quadraticCurveTo(-16.5, -17, 0, -18.5);
  c.quadraticCurveTo(17, -17, 16, 2);
  c.lineTo(10, -3.5);
  c.lineTo(4, -1);
  c.lineTo(-1, -6);
  c.lineTo(-6, -1.5);
  c.lineTo(-11.5, -4);
  c.closePath();
  c.fill();
  c.stroke();

  c.save();
  c.translate(10.5, -11);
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
  c.restore();

  c.restore(); // 结束小冉头部
  c.restore(); // 结束小冉上身

  // 拍照瞬间温柔闪光照亮小冉笑颜
  if (shutterFlash > 0.04) {
    glow(c, 0, -68, 115, "#fffef0", 0.52 * shutterFlash);
  }
  c.restore(); // 结束小冉

  // ==================== 2. 左前石板径上的男生（小芦，位于 (486, 774)，俯身举复古相机拍照！） ====================
  c.save();
  c.translate(BOY_X, BOY_Y);

  // 脚下柔和投影
  c.fillStyle = "rgba(56, 76, 42, 0.24)";
  c.beginPath();
  c.ellipse(0, 4, 26, 8, 0, 0, TAU);
  c.fill();

  // 微微弓步稳稳持机的双腿与小白鞋
  c.strokeStyle = ink;
  c.lineWidth = 2.2;
  c.fillStyle = "#414a5c";
  c.beginPath();
  c.moveTo(-4, -48);
  c.lineTo(-16, -3);
  c.lineTo(-5, -3);
  c.lineTo(4, -46);
  c.closePath();
  c.fill();
  c.stroke();

  c.fillStyle = "#4d586e";
  c.beginPath();
  c.moveTo(2, -48);
  c.lineTo(15, -3);
  c.lineTo(4, -3);
  c.lineTo(-4, -46);
  c.closePath();
  c.fill();
  c.stroke();

  c.fillStyle = "#fff8f0";
  c.beginPath();
  c.ellipse(-10, -1, 8.5, 4, 0, 0, TAU);
  c.ellipse(11, -1, 9, 4.2, 0, 0, TAU);
  c.fill();
  c.stroke();

  // 微微向右前倾专注构图的上半身
  c.save();
  c.translate(2, -46 + breath * 0.4);
  c.rotate(0.11 + sin(t * 2.2) * 0.025);

  // 天蓝色牛仔外套
  const coatGrad = c.createLinearGradient(-14, -44, 16, 4);
  coatGrad.addColorStop(0, "#97cbf8");
  coatGrad.addColorStop(1, "#629ee0");
  c.fillStyle = coatGrad;
  c.beginPath();
  c.moveTo(-13, -42);
  c.quadraticCurveTo(0, -47, 13, -41);
  c.lineTo(14, 3);
  c.quadraticCurveTo(0, 7, -14, 1);
  c.closePath();
  c.fill();
  c.stroke();

  // 男生头部（凑近相机取景器，满眼笑意看向右边的小冉）
  c.save();
  c.translate(3, -58);
  c.rotate(0.06);
  c.fillStyle = "#ffece0";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, 0, 15.8, 0, TAU);
  c.fill();
  c.stroke();

  // 侧颜笑眼
  c.strokeStyle = "#482e26";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(8, -1, 2.8, Math.PI * 1.12, Math.PI * 1.88);
  c.stroke();

  // 深栗棕层次碎短发
  c.fillStyle = "#513730";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(15.5, -2);
  c.quadraticCurveTo(17, -18, -1, -19.5);
  c.quadraticCurveTo(-18.5, -17.5, -17.5, 1);
  c.quadraticCurveTo(-15, 11, -5, 12);
  c.lineTo(-5, 1);
  c.lineTo(1, -5);
  c.lineTo(6, -1);
  c.lineTo(10, -6);
  c.lineTo(14, -1);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();

  // 双手举起的复古银黑旁轴小相机！
  c.save();
  c.translate(16, -42);
  // 举起的手臂
  c.fillStyle = "#85bcf2";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(-14, -4, 24, 9.5, 4.5);
  c.fill();
  c.stroke();

  // 复古相机机身（奶油银顶 + 暖黑皮饰机身 + 圆形闪亮镜头）
  c.fillStyle = "#3f383a";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(4, -14, 24, 18, 4);
  c.fill();
  c.stroke();
  c.fillStyle = "#ece3d6";
  c.beginPath();
  c.roundRect(4, -14, 24, 6, 3);
  c.fill();
  c.stroke();
  // 凸出镜头筒
  c.fillStyle = "#d9cfc2";
  c.beginPath();
  c.roundRect(26, -10, 8, 12, 2.5);
  c.fill();
  c.stroke();
  c.fillStyle = "#76b2d8";
  c.beginPath();
  c.ellipse(33, -4, 2.4, 4.8, 0, 0, TAU);
  c.fill();

  // 「咔嚓」快门闪光！绚丽十字光学星芒 + 柔光锥射向小冉！
  if (shutterFlash > 0.02) {
    glow(c, 36, -6, 75 * shutterFlash + 18, "#fffef2", 0.92 * shutterFlash);
    fleck(c, 36, -6, 34 * shutterFlash, "#ffffff");
    // 淡淡暖光取景光锥
    c.save();
    c.globalAlpha = 0.24 * shutterFlash;
    const cone = c.createLinearGradient(36, -6, 260, 0);
    cone.addColorStop(0, "#fffdf0");
    cone.addColorStop(1, "rgba(255, 253, 240, 0)");
    c.fillStyle = cone;
    c.beginPath();
    c.moveTo(36, -6);
    c.lineTo(270, -76);
    c.lineTo(270, 56);
    c.closePath();
    c.fill();
    c.restore();
  }
  c.restore();

  c.restore(); // 结束小芦上身
  c.restore(); // 结束小芦

  // ==================== 3. 拍照后轻盈飞向摊开回忆相簿的精致拍立得小相片！ ====================
  for (const ph of polaroids) {
    const p = ph.p;
    const mt = 1 - p;
    const ctrlX = (ph.startX + ALBUM_CX) * 0.5 + 48;
    const ctrlY = Math.min(ph.startY, ALBUM_CY) - 115;
    const x = mt * mt * ph.startX + 2 * mt * p * ctrlX + p * p * ALBUM_CX;
    const y = mt * mt * ph.startY + 2 * mt * p * ctrlY + p * p * ALBUM_CY;
    const a = clamp(p * 6) * (1 - clamp((p - 0.72) / 0.28));
    const s = (0.75 + sin(p * Math.PI) * 0.35) * (1 - p * 0.32);

    c.save();
    c.globalAlpha = a;
    c.translate(x, y);
    c.rotate(ph.tilt + p * 0.45);
    c.scale(s, s);

    if (night) glow(c, 0, 0, 38, "#ffe8b4", 0.48);

    // 拍立得白边相纸
    c.fillStyle = "#fffdf8";
    c.strokeStyle = "#8a6652";
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(-22, -26, 44, 52, 4);
    c.fill();
    c.stroke();

    // 照片内温馨画幅（粉霞花门剪影 + 小爱心）
    const picGrad = c.createLinearGradient(-17, -21, 17, 11);
    picGrad.addColorStop(0, "#ffd8ea");
    picGrad.addColorStop(1, "#c8e6ff");
    c.fillStyle = picGrad;
    c.fillRect(-17, -21, 34, 32);

    fleck(c, 0, -5, 6.5, "#ff7aa8", true);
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

type Region = "shoot" | "album" | "gramophone" | "enter" | "sky";

function hitRegion(p: Point): Region {
  if (p.x > 420 && p.x < 940 && p.y > 620 && p.y < 840) return "shoot";
  if (p.x > 330 && p.x < 820 && p.y > 220 && p.y < 540) return "album";
  if (Math.hypot(p.x - GRAMOPHONE_X, p.y - GRAMOPHONE_Y) < 88) return "gramophone";
  if (p.x > 130 && p.x < 1130 && p.y > 540 && p.y < 1090) return "enter";
  return "sky";
}

function animateCameraIsland(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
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
    c.imageSmoothingQuality = "medium";
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const polaroids: FlyingPolaroid[] = [];
  const particles: FxParticle[] = [];
  let hovered: Region = "sky";

  let filmAngle = 0.4;
  let filmBoost = 0;
  let albumBoost = 0;
  let shutterFlash = 0;
  let poseSeed = 0;
  let autoShootTimer = 2.6;

  let clock = performance.now() / 1000;
  let last = performance.now();
  let lastTrail = -1;
  let frame = 0;

  const triggerShutter = () => {
    shutterFlash = 1.0;
    poseSeed += 1;
    if (polaroids.length < 4) {
      polaroids.push({
        p: 0,
        startX: 675 + (Math.random() - 0.5) * 35,
        startY: 670,
        tilt: (Math.random() - 0.5) * 0.45,
      });
    }
  };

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
        vy: -(r() * (trail ? 65 : 200) + (heart ? 170 : star ? 115 : 18)),
        radius: (trail ? 6 : star ? 11.5 : heart ? 16.5 : 8) * (0.76 + r() * 0.48),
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
    const area = hitRegion(p);
    hovered = area;

    if (!pressed && event.type === "pointermove" && clock - lastTrail > 0.13) {
      lastTrail = clock;
      emit(p, "trail", 1);
    }

    if (area === "shoot" && pressed) {
      event.stopPropagation();
      triggerShutter();
      autoShootTimer = 4.6;
      emit({ x: GIRL_X, y: GIRL_Y - 75 }, "heart", 3);
      emit({ x: BOY_X + 35, y: BOY_Y - 75 }, "star", 4);
    } else if (area === "album" && pressed) {
      event.stopPropagation();
      albumBoost = 1.0;
      filmBoost = Math.min(1.4, filmBoost + 0.9);
      emit({ x: ALBUM_CX, y: ALBUM_CY }, "star", 5);
    } else if (area === "gramophone" && pressed) {
      event.stopPropagation();
      filmBoost = Math.min(1.4, filmBoost + 0.8);
      emit({ x: GRAMOPHONE_X, y: GRAMOPHONE_Y - 16 }, "star", 4);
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
    if (!shouldRenderIslandFrame(now, last, focused, 4)) return;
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

    // 统一轻柔浮空岛起伏 + 左右微漂
    const floatPhase = t * 1.54 + 3.2;
    const lift = (1 - cos(floatPhase)) / 2;
    const drift = sin(floatPhase) * 1.3 * strength;
    canvas.style.translate =
      drift.toFixed(2) + "% " + (-5.5 * lift * strength).toFixed(2) + "%";

    // 金色电影胶片环顺畅持续公转
    filmAngle += (0.34 + filmBoost * 0.72) * dt * (reduced ? 0.65 : 1);
    filmBoost *= Math.exp(-1.4 * dt);
    albumBoost *= Math.exp(-1.2 * dt);
    shutterFlash *= Math.exp(-4.6 * dt);

    // 自动周期性「咔嚓」拍立得
    autoShootTimer -= dt;
    if (autoShootTimer <= 0) {
      autoShootTimer = 4.6;
      triggerShutter();
    }
    for (let i = polaroids.length - 1; i >= 0; i--) {
      polaroids[i].p += dt * 0.58;
      if (polaroids[i].p >= 1) polaroids.splice(i, 1);
    }

    c.clearRect(-PAD_X, -PAD_TOP, TOTAL_W, TOTAL_H + 2);

    // 1) 岛底暖金浮空星尘（12 颗清爽耐看）
    for (let i = 0; i < 12; i++) {
      const p = (t * 0.5 + random(i + 34)) % 1;
      const x = 160 + random(i + 66) * 930 + 18 * sin(i + t * 2);
      const y = 1172 - p * 240 - Math.abs(x - 627) * 0.3 + lift * 38;
      c.globalAlpha = sin(p * Math.PI) * 0.82;
      glow(c, x, y, 28, "#ffdb78", 0.72);
      fleck(c, x, y, 7.5 + 3.5 * sin(t * 3.2 + i), "#fffdf0");
    }
    c.globalAlpha = 1;

    // 2) 立体公转金色胶片环 —— 后半弧（优雅穿梭于岛屿与相簿背后！）
    drawOrbitingFilmstrip(c, filmAngle, "back", night, albumBoost);

    // 3) 时光影册花园浮空岛底图（Mipmap 锐利层） + 岩底悬垂金色流沙沙漏与折纸鹤 + 垂摆绿藤
    c.drawImage(pickMipCanvas(baseMips, currentBasePx), 0, 0, SIZE, SIZE);
    drawFloatingStones(c, t, strength, night);
    drawSwayVines(c, vineSprites, t, strength);

    // 5) 摊开精装相簿书光 + 翻页纸鸟 + 留声机音符
    drawAlbumAndGramophoneFx(c, t, albumBoost, night);

    // 6) 2 盏暖光灯具呼吸光晕
    for (const [i, [lx, ly, mult]] of LAMPS.entries()) {
      const pulse = 0.5 + 0.5 * sin(t * 3.8 + i * 2.0);
      glow(
        c,
        lx,
        ly,
        ((night ? 86 : 52) + pulse * 18) * mult,
        "#ffbe45",
        (night ? 0.56 : 0.24) + pulse * (night ? 0.32 : 0.14),
      );
      glow(c, lx, ly, (night ? 38 : 22) * mult, "#fffbe0", (night ? 0.86 : 0.5) * (0.75 + 0.25 * pulse));
    }

    // 7) 核心恋爱互动场景：男生举复古相机给花拱门下的女生拍照 + 拍立得飞入相簿！
    drawPhotoShootScene(c, t, shutterFlash, poseSeed, polaroids, night);

    // 8) 立体公转金色胶片环 —— 前半弧（优雅掠过岛屿前缘！）
    drawOrbitingFilmstrip(c, filmAngle, "front", night, albumBoost);

    // 9) 克制清爽交互粒子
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

export function CameraIsland({ image, name, isFocused, isNight, visualScale = 1 }: Props) {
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

    let dispose: (() => void) | undefined;
    const start = () => {
      if (!dispose) dispose = animateCameraIsland(canvas, img, state);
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
        className="camera-scene"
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
