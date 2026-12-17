import { useEffect, useRef } from "react";
import type { EntryActionType, IslandConfig } from "../data/islands";

interface EntryAnimationOverlayProps {
  island: IslandConfig;
  action: EntryActionType;
  isNight: boolean;
  onComplete: () => void;
}

interface FxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  shape: "star" | "heart" | "butterfly" | "seed" | "frame" | "dot";
  rot: number;
  rotSpeed: number;
  phase: number;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/** 2D 柔美小爱心绘制 */
function drawTinyHeart(ctx: CanvasRenderingContext2D, size: number, color: string) {
  const s = size / 14;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 4.5 * s);
  ctx.bezierCurveTo(-1 * s, 2.8 * s, -8 * s, -1.2 * s, -8 * s, -5.2 * s);
  ctx.bezierCurveTo(-8 * s, -9.2 * s, -4.5 * s, -11.2 * s, -1.5 * s, -9.6 * s);
  ctx.bezierCurveTo(-0.4 * s, -9 * s, 0, -8 * s, 0, -7 * s);
  ctx.bezierCurveTo(0, -8 * s, 0.4 * s, -9 * s, 1.5 * s, -9.6 * s);
  ctx.bezierCurveTo(4.5 * s, -11.2 * s, 8 * s, -9.2 * s, 8 * s, -5.2 * s);
  ctx.bezierCurveTo(8 * s, -1.2 * s, 1 * s, 2.8 * s, 0, 4.5 * s);
  ctx.closePath();
  ctx.fill();
}

/** 2D 迷你牵手/同行小芦（蓝衣）& 小冉（粉裙）精致动漫剪影角色 */
function drawMiniCouple(
  ctx: CanvasRenderingContext2D,
  scale: number,
  pose: "standing" | "sitting" | "running",
  phase: number,
) {
  ctx.save();
  ctx.scale(scale, scale);

  const bob = pose === "running" ? Math.abs(Math.sin(phase * 14)) * -4 : 0;

  // 男生小芦（左侧，天蓝外套 + 深棕短发）
  ctx.save();
  ctx.translate(-12, bob);
  // 腿部
  if (pose !== "sitting") {
    const legSwing = pose === "running" ? Math.sin(phase * 14) * 7 : 0;
    ctx.strokeStyle = "#3a4052";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-3, 12);
    ctx.lineTo(-4 - legSwing * 0.5, 28);
    ctx.moveTo(3, 12);
    ctx.lineTo(4 + legSwing * 0.5, 28);
    ctx.stroke();
  }
  // 蓝外套
  ctx.fillStyle = "#7cb5f2";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-9, -6, 18, 20, 6);
  ctx.fill();
  ctx.stroke();
  // 脑袋与深棕短发
  ctx.fillStyle = "#ffe5d6";
  ctx.beginPath();
  ctx.arc(0, -15, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#4d3630";
  ctx.beginPath();
  ctx.arc(0, -17, 9, Math.PI * 0.92, Math.PI * 2.12);
  ctx.fill();
  ctx.restore();

  // 女生小冉（右侧，樱花粉蓬裙 + 栗棕飘逸长发 + 粉蝴蝶结）
  ctx.save();
  ctx.translate(12, 2 - bob * 0.8);
  if (pose !== "sitting") {
    const legSwing = pose === "running" ? -Math.sin(phase * 14) * 6.5 : 0;
    ctx.strokeStyle = "#ffe2d4";
    ctx.lineWidth = 4.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-3, 14);
    ctx.lineTo(-4 - legSwing * 0.5, 26);
    ctx.moveTo(3, 14);
    ctx.lineTo(4 + legSwing * 0.5, 26);
    ctx.stroke();
  }
  // 粉连衣裙
  ctx.fillStyle = "#ff9cc0";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-6, -6);
  ctx.lineTo(6, -6);
  ctx.lineTo(12, 16);
  ctx.quadraticCurveTo(0, 19, -12, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // 脑袋与长发
  ctx.fillStyle = "#ffe5d6";
  ctx.beginPath();
  ctx.arc(0, -14, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#66433a";
  ctx.beginPath();
  ctx.arc(0, -16, 8.6, Math.PI * 0.85, Math.PI * 2.15);
  ctx.fill();
  // 飘逸长发尾
  ctx.beginPath();
  ctx.moveTo(-7, -14);
  ctx.quadraticCurveTo(-11, -2, -5, 4);
  ctx.lineTo(8, 3);
  ctx.quadraticCurveTo(13, -4, 7, -14);
  ctx.closePath();
  ctx.fill();
  // 粉色小发结
  ctx.fillStyle = "#ff78a8";
  ctx.beginPath();
  ctx.arc(3, -15, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 相牵的小手与微光爱心
  ctx.strokeStyle = "#ffe2d4";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-4, 2);
  ctx.quadraticCurveTo(0, 6, 4, 3);
  ctx.stroke();

  ctx.restore();
}

/**
 * 精致日系手绘水彩风 2D 动漫半身小芦（左）& 小冉（右），专为坐进手绘马卡龙热气球藤编花篮设计。
 * 坐标系：基于 512x512 热气球原画，吊篮内腔中心约 (256, 408)，前缘玫瑰花边 y >= 414 将覆盖在腰身前方。
 */
function drawAnimeCoupleInBasket(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  windVx: number,
) {
  const ink = "#5b3b30";
  const windPush = Math.max(-10, Math.min(10, -windVx * 0.012));
  const breath = Math.sin(elapsed * 4.2) * 1.1;
  const waveHand = Math.sin(elapsed * 7.2) * 0.24;

  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // ==================== 1. 男生小芦（左侧 x ≈ 236） ====================
  ctx.save();
  ctx.translate(236, 396 + breath);
  ctx.rotate(-0.04 + Math.sin(elapsed * 2.6) * 0.025);

  // 脖子
  ctx.fillStyle = "#f7d9c8";
  ctx.fillRect(-3.8, 7, 7.6, 8);

  // 天蓝色牛仔外套 + 奶白内搭衣领
  const jacketGrad = ctx.createLinearGradient(-16, 12, 16, 36);
  jacketGrad.addColorStop(0, "#97cbf8");
  jacketGrad.addColorStop(1, "#629ee0");
  ctx.fillStyle = jacketGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-15, 34);
  ctx.quadraticCurveTo(-17, 16, -7, 13);
  ctx.lineTo(7, 13);
  ctx.quadraticCurveTo(17, 16, 15, 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 奶白立领内搭
  ctx.fillStyle = "#fffaf2";
  ctx.beginPath();
  ctx.moveTo(-6, 13);
  ctx.lineTo(0, 22);
  ctx.lineTo(6, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 外套柔和翻领线
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-8, 15);
  ctx.lineTo(-3, 25);
  ctx.moveTo(8, 15);
  ctx.lineTo(3, 25);
  ctx.stroke();

  // 小芦左侧轻扶篮沿 / 轻挥的手
  ctx.save();
  ctx.translate(-14, 18);
  ctx.rotate(-0.45 + waveHand * 0.6);
  ctx.fillStyle = "#ffe6d8";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(-3, -6, 4.2, 5.2, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 后脑短发底座
  ctx.fillStyle = "#4c342d";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -3.5, 13.8, Math.PI * 0.78, Math.PI * 2.22);
  ctx.closePath();
  ctx.fill();

  // 圆润柔和动漫脸庞
  const faceGradL = ctx.createRadialGradient(-2, -3, 2, 0, -1, 13);
  faceGradL.addColorStop(0, "#fff2ea");
  faceGradL.addColorStop(1, "#fbd7c5");
  ctx.fillStyle = faceGradL;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-11, -3);
  ctx.quadraticCurveTo(-11, 9.5, 0, 10.8);
  ctx.quadraticCurveTo(11, 9.5, 11, -3);
  ctx.quadraticCurveTo(11, -13, 0, -13);
  ctx.quadraticCurveTo(-11, -13, -11, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 淡粉柔光腮红
  ctx.fillStyle = "rgba(255, 146, 174, 0.36)";
  ctx.beginPath();
  ctx.ellipse(-6.5, 3.2, 3, 1.7, 0, 0, Math.PI * 2);
  ctx.ellipse(6.5, 3.2, 3, 1.7, 0, 0, Math.PI * 2);
  ctx.fill();

  // 灵动动漫眼眸（带双高光点）+ 温柔微笑
  for (const ex of [-4.4, 4.4]) {
    ctx.fillStyle = "#442c26";
    ctx.beginPath();
    ctx.ellipse(ex, 0.4, 2.0, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(ex - 0.7, -0.6, 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#8a5649";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(0, 4.4, 2.6, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // 层次感深棕碎刘海短发 + 迎风发丝高光
  ctx.fillStyle = "#543a32";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-13.2, -2);
  ctx.quadraticCurveTo(-14.5, -14.5, -1, -16.5);
  ctx.quadraticCurveTo(14, -15, 13.2, -1.5);
  ctx.lineTo(10.6, -4.5);
  ctx.lineTo(7.2, -1.2);
  ctx.lineTo(4.2, -6.2);
  ctx.lineTo(0.4, -1.5);
  ctx.lineTo(-3.6, -6.2);
  ctx.lineTo(-7.8, -1.2);
  ctx.lineTo(-10.5, -4.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 头发暖光高光弧
  ctx.strokeStyle = "rgba(255, 224, 198, 0.48)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -8.5, 7.2, Math.PI * 1.15, Math.PI * 1.78);
  ctx.stroke();
  ctx.restore();

  // ==================== 2. 女生小冉（右侧 x ≈ 276） ====================
  ctx.save();
  ctx.translate(276, 398 - breath * 0.8);
  ctx.rotate(0.05 + Math.sin(elapsed * 2.8 + 1.2) * 0.03);

  // 随飞行微风轻扬的栗棕色长发后披层
  const hairSway = windPush * 0.85 + Math.sin(elapsed * 6.4) * 2.6;
  const hairBackGrad = ctx.createLinearGradient(-16, -12, 18, 28);
  hairBackGrad.addColorStop(0, "#754c40");
  hairBackGrad.addColorStop(1, "#5c3930");
  ctx.fillStyle = hairBackGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-12.5, -8);
  ctx.quadraticCurveTo(-18 + hairSway * 0.35, 10, -14 + hairSway * 0.55, 26);
  ctx.quadraticCurveTo(0 + hairSway * 0.65, 31, 16 + hairSway, 24);
  ctx.quadraticCurveTo(21 + hairSway * 0.7, 7, 13, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 脖子
  ctx.fillStyle = "#f9dcd0";
  ctx.fillRect(-3.4, 7, 6.8, 7);

  // 樱花粉泡泡袖连衣裙上半身
  const dressGrad = ctx.createLinearGradient(-14, 12, 14, 34);
  dressGrad.addColorStop(0, "#ffc2d8");
  dressGrad.addColorStop(1, "#f28db3");
  ctx.fillStyle = dressGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-14, 33);
  ctx.quadraticCurveTo(-16, 16, -6.5, 13);
  ctx.lineTo(6.5, 13);
  ctx.quadraticCurveTo(16, 16, 14, 33);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 白色小蕾丝圆领与胸前蝴蝶结
  ctx.fillStyle = "#fffafc";
  ctx.beginPath();
  ctx.moveTo(-7, 13.5);
  ctx.quadraticCurveTo(0, 19.5, 7, 13.5);
  ctx.quadraticCurveTo(0, 16.5, -7, 13.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 小冉开心挥动的小右手
  ctx.save();
  ctx.translate(13.5, 17);
  ctx.rotate(0.45 - waveHand);
  ctx.fillStyle = "#ffe9dd";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(3.5, -7, 4.0, 4.8, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 甜美圆润动漫脸庞
  const faceGradR = ctx.createRadialGradient(-2, -3, 2, 0, -1, 12.5);
  faceGradR.addColorStop(0, "#fff5ef");
  faceGradR.addColorStop(1, "#fcdcd0");
  ctx.fillStyle = faceGradR;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.55;
  ctx.beginPath();
  ctx.moveTo(-10.5, -3);
  ctx.quadraticCurveTo(-10.5, 9, 0, 10.2);
  ctx.quadraticCurveTo(10.5, 9, 10.5, -3);
  ctx.quadraticCurveTo(10.5, -12.5, 0, -12.5);
  ctx.quadraticCurveTo(-10.5, -12.5, -10.5, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 桃粉柔嫩腮红
  ctx.fillStyle = "rgba(255, 132, 168, 0.45)";
  ctx.beginPath();
  ctx.ellipse(-6.2, 3.0, 3.1, 1.8, 0, 0, Math.PI * 2);
  ctx.ellipse(6.2, 3.0, 3.1, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // 弯弯亮晶晶笑眼 + 甜美小微笑
  ctx.strokeStyle = "#4d2f28";
  ctx.lineWidth = 1.75;
  for (const ex of [-4.2, 4.2]) {
    ctx.beginPath();
    ctx.arc(ex, 1.2, 2.4, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  }
  ctx.strokeStyle = "#d46a88";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, 4.2, 2.5, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();

  // 空气刘海与两侧柔和鬓发
  ctx.fillStyle = "#744c3f";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-12.2, 2);
  ctx.quadraticCurveTo(-13.8, -13.5, 0, -15.5);
  ctx.quadraticCurveTo(13.8, -13.5, 12.4, 2);
  ctx.quadraticCurveTo(10.2, -3.5, 8.2, -3.5);
  ctx.lineTo(5.6, -1.2);
  ctx.lineTo(2.4, -5.8);
  ctx.lineTo(-0.5, -1.4);
  ctx.lineTo(-4.2, -5.8);
  ctx.lineTo(-8.2, -2.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 头发天使高光环
  ctx.strokeStyle = "rgba(255, 232, 212, 0.56)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -7.8, 7.2, Math.PI * 1.15, Math.PI * 1.82);
  ctx.stroke();

  // 招牌粉色立体蝴蝶结发饰
  ctx.save();
  ctx.translate(8.8, -10.5);
  ctx.rotate(0.32);
  ctx.fillStyle = "#ff85b2";
  ctx.strokeStyle = "#9e4163";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-6.2, -3.8);
  ctx.lineTo(-5.6, 3.8);
  ctx.closePath();
  ctx.moveTo(0, 0);
  ctx.lineTo(6.2, -3.8);
  ctx.lineTo(5.6, 3.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffd6e6";
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();

  // 两人之间轻盈浮动的小粉爱心
  const heartBob = Math.sin(elapsed * 4.6) * 3;
  ctx.save();
  ctx.translate(256, 372 + heartBob);
  ctx.globalAlpha = 0.85;
  drawTinyHeart(ctx, 9.5, "#ff7fa9");
  ctx.restore();

  ctx.restore();
}

/**
 * 精致日系手绘水彩风 2D 动漫小芦（前）& 小冉（后），稳稳同骑在 1200x760 巨型云鲸背上迎风遨游。
 */
function drawAnimeCoupleOnWhale(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
) {
  const ink = "#5b3b30";
  const bounce = Math.sin(elapsed * 5.2) * 2.2;
  const hairWave = Math.sin(elapsed * 8.5) * 6.5;

  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // ==================== 1. 女生小冉（坐后方，靠近鲸背 (748, 268)，面向右前方开心依偎/挥手） ====================
  ctx.save();
  ctx.translate(748, 264 + bounce);
  ctx.rotate(-0.14);

  // 随云鲸高速翱翔向后大幅飘扬的栗棕长发
  const hairGrad = ctx.createLinearGradient(-46, -42, 10, 6);
  hairGrad.addColorStop(0, "#7c5244");
  hairGrad.addColorStop(1, "#5c3930");
  ctx.fillStyle = hairGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-4, -52);
  ctx.quadraticCurveTo(-36, -46 + hairWave * 0.4, -68, -22 + hairWave);
  ctx.quadraticCurveTo(-48, -6 + hairWave * 0.7, -22, -16);
  ctx.quadraticCurveTo(-8, -24, -4, -52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 樱花粉连衣裙与飘扬裙摆（骑坐姿态）
  const dressGrad = ctx.createLinearGradient(-20, -34, 24, 14);
  dressGrad.addColorStop(0, "#ffc7dc");
  dressGrad.addColorStop(1, "#f28cb2");
  ctx.fillStyle = dressGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-10, -34);
  ctx.lineTo(10, -34);
  ctx.quadraticCurveTo(22, -8, 16, 10);
  ctx.quadraticCurveTo(-8, 16, -34, 6 + hairWave * 0.35);
  ctx.quadraticCurveTo(-22, -14, -10, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 小冉开心向高空挥动的手臂
  ctx.save();
  ctx.translate(-2, -26);
  ctx.rotate(-0.9 + Math.sin(elapsed * 7.5) * 0.25);
  ctx.fillStyle = "#ffb8d2";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-5, -24, 10, 26, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffece0";
  ctx.beginPath();
  ctx.arc(0, -26, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 小冉头部（面向右前方）
  ctx.save();
  ctx.translate(4, -48);
  ctx.fillStyle = "#ffefe5";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 16.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 桃粉腮红 + 弯弯笑眼
  ctx.fillStyle = "rgba(255, 130, 168, 0.45)";
  ctx.beginPath();
  ctx.ellipse(8, 4, 4, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#4d2f28";
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.arc(8.5, -1, 3.2, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  // 栗棕刘海与头顶发冠
  ctx.fillStyle = "#744c3f";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(16, -2);
  ctx.quadraticCurveTo(17, -19, -1, -20);
  ctx.quadraticCurveTo(-18, -18, -17, 3);
  ctx.quadraticCurveTo(-11, 13, -3, 9);
  ctx.lineTo(-2, -4);
  ctx.lineTo(5, -7);
  ctx.lineTo(10, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 粉色蝴蝶结发饰
  ctx.save();
  ctx.translate(-11, -11);
  ctx.rotate(-0.35);
  ctx.fillStyle = "#ff85b2";
  ctx.strokeStyle = "#9c3e60";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-8, -5);
  ctx.lineTo(-7, 5);
  ctx.closePath();
  ctx.moveTo(0, 0);
  ctx.lineTo(8, -5);
  ctx.lineTo(7, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffd6e6";
  ctx.beginPath();
  ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  ctx.restore(); // 结束小冉

  // ==================== 2. 男生小芦（坐前方 (812, 246)，前倾俯瞰云海、轻扶鲸背） ====================
  ctx.save();
  ctx.translate(812, 246 + bounce * 0.9);
  ctx.rotate(-0.1);

  // 深灰长裤坐姿腿
  ctx.fillStyle = "#485368";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-10, -4, 34, 14, 7);
  ctx.fill();
  ctx.stroke();

  // 天蓝色牛仔外套上身
  const coatGrad = ctx.createLinearGradient(-14, -38, 18, 4);
  coatGrad.addColorStop(0, "#97cbf8");
  coatGrad.addColorStop(1, "#629ee0");
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.moveTo(-12, -36);
  ctx.quadraticCurveTo(4, -40, 16, -32);
  ctx.lineTo(14, 2);
  ctx.quadraticCurveTo(0, 6, -14, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 向前轻扶鲸背的手臂
  ctx.fillStyle = "#85bcf2";
  ctx.beginPath();
  ctx.roundRect(6, -24, 24, 10, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffeae0";
  ctx.beginPath();
  ctx.arc(31, -18, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 男生头部（面向右前方云海）
  ctx.save();
  ctx.translate(6, -50);
  ctx.fillStyle = "#ffece0";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 146, 174, 0.34)";
  ctx.beginPath();
  ctx.ellipse(8, 4.2, 4, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#462d26";
  ctx.beginPath();
  ctx.ellipse(8.5, -1, 2.2, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(9.2, -2, 0.95, 0, Math.PI * 2);
  ctx.fill();

  // 深栗棕碎短发（迎风微微后扬）
  ctx.fillStyle = "#513730";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(16, -2);
  ctx.quadraticCurveTo(18, -20, -1, -21);
  ctx.quadraticCurveTo(-20, -19, -19, 2);
  ctx.quadraticCurveTo(-15, 12, -5, 12);
  ctx.lineTo(-4, -2);
  ctx.lineTo(3, -6);
  ctx.lineTo(9, -1);
  ctx.lineTo(14, -5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore(); // 结束小芦

  // 两人之间浮起一颗轻盈通透小粉心
  ctx.save();
  ctx.translate(782, 186 + Math.sin(elapsed * 4.8) * 5);
  ctx.globalAlpha = 0.88;
  drawTinyHeart(ctx, 14, "#ff8ab4");
  ctx.restore();

  ctx.restore();
}

/**
 * 精致日系手绘水彩风 2D 动漫小芦（左）& 小冉（右）「手牵手」肩并肩坐在大型发光纸飞机折脊上！
 */
function drawHandInHandCoupleOnPlane(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
) {
  const ink = "#5b3b30";
  const bounce = Math.sin(elapsed * 5.6) * 1.4;
  const hairWave = Math.sin(elapsed * 9.2) * 5.5;

  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // ==================== 1. 左边男生小芦（x ≈ -22） ====================
  ctx.save();
  ctx.translate(-22, -16 + bounce);
  ctx.rotate(-0.05);

  // 坐姿腿（深灰长裤 + 白鞋轻垂）
  ctx.fillStyle = "#485368";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.roundRect(-8, 4, 18, 12, 5);
  ctx.fill();
  ctx.stroke();

  // 天蓝牛仔外套上身
  const coatGrad = ctx.createLinearGradient(-12, -26, 12, 8);
  coatGrad.addColorStop(0, "#97cbf8");
  coatGrad.addColorStop(1, "#629ee0");
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.moveTo(-10, -24);
  ctx.quadraticCurveTo(0, -28, 10, -23);
  ctx.lineTo(10, 6);
  ctx.quadraticCurveTo(0, 9, -11, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 奶白小内领
  ctx.fillStyle = "#fffaf2";
  ctx.beginPath();
  ctx.moveTo(-4, -24);
  ctx.lineTo(0, -17);
  ctx.lineTo(4, -24);
  ctx.closePath();
  ctx.fill();

  // 小芦左侧轻扶机翼的手
  ctx.fillStyle = "#85bcf2";
  ctx.beginPath();
  ctx.roundRect(-16, -16, 10, 16, 4.5);
  ctx.fill();
  ctx.stroke();

  // 小芦头部
  ctx.save();
  ctx.translate(0, -35);
  ctx.fillStyle = "#ffece0";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.arc(0, 0, 12.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 146, 174, 0.36)";
  ctx.beginPath();
  ctx.ellipse(-5.5, 3, 2.8, 1.5, 0, 0, Math.PI * 2);
  ctx.ellipse(5.5, 3, 2.8, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const ex of [-4.2, 4.2]) {
    ctx.fillStyle = "#462d26";
    ctx.beginPath();
    ctx.ellipse(ex, -0.2, 1.8, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(ex + 0.5, -1, 0.75, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#8a5649";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, 3.8, 2.5, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();

  // 深栗棕碎短发
  ctx.fillStyle = "#513730";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-12.5, -1);
  ctx.quadraticCurveTo(-14, -14, 0, -15.5);
  ctx.quadraticCurveTo(14, -14, 12.5, -1);
  ctx.lineTo(9.5, -4);
  ctx.lineTo(5.5, -1);
  ctx.lineTo(2, -5.5);
  ctx.lineTo(-2, -1);
  ctx.lineTo(-6, -5.5);
  ctx.lineTo(-10, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore(); // 结束小芦

  // ==================== 2. 右边女生小冉（x ≈ +20） ====================
  ctx.save();
  ctx.translate(20, -15 - bounce * 0.8);
  ctx.rotate(0.06);

  // 随高空风大幅向后飘扬的栗棕长发后披层
  const hairGrad = ctx.createLinearGradient(-34, -36, 12, 10);
  hairGrad.addColorStop(0, "#7c5244");
  hairGrad.addColorStop(1, "#5c3930");
  ctx.fillStyle = hairGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-6, -38);
  ctx.quadraticCurveTo(-28, -32 + hairWave * 0.45, -52, -14 + hairWave);
  ctx.quadraticCurveTo(-34, 0 + hairWave * 0.7, -14, -10);
  ctx.quadraticCurveTo(14, -12, 12, -32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 樱花粉连衣裙与随风微扬裙摆
  const dressGrad = ctx.createLinearGradient(-12, -24, 14, 10);
  dressGrad.addColorStop(0, "#ffc7dc");
  dressGrad.addColorStop(1, "#f28cb2");
  ctx.fillStyle = dressGrad;
  ctx.beginPath();
  ctx.moveTo(-8, -23);
  ctx.lineTo(8, -23);
  ctx.quadraticCurveTo(15, -4, 14, 9);
  ctx.quadraticCurveTo(-4, 13, -18, 7 + hairWave * 0.25);
  ctx.quadraticCurveTo(-13, -6, -8, -23);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 小冉开心向云端挥动的小右手
  ctx.save();
  ctx.translate(9, -18);
  ctx.rotate(0.55 + Math.sin(elapsed * 7.8) * 0.24);
  ctx.fillStyle = "#ffb9d2";
  ctx.beginPath();
  ctx.roundRect(-4, -18, 8, 20, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffece0";
  ctx.beginPath();
  ctx.arc(0, -19, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 小冉头部
  ctx.save();
  ctx.translate(0, -34);
  ctx.fillStyle = "#ffefe5";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.85;
  ctx.beginPath();
  ctx.arc(0, 0, 11.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 130, 168, 0.45)";
  ctx.beginPath();
  ctx.ellipse(-5.4, 2.8, 2.9, 1.6, 0, 0, Math.PI * 2);
  ctx.ellipse(5.4, 2.8, 2.9, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // 弯弯笑眼 + 甜美微笑
  ctx.strokeStyle = "#4d2f28";
  ctx.lineWidth = 1.75;
  for (const ex of [-4, 4]) {
    ctx.beginPath();
    ctx.arc(ex, 0.8, 2.2, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  }
  ctx.strokeStyle = "#d96285";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, 3.8, 2.4, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();

  // 栗棕空气刘海 + 粉色蝴蝶结
  ctx.fillStyle = "#744c3f";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(-12, 1);
  ctx.quadraticCurveTo(-13, -13, 0, -14.5);
  ctx.quadraticCurveTo(13, -13, 12, 1);
  ctx.lineTo(8, -3);
  ctx.lineTo(4, -1);
  ctx.lineTo(0, -5);
  ctx.lineTo(-4, -1);
  ctx.lineTo(-8, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.translate(7.8, -9.5);
  ctx.rotate(0.35);
  ctx.fillStyle = "#ff85b2";
  ctx.strokeStyle = "#9c3e60";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-5.8, -3.6);
  ctx.lineTo(-5.2, 3.6);
  ctx.closePath();
  ctx.moveTo(0, 0);
  ctx.lineTo(5.8, -3.6);
  ctx.lineTo(5.2, 3.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffd6e6";
  ctx.beginPath();
  ctx.arc(0, 0, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  ctx.restore(); // 结束小冉

  // ==================== 3. 中间核心：两人稳稳牵在一起的小手 + 暖粉微光小爱心！ ====================
  ctx.save();
  // 小芦伸出的右手臂（蓝袖）
  ctx.strokeStyle = "#7cb5f2";
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(-12, -26 + bounce);
  ctx.quadraticCurveTo(-6, -20 + bounce, -1, -21);
  ctx.stroke();
  // 小冉伸出的左手臂（粉袖）
  ctx.strokeStyle = "#ffb4cf";
  ctx.lineWidth = 5.8;
  ctx.beginPath();
  ctx.moveTo(11, -25 - bounce * 0.6);
  ctx.quadraticCurveTo(5, -20 - bounce * 0.4, 1, -21);
  ctx.stroke();

  // 相牵的小手与掌心暖光微晕
  const handGlow = ctx.createRadialGradient(0, -21, 1, 0, -21, 16);
  handGlow.addColorStop(0, "rgba(255, 224, 238, 0.95)");
  handGlow.addColorStop(1, "rgba(255, 168, 206, 0)");
  ctx.fillStyle = handGlow;
  ctx.beginPath();
  ctx.arc(0, -21, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffe9dc";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, -21, 5.2, 4.0, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 相牵双手上方轻轻跳动的小粉心
  ctx.save();
  ctx.translate(0, -37 + Math.sin(elapsed * 5.2) * 3);
  drawTinyHeart(ctx, 10.5, "#ff7aa8");
  ctx.restore();
  ctx.restore();

  ctx.restore();
}

/**
 * 精致日系手绘水彩风 2D 动漫全身牵手小芦（左）& 小冉（右）：
 * 用于礼物盒凌空吸入（floating）、金色胶片彩虹桥牵手奔跑（running）、巨型星夜蒲公英飘飞（dandelion）！
 */
function drawAnimeCoupleFull(
  ctx: CanvasRenderingContext2D,
  scale: number,
  pose: "floating" | "running" | "dandelion",
  elapsed: number,
) {
  const ink = "#5b3b30";
  const runCycle = pose === "running" ? Math.sin(elapsed * 13) : 0;
  const bob = pose === "running" ? Math.abs(runCycle) * -4.5 : Math.sin(elapsed * 4.2) * 2.5;
  const windHair = Math.sin(elapsed * 8.5) * 4.5 + (pose === "floating" ? -7 : 5);

  ctx.save();
  ctx.scale(scale, scale);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // ==================== 1. 左边男生小芦（x ≈ -18） ====================
  ctx.save();
  ctx.translate(-18, bob);

  // 腿部与小白鞋
  const legL = pose === "running" ? runCycle * 10 : pose === "floating" ? -5 : -3;
  const legR = pose === "running" ? -runCycle * 10 : pose === "floating" ? 4 : 3;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  for (const [lx, swing] of [
    [-4.5, legL],
    [4.5, legR],
  ]) {
    ctx.fillStyle = "#485368";
    ctx.beginPath();
    ctx.moveTo(lx - 3.5, 10);
    ctx.lineTo(lx + 3.5, 10);
    ctx.lineTo(lx + 3 + swing * 0.45, 31);
    ctx.lineTo(lx - 3 + swing * 0.45, 31);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fff8f0";
    ctx.beginPath();
    ctx.ellipse(lx + swing * 0.45, 33, 5.2, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 外侧左手（蒲公英模式下向上举握花茎，吸入/奔跑模式下自然舒展）
  ctx.save();
  ctx.translate(-10, -8);
  ctx.rotate(pose === "dandelion" ? -2.35 : pose === "floating" ? -0.95 : 0.35 - runCycle * 0.45);
  ctx.fillStyle = "#7cb5f2";
  ctx.beginPath();
  ctx.roundRect(-3.8, -2, 7.6, 17, 3.8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffece0";
  ctx.beginPath();
  ctx.arc(0, 16, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 天蓝色水彩牛仔外套上身
  const coatGrad = ctx.createLinearGradient(-11, -13, 11, 13);
  coatGrad.addColorStop(0, "#97cbf8");
  coatGrad.addColorStop(1, "#629ee0");
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.moveTo(-10, -11);
  ctx.quadraticCurveTo(0, -14, 10, -11);
  ctx.lineTo(10, 12);
  ctx.quadraticCurveTo(0, 15, -10, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 奶白小领口
  ctx.fillStyle = "#fffaf2";
  ctx.beginPath();
  ctx.moveTo(-4, -11);
  ctx.lineTo(0, -4);
  ctx.lineTo(4, -11);
  ctx.closePath();
  ctx.fill();

  // 头部
  ctx.save();
  ctx.translate(0, -23);
  ctx.fillStyle = "#ffece0";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 146, 174, 0.36)";
  ctx.beginPath();
  ctx.ellipse(-5.2, 2.8, 2.6, 1.5, 0, 0, Math.PI * 2);
  ctx.ellipse(5.2, 2.8, 2.6, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const ex of [-4, 4]) {
    ctx.fillStyle = "#462d26";
    ctx.beginPath();
    ctx.ellipse(ex, -0.3, 1.7, 2.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(ex + 0.5, -1, 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#8a5649";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(0, 3.6, 2.4, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();

  // 深栗棕碎短发
  ctx.fillStyle = "#513730";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-12, -1);
  ctx.quadraticCurveTo(-13.5, -13.5, 0, -14.8);
  ctx.quadraticCurveTo(13.5, -13.5, 12, -1);
  ctx.lineTo(9, -3.8);
  ctx.lineTo(5, -0.8);
  ctx.lineTo(1.8, -5.2);
  ctx.lineTo(-2, -1);
  ctx.lineTo(-5.8, -5.2);
  ctx.lineTo(-9.5, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore(); // 结束小芦

  // ==================== 2. 右边女生小冉（x ≈ +18） ====================
  ctx.save();
  ctx.translate(18, 1 - bob * 0.7);

  // 随风大幅飘扬的栗棕长发后披层
  const hairGrad = ctx.createLinearGradient(-14, -30, 26, 14);
  hairGrad.addColorStop(0, "#7c5244");
  hairGrad.addColorStop(1, "#5c3930");
  ctx.fillStyle = hairGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-11, -24);
  ctx.quadraticCurveTo(-16, -2, -12 + windHair * 0.4, 14);
  ctx.quadraticCurveTo(6 + windHair, 18, 22 + windHair * 1.2, 8);
  ctx.quadraticCurveTo(18 + windHair * 0.6, -12, 11, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 轻灵双腿与粉玛丽珍小鞋
  const gLegL = pose === "running" ? -runCycle * 9 : pose === "floating" ? -4 : -2;
  const gLegR = pose === "running" ? runCycle * 9 : pose === "floating" ? 5 : 4;
  for (const [lx, swing] of [
    [-4, gLegL],
    [4, gLegR],
  ]) {
    ctx.fillStyle = "#ffece0";
    ctx.beginPath();
    ctx.moveTo(lx - 2.6, 13);
    ctx.lineTo(lx + 2.6, 13);
    ctx.lineTo(lx + 2.2 + swing * 0.45, 29);
    ctx.lineTo(lx - 2.2 + swing * 0.45, 29);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ff8db5";
    ctx.beginPath();
    ctx.ellipse(lx + swing * 0.45, 31, 4.6, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 外侧右手（蒲公英模式高举握茎，其余模式欢快舒展）
  ctx.save();
  ctx.translate(9, -8);
  ctx.rotate(pose === "dandelion" ? 2.35 : pose === "floating" ? 0.95 : -0.4 + runCycle * 0.45);
  ctx.fillStyle = "#ffb9d2";
  ctx.beginPath();
  ctx.roundRect(-3.4, -2, 6.8, 16, 3.4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffece0";
  ctx.beginPath();
  ctx.arc(0, 15, 3.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 樱花粉连衣裙（飘逸裙摆）
  const dressGrad = ctx.createLinearGradient(-12, -11, 14, 17);
  dressGrad.addColorStop(0, "#ffc7dc");
  dressGrad.addColorStop(1, "#f28cb2");
  ctx.fillStyle = dressGrad;
  ctx.beginPath();
  ctx.moveTo(-7.5, -11);
  ctx.lineTo(7.5, -11);
  ctx.quadraticCurveTo(14, 4, 15 + windHair * 0.3, 16);
  ctx.quadraticCurveTo(0, 20, -15 + windHair * 0.15, 16);
  ctx.quadraticCurveTo(-12, 4, -7.5, -11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 白色蕾丝小领口
  ctx.fillStyle = "#fffafc";
  ctx.beginPath();
  ctx.moveTo(-6, -11);
  ctx.quadraticCurveTo(0, -5.5, 6, -11);
  ctx.closePath();
  ctx.fill();

  // 头部
  ctx.save();
  ctx.translate(0, -22);
  ctx.fillStyle = "#ffefe5";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.75;
  ctx.beginPath();
  ctx.arc(0, 0, 11.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 130, 168, 0.45)";
  ctx.beginPath();
  ctx.ellipse(-5, 2.6, 2.7, 1.5, 0, 0, Math.PI * 2);
  ctx.ellipse(5, 2.6, 2.7, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#4d2f28";
  ctx.lineWidth = 1.7;
  for (const ex of [-3.8, 3.8]) {
    ctx.beginPath();
    ctx.arc(ex, 0.7, 2.1, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  }
  ctx.strokeStyle = "#d96285";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(0, 3.6, 2.2, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();

  // 空气刘海 + 招牌粉蝴蝶结
  ctx.fillStyle = "#744c3f";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-11.4, 1);
  ctx.quadraticCurveTo(-12.5, -12.5, 0, -13.8);
  ctx.quadraticCurveTo(12.5, -12.5, 11.4, 1);
  ctx.lineTo(7.5, -2.8);
  ctx.lineTo(3.8, -0.8);
  ctx.lineTo(0, -4.6);
  ctx.lineTo(-3.8, -0.8);
  ctx.lineTo(-7.5, -2.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.translate(7.4, -9);
  ctx.rotate(0.35);
  ctx.fillStyle = "#ff85b2";
  ctx.strokeStyle = "#9c3e60";
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-5.6, -3.5);
  ctx.lineTo(-5, 3.5);
  ctx.closePath();
  ctx.moveTo(0, 0);
  ctx.lineTo(5.6, -3.5);
  ctx.lineTo(5, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffd6e6";
  ctx.beginPath();
  ctx.arc(0, 0, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  ctx.restore(); // 结束小冉

  // ==================== 3. 中间紧牵的双手与微光小粉心 ====================
  ctx.save();
  ctx.strokeStyle = "#7cb5f2";
  ctx.lineWidth = 5.4;
  ctx.beginPath();
  ctx.moveTo(-9, -6 + bob);
  ctx.quadraticCurveTo(-4, 1 + bob * 0.5, -1, 0);
  ctx.stroke();
  ctx.strokeStyle = "#ffb4cf";
  ctx.lineWidth = 5.0;
  ctx.beginPath();
  ctx.moveTo(9, -5 - bob * 0.4);
  ctx.quadraticCurveTo(4, 1 - bob * 0.2, 1, 0);
  ctx.stroke();

  ctx.fillStyle = "#ffe9dc";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 4.6, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.translate(0, -14 + Math.sin(elapsed * 5.4) * 2.5);
  drawTinyHeart(ctx, 8.8, "#ff7aa8");
  ctx.restore();
  ctx.restore();

  ctx.restore();
}

/**
 * 6 种专属角色登岛剧场动画（满帧 60fps Canvas 渲染，丝滑衔接进独立子空间）：
 * - balloon: 同款手绘马卡龙热气球真进篮拆层 + 精致 2D 动漫小芦小冉 + 优美云海 S 形弧线升空
 * - paper-plane: 乘发光白色大纸飞机划星尘爱心弧线滑翔（带小冉“我要吃瘦肉丸！”气泡）
 * - vortex: 礼盒烟花星漩开启 + 蓝粉双螺旋星光流带被温柔吸入
 * - sky-whale: 骑半透明发光云鲸 + 漫天发光蝴蝶伴飞
 * - film-bridge: 展开金色电影胶片彩虹桥 + 牵手奔跑入镜
 * - dandelion: 牵巨型发光蒲公英绒球伞随星风飘飞
 */
export function EntryAnimationOverlay({
  island,
  action,
  isNight,
  onComplete,
}: EntryAnimationOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const startX = width * 0.5;
    const startY = height * 0.82;
    const targetX = width * 0.5;
    const targetY = height * 0.47;
    const scaleFactor = Math.max(0.85, Math.min(1.48, height / 900));

    // 为热气球登岛剧场加载岛屿同款高清手绘马卡龙热气球并切出藤编吊篮前缘遮挡层
    let balloonFull: HTMLImageElement | null = null;
    let balloonBasketFront: HTMLCanvasElement | null = null;
    if (action === "balloon") {
      const bImg = new Image();
      bImg.decoding = "async";
      bImg.src = "/images/hub/ferris-balloon.webp";
      const buildFront = () => {
        if (balloonBasketFront || !bImg.naturalWidth) return;
        const off = document.createElement("canvas");
        off.width = 512;
        off.height = 512;
        const octx = off.getContext("2d");
        if (!octx) return;
        octx.save();
        // 精准沿藤编篮筐正面玫瑰花边弧线（y ≈ 412）切出前景层，使小芦小冉稳稳坐在花篮内部
        octx.beginPath();
        octx.moveTo(160, 412);
        octx.quadraticCurveTo(256, 424, 352, 412);
        octx.lineTo(352, 512);
        octx.lineTo(160, 512);
        octx.closePath();
        octx.clip();
        octx.drawImage(bImg, 0, 0, 512, 512);
        octx.restore();
        balloonBasketFront = off;
      };
      if (bImg.complete && bImg.naturalWidth) buildFront();
      else bImg.addEventListener("load", buildFront);
      balloonFull = bImg;
    }

    // 为巨型云鲸登岛剧场加载全新手绘水彩云鲸素材
    let skyWhaleImg: HTMLImageElement | null = null;
    if (action === "sky-whale") {
      const wImg = new Image();
      wImg.decoding = "async";
      wImg.src = "/images/hub/sky-whale.webp";
      skyWhaleImg = wImg;
    }

    // 为礼物岛「开盒吸入」剧场加载同款高清礼盒屋并精准拆出：礼盒主体、粉色大蝴蝶结盒盖、盒口前景遮挡壁
    let giftBaseCanvas: HTMLCanvasElement | null = null;
    let giftLidCanvas: HTMLCanvasElement | null = null;
    let giftFrontWallCanvas: HTMLCanvasElement | null = null;
    if (action === "vortex") {
      const gImg = new Image();
      gImg.decoding = "async";
      gImg.src = "/images/hub/island-gift-house.webp";
      const buildGiftLayers = () => {
        if (giftBaseCanvas || !gImg.naturalWidth) return;
        const G_SIZE = 1254;
        const lidD =
          "M310 32 H786 L853 223 V304 L956 323 V420 L855 444 L808 421 L791 493 L769 465 L650 490 L516 463 L456 450 L330 425 Z";
        const lidPath = new Path2D(lidD);

        const base = document.createElement("canvas");
        base.width = base.height = G_SIZE;
        const bCtx = base.getContext("2d")!;
        bCtx.drawImage(gImg, 0, 0, G_SIZE, G_SIZE);

        const lid = document.createElement("canvas");
        lid.width = 660;
        lid.height = 504;
        const lCtx = lid.getContext("2d")!;
        lCtx.translate(-300, 0);
        lCtx.clip(lidPath);
        lCtx.drawImage(base, 0, 0);

        // 从主体移除盒盖，留出纯净可打开的礼盒开口
        bCtx.save();
        bCtx.clip(lidPath);
        bCtx.clearRect(0, 0, G_SIZE, G_SIZE);
        bCtx.restore();

        // 切出盒口正前方墙体与花草前景层（覆盖在钻入礼盒口里的两人下半身前面！）
        const front = document.createElement("canvas");
        front.width = front.height = G_SIZE;
        const fCtx = front.getContext("2d")!;
        fCtx.save();
        fCtx.beginPath();
        fCtx.moveTo(0, 421);
        fCtx.lineTo(352, 421);
        fCtx.lineTo(651, 488);
        fCtx.lineTo(932, 421);
        fCtx.lineTo(G_SIZE, 421);
        fCtx.lineTo(G_SIZE, G_SIZE);
        fCtx.lineTo(0, G_SIZE);
        fCtx.closePath();
        fCtx.clip();
        fCtx.drawImage(base, 0, 0);
        fCtx.restore();

        giftBaseCanvas = base;
        giftLidCanvas = lid;
        giftFrontWallCanvas = front;
      };
      if (gImg.complete && gImg.naturalWidth) buildGiftLayers();
      else gImg.addEventListener("load", buildGiftLayers);
    }

    const particles: FxParticle[] = [];
    const durationMs =
      action === "vortex"
        ? 2200
        : action === "sky-whale"
          ? 2150
          : action === "balloon" || action === "paper-plane"
            ? 1920
            : 1950;
    const startedAt = performance.now();
    let lastTime = startedAt;
    let frameId = 0;
    let completed = false;

    // 预生成礼盒初始绽放小烟花
    if (action === "vortex") {
      for (let i = 0; i < 42; i += 1) {
        const ang = (i / 42) * Math.PI * 2 + Math.random() * 0.12;
        const spd = 90 + Math.random() * 240;
        particles.push({
          x: targetX,
          y: targetY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 7 + Math.random() * 10,
          life: 0,
          maxLife: 0.9 + Math.random() * 0.4,
          color: i % 3 === 0 ? "#ffd96b" : i % 3 === 1 ? "#ff8cb8" : "#ffffff",
          shape: i % 2 === 0 ? "star" : "heart",
          rot: Math.random() * Math.PI,
          rotSpeed: (Math.random() - 0.5) * 4,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    const animate = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const rawT = Math.min((now - startedAt) / durationMs, 1);
      const t = easeInOutCubic(rawT);
      const elapsed = (now - startedAt) / 1000;

      ctx.clearRect(0, 0, width, height);

      // 根据 6 种专属动作渲染核心角色 + 载具 + 光轨
      if (action === "paper-plane") {
        // 电影级优美云海大 S 形滑翔弧线：从左下云海轻盈俯冲拉起 -> 向右上方优雅扬升盘旋 -> 飞抵中央 Sweet Garden
        const p0x = width * 0.14;
        const p0y = height * 0.88;
        const p1x = width * 0.72;
        const p1y = height * 0.78;
        const p2x = width * 0.7;
        const p2y = height * 0.18;
        const p3x = targetX;
        const p3y = targetY;
        const mt = 1 - t;
        const x =
          mt * mt * mt * p0x +
          3 * mt * mt * t * p1x +
          3 * mt * t * t * p2x +
          t * t * t * p3x;
        const y =
          mt * mt * mt * p0y +
          3 * mt * mt * t * p1y +
          3 * mt * t * t * p2y +
          t * t * t * p3y;

        const dx =
          3 * mt * mt * (p1x - p0x) +
          6 * mt * t * (p2x - p1x) +
          3 * t * t * (p3x - p2x);
        const dy =
          3 * mt * mt * (p1y - p0y) +
          6 * mt * t * (p2y - p1y) +
          3 * t * t * (p3y - p2y);
        // 机身姿态柔美贴合切线，限制极端倒转，保证坐在上面的两人永远优美自然！
        const rawAngle = Math.atan2(dy, dx);
        const pitch = Math.max(-0.52, Math.min(0.36, rawAngle * 0.45));
        const bank = Math.sin(t * Math.PI * 2) * 0.08 + Math.sin(elapsed * 4.5) * 0.03;

        // 1) 双翼尖粉金丝带云雾气流尾迹（宽柔光晕 + 两条细流光丝）
        ctx.save();
        const steps = 38;
        const drawRibbon = (offsetY: number, lineW: number, colorStart: string, colorEnd: string) => {
          const grad = ctx.createLinearGradient(p0x, p0y, x, y);
          grad.addColorStop(0, "rgba(255, 240, 224, 0)");
          grad.addColorStop(0.45, colorStart);
          grad.addColorStop(1, colorEnd);
          ctx.strokeStyle = grad;
          ctx.lineWidth = lineW * scaleFactor;
          ctx.lineCap = "round";
          ctx.beginPath();
          for (let i = 0; i <= steps; i += 1) {
            const st = (i / steps) * t;
            const smt = 1 - st;
            const sx =
              smt * smt * smt * p0x +
              3 * smt * smt * st * p1x +
              3 * smt * st * st * p2x +
              st * st * st * p3x;
            const sy =
              smt * smt * smt * p0y +
              3 * smt * smt * st * p1y +
              3 * smt * st * st * p2y +
              st * st * st * p3y +
              offsetY * (1 - st * 0.5) * scaleFactor;
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.stroke();
        };

        drawRibbon(0, 22, "rgba(255, 232, 206, 0.28)", "rgba(255, 198, 222, 0.48)");
        drawRibbon(-16, 3.2, "rgba(255, 234, 168, 0.55)", "rgba(255, 252, 238, 0.92)");
        drawRibbon(16, 3.2, "rgba(255, 178, 212, 0.55)", "rgba(255, 244, 250, 0.92)");
        ctx.restore();

        // 翼尖克制洒下的金色星尘与小爱心
        if (rawT < 0.86 && Math.random() < 0.45) {
          particles.push({
            x: x - Math.cos(pitch) * 45 * scaleFactor + (Math.random() - 0.5) * 32,
            y: y + (Math.random() - 0.5) * 28,
            vx: -dx * 0.05 + (Math.random() - 0.5) * 42,
            vy: -dy * 0.05 + (Math.random() - 0.5) * 42,
            size: 8.5 + Math.random() * 7.5,
            life: 0,
            maxLife: 0.78,
            color: Math.random() > 0.45 ? "#ffe38e" : "#ff98be",
            shape: Math.random() > 0.45 ? "star" : "heart",
            rot: Math.random() * Math.PI,
            rotSpeed: (Math.random() - 0.5) * 3.2,
            phase: Math.random() * 6,
          });
        }

        // 2) 绘制大型立体手绘质感发光纸飞机 + 手牵手稳稳坐在机背的小芦与小冉
        const zoomBell = Math.sin(Math.min(1, t * 1.15) * Math.PI);
        const planeScale = (1.42 + 0.24 * zoomBell - t * 0.76) * scaleFactor;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(pitch + bank);
        ctx.scale(planeScale, planeScale);

        // 柔和星光云晕（无生硬边界）
        const pHalo = ctx.createRadialGradient(0, 0, 12, 0, 0, 130);
        pHalo.addColorStop(0, isNight ? "rgba(255, 232, 186, 0.36)" : "rgba(255, 252, 244, 0.44)");
        pHalo.addColorStop(0.55, "rgba(255, 198, 224, 0.14)");
        pHalo.addColorStop(1, "rgba(255, 198, 224, 0)");
        ctx.fillStyle = pHalo;
        ctx.fillRect(-130, -130, 260, 260);

        const ink = "#7c5a4c";
        const wingFlutter = Math.sin(elapsed * 9) * 2.5;

        // 远侧左主翼（柔和珍珠蓝白底）
        const farWingGrad = ctx.createLinearGradient(-95, -48, 108, 0);
        farWingGrad.addColorStop(0, "#fff2f8");
        farWingGrad.addColorStop(0.55, "#ffffff");
        farWingGrad.addColorStop(1, "#fff8e6");
        ctx.fillStyle = farWingGrad;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.1;
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(110, -4);
        ctx.lineTo(-92, -46 + wingFlutter);
        ctx.lineTo(-64, -6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 中央立体折腹阴影（增强经典折纸立体感）
        const foldGrad = ctx.createLinearGradient(-72, 2, 110, -4);
        foldGrad.addColorStop(0, "#e6d8f2");
        foldGrad.addColorStop(0.6, "#f5ecf8");
        foldGrad.addColorStop(1, "#ffefd4");
        ctx.fillStyle = foldGrad;
        ctx.beginPath();
        ctx.moveTo(110, -4);
        ctx.lineTo(-64, -6);
        ctx.lineTo(-76, 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 坐在纸飞机折脊上的精致「手牵手」小芦 & 小冉！
        ctx.save();
        ctx.translate(-8, 4);
        ctx.rotate(-(pitch + bank) * 0.45);
        drawHandInHandCoupleOnPlane(ctx, elapsed);
        ctx.restore();

        // 近侧右主翼（优雅半包人物下沿，带粉金鎏光边缘线）
        const nearWingGrad = ctx.createLinearGradient(-95, 36, 110, -4);
        nearWingGrad.addColorStop(0, "#ffe4f0");
        nearWingGrad.addColorStop(0.5, "#fffdf9");
        nearWingGrad.addColorStop(1, "#fff6de");
        ctx.fillStyle = nearWingGrad;
        ctx.beginPath();
        ctx.moveTo(110, -4);
        ctx.lineTo(-64, -2);
        ctx.lineTo(-98, 40 - wingFlutter);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 纸飞机鎏金高光边缘饰线
        ctx.strokeStyle = "#ffd685";
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(106, -4);
        ctx.lineTo(-92, 36 - wingFlutter);
        ctx.moveTo(106, -4);
        ctx.lineTo(-88, -42 + wingFlutter);
        ctx.stroke();

        ctx.restore();

        // 纸飞机飞向带台词的岛屿（Sweet Garden）时，同步弹出小冉可爱的「我要吃瘦肉丸！」气泡！
        if (island.coupleQuote && rawT < 0.88) {
          const qAlpha = 1 - smoothstep(0.7, 0.88, rawT);
          const bx = Math.min(width - 185 * scaleFactor, Math.max(24, x + 48 * scaleFactor));
          const by = Math.max(58, y - 64 * scaleFactor);
          ctx.save();
          ctx.globalAlpha = qAlpha;
          ctx.translate(bx, by);
          ctx.scale(scaleFactor, scaleFactor);
          ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
          ctx.strokeStyle = "#ff8bb4";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.roundRect(0, -19, 142, 36, 18);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#d94f82";
          ctx.font = 'bold 14.5px "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.fillText(`♡ ${island.coupleQuote.text}`, 12, 4);
          ctx.restore();
        }
      } else if (action === "balloon") {
        // 电影级优美云海 S 形攀升弧线：从左下近景启航 -> 右上方舒展扬升 -> 高空大弧度回旋渐远飞向中央摩天轮岛
        const p0x = width * 0.24;
        const p0y = height * 0.9;
        const p1x = width * 0.72;
        const p1y = height * 0.72;
        const p2x = width * 0.67;
        const p2y = height * 0.22;
        const p3x = targetX;
        const p3y = targetY;
        const mt = 1 - t;
        const x =
          mt * mt * mt * p0x +
          3 * mt * mt * t * p1x +
          3 * mt * t * t * p2x +
          t * t * t * p3x;
        const y =
          mt * mt * mt * p0y +
          3 * mt * mt * t * p1y +
          3 * mt * t * t * p2y +
          t * t * t * p3y;

        const dx =
          3 * mt * mt * (p1x - p0x) +
          6 * mt * t * (p2x - p1x) +
          3 * t * t * (p3x - p2x);

        // 顺风微微侧倾 + 轻柔高空气流摇摆
        const tilt =
          Math.max(-0.15, Math.min(0.15, dx * 0.00011)) +
          Math.sin(elapsed * 3.8) * 0.042;
        // 近景大特写清晰看到篮中精致小人 -> 柔和远去融入中央大岛
        const drawSize = (370 - t * 215) * scaleFactor;
        const unitScale = drawSize / 512;

        // 1) 优美云雾 + 鎏金星尘双层飞行弧线尾迹
        ctx.save();
        const trailSteps = 34;
        const trailGrad = ctx.createLinearGradient(p0x, p0y, x, y);
        trailGrad.addColorStop(0, "rgba(255, 240, 224, 0)");
        trailGrad.addColorStop(0.45, isNight ? "rgba(182, 214, 255, 0.28)" : "rgba(255, 245, 232, 0.42)");
        trailGrad.addColorStop(1, "rgba(255, 214, 170, 0.62)");
        ctx.strokeStyle = trailGrad;
        ctx.lineWidth = 18 * scaleFactor;
        ctx.lineCap = "round";
        ctx.beginPath();
        for (let i = 0; i <= trailSteps; i += 1) {
          const st = (i / trailSteps) * t;
          const smt = 1 - st;
          const sx =
            smt * smt * smt * p0x +
            3 * smt * smt * st * p1x +
            3 * smt * st * st * p2x +
            st * st * st * p3x;
          const sy =
            smt * smt * smt * p0y +
            3 * smt * smt * st * p1y +
            3 * smt * st * st * p2y +
            st * st * st * p3y +
            drawSize * 0.22;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();

        // 细鎏金内光丝
        ctx.strokeStyle = isNight ? "rgba(255, 236, 184, 0.78)" : "rgba(255, 255, 245, 0.86)";
        ctx.lineWidth = 2.6 * scaleFactor;
        ctx.stroke();
        ctx.restore();

        // 克制轻盈的星尘与小爱心飘散
        if (rawT < 0.84 && Math.random() < 0.36) {
          particles.push({
            x: x + (Math.random() - 0.5) * drawSize * 0.28,
            y: y + drawSize * 0.26,
            vx: -dx * 0.04 + (Math.random() - 0.5) * 32,
            vy: 18 + Math.random() * 34,
            size: 7.5 + Math.random() * 6,
            life: 0,
            maxLife: 0.78,
            color: Math.random() > 0.4 ? "#ffe596" : "#ffa6c8",
            shape: Math.random() > 0.4 ? "star" : "heart",
            rot: 0,
            rotSpeed: (Math.random() - 0.5) * 2.5,
            phase: Math.random() * 6,
          });
        }

        // 2) 绘制同款高清手绘马卡龙热气球 + 真实坐在玫瑰花篮内的精致动漫小芦小冉
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(tilt);

        // 轻柔高空背光晕
        const halo = ctx.createRadialGradient(0, 0, drawSize * 0.1, 0, 0, drawSize * 0.62);
        halo.addColorStop(0, isNight ? "rgba(255, 224, 174, 0.38)" : "rgba(255, 246, 236, 0.42)");
        halo.addColorStop(1, "rgba(255, 246, 236, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, drawSize * 0.62, 0, Math.PI * 2);
        ctx.fill();

        // 切换至 512x512 热气球局部坐标系，确保人物与藤编花篮 1px 级严丝合缝
        ctx.scale(unitScale, unitScale);
        ctx.translate(-256, -256);

        if (balloonFull && balloonFull.complete && balloonFull.naturalWidth > 0) {
          // 底层：完整手绘水彩马卡龙热气球（含气囊、蝴蝶结、绳索与吊篮内壁）
          ctx.drawImage(balloonFull, 0, 0, 512, 512);

          // 燃烧器暖橘脉动火焰光晕（精准位于 (256, 355)）
          const flamePulse = 0.5 + 0.5 * Math.sin(elapsed * 9.5);
          const fGrad = ctx.createRadialGradient(256, 355, 3, 256, 355, 42 + flamePulse * 14);
          fGrad.addColorStop(0, "rgba(255, 253, 226, 0.95)");
          fGrad.addColorStop(0.45, `rgba(255, 196, 86, ${0.62 + flamePulse * 0.25})`);
          fGrad.addColorStop(1, "rgba(255, 168, 62, 0)");
          ctx.fillStyle = fGrad;
          ctx.beginPath();
          ctx.arc(256, 355, 42 + flamePulse * 14, 0, Math.PI * 2);
          ctx.fill();

          // 中层：坐在花篮内的精致日系动漫小芦 & 小冉
          drawAnimeCoupleInBasket(ctx, elapsed, dx);

          // 顶层：藤编吊篮前壁与粉红玫瑰花边盖在两人腰前，真切坐在篮子里！
          if (balloonBasketFront) {
            ctx.drawImage(balloonBasketFront, 0, 0, 512, 512);
          }
        }

        // 若该岛配置了台词气泡，也同步随热气球升空展示
        if (island.coupleQuote && rawT < 0.85) {
          const qAlpha = 1 - smoothstep(0.68, 0.85, rawT);
          ctx.save();
          ctx.globalAlpha = qAlpha;
          ctx.translate(330, 356);
          ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
          ctx.strokeStyle = "#ff8bb4";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(0, -24, 186, 46, 23);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#d94f82";
          ctx.font = 'bold 20px "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.fillText(island.coupleQuote.text, 18, 6);
          ctx.restore();
        }

        ctx.restore();
      } else if (action === "vortex") {
        // 电影级「礼盒轰然开启 -> 金粉星漩涌出 -> 牵手小芦小冉螺旋升空钻入礼盒 -> 盒盖温柔合拢绽放」四幕剧场
        const giftDrawSize = Math.min(width * 0.44, height * 0.64, 720);
        const gScale = giftDrawSize / 1254;
        const boxCenterX = targetX;
        const boxCenterY = targetY + height * 0.03;

        // 礼盒盖开启曲线：0~0.24 弹开抬高 -> 0.24~0.76 保持大开吸纳两人 -> 0.76~0.94 温柔弹回盖紧！
        const openRise = smoothstep(0.02, 0.24, rawT);
        const closeDrop = smoothstep(0.75, 0.93, rawT);
        const lidOpen = openRise * (1 - closeDrop);
        const closeBounce =
          rawT > 0.9 ? Math.sin((rawT - 0.9) * Math.PI * 10) * 0.04 * (1 - rawT) * 10 : 0;
        const lidGap = lidOpen * 215;

        // 盒口中心在屏幕上的绝对坐标（1254 坐标系中为 (645, 424)）
        const mouthX = boxCenterX + (645 - 627) * gScale;
        const mouthY = boxCenterY + (424 - 627) * gScale;

        // 1) 先绘制礼盒屋主体（打开后内部发光）
        ctx.save();
        ctx.translate(boxCenterX, boxCenterY);
        ctx.scale(gScale * (1 + closeBounce), gScale * (1 - closeBounce * 0.6));
        ctx.translate(-627, -627);

        if (giftBaseCanvas) {
          ctx.drawImage(giftBaseCanvas, 0, 0);
        }

        // 礼盒敞开内部的璀璨暖金与樱粉魔法光池
        if (lidOpen > 0.02) {
          const insideGrad = ctx.createRadialGradient(643, 424, 24, 643, 424, 290);
          insideGrad.addColorStop(0, "#fffef4");
          insideGrad.addColorStop(0.58, "#ffdc84");
          insideGrad.addColorStop(1, "#ff7fa4");
          ctx.fillStyle = insideGrad;
          ctx.beginPath();
          ctx.moveTo(352, 421);
          ctx.lineTo(651, 348);
          ctx.lineTo(926, 421);
          ctx.lineTo(651, 488);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // 2) 从敞开的礼盒口向上涌出的旋转暖金 + 樱粉星漩光柱
        if (lidOpen > 0.03) {
          ctx.save();
          const beamGrad = ctx.createLinearGradient(mouthX, mouthY, mouthX, mouthY - giftDrawSize * 0.56);
          beamGrad.addColorStop(0, `rgba(255, 236, 174, ${0.72 * lidOpen})`);
          beamGrad.addColorStop(0.5, `rgba(255, 176, 210, ${0.42 * lidOpen})`);
          beamGrad.addColorStop(1, "rgba(255, 176, 210, 0)");
          ctx.fillStyle = beamGrad;
          ctx.beginPath();
          ctx.moveTo(mouthX - giftDrawSize * 0.19, mouthY);
          ctx.lineTo(mouthX - giftDrawSize * 0.34, mouthY - giftDrawSize * 0.56);
          ctx.lineTo(mouthX + giftDrawSize * 0.34, mouthY - giftDrawSize * 0.56);
          ctx.lineTo(mouthX + giftDrawSize * 0.19, mouthY);
          ctx.closePath();
          ctx.fill();

          // 盒口旋转星漩螺旋臂
          const vortexR = (48 + lidOpen * 150) * scaleFactor;
          ctx.translate(mouthX, mouthY - 12 * scaleFactor);
          ctx.scale(1, 0.42);
          ctx.rotate(elapsed * 4.4);
          for (let arm = 0; arm < 5; arm += 1) {
            ctx.save();
            ctx.rotate((arm / 5) * Math.PI * 2);
            const ag = ctx.createLinearGradient(0, 0, vortexR, 0);
            ag.addColorStop(0, `rgba(255, 255, 255, ${0.92 * lidOpen})`);
            ag.addColorStop(0.55, arm % 2 === 0 ? `rgba(255, 152, 198, ${0.72 * lidOpen})` : `rgba(255, 226, 134, ${0.75 * lidOpen})`);
            ag.addColorStop(1, "rgba(255, 152, 198, 0)");
            ctx.strokeStyle = ag;
            ctx.lineWidth = 8 * scaleFactor;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(8, 0);
            ctx.quadraticCurveTo(vortexR * 0.52, vortexR * 0.48, vortexR, 0);
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();
        }

        // 3) 精致牵手小芦 & 小冉被粉金双螺旋星流托起，凌空旋转缩小真正钻入打开的礼盒口！
        const pullT = smoothstep(0.14, 0.77, rawT);
        if (rawT < 0.8) {
          // 柔和蓝粉双螺旋牵引星带（从下方缠绕吸进盒口）
          const drawHelix = (phaseOffset: number, color: string) => {
            ctx.save();
            ctx.strokeStyle = color;
            ctx.lineWidth = 4.5 * scaleFactor;
            ctx.lineCap = "round";
            ctx.beginPath();
            const pts = 28;
            for (let i = 0; i <= pts; i += 1) {
              const st = Math.max(0, pullT - (1 - i / pts) * 0.36);
              const hx =
                width * 0.5 +
                Math.sin(st * Math.PI * 3.8 + phaseOffset) * (1 - st) * 105 * scaleFactor;
              const hy = height * 0.88 + (mouthY - height * 0.88) * st - Math.sin(st * Math.PI) * 95 * scaleFactor;
              if (i === 0) ctx.moveTo(hx, hy);
              else ctx.lineTo(hx, hy);
            }
            ctx.stroke();
            ctx.restore();
          };
          drawHelix(0, `rgba(148, 206, 255, ${0.82 * (1 - closeDrop)})`);
          drawHelix(Math.PI, `rgba(255, 154, 198, ${0.85 * (1 - closeDrop)})`);

          // 两人轨迹：下方跃起 -> 优雅绕过盒口上方 -> 顺着吸力向下精准钻入打开的礼盒内部！
          const spiralX =
            width * 0.5 +
            Math.sin(pullT * Math.PI * 2.4) * (1 - pullT) * 92 * scaleFactor;
          const arcLift = Math.sin(pullT * Math.PI) * 140 * scaleFactor;
          // 后段 0.72~1.0 下沉入盒口深处，被盒口前壁完美遮挡！
          const sinkIntoBox = smoothstep(0.7, 1.0, pullT) * 78 * scaleFactor;
          const coupleY =
            height * 0.86 + (mouthY - 24 * scaleFactor - height * 0.86) * pullT - arcLift + sinkIntoBox;
          const coupleScale = Math.max(0.32, (1.72 - pullT * 1.15) * scaleFactor);
          const coupleAlpha = 1 - smoothstep(0.86, 1.0, pullT);

          if (rawT > 0.14 && rawT < 0.74 && Math.random() < 0.45) {
            particles.push({
              x: spiralX + (Math.random() - 0.5) * 44,
              y: coupleY + (Math.random() - 0.5) * 32,
              vx: (mouthX - spiralX) * 0.8 + (Math.random() - 0.5) * 40,
              vy: (mouthY - coupleY) * 0.8 - 20,
              size: 8.5 + Math.random() * 7,
              life: 0,
              maxLife: 0.65,
              color: Math.random() > 0.45 ? "#ffe38e" : "#ff98be",
              shape: Math.random() > 0.45 ? "star" : "heart",
              rot: Math.random() * Math.PI,
              rotSpeed: (Math.random() - 0.5) * 3,
              phase: Math.random() * 6,
            });
          }

          ctx.save();
          ctx.globalAlpha = coupleAlpha;
          ctx.translate(spiralX, coupleY);
          ctx.rotate(Math.sin(pullT * Math.PI * 2.4) * 0.14 * (1 - pullT * 0.4));
          drawAnimeCoupleFull(ctx, coupleScale, "floating", elapsed);
          ctx.restore();
        }

        // 4) 盖上礼盒前景墙体（真切遮住钻进盒里的两人！）+ 凌空打开又温柔合拢的粉色大蝴蝶结礼盒盖！
        ctx.save();
        ctx.translate(boxCenterX, boxCenterY);
        ctx.scale(gScale * (1 + closeBounce), gScale * (1 - closeBounce * 0.6));
        ctx.translate(-627, -627);

        if (giftFrontWallCanvas) {
          ctx.drawImage(giftFrontWallCanvas, 0, 0);
        }

        if (giftLidCanvas) {
          ctx.save();
          ctx.translate(640, 425 - lidGap);
          ctx.rotate(-0.11 * lidOpen + Math.sin(elapsed * 4.5) * 0.025 * lidOpen);
          ctx.drawImage(giftLidCanvas, -340, -425);
          ctx.restore();
        }
        ctx.restore();

        // 合盖瞬间在蝴蝶结顶部绽放柔和惊喜光环
        if (rawT > 0.78) {
          const burst = Math.sin(smoothstep(0.78, 0.98, rawT) * Math.PI);
          const bGrad = ctx.createRadialGradient(mouthX, mouthY - 40 * scaleFactor, 4, mouthX, mouthY - 40 * scaleFactor, 260 * scaleFactor);
          bGrad.addColorStop(0, `rgba(255, 250, 224, ${0.85 * burst})`);
          bGrad.addColorStop(0.5, `rgba(255, 178, 212, ${0.42 * burst})`);
          bGrad.addColorStop(1, "rgba(255, 178, 212, 0)");
          ctx.fillStyle = bGrad;
          ctx.fillRect(mouthX - 260 * scaleFactor, mouthY - 300 * scaleFactor, 520 * scaleFactor, 520 * scaleFactor);
        }
      } else if (action === "sky-whale") {
        // 史诗级巨型手绘水彩云鲸从左下云海破云跃出 -> 舒展掠过天空 -> 盘旋融入中央 Moon Sanctuary！
        const p0x = width * 0.08;
        const p0y = height * 0.92;
        const p1x = width * 0.36;
        const p1y = height * 0.68;
        const p2x = width * 0.68;
        const p2y = height * 0.24;
        const p3x = targetX;
        const p3y = targetY;
        const mt = 1 - t;
        const x =
          mt * mt * mt * p0x +
          3 * mt * mt * t * p1x +
          3 * mt * t * t * p2x +
          t * t * t * p3x;
        const y =
          mt * mt * mt * p0y +
          3 * mt * mt * t * p1y +
          3 * mt * t * t * p2y +
          t * t * t * p3y;

        const dx =
          3 * mt * mt * (p1x - p0x) +
          6 * mt * t * (p2x - p1x) +
          3 * t * t * (p3x - p2x);
        const dy =
          3 * mt * mt * (p1y - p0y) +
          6 * mt * t * (p2y - p1y) +
          3 * t * t * (p3y - p2y);
        // 顺着飞行切线微仰游动，幅度柔和优雅
        const pitch = Math.max(-0.42, Math.min(0.28, Math.atan2(dy, Math.max(80, dx)) * 0.52));

        // 宏大体量：中段贴近镜头时宽度高达屏幕宽度的 ~40%（2K 屏约 ~980px 震撼巨鲸），后段优雅远去入岛
        const zoomBell = Math.sin(Math.min(1, t * 1.15) * Math.PI);
        const whaleW = Math.min(width * 0.44, Math.max(520, width * (0.28 + 0.14 * zoomBell))) * (1.06 - t * 0.44);
        const whaleH = whaleW * (760 / 1200);
        const unitScale = whaleW / 1200;

        // 1) 银河云雾 + 柔蓝粉星尘宏大长曳尾
        ctx.save();
        const trailSteps = 36;
        const trailGrad = ctx.createLinearGradient(p0x, p0y, x, y);
        trailGrad.addColorStop(0, "rgba(176, 198, 255, 0)");
        trailGrad.addColorStop(0.45, isNight ? "rgba(154, 210, 255, 0.34)" : "rgba(255, 240, 252, 0.45)");
        trailGrad.addColorStop(1, isNight ? "rgba(218, 178, 255, 0.56)" : "rgba(196, 224, 255, 0.62)");
        ctx.strokeStyle = trailGrad;
        ctx.lineWidth = 44 * scaleFactor * (1 - t * 0.35);
        ctx.lineCap = "round";
        ctx.beginPath();
        for (let i = 0; i <= trailSteps; i += 1) {
          const st = (i / trailSteps) * t;
          const smt = 1 - st;
          const sx =
            smt * smt * smt * p0x +
            3 * smt * smt * st * p1x +
            3 * smt * st * st * p2x +
            st * st * st * p3x;
          const sy =
            smt * smt * smt * p0y +
            3 * smt * smt * st * p1y +
            3 * smt * st * st * p2y +
            st * st * st * p3y;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();

        ctx.strokeStyle = isNight ? "rgba(255, 244, 210, 0.72)" : "rgba(255, 255, 255, 0.85)";
        ctx.lineWidth = 3.2 * scaleFactor;
        ctx.stroke();
        ctx.restore();

        // 伴飞的清透发光蝴蝶与细腻星尘（放大轮廓，在 2K 屏下清晰灵动伴飞）
        if (rawT < 0.88 && Math.random() < 0.62) {
          particles.push({
            x: x + (Math.random() - 0.5) * whaleW * 0.65,
            y: y + (Math.random() - 0.5) * whaleH * 0.5,
            vx: -dx * 0.05 + (Math.random() - 0.5) * 56,
            vy: -28 - Math.random() * 48,
            size: 16 + Math.random() * 14,
            life: 0,
            maxLife: 1.05,
            color: isNight
              ? Math.random() > 0.45
                ? "#a8e0ff"
                : "#eabfff"
              : Math.random() > 0.45
                ? "#ffbfe0"
                : "#fff0b2",
            shape: Math.random() > 0.25 ? "butterfly" : "star",
            rot: 0,
            rotSpeed: (Math.random() - 0.5) * 2,
            phase: Math.random() * 6,
          });
        }

        // 2) 绘制巨型手绘水彩云鲸（24 段柔性波浪切片摆尾游泳）+ 鲸背上精致动漫小芦小冉
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(pitch + Math.sin(elapsed * 3.2) * 0.03);

        // 无边界感的超柔和星河背光晕（0.72 即平滑归零，绝不出现圆形光圈边）
        const haloR = whaleW * 0.68;
        const wHalo = ctx.createRadialGradient(0, 0, whaleW * 0.04, 0, 0, haloR);
        wHalo.addColorStop(0, isNight ? "rgba(176, 212, 255, 0.34)" : "rgba(255, 246, 252, 0.36)");
        wHalo.addColorStop(0.42, isNight ? "rgba(206, 168, 255, 0.14)" : "rgba(202, 226, 255, 0.14)");
        wHalo.addColorStop(0.75, "rgba(202, 226, 255, 0)");
        wHalo.addColorStop(1, "rgba(202, 226, 255, 0)");
        ctx.fillStyle = wHalo;
        ctx.fillRect(-haloR, -haloR, haloR * 2, haloR * 2);

        // 切换至 1200x760 云鲸原画坐标系
        ctx.scale(unitScale, unitScale);
        ctx.translate(-600, -380);

        if (skyWhaleImg && skyWhaleImg.complete && skyWhaleImg.naturalWidth > 0) {
          // 24 段竖直切片柔性正弦摆尾：鲸头稳健优雅，鲸尾柔波轻摆如真鲸遨游云海！
          const slices = 24;
          const sliceW = 1200 / slices;
          for (let s = 0; s < slices; s += 1) {
            const sx = s * sliceW;
            // 越靠左（鲸尾 x->0）摆动幅度越大，鲸头与背部（x > 680）极其平稳方便骑乘
            const tailWeight = Math.pow(Math.max(0, 1 - (sx + sliceW * 0.5) / 860), 1.65);
            const waveY = Math.sin(elapsed * 5.8 - (1 - sx / 1200) * 4.4) * 34 * tailWeight;
            ctx.drawImage(
              skyWhaleImg,
              sx,
              0,
              sliceW + 1,
              760,
              sx,
              waveY,
              sliceW + 1,
              760,
            );
          }

          // 鲸身星座微光呼吸点缀
          const starSpots: Array<[number, number]> = [
            [625, 325],
            [705, 360],
            [790, 315],
            [865, 290],
            [270, 265],
          ];
          for (const [idx, [stx, sty]] of starSpots.entries()) {
            const tw = 0.45 + 0.55 * Math.sin(elapsed * 6 + idx * 1.6);
            ctx.fillStyle = `rgba(255, 252, 224, ${0.82 * tw})`;
            ctx.beginPath();
            ctx.arc(stx, sty, 4.5 + tw * 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 稳稳坐在鲸背 VIP 观景席上的精致动漫小芦 & 小冉
        drawAnimeCoupleOnWhale(ctx, elapsed);

        ctx.restore();
      } else if (action === "film-bridge") {
        // 白天相簿岛剧场：立体鎏金电影胶片彩虹桥铺向中央相簿 + 精致动漫小芦小冉手牵手欢快奔跑 + 拍立得飞舞
        const bridgeProgress = Math.min(1, rawT * 1.75);
        const samples = 28;
        const getPt = (u: number) => ({
          x: startX + Math.sin(u * Math.PI * 1.35) * width * 0.11 * (1 - u),
          y: height * 0.94 + (targetY - height * 0.94) * u,
          w: (92 - u * 62) * scaleFactor,
        });

        // 桥体底层梦幻彩虹柔光晕
        ctx.save();
        const rainbowGrad = ctx.createLinearGradient(startX, height * 0.94, targetX, targetY);
        rainbowGrad.addColorStop(0, "rgba(255, 182, 212, 0.25)");
        rainbowGrad.addColorStop(0.5, "rgba(255, 224, 150, 0.42)");
        rainbowGrad.addColorStop(1, "rgba(168, 214, 255, 0.25)");
        ctx.strokeStyle = rainbowGrad;
        ctx.lineWidth = 110 * scaleFactor;
        ctx.lineCap = "round";
        ctx.beginPath();
        for (let i = 0; i <= 24; i += 1) {
          const u = (i / 24) * bridgeProgress;
          const pt = getPt(u);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();

        // 逐帧绘制带电影齿孔与暖金发光相框的鎏金胶片桥
        const runU = Math.min(1, t * 1.06);
        for (let i = 0; i < Math.floor(samples * bridgeProgress); i += 1) {
          const u0 = i / samples;
          const u1 = (i + 1) / samples;
          const a = getPt(u0);
          const b = getPt(u1);
          const passed = u0 <= runU;

          // 外侧复古暖棕金胶片边框
          ctx.fillStyle = passed ? "rgba(248, 196, 112, 0.88)" : "rgba(214, 166, 108, 0.68)";
          ctx.strokeStyle = "rgba(134, 88, 56, 0.72)";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(a.x - a.w, a.y);
          ctx.lineTo(a.x + a.w, a.y);
          ctx.lineTo(b.x + b.w, b.y);
          ctx.lineTo(b.x - b.w, b.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // 中央发光奶油回忆画格
          const iwA = a.w * 0.72;
          const iwB = b.w * 0.72;
          ctx.fillStyle = passed
            ? i % 2 === 0
              ? "rgba(255, 248, 224, 0.94)"
              : "rgba(255, 232, 242, 0.92)"
            : "rgba(255, 250, 236, 0.64)";
          ctx.beginPath();
          ctx.moveTo(a.x - iwA, a.y);
          ctx.lineTo(a.x + iwA, a.y);
          ctx.lineTo(b.x + iwB, b.y);
          ctx.lineTo(b.x - iwB, b.y);
          ctx.closePath();
          ctx.fill();

          // 左右两侧电影胶片小齿孔
          const midPt = getPt((u0 + u1) * 0.5);
          ctx.fillStyle = "rgba(255, 253, 246, 0.9)";
          const holeW = Math.max(2, midPt.w * 0.08);
          const holeH = Math.max(2, (a.y - b.y) * 0.42);
          ctx.fillRect(midPt.x - midPt.w * 0.89, midPt.y - holeH * 0.5, holeW, holeH);
          ctx.fillRect(midPt.x + midPt.w * 0.89 - holeW, midPt.y - holeH * 0.5, holeW, holeH);
        }
        ctx.restore();

        // 精致 2D 动漫小芦 & 小冉手牵手在金色胶片桥上欢快奔跑！
        const runner = getPt(runU);
        const rScale = (1.65 - runU * 1.05) * scaleFactor;

        if (rawT < 0.86 && Math.random() < 0.48) {
          particles.push({
            x: runner.x + (Math.random() - 0.5) * 110 * scaleFactor,
            y: runner.y - 20 + (Math.random() - 0.5) * 45,
            vx: (Math.random() - 0.5) * 65,
            vy: -42 - Math.random() * 52,
            size: 16 + Math.random() * 10,
            life: 0,
            maxLife: 0.85,
            color: "#fff8ec",
            shape: Math.random() > 0.35 ? "frame" : "star",
            rot: (Math.random() - 0.5) * 0.5,
            rotSpeed: (Math.random() - 0.5) * 2.1,
            phase: Math.random() * 6,
          });
        }

        ctx.save();
        ctx.translate(runner.x, runner.y - 26 * rScale);
        drawAnimeCoupleFull(ctx, rScale, "running", elapsed);
        ctx.restore();
      } else {
        // dandelion（星夜相簿岛剧场）：巨型晶莹发光星夜蒲公英伞 + 精致动漫小芦小冉牵手随星风划 S 弧飘入书海
        const p0x = width * 0.22;
        const p0y = height * 0.9;
        const p1x = width * 0.72;
        const p1y = height * 0.72;
        const p2x = width * 0.32;
        const p2y = height * 0.32;
        const p3x = targetX;
        const p3y = targetY;
        const mt = 1 - t;
        const x =
          mt * mt * mt * p0x +
          3 * mt * mt * t * p1x +
          3 * mt * t * t * p2x +
          t * t * t * p3x;
        const y =
          mt * mt * mt * p0y +
          3 * mt * mt * t * p1y +
          3 * mt * t * t * p2y +
          t * t * t * p3y;
        const dx =
          3 * mt * mt * (p1x - p0x) +
          6 * mt * t * (p2x - p1x) +
          3 * t * t * (p3x - p2x);

        const dScale = (1.58 - t * 0.86) * scaleFactor;
        const tilt = Math.max(-0.18, Math.min(0.18, dx * 0.00014)) + Math.sin(elapsed * 3.5) * 0.04;

        // 柔和星风弧线尾迹
        ctx.save();
        const windGrad = ctx.createLinearGradient(p0x, p0y, x, y);
        windGrad.addColorStop(0, "rgba(255, 244, 210, 0)");
        windGrad.addColorStop(0.5, "rgba(214, 232, 255, 0.32)");
        windGrad.addColorStop(1, "rgba(255, 248, 224, 0.58)");
        ctx.strokeStyle = windGrad;
        ctx.lineWidth = 10 * scaleFactor;
        ctx.lineCap = "round";
        ctx.beginPath();
        for (let i = 0; i <= 32; i += 1) {
          const st = (i / 32) * t;
          const smt = 1 - st;
          const sx =
            smt * smt * smt * p0x +
            3 * smt * smt * st * p1x +
            3 * smt * st * st * p2x +
            st * st * st * p3x;
          const sy =
            smt * smt * smt * p0y +
            3 * smt * smt * st * p1y +
            3 * smt * st * st * p2y +
            st * st * st * p3y;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.restore();

        // 漫天随风飘散的晶莹发光蒲公英小绒伞
        if (rawT < 0.88 && Math.random() < 0.65) {
          particles.push({
            x: x + (Math.random() - 0.5) * 115 * dScale,
            y: y - 55 * dScale + (Math.random() - 0.5) * 50,
            vx: -dx * 0.04 + (Math.random() - 0.5) * 55,
            vy: -15 + (Math.random() - 0.5) * 45,
            size: 11 + Math.random() * 9,
            life: 0,
            maxLife: 1.0,
            color: Math.random() > 0.35 ? "#fff9e6" : "#d4eaff",
            shape: Math.random() > 0.25 ? "seed" : "star",
            rot: Math.random() * 6,
            rotSpeed: (Math.random() - 0.5) * 1.8,
            phase: Math.random() * 6,
          });
        }

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(tilt);
        ctx.scale(dScale, dScale);

        // 巨大晶莹的双朵发光蒲公英绒球伞（一主一辅错落优雅）
        for (const [ox, oy, rad, handX] of [
          [-24, -74, 48, -22],
          [24, -68, 44, 22],
        ]) {
          // 发光翠玉花茎连到两人高举的外侧小手
          ctx.strokeStyle = "#dff7b8";
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(handX, -22);
          ctx.quadraticCurveTo(ox * 0.85, -46, ox, oy);
          ctx.stroke();

          // 无边界柔和月光球晕
          const puff = ctx.createRadialGradient(ox, oy, 4, ox, oy, rad * 1.25);
          puff.addColorStop(0, "rgba(255, 255, 250, 0.96)");
          puff.addColorStop(0.45, "rgba(255, 246, 214, 0.56)");
          puff.addColorStop(0.78, "rgba(196, 224, 255, 0.12)");
          puff.addColorStop(1, "rgba(196, 224, 255, 0)");
          ctx.fillStyle = puff;
          ctx.fillRect(ox - rad * 1.3, oy - rad * 1.3, rad * 2.6, rad * 2.6);

          // 24 根纤细晶莹发光放射蒲公英丝 + 冠毛绒尖
          ctx.strokeStyle = "rgba(255, 255, 255, 0.88)";
          ctx.lineWidth = 1.15;
          for (let k = 0; k < 24; k += 1) {
            const a = (k / 24) * Math.PI * 2 + Math.sin(elapsed * 2 + k) * 0.03;
            const len = rad * (0.72 + (k % 3) * 0.08);
            const ex = ox + Math.cos(a) * len;
            const ey = oy + Math.sin(a) * len;
            ctx.beginPath();
            ctx.moveTo(ox, oy);
            ctx.lineTo(ex, ey);
            ctx.stroke();

            ctx.fillStyle = "#fffef4";
            ctx.beginPath();
            ctx.arc(ex, ey, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }

          // 中心温暖金蕊
          ctx.fillStyle = "#ffe596";
          ctx.beginPath();
          ctx.arc(ox, oy, 4.8, 0, Math.PI * 2);
          ctx.fill();
        }

        // 伞下牵手悬空随星风飘飞的精致动漫小芦 & 小冉
        drawAnimeCoupleFull(ctx, 0.92, "dandelion", elapsed);
        ctx.restore();
      }

      // 更新并绘制全部特效粒子
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        const pt = p.life / p.maxLife;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.exp(-dt * 1.8);
        p.vy *= Math.exp(-dt * 1.8);
        p.rot += p.rotSpeed * dt;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = (1 - pt) * 0.95;

        if (p.shape === "heart") {
          drawTinyHeart(ctx, p.size, p.color);
        } else if (p.shape === "butterfly") {
          const flap = 0.4 + 0.6 * Math.abs(Math.sin(elapsed * 18 + p.phase));
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(-p.size * 0.4, 0, p.size * 0.48 * flap, p.size * 0.34, -0.3, 0, Math.PI * 2);
          ctx.ellipse(p.size * 0.4, 0, p.size * 0.48 * flap, p.size * 0.34, 0.3, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === "frame") {
          ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
          ctx.fillRect(-p.size * 0.5, -p.size * 0.6, p.size, p.size * 1.2);
          ctx.fillStyle = "rgba(255, 200, 224, 0.72)";
          ctx.fillRect(-p.size * 0.38, -p.size * 0.46, p.size * 0.76, p.size * 0.72);
        } else if (p.shape === "seed") {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(0, 6);
          ctx.lineTo(0, -4);
          ctx.moveTo(-5, -8);
          ctx.lineTo(0, -4);
          ctx.lineTo(5, -8);
          ctx.stroke();
        } else {
          // 四角星芒
          const r = p.size * 0.6;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
          ctx.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
          ctx.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
          ctx.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // 末尾 35% 柔和柔光幕无缝过渡至独立子空间
      const veilAlpha = smoothstep(0.68, 1.0, rawT);
      if (veilAlpha > 0.005) {
        const veilGrad = ctx.createRadialGradient(
          targetX,
          targetY,
          10,
          targetX,
          targetY,
          Math.max(width, height) * 0.8,
        );
        veilGrad.addColorStop(
          0,
          isNight
            ? `rgba(246, 238, 255, ${veilAlpha})`
            : `rgba(255, 253, 250, ${veilAlpha})`,
        );
        veilGrad.addColorStop(
          1,
          isNight
            ? `rgba(232, 224, 252, ${veilAlpha})`
            : `rgba(255, 242, 248, ${veilAlpha})`,
        );
        ctx.fillStyle = veilGrad;
        ctx.fillRect(0, 0, width, height);
      }

      if (rawT >= 1) {
        if (!completed) {
          completed = true;
          onCompleteRef.current();
        }
        return;
      }

      frameId = window.requestAnimationFrame(animate);
    };

    frameId = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frameId);
  }, [action, isNight, island]);

  return (
    <div className="entry-animation-overlay" aria-live="polite">
      <canvas ref={canvasRef} className="entry-animation-canvas" />
      <div className="entry-animation-banner">
        <span>
          正在前往 · <strong>{island.name}</strong>
        </span>
      </div>
    </div>
  );
}
