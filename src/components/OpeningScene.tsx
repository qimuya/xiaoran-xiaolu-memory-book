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

/** 离屏预渲染 2D 柔光手绘爱心精灵（运行时零 shadowBlur，锁定满帧） */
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
  grad.addColorStop(0, "rgba(255, 246, 250, 0.44)");
  grad.addColorStop(0.35, "rgba(255, 198, 224, 0.24)");
  grad.addColorStop(0.7, "rgba(255, 222, 206, 0.08)");
  grad.addColorStop(1, "rgba(255, 222, 206, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, dim, dim);
  return canvas;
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

    // 一次性离屏预渲染全部 2D 精灵贴图（极速 60~120fps 的关键）
    const heartSprites = HEART_PALETTES.map((p) =>
      createHeartSprite(p.fill, p.outline, p.glow, p.kind),
    );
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

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const isCompact = width < 768;
    const heartCount = isCompact ? 26 : 44;
    const moteCount = isCompact ? 32 : 56;

    const createHeart = (randomY: boolean): AmbientHeart => {
      const depth = 0.38 + Math.random() * 0.62;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : height + 36 + Math.random() * 70,
        vx: 0,
        vy: 0,
        size: (18 + Math.random() * 24) * depth,
        depth,
        speedY: (22 + Math.random() * 34) * depth,
        swayAmp: (12 + Math.random() * 26) * depth,
        swaySpeed: 0.55 + Math.random() * 0.8,
        rotation: (Math.random() - 0.5) * 0.4,
        rotSpeed: (Math.random() - 0.5) * 0.45,
        phase: Math.random() * Math.PI * 2,
        alpha: (0.42 + Math.random() * 0.42) * (0.55 + depth * 0.45),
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
        size: (10 + Math.random() * 14) * depth,
        depth,
        speedY: (10 + Math.random() * 18) * depth,
        driftX: (Math.random() - 0.5) * 14,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.3 + Math.random() * 0.5,
        spriteIndex: Math.floor(Math.random() * bokehSprites.length),
      };
    };

    const hearts: AmbientHeart[] = Array.from({ length: heartCount }, () =>
      createHeart(true),
    );
    const motes: AmbientMote[] = Array.from({ length: moteCount }, () =>
      createMote(),
    );
    const trails: TrailParticle[] = [];
    const ripples: RippleWave[] = [];

    const spawnBurst = (x: number, y: number, count = 18) => {
      ripples.push({ x, y, life: 0, maxLife: 0.78 });
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const speed = 75 + Math.random() * 175;
        const useHeart = i % 3 !== 0;
        const sprite = useHeart
          ? heartSprites[Math.floor(Math.random() * heartSprites.length)]
          : sparkleSprites[Math.floor(Math.random() * sparkleSprites.length)];
        trails.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 28,
          size: useHeart ? 16 + Math.random() * 16 : 14 + Math.random() * 14,
          rotation: (Math.random() - 0.5) * 0.8,
          rotSpeed: (Math.random() - 0.5) * 2.8,
          life: 0,
          maxLife: 0.62 + Math.random() * 0.45,
          sprite,
        });
      }
      if (trails.length > 160) {
        trails.splice(0, trails.length - 160);
      }
    };

    burstFnRef.current = spawnBurst;

    const pointer = {
      active: false,
      x: width / 2,
      y: height / 2,
      smoothX: width / 2,
      smoothY: height / 2,
      normX: 0,
      normY: 0,
      smoothNormX: 0,
      smoothNormY: 0,
      lastTrailX: width / 2,
      lastTrailY: height / 2,
      glowOpacity: 0,
    };

    const handlePointerMove = (event: PointerEvent) => {
      const px = event.clientX;
      const py = event.clientY;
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

      if (dist >= 9) {
        pointer.lastTrailX = px;
        pointer.lastTrailY = py;

        const spawnCount = dist > 32 ? 2 : 1;
        for (let i = 0; i < spawnCount; i += 1) {
          const isHeart = Math.random() < 0.52;
          const sprite = isHeart
            ? heartSprites[Math.floor(Math.random() * heartSprites.length)]
            : sparkleSprites[Math.floor(Math.random() * sparkleSprites.length)];
          trails.push({
            x: px + (Math.random() - 0.5) * 14,
            y: py + (Math.random() - 0.5) * 14,
            vx: dx * 0.9 + (Math.random() - 0.5) * 36,
            vy: dy * 0.7 - 26 - Math.random() * 28,
            size: isHeart ? 12 + Math.random() * 14 : 11 + Math.random() * 13,
            rotation: (Math.random() - 0.5) * 0.7,
            rotSpeed: (Math.random() - 0.5) * 2.2,
            life: 0,
            maxLife: 0.65 + Math.random() * 0.45,
            sprite,
          });
        }

        if (trails.length > 140) {
          trails.splice(0, trails.length - 140);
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
      pointer.smoothX += (pointer.x - pointer.smoothX) * (1 - Math.exp(-dt * 12));
      pointer.smoothY += (pointer.y - pointer.smoothY) * (1 - Math.exp(-dt * 12));
      pointer.smoothNormX += (pointer.normX - pointer.smoothNormX) * lerpFactor;
      pointer.smoothNormY += (pointer.normY - pointer.smoothNormY) * lerpFactor;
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

        // 纯 GPU 单一矩阵推进：模拟丝滑穿过花门走进画里（完全复刻 3D 镜头推进的顺滑度）
        if (sceneLayerRef.current) {
          const scale = 1.0 + warpEased * 0.64;
          const tx = -pointer.smoothNormX * 18 * (1 - warpEased);
          const ty =
            -pointer.smoothNormY * 12 * (1 - warpEased) - warpEased * 18;
          const rotY = pointer.smoothNormX * 2.2 * (1 - warpEased);
          const rotX = -pointer.smoothNormY * 1.6 * (1 - warpEased);
          sceneLayerRef.current.style.transform = `perspective(1200px) translate3d(${tx.toFixed(
            2,
          )}px, ${ty.toFixed(2)}px, 0) rotateX(${rotX.toFixed(
            2,
          )}deg) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
        }

        if (portalGlowRef.current) {
          const glowScale = 1.0 + warpEased * 2.2;
          portalGlowRef.current.style.transform = `translate3d(-50%, -50%, 0) scale(${glowScale.toFixed(
            3,
          )})`;
          portalGlowRef.current.style.opacity = String(
            Math.min(1, 0.62 + warpEased * 0.55),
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
        // 平时缓慢电影呼吸微运镜 + 2.5D 立体透视视差（全部合一，零 CSS transition 打架）
        const kenBurnsScale = 1.018 + Math.sin(elapsed * 0.36) * 0.018;
        if (sceneLayerRef.current) {
          const tx = -pointer.smoothNormX * 20;
          const ty = -pointer.smoothNormY * 12;
          const rotY = pointer.smoothNormX * 2.4;
          const rotX = -pointer.smoothNormY * 1.7;
          sceneLayerRef.current.style.transform = `perspective(1200px) translate3d(${tx.toFixed(
            2,
          )}px, ${ty.toFixed(2)}px, 0) rotateX(${rotX.toFixed(
            2,
          )}deg) rotateY(${rotY.toFixed(2)}deg) scale(${kenBurnsScale.toFixed(
            4,
          )})`;
        }

        if (headerLayerRef.current) {
          const hx = pointer.smoothNormX * 10;
          const hy = pointer.smoothNormY * 6;
          headerLayerRef.current.style.transform = `translate3d(${hx.toFixed(
            2,
          )}px, ${hy.toFixed(2)}px, 0)`;
        }

        if (portalGlowRef.current) {
          const breatheScale = 0.96 + Math.sin(elapsed * 1.25) * 0.08;
          const breatheOpacity = 0.54 + Math.sin(elapsed * 1.25) * 0.24;
          portalGlowRef.current.style.transform = `translate3d(-50%, -50%, 0) scale(${breatheScale.toFixed(
            3,
          )})`;
          portalGlowRef.current.style.opacity = breatheOpacity.toFixed(3);
        }
      }

      ctx.clearRect(0, 0, width, height);

      // 1. 鼠标柔光追光晕（光学镜头氛围）
      if (pointer.glowOpacity > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = pointer.glowOpacity * 0.72;
        const glowSize = isCompact ? 180 : 260;
        ctx.drawImage(
          cursorGlowSprite,
          pointer.smoothX - glowSize / 2,
          pointer.smoothY - glowSize / 2,
          glowSize,
          glowSize,
        );
        ctx.restore();
      }

      // 2. 散景微光粒子（支持鼠标轻风拨动 + 点击穿越放射飞掠）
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
        const px = m.x - pointer.smoothNormX * 26 * m.depth * (1 - warpEased);
        const py = m.y - pointer.smoothNormY * 16 * m.depth * (1 - warpEased);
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

      // 3. 漫天 2D 柔光手绘爱心（鼠标轻风互动拨开 + 点击穿越拱门时从镜头两侧呼啸掠过）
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
          h.x + swayX - pointer.smoothNormX * 38 * h.depth * (1 - warpEased);
        const py = h.y - pointer.smoothNormY * 22 * h.depth * (1 - warpEased);

        const edgeFade = transitionRef.current.active
          ? 1
          : Math.min(1, (height - h.y + 44) / 110) *
            Math.min(1, (h.y + 36) / 115);
        const drawSize =
          h.size *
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

      // 4. 鼠标指尖星尘 / 2D 小爱心拖尾 & 点击迸发粒子
      for (let i = trails.length - 1; i >= 0; i -= 1) {
        const p = trails[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          trails.splice(i, 1);
          continue;
        }

        const t = p.life / p.maxLife;
        p.vx *= Math.exp(-dt * 2.6);
        p.vy = p.vy * Math.exp(-dt * 2.2) - 12 * dt; // 轻盈上升微浮力
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.rotSpeed * dt;

        const scale =
          t < 0.2 ? 0.5 + (t / 0.2) * 0.65 : 1.15 - ((t - 0.2) / 0.8) * 0.5;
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

      // 5. 点击星光涟漪环（Canvas 渲染，顺滑无 DOM 重排）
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
      {/* 单一 GPU 合成层的 2D 唯美动漫风插画与拱门柔光 */}
      <div
        ref={sceneLayerRef}
        className="opening-scene-viewport"
        aria-hidden="true"
      >
        <img
          src="/images/opening-couple-2d.jpg"
          alt=""
          className="opening-artwork"
        />
        <div ref={portalGlowRef} className="opening-portal-glow" />
      </div>

      {/* 满帧离屏精灵 2D 柔光爱心、鼠标拖尾与穿越飞掠 Canvas */}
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
