import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";

interface OpeningSceneProps {
  daysTogether: number;
  startDateLabel?: string;
  musicUrl?: string;
  onEnter: () => void;
  onSignOut?: () => void;
}

interface AmbientHeart {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  depth: number;
  speedY: number;
  swayAmp: number;
  swaySpeed: number;
  rotation: number;
  rotSpeed: number;
  phase: number;
  alpha: number;
  glowBoost: number;
  spriteIndex: number;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  depth: number;
  speedY: number;
  driftX: number;
  phase: number;
  alpha: number;
  spriteIndex: number;
}

interface TrailParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  sprite: HTMLCanvasElement;
}

interface RippleWave {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

/** 静态常驻、随微风悠然斜飘并立体翻转的樱花花瓣 */
interface DriftingPetal {
  x: number;
  y: number;
  size: number;
  depth: number;
  vx: number;
  vy: number;
  waveAmp: number;
  waveSpeed: number;
  rotation: number;
  rotSpeed: number;
  flipSpeed: number;
  phase: number;
  alpha: number;
}

/** 随风与鼠标物理摇曳的前景草叶 */
interface SwayGrassBlade {
  xRatio: number;
  height: number;
  width: number;
  depth: number; // 0.65 中景 ~ 1.25 近景
  lean: number; // 自然微斜角
  bend: number;
  bendVel: number;
  phase: number;
  colorBase: string;
  colorTip: string;
  side: -1 | 1;
}

/** 随风与鼠标物理摇曳的精致动漫前景花朵 */
interface SwayFlowerStem {
  xRatio: number;
  stemHeight: number;
  headSize: number;
  depth: number;
  lean: number;
  bend: number;
  bendVel: number;
  phase: number;
  spriteIndex: number;
  petalCooldown: number;
  side: -1 | 1;
  hasLeaf: boolean;
}

/** 282 字节内联同步微缩底图（LQIP），首次冷启动第 0ms 同步铺底，杜绝白等割裂感 */
const OPENING_LQIP_DATA_URI =
  "data:image/webp;base64,UklGRhIBAABXRUJQVlA4IAYBAABwBwCdASowABsAPqE+m0kmIyKhMBqtUMAUCUAVJOsdsI/e40mpSpZRiTdRpCCfgvPFEyKbJdlaOr9wLonfyA+rVYOhgAD+5ztruizeJQrVGpnzfYRRzxFfPfv/iwTtzQdrHnsBcQ4WU3O6uvV7vAfO/xdFzvXjFFlaWgJkQzssjIS2k2JP2fFra41CNgN2jVEnosY2n7BOspKpHeu0S2pYDxieKULdSL9F3ePE+W8LPpqdU5816zcWezGSDnu8AUNco+mqZ7B4vmmJXroEwIq/kcaCVQAwolTgHGpZlqQrby4o+H/wJhI+V37lj9KLycTIdHHbSE4ZEg9JqCGqcUxpJoXJwAAA";

const HEART_PALETTES = [
  {
    fill: "rgba(255, 134, 178, 0.84)",
    outline: "rgba(255, 248, 252, 0.92)",
    glow: "rgba(255, 146, 188, 0.55)",
    kind: "filled" as const,
  },
  {
    fill: "rgba(255, 176, 206, 0.8)",
    outline: "rgba(255, 252, 254, 0.94)",
    glow: "rgba(255, 182, 212, 0.52)",
    kind: "filled" as const,
  },
  {
    fill: "rgba(255, 210, 226, 0.78)",
    outline: "rgba(255, 255, 255, 0.96)",
    glow: "rgba(255, 214, 232, 0.55)",
    kind: "filled" as const,
  },
  {
    fill: "rgba(255, 162, 182, 0.78)",
    outline: "rgba(255, 246, 250, 0.92)",
    glow: "rgba(255, 164, 190, 0.48)",
    kind: "filled" as const,
  },
  {
    fill: "transparent",
    outline: "rgba(255, 250, 253, 0.9)",
    glow: "rgba(255, 194, 218, 0.65)",
    kind: "outline" as const,
  },
];

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** 离屏预渲染 2D 柔光手绘爱心精灵 */
function createHeartSprite(
  fill: string,
  outline: string,
  glow: string,
  kind: "filled" | "outline",
): HTMLCanvasElement {
  const dim = 72;
  const canvas = document.createElement("canvas");
  canvas.width = dim;
  canvas.height = dim;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.translate(dim / 2, dim / 2 + 4);
  const s = 2.05;

  ctx.beginPath();
  ctx.moveTo(0, 5.2 * s);
  ctx.bezierCurveTo(-1.2 * s, 3.2 * s, -9.2 * s, -1.4 * s, -9.2 * s, -6.2 * s);
  ctx.bezierCurveTo(
    -9.2 * s,
    -10.8 * s,
    -5.2 * s,
    -13.2 * s,
    -1.8 * s,
    -11.4 * s,
  );
  ctx.bezierCurveTo(-0.6 * s, -10.7 * s, -0.1 * s, -9.6 * s, 0, -8.5 * s);
  ctx.bezierCurveTo(0.1 * s, -9.6 * s, 0.6 * s, -10.7 * s, 1.8 * s, -11.4 * s);
  ctx.bezierCurveTo(5.2 * s, -13.2 * s, 9.2 * s, -10.8 * s, 9.2 * s, -6.2 * s);
  ctx.bezierCurveTo(9.2 * s, -1.4 * s, 1.2 * s, 3.2 * s, 0, 5.2 * s);
  ctx.closePath();

  if (kind === "filled") {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 12;
    ctx.fillStyle = fill;
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = outline;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-3.7 * s, -7.2 * s, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.fill();
  } else {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = outline;
    ctx.stroke();
  }

  return canvas;
}

/** 离屏预渲染 256×256 仙气精致小花精灵（洁白铃兰花串 / 柔紫粉渐变花穗 / 冰蓝樱粉勿忘我花簇 / 含苞粉白小花蕾） */
function createFlowerSprite(
  kind: "lily" | "lavender" | "forgetmenot" | "bellbud",
): HTMLCanvasElement {
  const dim = 256;
  const canvas = document.createElement("canvas");
  canvas.width = dim;
  canvas.height = dim;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const c = dim / 2;
  ctx.translate(c, c);

  if (kind === "lily") {
    // 洁白垂坠铃兰花串：弯弯翠绿细拱枝 + 3 朵晶莹半透明小铃铛花
    ctx.translate(-12, 16);
    ctx.strokeStyle = "#6ca85e";
    ctx.lineWidth = 5.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 74);
    ctx.bezierCurveTo(-6, 4, 24, -68, 86, -54);
    ctx.stroke();

    const bells = [
      { bx: 18, by: -20, sc: 1.0, rot: 0.22 },
      { bx: 50, by: -44, sc: 0.88, rot: 0.34 },
      { bx: 82, by: -48, sc: 0.74, rot: 0.46 },
    ];

    for (const b of bells) {
      ctx.save();
      ctx.translate(b.bx, b.by);
      ctx.rotate(b.rot);
      ctx.scale(b.sc, b.sc);

      // 纤细小花柄
      ctx.strokeStyle = "#88c273";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.quadraticCurveTo(4, -6, 0, 4);
      ctx.stroke();

      // 铃兰花冠柔光与立体钟形花苞
      ctx.shadowColor = "rgba(150, 178, 220, 0.32)";
      ctx.shadowBlur = 12;
      const bellGrad = ctx.createLinearGradient(0, 0, 0, 44);
      bellGrad.addColorStop(0, "#e6f2e8");
      bellGrad.addColorStop(0.28, "#ffffff");
      bellGrad.addColorStop(0.85, "#fff8fc");
      bellGrad.addColorStop(1, "#ffe6f0");
      ctx.fillStyle = bellGrad;

      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.bezierCurveTo(-24, 4, -28, 28, -22, 42);
      ctx.quadraticCurveTo(-14, 36, -8, 44);
      ctx.quadraticCurveTo(0, 37, 8, 44);
      ctx.quadraticCurveTo(14, 36, 22, 42);
      ctx.bezierCurveTo(28, 28, 24, 4, 0, 2);
      ctx.closePath();
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
      ctx.lineWidth = 2;
      ctx.stroke();

      // 微露暖金小花蕊
      ctx.fillStyle = "#ffd96a";
      ctx.beginPath();
      ctx.arc(0, 42, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (kind === "lavender") {
    // 柔紫 × 樱粉渐变修长花穗（随风摆动极有线条灵气）
    ctx.translate(0, 18);
    ctx.strokeStyle = "#6aa45d";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 78);
    ctx.quadraticCurveTo(2, 0, 0, -86);
    ctx.stroke();

    const tiers = [
      { y: 38, spread: 24, sc: 1.05, c0: "#b58cf2", c1: "#f0dcff" },
      { y: 14, spread: 22, sc: 1.0, c0: "#c494f5", c1: "#f6e4ff" },
      { y: -10, spread: 19, sc: 0.92, c0: "#d89af6", c1: "#ffe8f7" },
      { y: -34, spread: 16, sc: 0.84, c0: "#ec9ee2", c1: "#fff0f8" },
      { y: -56, spread: 12, sc: 0.74, c0: "#f7add6", c1: "#fff6fb" },
      { y: -76, spread: 6, sc: 0.66, c0: "#ffc2e0", c1: "#ffffff" },
    ];

    for (const t of tiers) {
      for (const dir of [-1, 0, 1]) {
        if (t.y < -65 && dir !== 0) continue;
        ctx.save();
        ctx.translate(dir * t.spread, t.y + (dir === 0 ? -5 : 0));
        ctx.rotate(dir * 0.42);
        ctx.scale(t.sc, t.sc);
        ctx.shadowColor = "rgba(165, 118, 210, 0.25)";
        ctx.shadowBlur = 8;

        const g = ctx.createLinearGradient(0, 12, 0, -18);
        g.addColorStop(0, t.c0);
        g.addColorStop(1, t.c1);
        ctx.fillStyle = g;

        ctx.beginPath();
        ctx.ellipse(0, 0, 11.5, 16.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }
    }
  } else if (kind === "forgetmenot") {
    // 清透冰晶蓝 × 樱粉勿忘我三朵精致小星花簇
    const florets = [
      { fx: -30, fy: 16, sc: 0.88, c0: "#8ec5ff", c1: "#eef7ff" },
      { fx: 32, fy: 10, sc: 0.84, c0: "#ff9ec6", c1: "#fff2f8" },
      { fx: 2, fy: -26, sc: 1.02, c0: "#9cd0ff", c1: "#f6fbff" },
    ];

    for (const fl of florets) {
      ctx.save();
      ctx.translate(fl.fx, fl.fy);
      ctx.scale(fl.sc, fl.sc);
      ctx.shadowColor = "rgba(130, 165, 220, 0.26)";
      ctx.shadowBlur = 9;

      for (let p = 0; p < 5; p += 1) {
        ctx.save();
        ctx.rotate((p / 5) * Math.PI * 2 - Math.PI / 2);
        const g = ctx.createLinearGradient(0, -4, 0, -40);
        g.addColorStop(0, fl.c0);
        g.addColorStop(1, fl.c1);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.bezierCurveTo(-17, -14, -18, -36, 0, -40);
        ctx.bezierCurveTo(18, -36, 17, -14, 0, -4);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.88)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }

      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd65c";
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else {
    // 含苞微绽的粉白小桔梗 / 郁金香花蕾（秀气灵巧）
    ctx.translate(0, 14);
    ctx.shadowColor = "rgba(210, 96, 140, 0.24)";
    ctx.shadowBlur = 10;

    for (const dir of [-1, 1]) {
      ctx.save();
      const sg = ctx.createLinearGradient(0, 32, dir * 24, -68);
      sg.addColorStop(0, "#eb6f9e");
      sg.addColorStop(0.55, "#ffb8d2");
      sg.addColorStop(1, "#fff7fb");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(0, 32);
      ctx.bezierCurveTo(dir * 46, 16, dir * 48, -42, dir * 22, -72);
      ctx.bezierCurveTo(dir * 6, -58, dir * 6, -16, 0, 32);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    const cg = ctx.createLinearGradient(0, 34, 0, -80);
    cg.addColorStop(0, "#f278a7");
    cg.addColorStop(0.48, "#ffc6dc");
    cg.addColorStop(1, "#ffffff");
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(0, 34);
    ctx.bezierCurveTo(-34, 14, -32, -52, 0, -82);
    ctx.bezierCurveTo(32, -52, 34, 14, 0, 34);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // 翠绿精致小花萼
    ctx.fillStyle = "#6ca85c";
    ctx.beginPath();
    ctx.moveTo(-14, 24);
    ctx.quadraticCurveTo(0, 42, 14, 24);
    ctx.quadraticCurveTo(0, 30, -14, 24);
    ctx.fill();
  }

  return canvas;
}

/** 离屏预渲染柔粉樱花飘落花瓣精灵 */
function createPetalSprite(): HTMLCanvasElement {
  const dim = 48;
  const canvas = document.createElement("canvas");
  canvas.width = dim;
  canvas.height = dim;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.translate(dim / 2, dim / 2);
  const grad = ctx.createLinearGradient(0, -14, 0, 14);
  grad.addColorStop(0, "#fff5f9");
  grad.addColorStop(0.5, "#ffb6d1");
  grad.addColorStop(1, "#f27ea8");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.bezierCurveTo(-12, 6, -12, -10, -2.5, -14);
  ctx.lineTo(0, -10);
  ctx.lineTo(2.5, -14);
  ctx.bezierCurveTo(12, -10, 12, 6, 0, 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
  ctx.lineWidth = 1;
  ctx.stroke();
  return canvas;
}

/** 离屏预渲染 2D 四角星芒精灵 */
function createSparkleSprite(color: string): HTMLCanvasElement {
  const dim = 48;
  const canvas = document.createElement("canvas");
  canvas.width = dim;
  canvas.height = dim;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const c = dim / 2;
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.28, color);
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, dim, dim);

  ctx.save();
  ctx.translate(c, c);
  ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.quadraticCurveTo(1.5, -1.5, 16, 0);
  ctx.quadraticCurveTo(1.5, 1.5, 0, 16);
  ctx.quadraticCurveTo(-1.5, 1.5, -16, 0);
  ctx.quadraticCurveTo(-1.5, -1.5, 0, -16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  return canvas;
}

/** 离屏预渲染柔光散景圆斑 */
function createBokehSprite(inner: string, outer: string): HTMLCanvasElement {
  const dim = 48;
  const canvas = document.createElement("canvas");
  canvas.width = dim;
  canvas.height = dim;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const c = dim / 2;
  const grad = ctx.createRadialGradient(c, c, 1, c, c, c);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.45, outer);
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, dim, dim);
  return canvas;
}

/** 离屏预渲染鼠标暖粉柔光追光晕 */
function createCursorGlowSprite(): HTMLCanvasElement {
  const dim = 260;
  const canvas = document.createElement("canvas");
  canvas.width = dim;
  canvas.height = dim;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const c = dim / 2;
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, "rgba(255, 246, 250, 0.42)");
  grad.addColorStop(0.35, "rgba(255, 198, 224, 0.22)");
  grad.addColorStop(0.7, "rgba(255, 222, 206, 0.08)");
  grad.addColorStop(1, "rgba(255, 222, 206, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, dim, dim);
  return canvas;
}

/** 根据当前视口宽高动态生成左下与右下摇曳草叶与秀气仙气小花（完美适配手机、1080p 与 2560×1440 大屏） */
function createForegroundMeadow(
  viewWidth: number,
  viewHeight: number,
): {
  blades: SwayGrassBlade[];
  flowers: SwayFlowerStem[];
} {
  const blades: SwayGrassBlade[] = [];
  const flowers: SwayFlowerStem[] = [];

  const isCompact = viewWidth < 768;
  const widthFactor = Math.max(0.6, Math.min(2.0, viewWidth / 1440));
  const heightScale = Math.max(0.76, Math.min(1.42, viewHeight / 900));

  const grassColors = [
    { base: "#3e6c46", tip: "#8ec06b" },
    { base: "#4c7d4d", tip: "#b5da7d" },
    { base: "#578c52", tip: "#cde696" },
    { base: "#365f40", tip: "#7eb063" },
  ];

  // 草叶数量随视口宽度自适应加密（1440 宽约 78 根，2560 宽约 140 根）
  const bladeCount = Math.round((isCompact ? 42 : 78) * widthFactor);
  for (let i = 0; i < bladeCount; i += 1) {
    const isLeft = i % 2 === 0;
    const edgeBias = Math.pow(Math.random(), 1.28);
    const xRatio = isLeft
      ? -0.02 + edgeBias * 0.42
      : 1.02 - edgeBias * 0.42;
    const distFromEdge = isLeft ? Math.max(0, xRatio) : Math.max(0, 1 - xRatio);
    const edgeFactor = Math.max(0.3, 1 - distFromEdge * 1.95);
    const palette = grassColors[i % grassColors.length];
    const depth = 0.72 + Math.random() * 0.55;

    blades.push({
      xRatio,
      height: (40 + Math.random() * 82) * edgeFactor * heightScale,
      width: (2.3 + Math.random() * 3.2) * depth * Math.sqrt(heightScale),
      depth,
      lean:
        (isLeft ? 1 : -1) * (0.04 + Math.random() * 0.2) +
        (Math.random() - 0.5) * 0.12,
      bend: 0,
      bendVel: 0,
      phase: Math.random() * Math.PI * 2,
      colorBase: palette.base,
      colorTip: palette.tip,
      side: isLeft ? -1 : 1,
    });
  }

  // 按深度排序，远草先画、近草后画
  blades.sort((a, b) => a.depth - b.depth);

  // 左右两侧花海按实际屏幕宽度动态排布（1440 宽每侧 ~10 朵，2560 宽每侧 ~18 朵），避开中间 35%~65% 人物与提示条
  const sideSpanRatio = isCompact ? 0.25 : 0.34;
  const sidePixelWidth = viewWidth * sideSpanRatio;
  const perSideCount = Math.max(
    5,
    Math.min(22, Math.round(sidePixelWidth / (isCompact ? 44 : 48))),
  );
  const spritePattern = [1, 0, 2, 3, 0, 1, 2, 3];

  for (const side of [-1, 1] as const) {
    for (let i = 0; i < perSideCount; i += 1) {
      const t = perSideCount === 1 ? 0.5 : i / (perSideCount - 1);
      const jitter = (((i * 37) % 11) - 5) * 0.0022;
      const distFromEdge = Math.max(
        0.014,
        Math.min(sideSpanRatio, 0.018 + t * (sideSpanRatio - 0.022) + jitter),
      );
      const xRatio = side === -1 ? distFromEdge : 1 - distFromEdge;

      const slopeFactor = 1.06 - t * 0.44;
      const isFrontRow = i % 2 === 1;
      const baseHeight = isFrontRow
        ? 48 + ((i * 23) % 26)
        : 76 + ((i * 29) % 36);
      const baseSize = isFrontRow
        ? 30 + ((i * 17) % 12)
        : 38 + ((i * 19) % 15);
      const depth = isFrontRow
        ? 1.08 + ((i * 7) % 14) * 0.01
        : 0.84 + ((i * 11) % 20) * 0.01;
      const spriteIndex =
        spritePattern[(i + (side === 1 ? 2 : 0)) % spritePattern.length];

      flowers.push({
        xRatio,
        stemHeight: baseHeight * slopeFactor * heightScale,
        headSize: baseSize * Math.max(0.75, slopeFactor) * heightScale,
        depth,
        lean: -side * (0.03 + ((i * 13) % 8) * 0.01),
        bend: 0,
        bendVel: 0,
        phase: (i * 1.17 + (side === 1 ? 2.1 : 0)) % (Math.PI * 2),
        spriteIndex,
        petalCooldown: 0,
        side,
        hasLeaf: spriteIndex !== 0,
      });
    }
  }

  flowers.sort((a, b) => a.depth - b.depth);
  return { blades, flowers };
}

function SweetHeart2DIcon({
  onHoverBurst,
}: {
  onHoverBurst: (x: number, y: number) => void;
}) {
  return (
    <span
      className="opening-heart-badge"
      aria-hidden="true"
      onPointerEnter={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        onHoverBurst(rect.left + rect.width / 2, rect.top + rect.height / 2);
      }}
    >
      <span className="opening-heart-aura" />
      <span className="opening-heart-sparkle is-one" />
      <span className="opening-heart-sparkle is-two" />
      <svg className="opening-heart-svg" viewBox="0 0 100 92" fill="none">
        <defs>
          <linearGradient id="animeHeart2d" x1="16%" y1="10%" x2="86%" y2="88%">
            <stop offset="0%" stopColor="#ffb3cf" />
            <stop offset="48%" stopColor="#ff73a5" />
            <stop offset="100%" stopColor="#ea4d86" />
          </linearGradient>
        </defs>
        <path
          d="M50 86C48 86 46 85.2 44.5 83.9C26.8 68.6 8 53 8 31.2C8 16.2 19.6 6 33.4 6C41.4 6 47.2 9.8 50 15.2C52.8 9.8 58.6 6 66.6 6C80.4 6 92 16.2 92 31.2C92 53 73.2 68.6 55.5 83.9C54 85.2 52 86 50 86Z"
          fill="url(#animeHeart2d)"
          stroke="rgba(255, 255, 255, 0.92)"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <path
          d="M23 30C23 21.5 29.2 16.2 36.2 16.2"
          stroke="rgba(255, 255, 255, 0.88)"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <circle cx="25.5" cy="39" r="2.3" fill="rgba(255, 255, 255, 0.82)" />
      </svg>
    </span>
  );
}

export function OpeningScene({
  daysTogether,
  startDateLabel = "2026.06.13",
  musicUrl,
  onEnter,
  onSignOut,
}: OpeningSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneLayerRef = useRef<HTMLDivElement | null>(null);
  const portalGlowRef = useRef<HTMLDivElement | null>(null);
  const headerLayerRef = useRef<HTMLElement | null>(null);
  const lightVeilRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const burstFnRef = useRef<((x: number, y: number, count?: number) => void) | null>(
    null,
  );
  const transitionRef = useRef<{
    active: boolean;
    startedAt: number;
    completed: boolean;
  }>({
    active: false,
    startedAt: 0,
    completed: false,
  });
  const onEnterRef = useRef(onEnter);
  onEnterRef.current = onEnter;

  const [isEntering, setIsEntering] = useState(false);
  const [isPlayingMusic, setIsPlayingMusic] = useState(false);
  const hasMusic = Boolean(musicUrl?.trim());

  const triggerEnter = useCallback((clientX: number, clientY: number) => {
    if (transitionRef.current.active) {
      return;
    }

    transitionRef.current.active = true;
    transitionRef.current.startedAt = performance.now();
    setIsEntering(true);
    burstFnRef.current?.(clientX, clientY, 22);
  }, []);

  const handleStageClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    triggerEnter(event.clientX, event.clientY);
  };

  const handleStageKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      triggerEnter(window.innerWidth / 2, window.innerHeight / 2);
    }
  };

  const handleHeartHoverBurst = useCallback((x: number, y: number) => {
    burstFnRef.current?.(x, y, 9);
  }, []);

  const toggleMusic = async (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (!audioRef.current || !hasMusic) {
      return;
    }

    if (isPlayingMusic) {
      audioRef.current.pause();
      setIsPlayingMusic(false);
      return;
    }

    try {
      await audioRef.current.play();
      setIsPlayingMusic(true);
    } catch {
      setIsPlayingMusic(false);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) {
      return;
    }

    // 一次性离屏预渲染全部 Retina 2D 精灵贴图（爱心 + 4种精致花朵 + 飘落花瓣 + 星芒 + 光斑）
    const heartSprites = HEART_PALETTES.map((p) =>
      createHeartSprite(p.fill, p.outline, p.glow, p.kind),
    );
    const flowerSprites = [
      createFlowerSprite("lily"),
      createFlowerSprite("lavender"),
      createFlowerSprite("forgetmenot"),
      createFlowerSprite("bellbud"),
    ];
    const petalSprite = createPetalSprite();
    const sparkleSprites = [
      createSparkleSprite("rgba(255, 220, 236, 0.72)"),
      createSparkleSprite("rgba(255, 240, 206, 0.72)"),
      createSparkleSprite("rgba(218, 236, 255, 0.72)"),
    ];
    const bokehSprites = [
      createBokehSprite("rgba(255, 255, 255, 0.95)", "rgba(255, 226, 240, 0.35)"),
      createBokehSprite("rgba(255, 248, 230, 0.92)", "rgba(255, 222, 186, 0.32)"),
    ];
    const cursorGlowSprite = createCursorGlowSprite();

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let isCompact = width < 768;
    let heightScale = Math.max(0.76, Math.min(1.42, height / 900));
    let widthFactor = Math.max(0.65, Math.min(1.85, width / 1440));
    let meadow = createForegroundMeadow(width, height);

    const createHeart = (randomY: boolean): AmbientHeart => {
      const depth = 0.36 + Math.random() * 0.64;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : height + 36 + Math.random() * 70,
        vx: 0,
        vy: 0,
        size: (18 + Math.random() * 26) * depth * heightScale,
        depth,
        speedY: (38 + Math.random() * 48) * depth * heightScale,
        swayAmp: (15 + Math.random() * 28) * depth * heightScale,
        swaySpeed: 0.78 + Math.random() * 0.95,
        rotation: (Math.random() - 0.5) * 0.45,
        rotSpeed: (Math.random() - 0.5) * 0.62,
        phase: Math.random() * Math.PI * 2,
        alpha: (0.46 + Math.random() * 0.4) * (0.58 + depth * 0.42),
        glowBoost: 0,
        spriteIndex: Math.floor(Math.random() * heartSprites.length),
      };
    };

    const createMote = (): AmbientMote => {
      const depth = 0.32 + Math.random() * 0.68;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: 0,
        vy: 0,
        size: (10 + Math.random() * 14) * depth * heightScale,
        depth,
        speedY: (10 + Math.random() * 18) * depth * heightScale,
        driftX: (Math.random() - 0.5) * 14,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.3 + Math.random() * 0.48,
        spriteIndex: Math.floor(Math.random() * bokehSprites.length),
      };
    };

    const createDriftingPetal = (initialRandom: boolean): DriftingPetal => {
      const depth = 0.5 + Math.random() * 0.65;
      const startFromArch = Math.random() < 0.36;
      const x = initialRandom
        ? Math.random() * width
        : startFromArch
          ? width * (0.34 + Math.random() * 0.32)
          : -30 - Math.random() * 60;
      const y = initialRandom
        ? height * (0.14 + Math.random() * 0.8)
        : startFromArch
          ? height * (0.28 + Math.random() * 0.28)
          : height * (0.32 + Math.random() * 0.62);
      return {
        x,
        y,
        size: (14 + Math.random() * 13) * depth * heightScale,
        depth,
        vx: (38 + Math.random() * 44) * depth * Math.sqrt(widthFactor),
        vy: (-16 + Math.random() * 28) * depth * heightScale,
        waveAmp: (18 + Math.random() * 24) * heightScale,
        waveSpeed: 1.1 + Math.random() * 1.1,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 1.8,
        flipSpeed: 1.6 + Math.random() * 2.0,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.62 + Math.random() * 0.32,
      };
    };

    let hearts: AmbientHeart[] = [];
    let motes: AmbientMote[] = [];
    let driftingPetals: DriftingPetal[] = [];
    const trails: TrailParticle[] = [];
    const ripples: RippleWave[] = [];

    const rebuildSceneDensity = () => {
      isCompact = width < 768;
      heightScale = Math.max(0.76, Math.min(1.42, height / 900));
      widthFactor = Math.max(0.65, Math.min(1.85, width / 1440));
      meadow = createForegroundMeadow(width, height);

      const heartCount = Math.round((isCompact ? 38 : 66) * Math.min(1.6, widthFactor));
      const moteCount = Math.round((isCompact ? 34 : 60) * Math.min(1.6, widthFactor));
      const petalCount = Math.round((isCompact ? 12 : 20) * Math.min(1.6, widthFactor));

      hearts = Array.from({ length: heartCount }, () => createHeart(true));
      motes = Array.from({ length: moteCount }, () => createMote());
      driftingPetals = Array.from({ length: petalCount }, () =>
        createDriftingPetal(true),
      );
    };

    let resizeDebounce: number | null = null;
    const resize = () => {
      const prevW = width;
      const prevH = height;
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (Math.abs(width - prevW) > 60 || Math.abs(height - prevH) > 60) {
        if (resizeDebounce) window.clearTimeout(resizeDebounce);
        resizeDebounce = window.setTimeout(() => {
          rebuildSceneDensity();
        }, 160);
      }
    };

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    rebuildSceneDensity();

    const spawnPetal = (x: number, y: number, windVx: number) => {
      trails.push({
        x,
        y,
        vx: windVx * 0.45 + (Math.random() - 0.5) * 55,
        vy: -50 - Math.random() * 65,
        size: 13 + Math.random() * 11,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 4.2,
        life: 0,
        maxLife: 1.2 + Math.random() * 0.7,
        sprite: petalSprite,
      });
      if (trails.length > 170) {
        trails.splice(0, trails.length - 170);
      }
    };

    const spawnBurst = (x: number, y: number, count = 18) => {
      ripples.push({ x, y, life: 0, maxLife: 0.78 });
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const speed = 75 + Math.random() * 175;
        const mod = i % 4;
        const sprite =
          mod === 0
            ? sparkleSprites[Math.floor(Math.random() * sparkleSprites.length)]
            : mod === 1
              ? petalSprite
              : heartSprites[Math.floor(Math.random() * heartSprites.length)];
        trails.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 28,
          size: mod === 0 ? 14 + Math.random() * 14 : 15 + Math.random() * 15,
          rotation: (Math.random() - 0.5) * 0.8,
          rotSpeed: (Math.random() - 0.5) * 3.0,
          life: 0,
          maxLife: 0.65 + Math.random() * 0.5,
          sprite,
        });
      }
      if (trails.length > 170) {
        trails.splice(0, trails.length - 170);
      }
    };

    burstFnRef.current = spawnBurst;

    const pointer = {
      active: false,
      x: width / 2,
      y: height / 2,
      vx: 0,
      vy: 0,
      smoothX: width / 2,
      smoothY: height / 2,
      normX: 0,
      normY: 0,
      smoothNormX: 0,
      smoothNormY: 0,
      lastTrailX: width / 2,
      lastTrailY: height / 2,
      lastMoveX: width / 2,
      lastMoveY: height / 2,
      glowOpacity: 0,
    };

    const handlePointerMove = (event: PointerEvent) => {
      const px = event.clientX;
      const py = event.clientY;
      pointer.vx = Math.max(-900, Math.min(900, (px - pointer.lastMoveX) * 28));
      pointer.vy = Math.max(-900, Math.min(900, (py - pointer.lastMoveY) * 28));
      pointer.lastMoveX = px;
      pointer.lastMoveY = py;

      pointer.active = true;
      pointer.x = px;
      pointer.y = py;
      pointer.normX = (px / width) * 2 - 1;
      pointer.normY = (py / height) * 2 - 1;

      if (transitionRef.current.active) {
        return;
      }

      const dx = px - pointer.lastTrailX;
      const dy = py - pointer.lastTrailY;
      const dist = Math.hypot(dx, dy);

      if (dist >= 10) {
        pointer.lastTrailX = px;
        pointer.lastTrailY = py;

        const spawnCount = dist > 34 ? 2 : 1;
        for (let i = 0; i < spawnCount; i += 1) {
          const isHeart = Math.random() < 0.52;
          const sprite = isHeart
            ? heartSprites[Math.floor(Math.random() * heartSprites.length)]
            : sparkleSprites[Math.floor(Math.random() * sparkleSprites.length)];
          trails.push({
            x: px + (Math.random() - 0.5) * 14,
            y: py + (Math.random() - 0.5) * 14,
            vx: dx * 0.85 + (Math.random() - 0.5) * 34,
            vy: dy * 0.65 - 24 - Math.random() * 26,
            size: isHeart ? 12 + Math.random() * 14 : 11 + Math.random() * 12,
            rotation: (Math.random() - 0.5) * 0.7,
            rotSpeed: (Math.random() - 0.5) * 2.2,
            life: 0,
            maxLife: 0.65 + Math.random() * 0.45,
            sprite,
          });
        }

        if (trails.length > 150) {
          trails.splice(0, trails.length - 150);
        }
      }
    };

    const handlePointerLeave = () => {
      pointer.active = false;
      pointer.normX = 0;
      pointer.normY = 0;
    };

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerleave", handlePointerLeave);

    let frameId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    const animate = (now: number) => {
      frameId = window.requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      const lerpFactor = 1 - Math.exp(-dt * 6.5);
      pointer.smoothX += (pointer.x - pointer.smoothX) * (1 - Math.exp(-dt * 14));
      pointer.smoothY += (pointer.y - pointer.smoothY) * (1 - Math.exp(-dt * 14));
      pointer.smoothNormX += (pointer.normX - pointer.smoothNormX) * lerpFactor;
      pointer.smoothNormY += (pointer.normY - pointer.smoothNormY) * lerpFactor;
      pointer.vx *= Math.exp(-dt * 8);
      pointer.vy *= Math.exp(-dt * 8);
      pointer.glowOpacity +=
        ((pointer.active && !transitionRef.current.active ? 1 : 0) -
          pointer.glowOpacity) *
        (1 - Math.exp(-dt * 6));

      const portalCenterX = width * 0.5;
      const portalCenterY = height * 0.56;

      let warpProgress = 0;
      let warpEased = 0;

      if (transitionRef.current.active) {
        const durationMs = 1080;
        warpProgress = Math.min(
          (now - transitionRef.current.startedAt) / durationMs,
          1,
        );
        warpEased = easeInOutCubic(warpProgress);

        // 纯 2D GPU 推进：极高锐度 + 满帧丝滑穿门
        if (sceneLayerRef.current) {
          const scale = 1.0 + warpEased * 0.58;
          const tx = -pointer.smoothNormX * 14 * (1 - warpEased);
          const ty = -pointer.smoothNormY * 8 * (1 - warpEased) - warpEased * 16;
          sceneLayerRef.current.style.transform = `translate3d(${tx.toFixed(
            2,
          )}px, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        }

        if (portalGlowRef.current) {
          const glowScale = 1.0 + warpEased * 2.2;
          portalGlowRef.current.style.transform = `translate3d(-50%, -50%, 0) scale(${glowScale.toFixed(
            3,
          )})`;
          portalGlowRef.current.style.opacity = String(
            Math.min(1, 0.58 + warpEased * 0.55),
          );
        }

        if (lightVeilRef.current) {
          const veilOpacity = smoothstep(0.56, 0.98, warpProgress);
          lightVeilRef.current.style.opacity = veilOpacity.toFixed(3);
        }

        if (warpProgress >= 1 && !transitionRef.current.completed) {
          transitionRef.current.completed = true;
          onEnterRef.current();
          return;
        }
      } else {
        // 无 3D rotate 模糊：纯 2D 精准平移 + 极克制微呼吸（1.00 ~ 1.012），保持 2.7K 锐利画质
        const breatheScale = 1.006 + Math.sin(elapsed * 0.34) * 0.006;
        if (sceneLayerRef.current) {
          const tx = -pointer.smoothNormX * 14;
          const ty = -pointer.smoothNormY * 8;
          sceneLayerRef.current.style.transform = `translate3d(${tx.toFixed(
            2,
          )}px, ${ty.toFixed(2)}px, 0) scale(${breatheScale.toFixed(4)})`;
        }

        if (headerLayerRef.current) {
          const hx = pointer.smoothNormX * 8;
          const hy = pointer.smoothNormY * 5;
          headerLayerRef.current.style.transform = `translate3d(${hx.toFixed(
            2,
          )}px, ${hy.toFixed(2)}px, 0)`;
        }

        if (portalGlowRef.current) {
          const breatheGlow = 0.96 + Math.sin(elapsed * 1.25) * 0.07;
          const breatheOpacity = 0.48 + Math.sin(elapsed * 1.25) * 0.2;
          portalGlowRef.current.style.transform = `translate3d(-50%, -50%, 0) scale(${breatheGlow.toFixed(
            3,
          )})`;
          portalGlowRef.current.style.opacity = breatheOpacity.toFixed(3);
        }
      }

      ctx.clearRect(0, 0, width, height);

      // 1. 鼠标柔光追光晕
      if (pointer.glowOpacity > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = pointer.glowOpacity * 0.68;
        const glowSize = isCompact ? 180 : 250;
        ctx.drawImage(
          cursorGlowSprite,
          pointer.smoothX - glowSize / 2,
          pointer.smoothY - glowSize / 2,
          glowSize,
          glowSize,
        );
        ctx.restore();
      }

      // 2. 散景微光粒子
      for (const m of motes) {
        if (transitionRef.current.active) {
          const dx = m.x - portalCenterX;
          const dy = m.y - portalCenterY;
          const rush = (2.6 + warpEased * 10) * m.depth * dt;
          m.x += dx * rush;
          m.y += dy * rush;
        } else {
          m.y -= m.speedY * dt;
          m.x += m.driftX * dt;

          if (pointer.active) {
            const dx = m.x - pointer.smoothX;
            const dy = m.y - pointer.smoothY;
            const distSq = dx * dx + dy * dy;
            if (distSq < 19600 && distSq > 1) {
              const dist = Math.sqrt(distSq);
              const force = (1 - dist / 140) * 140 * m.depth;
              m.vx += (dx / dist) * force * dt;
              m.vy += (dy / dist) * force * dt;
            }
          }

          m.vx *= Math.exp(-dt * 3.8);
          m.vy *= Math.exp(-dt * 3.8);
          m.x += m.vx * dt;
          m.y += m.vy * dt;

          if (m.y < -16) {
            m.y = height + 16;
            m.x = Math.random() * width;
          }
          if (m.x < -16) m.x = width + 16;
          if (m.x > width + 16) m.x = -16;
        }

        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 2.2 + m.phase);
        const px = m.x - pointer.smoothNormX * 22 * m.depth * (1 - warpEased);
        const py = m.y - pointer.smoothNormY * 14 * m.depth * (1 - warpEased);
        const drawSize = m.size * (1 + warpEased * 0.9 * m.depth);

        ctx.globalAlpha = Math.max(
          0,
          m.alpha * twinkle * (1 - warpEased * 0.35),
        );
        ctx.drawImage(
          bokehSprites[m.spriteIndex],
          px - drawSize / 2,
          py - drawSize / 2,
          drawSize,
          drawSize,
        );
      }

      // 3. 漫天 2D 柔光手绘爱心
      for (let i = 0; i < hearts.length; i += 1) {
        const h = hearts[i];

        if (transitionRef.current.active) {
          const dx = h.x - portalCenterX;
          const dy = h.y - portalCenterY;
          const rush = (2.8 + warpEased * 11.5) * h.depth * dt;
          h.x += dx * rush;
          h.y += dy * rush;
          h.rotation += h.rotSpeed * dt * 2.5;
        } else {
          h.y -= h.speedY * dt;
          h.rotation += h.rotSpeed * dt;

          if (pointer.active) {
            const swayPreview =
              Math.sin(elapsed * h.swaySpeed + h.phase) * h.swayAmp;
            const curX = h.x + swayPreview;
            const dx = curX - pointer.smoothX;
            const dy = h.y - pointer.smoothY;
            const distSq = dx * dx + dy * dy;
            if (distSq < 25600 && distSq > 1) {
              const dist = Math.sqrt(distSq);
              const ratio = 1 - dist / 160;
              const force = ratio * 220 * h.depth;
              h.vx += (dx / dist) * force * dt;
              h.vy += (dy / dist) * force * dt;
              h.glowBoost = Math.min(1, h.glowBoost + ratio * dt * 7);
            }
          }

          h.glowBoost *= Math.exp(-dt * 3.2);
          h.vx *= Math.exp(-dt * 3.4);
          h.vy *= Math.exp(-dt * 3.4);
          h.x += h.vx * dt;
          h.y += h.vy * dt;

          if (h.y < -48) {
            hearts[i] = createHeart(false);
            continue;
          }
        }

        const swayX =
          Math.sin(elapsed * h.swaySpeed + h.phase) * h.swayAmp * (1 - warpEased);
        const px =
          h.x + swayX - pointer.smoothNormX * 34 * h.depth * (1 - warpEased);
        const py = h.y - pointer.smoothNormY * 20 * h.depth * (1 - warpEased);

        const edgeFade = transitionRef.current.active
          ? 1
          : Math.min(1, (height - h.y + 44) / 110) *
            Math.min(1, (h.y + 36) / 115);
        const breath = 1 + Math.sin(elapsed * 2.4 + h.phase) * 0.075;
        const drawSize =
          h.size *
          breath *
          (1 + h.glowBoost * 0.24) *
          (1 + warpEased * 1.35 * h.depth);
        const alpha = Math.min(
          1,
          Math.max(0, (h.alpha + h.glowBoost * 0.28) * edgeFade),
        );

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(
          h.rotation + Math.sin(elapsed * h.swaySpeed + h.phase) * 0.14,
        );
        ctx.globalAlpha = alpha;
        ctx.drawImage(
          heartSprites[h.spriteIndex],
          -drawSize / 2,
          -drawSize / 2,
          drawSize,
          drawSize,
        );
        ctx.restore();
      }

      // 3.5 静态常驻、随微风斜向飘过屏幕并 3D 立体翻转的柔粉樱花瓣
      for (let i = 0; i < driftingPetals.length; i += 1) {
        const dp = driftingPetals[i];
        if (transitionRef.current.active) {
          const dx = dp.x - portalCenterX;
          const dy = dp.y - portalCenterY;
          const rush = (2.8 + warpEased * 11) * dp.depth * dt;
          dp.x += dx * rush;
          dp.y += dy * rush;
        } else {
          const breezeGust =
            1 + 0.45 * Math.max(0, Math.sin(elapsed * 0.9 - dp.x * 0.003));
          dp.x += dp.vx * breezeGust * dt;
          dp.y +=
            (dp.vy + Math.sin(elapsed * dp.waveSpeed + dp.phase) * dp.waveAmp) *
            dt;
          dp.rotation += dp.rotSpeed * dt;

          if (pointer.active) {
            const dx = dp.x - pointer.smoothX;
            const dy = dp.y - pointer.smoothY;
            const distSq = dx * dx + dy * dy;
            if (distSq < 22500 && distSq > 1) {
              const dist = Math.sqrt(distSq);
              const push = (1 - dist / 150) * 190 * dp.depth;
              dp.x += (dx / dist) * push * dt;
              dp.y += (dy / dist) * push * dt;
            }
          }

          if (dp.x > width + 50 || dp.y < -50 || dp.y > height + 50) {
            driftingPetals[i] = createDriftingPetal(false);
            continue;
          }
        }

        const px =
          dp.x - pointer.smoothNormX * 30 * dp.depth * (1 - warpEased);
        const py =
          dp.y - pointer.smoothNormY * 18 * dp.depth * (1 - warpEased);
        const flipScale =
          0.32 + 0.68 * Math.abs(Math.cos(elapsed * dp.flipSpeed + dp.phase));
        const drawSize = dp.size * (1 + warpEased * 1.1 * dp.depth);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(dp.rotation);
        ctx.scale(1, flipScale);
        ctx.globalAlpha = dp.alpha * (1 - warpEased * 0.25);
        ctx.drawImage(
          petalSprite,
          -drawSize / 2,
          -drawSize / 2,
          drawSize,
          drawSize,
        );
        ctx.restore();
      }

      // 4. 前景随风 & 随鼠标物理摇曳的草地与秀气仙气小花（明显阵风波浪 + 点击穿门向两侧分开）
      const globalMouseWind = pointer.smoothNormX * 0.16 + (pointer.vx / 900) * 0.22;
      const meadowBaseY = height + 8 + warpEased * 95;
      const meadowAlpha = Math.max(0, 1 - smoothstep(0.55, 0.96, warpProgress));

      if (meadowAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = meadowAlpha;

        // 4a. 绘制柔性弯曲摇曳草叶（带从左向右传递的明显阵风起伏）
        for (const blade of meadow.blades) {
          const parallaxX = -pointer.smoothNormX * 26 * blade.depth;
          const warpSpreadX = blade.side * warpEased * width * 0.22 * blade.depth;
          const baseX = blade.xRatio * width + parallaxX + warpSpreadX;
          const baseY = meadowBaseY;

          // 常驻柔风 + 从左往右扫过草坡的周期性阵风波（肉眼清晰可见）
          const travelingGust =
            Math.pow(
              Math.max(0, Math.sin(elapsed * 1.15 - blade.xRatio * 4.2)),
              2,
            ) * 0.26;
          const windWave =
            Math.sin(elapsed * 1.9 - blade.xRatio * 7.2 + blade.phase) * 0.22 +
            Math.sin(elapsed * 3.1 + blade.phase) * 0.08 +
            travelingGust;
          let targetBend = blade.lean + windWave + globalMouseWind * blade.depth * 0.7;

          // 鼠标直接拂过草叶时的弹性弯折互动
          if (pointer.active && !transitionRef.current.active) {
            const tipApproxY = baseY - blade.height * 0.72;
            const dx = baseX - pointer.smoothX;
            const dy = tipApproxY - pointer.smoothY;
            const dist = Math.hypot(dx, dy);
            const radius = 200;
            if (dist < radius) {
              const influence = Math.pow(1 - dist / radius, 1.5);
              const pushDir =
                Math.abs(pointer.vx) > 25
                  ? Math.sign(pointer.vx)
                  : dx >= 0
                    ? 1
                    : -1;
              targetBend +=
                pushDir * influence * (0.52 + Math.min(0.42, Math.abs(pointer.vx) / 700));
            }
          }

          // 更高的弹性灵敏度，完整传递微风阵浪幅度
          const stiffness = 34;
          const damping = 5.0;
          const accel = (targetBend - blade.bend) * stiffness - blade.bendVel * damping;
          blade.bendVel += accel * dt;
          blade.bend += blade.bendVel * dt;

          const h = blade.height * (1 + warpEased * 0.35);
          const tipX = baseX + Math.sin(blade.bend) * h;
          const tipY = baseY - Math.cos(blade.bend * 0.78) * h;
          const ctrlX = baseX + Math.sin(blade.bend * 0.45) * h * 0.52;
          const ctrlY = baseY - h * 0.56;

          const grad = ctx.createLinearGradient(baseX, baseY, tipX, tipY);
          grad.addColorStop(0, blade.colorBase);
          grad.addColorStop(1, blade.colorTip);

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(baseX - blade.width, baseY);
          ctx.quadraticCurveTo(
            ctrlX - blade.width * 0.45,
            ctrlY,
            tipX,
            tipY,
          );
          ctx.quadraticCurveTo(
            ctrlX + blade.width * 0.45,
            ctrlY,
            baseX + blade.width,
            baseY,
          );
          ctx.closePath();
          ctx.fill();
        }

        // 4b. 绘制摇曳细茎与秀气仙气小花（铃兰/薰衣草/勿忘我/花蕾）
        for (const flower of meadow.flowers) {
          flower.petalCooldown = Math.max(0, flower.petalCooldown - dt);

          const parallaxX = -pointer.smoothNormX * 32 * flower.depth;
          const warpSpreadX = flower.side * warpEased * width * 0.26 * flower.depth;
          const baseX = flower.xRatio * width + parallaxX + warpSpreadX;
          const baseY = meadowBaseY;

          const travelingGust =
            Math.pow(
              Math.max(0, Math.sin(elapsed * 1.15 - flower.xRatio * 4.2)),
              2,
            ) * 0.28;
          const windWave =
            Math.sin(elapsed * 1.75 - flower.xRatio * 6.5 + flower.phase) * 0.24 +
            Math.sin(elapsed * 2.9 + flower.phase) * 0.08 +
            travelingGust;
          let targetBend =
            flower.lean + windWave + globalMouseWind * flower.depth * 0.75;

          let brushedHard = false;
          const h = flower.stemHeight * (1 + warpEased * 0.38);
          const estHeadX = baseX + Math.sin(flower.bend) * h;
          const estHeadY = baseY - Math.cos(flower.bend * 0.8) * h;

          if (pointer.active && !transitionRef.current.active) {
            const dx = estHeadX - pointer.smoothX;
            const dy = estHeadY - pointer.smoothY;
            const dist = Math.hypot(dx, dy);
            const radius = 190;
            if (dist < radius) {
              const influence = Math.pow(1 - dist / radius, 1.45);
              const pushDir =
                Math.abs(pointer.vx) > 25
                  ? Math.sign(pointer.vx)
                  : dx >= 0
                    ? 1
                    : -1;
              targetBend +=
                pushDir *
                influence *
                (0.56 + Math.min(0.45, Math.abs(pointer.vx) / 680));

              if (dist < 100 && Math.abs(pointer.vx) > 70 && flower.petalCooldown <= 0) {
                brushedHard = true;
                flower.petalCooldown = 0.7;
              }
            }
          }

          const stiffness = 30;
          const damping = 4.3;
          const accel = (targetBend - flower.bend) * stiffness - flower.bendVel * damping;
          flower.bendVel += accel * dt;
          flower.bend += flower.bendVel * dt;

          const headX = baseX + Math.sin(flower.bend) * h;
          const headY = baseY - Math.cos(flower.bend * 0.82) * h;
          const ctrlX = baseX + Math.sin(flower.bend * 0.42) * h * 0.54;
          const ctrlY = baseY - h * 0.55;

          if (brushedHard) {
            spawnPetal(headX, headY, pointer.vx);
            if (Math.random() > 0.4) {
              spawnPetal(headX + (Math.random() - 0.5) * 14, headY, pointer.vx * 0.8);
            }
          }

          // 纤细秀气柔绿花茎
          const stemGrad = ctx.createLinearGradient(baseX, baseY, headX, headY);
          stemGrad.addColorStop(0, "#3b6941");
          stemGrad.addColorStop(0.65, "#6ba35a");
          stemGrad.addColorStop(1, "#98ca74");
          ctx.strokeStyle = stemGrad;
          ctx.lineWidth = Math.max(1.8, 2.4 * flower.depth);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(baseX, baseY);
          ctx.quadraticCurveTo(ctrlX, ctrlY, headX, headY);
          ctx.stroke();

          // 秀气双弧小嫩叶
          if (flower.hasLeaf) {
            const leaf1X = baseX * 0.42 + ctrlX * 0.48 + headX * 0.1;
            const leaf1Y = baseY * 0.42 + ctrlY * 0.48 + headY * 0.1;
            const leaf2X = baseX * 0.18 + ctrlX * 0.56 + headX * 0.26;
            const leaf2Y = baseY * 0.18 + ctrlY * 0.56 + headY * 0.26;

            for (const [lx, ly, dir, sc] of [
              [leaf1X, leaf1Y, flower.side, 0.72],
              [leaf2X, leaf2Y, -flower.side, 0.56],
            ] as const) {
              ctx.save();
              ctx.translate(lx, ly);
              ctx.rotate(flower.bend * 0.68 + dir * 0.76);
              const lGrad = ctx.createLinearGradient(0, 0, dir * 28 * sc, 0);
              lGrad.addColorStop(0, "#4d824d");
              lGrad.addColorStop(1, "#9fd17a");
              ctx.fillStyle = lGrad;
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.quadraticCurveTo(dir * 14 * sc, -8 * sc, dir * 28 * sc, -2 * sc);
              ctx.quadraticCurveTo(dir * 14 * sc, 7 * sc, 0, 0);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
          }

          // 精致 2x 离屏动漫花头（随花茎角度自然轻转）
          const drawHeadSize = flower.headSize * (1 + warpEased * 0.45);
          ctx.save();
          ctx.translate(headX, headY);
          ctx.rotate(flower.bend * 0.85 + Math.sin(elapsed * 1.4 + flower.phase) * 0.06);
          ctx.drawImage(
            flowerSprites[flower.spriteIndex],
            -drawHeadSize / 2,
            -drawHeadSize / 2,
            drawHeadSize,
            drawHeadSize,
          );
          ctx.restore();
        }

        ctx.restore();
      }

      // 5. 鼠标指尖星尘 / 2D 小爱心拖尾 & 被拂落的柔粉樱花瓣
      for (let i = trails.length - 1; i >= 0; i -= 1) {
        const p = trails[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          trails.splice(i, 1);
          continue;
        }

        const t = p.life / p.maxLife;
        p.vx *= Math.exp(-dt * 2.2);
        p.vy = p.vy * Math.exp(-dt * 2.0) - 10 * dt;
        p.x += p.vx * dt + Math.sin(elapsed * 3.5 + i) * 14 * dt;
        p.y += p.vy * dt;
        p.rotation += p.rotSpeed * dt;

        const scale =
          t < 0.2 ? 0.5 + (t / 0.2) * 0.65 : 1.15 - ((t - 0.2) / 0.8) * 0.45;
        const drawSize = p.size * scale;
        const alpha = (1 - t) * (1 - t) * 0.95;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = alpha;
        ctx.drawImage(
          p.sprite,
          -drawSize / 2,
          -drawSize / 2,
          drawSize,
          drawSize,
        );
        ctx.restore();
      }

      // 6. 点击星光涟漪环
      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const r = ripples[i];
        r.life += dt;
        if (r.life >= r.maxLife) {
          ripples.splice(i, 1);
          continue;
        }
        const t = r.life / r.maxLife;
        const eased = 1 - Math.pow(1 - t, 3);
        const radius = 12 + eased * 130;

        ctx.save();
        ctx.beginPath();
        ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - t) * 0.85})`;
        ctx.lineWidth = 2.4 * (1 - t * 0.6);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(r.x, r.y, radius * 0.72, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 166, 202, ${(1 - t) * 0.65})`;
        ctx.lineWidth = 1.6 * (1 - t * 0.5);
        ctx.stroke();
        ctx.restore();
      }

      ctx.globalAlpha = 1;
    };

    frameId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(frameId);
      if (resizeDebounce) window.clearTimeout(resizeDebounce);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeave);
      burstFnRef.current = null;
    };
  }, []);

  return (
    <div
      className={`opening-stage${isEntering ? " is-entering" : ""}`}
      role="button"
      tabIndex={0}
      aria-label="小芦与小冉的恋爱开场页，点击任意位置进入网站"
      onClick={handleStageClick}
      onKeyDown={handleStageKeyDown}
    >
      {/* 纯 2D 高清 4K 动漫电影风插画与拱门柔光层（282B 同步占位 + 4K 原图零损耗秒出） */}
      <div
        ref={sceneLayerRef}
        className="opening-scene-viewport"
        aria-hidden="true"
      >
        <img
          src={OPENING_LQIP_DATA_URI}
          alt=""
          className="opening-artwork-lqip"
          decoding="sync"
        />
        <picture className="opening-artwork-picture">
          <source
            media="(max-width: 768px)"
            srcSet="/images/opening-couple-1280.webp"
          />
          <img
            src="/images/opening-couple-4k.webp"
            alt=""
            className="opening-artwork"
            decoding="sync"
            {...({ fetchpriority: "high" } as Record<string, string>)}
          />
        </picture>
        <div ref={portalGlowRef} className="opening-portal-glow" />
      </div>

      {/* Retina 超清 2D 动效层：随风随鼠标摇曳花海草地 + 漂浮爱心 + 鼠标星尘与花瓣 */}
      <canvas ref={canvasRef} className="opening-canvas" aria-hidden="true" />
      <div className="opening-vignette" aria-hidden="true" />

      {hasMusic ? <audio ref={audioRef} src={musicUrl} loop /> : null}

      <div className="opening-hud">
        <div className="opening-hud-top">
          <span className="opening-corner-tag">
            <span className="opening-corner-dot" aria-hidden="true" />
            Lu &amp; Ran · Memory Space
          </span>

          <div className="opening-corner-actions">
            {hasMusic ? (
              <button
                type="button"
                className="opening-hud-btn"
                onClick={toggleMusic}
                aria-pressed={isPlayingMusic}
              >
                {isPlayingMusic ? "♪ 暂停音乐" : "♪ 播放音乐"}
              </button>
            ) : null}
            {onSignOut ? (
              <button
                type="button"
                className="opening-hud-btn"
                onClick={(event) => {
                  event.stopPropagation();
                  onSignOut();
                }}
              >
                退出登录
              </button>
            ) : null}
          </div>
        </div>

        <main ref={headerLayerRef} className="opening-header-block">
          <h1 className="opening-title-wrap">
            <span className="opening-name">小芦</span>
            <SweetHeart2DIcon onHoverBurst={handleHeartHoverBurst} />
            <span className="opening-name">小冉</span>
          </h1>

          <div className="opening-days-pill" aria-live="polite">
            <span>在一起</span>
            <strong className="opening-days-number">{daysTogether}</strong>
            <span>天了</span>
          </div>

          <p className="opening-since">SINCE {startDateLabel}</p>
        </main>

        <div className="opening-hud-bottom">
          <span className="opening-hint">
            <span className="opening-hint-heart" aria-hidden="true">
              ♥
            </span>
            轻触屏幕任意位置，推开我们的世界
          </span>
        </div>
      </div>

      <div ref={lightVeilRef} className="opening-light-veil" aria-hidden="true" />
    </div>
  );
}
