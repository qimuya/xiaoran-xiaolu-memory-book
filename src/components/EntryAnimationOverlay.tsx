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
 * 6 种专属角色登岛剧场动画（满帧 60fps Canvas 渲染，约 1.38 秒丝滑衔接进独立子空间）：
 * - balloon: 乘粉蓝马卡龙热气球升空（带小冉“我要吃瘦肉丸！”气泡）
 * - paper-plane: 乘发光白色大纸飞机划星尘爱心弧线滑翔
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
    const targetY = height * 0.44;
    const scaleFactor = Math.max(0.85, Math.min(1.42, height / 900));

    const particles: FxParticle[] = [];
    const durationMs = 1380;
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
        // 优美大弧度 S 形滑翔曲线：从下方观云台向右蓄力盘旋飞入中央摩天轮岛
        const p0x = startX;
        const p0y = startY;
        const p1x = startX + width * 0.24;
        const p1y = height * 0.66;
        const p2x = targetX - width * 0.14;
        const p2y = height * 0.34;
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

        // 切线方向角度
        const dx =
          3 * mt * mt * (p1x - p0x) +
          6 * mt * t * (p2x - p1x) +
          3 * t * t * (p3x - p2x);
        const dy =
          3 * mt * mt * (p1y - p0y) +
          6 * mt * t * (p2y - p1y) +
          3 * t * t * (p3y - p2y);
        const angle = Math.atan2(dy, dx);

        // 绘制金色星尘弧线尾迹
        ctx.save();
        const grad = ctx.createLinearGradient(p0x, p0y, x, y);
        grad.addColorStop(0, "rgba(255, 224, 150, 0)");
        grad.addColorStop(0.5, "rgba(255, 224, 150, 0.72)");
        grad.addColorStop(1, "rgba(255, 166, 206, 0.95)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 6 * scaleFactor;
        ctx.lineCap = "round";
        ctx.beginPath();
        const steps = 28;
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
            st * st * st * p3y;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.restore();

        // 持续洒下金色星尘与小爱心
        if (rawT < 0.85) {
          for (let k = 0; k < 2; k += 1) {
            particles.push({
              x: x + (Math.random() - 0.5) * 20,
              y: y + (Math.random() - 0.5) * 20,
              vx: -dx * 0.08 + (Math.random() - 0.5) * 55,
              vy: -dy * 0.08 + (Math.random() - 0.5) * 55,
              size: 8 + Math.random() * 9,
              life: 0,
              maxLife: 0.65 + Math.random() * 0.3,
              color: k === 0 ? "#ffe28a" : "#ff96be",
              shape: k === 0 ? "star" : "heart",
              rot: Math.random() * Math.PI,
              rotSpeed: (Math.random() - 0.5) * 4,
              phase: Math.random() * 6,
            });
          }
        }

        // 绘制泛金边的纯白发光大纸飞机 + 坐在上面的小芦小冉
        const planeScale = (1.32 - t * 0.68) * scaleFactor;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.scale(planeScale, planeScale);

        // 纸飞机主翼
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#ffd98a";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(56, 0);
        ctx.lineTo(-42, -32);
        ctx.lineTo(-26, 0);
        ctx.lineTo(-42, 32);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 纸飞机折痕阴影
        ctx.fillStyle = "#eef4ff";
        ctx.beginPath();
        ctx.moveTo(56, 0);
        ctx.lineTo(-26, 0);
        ctx.lineTo(-42, 32);
        ctx.closePath();
        ctx.fill();

        ctx.rotate(-angle * 0.45);
        ctx.translate(-4, -14);
        drawMiniCouple(ctx, 0.9, "sitting", elapsed);
        ctx.restore();
      } else if (action === "balloon") {
        // 粉蓝马卡龙热气球摇摇晃晃升空飘向草莓蛋糕甜品岛
        const x = startX + Math.sin(t * Math.PI * 2.1) * width * 0.065 * (1 - t * 0.4);
        const y = startY + (targetY - startY) * t;
        const sway = Math.sin(elapsed * 5.2) * 0.09;
        const bScale = (1.28 - t * 0.62) * scaleFactor;

        if (rawT < 0.85 && Math.random() < 0.72) {
          particles.push({
            x: x + (Math.random() - 0.5) * 60 * bScale,
            y: y + 34 * bScale,
            vx: (Math.random() - 0.5) * 45,
            vy: 30 + Math.random() * 45,
            size: 9 + Math.random() * 8,
            life: 0,
            maxLife: 0.75,
            color: Math.random() > 0.45 ? "#ff9ec4" : "#ffe38e",
            shape: Math.random() > 0.45 ? "heart" : "star",
            rot: 0,
            rotSpeed: (Math.random() - 0.5) * 3,
            phase: Math.random() * 6,
          });
        }

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(sway);
        ctx.scale(bScale, bScale);

        // 吊篮绳索
        ctx.strokeStyle = "#f2c9a0";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-22, 6);
        ctx.lineTo(-16, 46);
        ctx.moveTo(22, 6);
        ctx.lineTo(16, 46);
        ctx.stroke();

        // 马卡龙拼色大气球球囊（粉 + 奶白奶油夹心 + 浅蓝）
        const grad = ctx.createLinearGradient(0, -108, 0, 12);
        grad.addColorStop(0, "#ffa6c8");
        grad.addColorStop(0.42, "#ffc7dd");
        grad.addColorStop(0.5, "#fff8f0");
        grad.addColorStop(0.58, "#b2dcff");
        grad.addColorStop(1, "#ff9ec2");
        ctx.fillStyle = grad;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, -52, 56, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 中间奶油夹心波浪条纹
        ctx.strokeStyle = "#fffdf8";
        ctx.lineWidth = 7;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-54, -52);
        ctx.quadraticCurveTo(-28, -42, 0, -52);
        ctx.quadraticCurveTo(28, -62, 54, -52);
        ctx.stroke();

        // 吊篮内的小芦和小冉
        ctx.save();
        ctx.translate(0, 44);
        drawMiniCouple(ctx, 0.82, "sitting", elapsed);
        ctx.restore();

        // 藤编小吊篮
        ctx.fillStyle = "#e3b482";
        ctx.strokeStyle = "#9c6c45";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-22, 42, 44, 24, 6);
        ctx.fill();
        ctx.stroke();

        // 升空途中伴随小冉的“我要吃瘦肉丸！”可爱气泡！
        if (island.coupleQuote && rawT < 0.78) {
          const qAlpha = 1 - smoothstep(0.58, 0.78, rawT);
          ctx.save();
          ctx.globalAlpha = qAlpha;
          ctx.translate(42, 16);
          ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
          ctx.strokeStyle = "#ff8bb4";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(0, -18, 134, 34, 17);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#d94f82";
          ctx.font = 'bold 14px "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.fillText(island.coupleQuote.text, 14, 4);
          ctx.restore();
        }

        ctx.restore();
      } else if (action === "vortex") {
        // 礼盒中心开启旋转粉金星漩 + 小芦(蓝)与小冉(粉)化作双螺旋星光流带被温柔吸入
        const vortexRadius = (36 + t * 145) * scaleFactor;
        ctx.save();
        ctx.translate(targetX, targetY);
        ctx.rotate(elapsed * 3.8);

        for (let arm = 0; arm < 5; arm += 1) {
          ctx.save();
          ctx.rotate((arm / 5) * Math.PI * 2);
          const g = ctx.createLinearGradient(0, 0, vortexRadius, 0);
          g.addColorStop(0, "rgba(255, 255, 255, 0.95)");
          g.addColorStop(0.5, arm % 2 === 0 ? "rgba(255, 146, 194, 0.72)" : "rgba(255, 224, 140, 0.72)");
          g.addColorStop(1, "rgba(255, 146, 194, 0)");
          ctx.strokeStyle = g;
          ctx.lineWidth = (7 - arm * 0.4) * scaleFactor;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(6, 0);
          ctx.quadraticCurveTo(vortexRadius * 0.55, vortexRadius * 0.42, vortexRadius, 0);
          ctx.stroke();
          ctx.restore();
        }

        const coreGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, vortexRadius * 0.72);
        coreGlow.addColorStop(0, "rgba(255, 255, 255, 0.95)");
        coreGlow.addColorStop(0.4, "rgba(255, 180, 212, 0.52)");
        coreGlow.addColorStop(1, "rgba(255, 180, 212, 0)");
        ctx.fillStyle = coreGlow;
        ctx.beginPath();
        ctx.arc(0, 0, vortexRadius * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 蓝粉双螺旋流光从观云台螺旋飞入礼盒中心
        const drawHelix = (phaseOffset: number, color: string) => {
          ctx.save();
          ctx.strokeStyle = color;
          ctx.lineWidth = 5.5 * scaleFactor;
          ctx.lineCap = "round";
          ctx.beginPath();
          const pts = 26;
          for (let i = 0; i <= pts; i += 1) {
            const st = Math.max(0, t - (1 - i / pts) * 0.34);
            const y = startY + (targetY - startY) * st;
            const spread = (1 - st) * 56 * scaleFactor;
            const x = startX + Math.sin(st * Math.PI * 5 + phaseOffset) * spread;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.restore();
        };
        drawHelix(0, "rgba(138, 196, 255, 0.92)");
        drawHelix(Math.PI, "rgba(255, 140, 188, 0.92)");

        // 两人牵手腾空缩小旋入光漩中心
        const cy = startY + (targetY - startY) * t;
        const cx = startX + Math.sin(t * Math.PI * 3) * (1 - t) * 24;
        const cScale = Math.max(0.15, (1.18 - t * 1.02) * scaleFactor);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * 0.35);
        ctx.globalAlpha = Math.max(0, 1 - smoothstep(0.68, 0.95, rawT));
        drawMiniCouple(ctx, cScale, "standing", elapsed);
        ctx.restore();
      } else if (action === "sky-whale") {
        // 半透明星尘发光云鲸从左下云海跃出，载着两人游向新月樱花岛，漫天发光蝴蝶伴飞
        const p0x = width * 0.24;
        const p0y = height * 0.84;
        const p1x = width * 0.44;
        const p1y = height * 0.72;
        const p2x = width * 0.62;
        const p2y = height * 0.56;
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

        if (rawT < 0.86 && Math.random() < 0.78) {
          particles.push({
            x: x + (Math.random() - 0.5) * 90 * scaleFactor,
            y: y + (Math.random() - 0.5) * 55 * scaleFactor,
            vx: (Math.random() - 0.5) * 65,
            vy: -30 - Math.random() * 50,
            size: 10 + Math.random() * 10,
            life: 0,
            maxLife: 0.85,
            color: isNight
              ? Math.random() > 0.5
                ? "#a8d8ff"
                : "#d8b4ff"
              : "#ffd2eb",
            shape: Math.random() > 0.35 ? "butterfly" : "star",
            rot: 0,
            rotSpeed: (Math.random() - 0.5) * 2,
            phase: Math.random() * 6,
          });
        }

        const wScale = (1.3 - t * 0.62) * scaleFactor;
        const tailWag = Math.sin(elapsed * 9) * 10;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-0.18 + Math.sin(elapsed * 4) * 0.05);
        ctx.scale(wScale, wScale);

        // 梦幻星尘半透明蓝粉鲸身
        const whaleGrad = ctx.createLinearGradient(-95, -20, 95, 25);
        whaleGrad.addColorStop(0, "rgba(182, 168, 255, 0.85)");
        whaleGrad.addColorStop(0.5, "rgba(154, 212, 255, 0.92)");
        whaleGrad.addColorStop(1, "rgba(255, 218, 240, 0.94)");
        ctx.fillStyle = whaleGrad;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
        ctx.lineWidth = 2.4;

        ctx.beginPath();
        ctx.moveTo(86, 6);
        ctx.bezierCurveTo(88, -32, 20, -44, -42, -16);
        ctx.quadraticCurveTo(-76, -2, -104, -18 + tailWag);
        ctx.quadraticCurveTo(-90, 2 + tailWag * 0.6, -112, 22 + tailWag);
        ctx.quadraticCurveTo(-76, 16, -42, 18);
        ctx.bezierCurveTo(18, 34, 82, 32, 86, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 鲸腹柔白星点与微笑眼
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        for (const [sx, sy, sr] of [
          [-24, -8, 2.5],
          [4, -16, 2],
          [28, -10, 2.8],
          [-48, -2, 2],
          [16, 8, 2],
        ]) {
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#534272";
        ctx.beginPath();
        ctx.arc(62, 2, 3, 0, Math.PI * 2);
        ctx.fill();

        // 坐在星鲸背上的小芦和小冉
        ctx.save();
        ctx.translate(6, -34);
        drawMiniCouple(ctx, 0.88, "sitting", elapsed);
        ctx.restore();
        ctx.restore();
      } else if (action === "film-bridge") {
        // 金色电影胶片彩虹桥从观云台铺向中央相机魔法书岛 + 两人牵手奔跑而上
        const bridgeProgress = Math.min(1, rawT * 1.65);
        const samples = 34;

        ctx.save();
        for (let i = 0; i < samples * bridgeProgress; i += 1) {
          const u0 = i / samples;
          const u1 = (i + 1) / samples;
          const getPt = (u: number) => ({
            x: startX + Math.sin(u * Math.PI * 1.4) * width * 0.08 * (1 - u),
            y: startY + (targetY - startY) * u,
            w: (52 - u * 34) * scaleFactor,
          });
          const a = getPt(u0);
          const b = getPt(u1);

          ctx.fillStyle =
            i % 2 === 0
              ? "rgba(255, 232, 168, 0.72)"
              : "rgba(255, 248, 224, 0.82)";
          ctx.strokeStyle = "rgba(255, 210, 120, 0.9)";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(a.x - a.w, a.y);
          ctx.lineTo(a.x + a.w, a.y);
          ctx.lineTo(b.x + b.w, b.y);
          ctx.lineTo(b.x - b.w, b.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();

        const runU = Math.min(1, t * 1.05);
        const rx =
          startX + Math.sin(runU * Math.PI * 1.4) * width * 0.08 * (1 - runU);
        const ry = startY + (targetY - startY) * runU - 14 * scaleFactor;
        const rScale = (1.26 - runU * 0.76) * scaleFactor;

        if (rawT < 0.85 && Math.random() < 0.65) {
          particles.push({
            x: rx + (Math.random() - 0.5) * 90,
            y: ry + (Math.random() - 0.5) * 40,
            vx: (Math.random() - 0.5) * 70,
            vy: -45 - Math.random() * 55,
            size: 13 + Math.random() * 9,
            life: 0,
            maxLife: 0.75,
            color: "#fff8e8",
            shape: Math.random() > 0.45 ? "frame" : "star",
            rot: (Math.random() - 0.5) * 0.6,
            rotSpeed: (Math.random() - 0.5) * 2.4,
            phase: Math.random() * 6,
          });
        }

        ctx.save();
        ctx.translate(rx, ry);
        drawMiniCouple(ctx, rScale, "running", elapsed);
        ctx.restore();
      } else {
        // dandelion: 牵两朵巨型发光蒲公英绒球伞，随花瓣星风飘飞入岛
        const x = startX + Math.sin(t * Math.PI * 2.4) * width * 0.085 * (1 - t * 0.35);
        const y = startY + (targetY - startY) * t;
        const dScale = (1.24 - t * 0.64) * scaleFactor;
        const tilt = Math.cos(t * Math.PI * 2.4) * 0.12;

        if (rawT < 0.86) {
          particles.push({
            x: x + (Math.random() - 0.5) * 95 * dScale,
            y: y - 40 * dScale + (Math.random() - 0.5) * 40,
            vx: 25 + (Math.random() - 0.5) * 70,
            vy: -20 + (Math.random() - 0.5) * 55,
            size: 9 + Math.random() * 8,
            life: 0,
            maxLife: 0.9,
            color: Math.random() > 0.4 ? "#fff9e6" : "#ffc6de",
            shape: Math.random() > 0.35 ? "seed" : "heart",
            rot: Math.random() * 6,
            rotSpeed: (Math.random() - 0.5) * 2.2,
            phase: Math.random() * 6,
          });
        }

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(tilt);
        ctx.scale(dScale, dScale);

        // 左右两朵巨型发光蒲公英绒球伞
        for (const [dx, dy] of [
          [-34, -56],
          [34, -52],
        ]) {
          // 细绿花茎通到两人外侧手心
          ctx.strokeStyle = "#b9e89c";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(dx * 0.52, -4);
          ctx.quadraticCurveTo(dx * 0.82, -26, dx, dy);
          ctx.stroke();

          // 柔光蓬松蒲公英球晕
          const puff = ctx.createRadialGradient(dx, dy, 4, dx, dy, 34);
          puff.addColorStop(0, "rgba(255, 255, 255, 0.98)");
          puff.addColorStop(0.52, "rgba(255, 246, 224, 0.72)");
          puff.addColorStop(1, "rgba(255, 232, 244, 0)");
          ctx.fillStyle = puff;
          ctx.beginPath();
          ctx.arc(dx, dy, 34, 0, Math.PI * 2);
          ctx.fill();

          // 细腻放射状蒲公英丝
          ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
          ctx.lineWidth = 1.1;
          for (let k = 0; k < 16; k += 1) {
            const a = (k / 16) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(dx, dy);
            ctx.lineTo(dx + Math.cos(a) * 24, dy + Math.sin(a) * 24);
            ctx.stroke();
          }
        }

        drawMiniCouple(ctx, 0.9, "standing", elapsed);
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
