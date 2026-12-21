import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type WheelEvent as ReactWheelEvent,
} from "react";
import {
  WORLD_ISLANDS,
  type EntryActionType,
  type IslandConfig,
  type IslandId,
} from "../data/islands";
import { EntryAnimationOverlay } from "./EntryAnimationOverlay";
import { IslandArtwork } from "./IslandArtwork";

interface WorldHubProps {
  daysTogether: number;
  isNight: boolean;
  onToggleAtmosphere: () => void;
  activeIslandId: IslandId;
  onActiveIslandChange: (id: IslandId) => void;
  onEnterIsland: (id: IslandId) => void;
  onReplayOpening: () => void;
  onOpenSettings: () => void;
  musicUrl?: string;
  onSignOut?: () => void;
  stats: {
    photoCount: number;
    activityCount: number;
    wishCount: number;
    anniversaryCount: number;
    diaryCount: number;
    nextAnniversaryLabel?: string;
  };
}

interface SkyParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  alpha: number;
  kind: "star" | "petal" | "firefly";
  rot: number;
  rotSpeed: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  life: number;
  maxLife: number;
  tier: "hero" | "distant";
  tint: string;
  glowTint: string;
  width: number;
}

interface KunSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  kind: "bubble" | "spark";
  color: string;
}

interface CursorTrailPoint {
  x: number;
  y: number;
  age: number;
}

interface CursorParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  kind: "heart" | "petal" | "star" | "bubble";
  color: string;
}

interface CursorRipple {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

interface DayCloudWisp {
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  alpha: number;
}

interface DayPaperPlane {
  active: boolean;
  progress: number;
  duration: number;
  cooldown: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  loopCenterX: number;
  loopCenterY: number;
  loopR: number;
  trail: Array<{ x: number; y: number; alpha: number }>;
}

function getDefaultIndex(id: IslandId): number {
  const idx = WORLD_ISLANDS.findIndex((item) => item.id === id);
  return idx >= 0 ? idx : 0;
}

interface SlotLayout {
  x: number;
  y: number;
  scale: number;
  opacity: number;
  zIndex: number;
}

/**
 * 原创「居中巨型主岛 + 云海错落四岛」全分辨率响应式空间坐标计算：
 * - 中央主岛与上/下四角小岛全部直接按当前视口宽高 (w, h) 连续等比缩放，解除硬像素锁死
 * - 无论 720p、1080p、2K 还是 4K 或拖动浏览器窗口，5 座岛始终同步灵敏缩放、主次分明且零重叠
 */
function getCloudArchipelagoLayout(w: number, h: number) {
  const isCompact = w < 768;
  if (isCompact) {
    const heroSize = Math.round(Math.min(w * 0.72, h * 0.44, 340));
    const rx = w * 0.43;
    const ry = h * 0.14;
    const centerY = h * 0.44;
    const slots: Record<number, SlotLayout> = {
      0: { x: 0, y: centerY + ry * 0.35, scale: 1, opacity: 1, zIndex: 40 },
      1: { x: rx * 0.92, y: centerY + ry * 0.92, scale: 0.46, opacity: 1, zIndex: 24 },
      2: { x: rx * 0.72, y: centerY - ry * 1.1, scale: 0.4, opacity: 1, zIndex: 16 },
      [-2]: { x: -rx * 0.72, y: centerY - ry * 1.1, scale: 0.4, opacity: 1, zIndex: 16 },
      [-1]: { x: -rx * 0.92, y: centerY + ry * 0.92, scale: 0.46, opacity: 1, zIndex: 24 },
    };
    return { isCompact, heroSize, slots };
  }

  // 桌面端：进一步充分利用大屏空间，主岛放大 ~12%、四角卫星岛放大 ~18%~20%，依然零重叠、不遮挡标题与底栏
  const heroSize = Math.round(Math.max(280, Math.min(w * 0.425, h * 0.72, 1460)));
  const topSatSize = Math.round(Math.max(132, Math.min(w * 0.19, h * 0.32, 640)));
  const botSatSize = Math.round(Math.max(142, Math.min(w * 0.205, h * 0.34, 680)));
  const topScale = topSatSize / heroSize;
  const botScale = botSatSize / heroSize;

  // 顶部为英文标题留出优雅天空，底部为极简胶囊条留出呼吸云海
  const heroY = Math.min(Math.max(h * 0.482, heroSize / 2 + 78), h - heroSize / 2 - 104);

  const minSideX = heroSize * 0.48 + botSatSize * 0.48 + Math.max(14, w * 0.02);
  const maxTopX = Math.max(minSideX, w * 0.49 - topSatSize * 0.5);
  const maxBotX = Math.max(minSideX, w * 0.49 - botSatSize * 0.5);
  const sideTopX = Math.min(Math.max(w * 0.368, minSideX * 0.94), maxTopX);
  const sideBotX = Math.min(Math.max(w * 0.382, minSideX), maxBotX);

  const slots: Record<number, SlotLayout> = {
    0: { x: 0, y: heroY, scale: 1, opacity: 1, zIndex: 40 },
    [-2]: { x: -sideTopX, y: h * 0.255, scale: topScale, opacity: 1, zIndex: 18 },
    2: { x: sideTopX, y: h * 0.285, scale: topScale, opacity: 1, zIndex: 18 },
    [-1]: { x: -sideBotX, y: h * 0.735, scale: botScale, opacity: 1, zIndex: 26 },
    1: { x: sideBotX, y: h * 0.705, scale: botScale, opacity: 1, zIndex: 26 },
  };

  return { isCompact, heroSize, slots };
}

function getSignedSlotOffset(idx: number, activeIndex: number, count: number): number {
  let rel = (idx - activeIndex + count) % count;
  if (rel > count / 2) rel -= count;
  return rel;
}

/**
 * 第二幕：《云端浮空群岛 · 星海环轨》主舞台
 * - ☀️ 晴空晚霞 / 🌙 璀璨星夜 一键丝滑切换
 * - 5 座完全不重样、昼夜均有活体动态元素的浮空岛沿黄金五角星轨 2.5D 立体轮转
 * - 点击任意侧边岛将其丝滑旋转放大到屏幕正中央；点击中央岛触发该岛独一无二的角色登岛动画
 * - 聚焦或飞往「一起吃」甜品岛时，前景小冉弹出软萌气泡「我要吃瘦肉丸！」
 */
export function WorldHub({
  daysTogether,
  isNight,
  onToggleAtmosphere,
  activeIslandId,
  onActiveIslandChange,
  onEnterIsland,
  onReplayOpening,
  onOpenSettings,
  musicUrl,
  onSignOut,
  stats,
}: WorldHubProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wheelLockRef = useRef(0);
  const hoveredSlotRef = useRef<number | null>(null);
  const switchPulseRef = useRef(0);

  const [activeIndex, setActiveIndex] = useState(() =>
    getDefaultIndex(activeIslandId),
  );
  const [enteringState, setEnteringState] = useState<{
    island: IslandConfig;
    action: EntryActionType;
  } | null>(null);
  const [isPlayingMusic, setIsPlayingMusic] = useState(false);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : 1440,
    h: typeof window !== "undefined" ? window.innerHeight : 900,
  }));

  const hasMusic = Boolean(musicUrl?.trim());
  const activeIsland = WORLD_ISLANDS[activeIndex] ?? WORLD_ISLANDS[0];

  useEffect(() => {
    const idx = getDefaultIndex(activeIslandId);
    if (idx !== activeIndex) {
      setActiveIndex(idx);
    }
  }, [activeIslandId, activeIndex]);

  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  /** 选择某座岛，平滑飞入屏幕正中央成为巨型主岛，同时点亮星光航线光浪 */
  const selectIslandByIndex = useCallback(
    (targetIdx: number) => {
      if (enteringState) return;
      const count = WORLD_ISLANDS.length;
      const normalized = ((targetIdx % count) + count) % count;
      if (normalized !== activeIndex) {
        switchPulseRef.current = performance.now();
      }
      setActiveIndex(normalized);
      onActiveIslandChange(WORLD_ISLANDS[normalized].id);
    },
    [activeIndex, enteringState, onActiveIslandChange],
  );

  const stepOrbit = useCallback(
    (dir: -1 | 1) => {
      if (enteringState) return;
      const count = WORLD_ISLANDS.length;
      const nextIdx = (activeIndex + dir + count) % count;
      switchPulseRef.current = performance.now();
      setActiveIndex(nextIdx);
      onActiveIslandChange(WORLD_ISLANDS[nextIdx].id);
    },
    [activeIndex, enteringState, onActiveIslandChange],
  );

  const launchIntoIsland = useCallback(
    (island: IslandConfig) => {
      if (enteringState) return;
      const action = isNight ? island.nightAction : island.dayAction;
      setEnteringState({ island, action });
    },
    [enteringState, isNight],
  );

  const handleIslandClick = (index: number, island: IslandConfig) => {
    if (enteringState) return;
    if (index === activeIndex) {
      launchIntoIsland(island);
    } else {
      selectIslandByIndex(index);
    }
  };

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (enteringState) return;
    const now = performance.now();
    if (now - wheelLockRef.current < 360) return;
    if (Math.abs(event.deltaY) < 16 && Math.abs(event.deltaX) < 16) return;
    wheelLockRef.current = now;
    const delta =
      Math.abs(event.deltaX) > Math.abs(event.deltaY)
        ? event.deltaX
        : event.deltaY;
    stepOrbit(delta > 0 ? 1 : -1);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (enteringState) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepOrbit(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        stepOrbit(1);
      } else if (event.key === "Enter") {
        event.preventDefault();
        launchIntoIsland(activeIsland);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIsland, enteringState, launchIntoIsland, stepOrbit]);

  const toggleMusic = async () => {
    if (!audioRef.current || !hasMusic) return;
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

  // 动态摘要小角标（给每座岛一点鲜活的数据温度）
  const islandBadgeText = useMemo(() => {
    switch (activeIsland.id) {
      case "cake":
        return `美食心愿 ${stats.wishCount} 项`;
      case "ferris":
        return `共同记录 ${stats.activityCount} 件`;
      case "gift":
        return stats.nextAnniversaryLabel || `纪念日 ${stats.anniversaryCount} 个`;
      case "moon":
        return "专属关怀小天地";
      case "camera":
        return `${stats.photoCount} 张回忆 · ${stats.diaryCount} 篇日记`;
    }
  }, [activeIsland.id, stats]);

  // 计算 5 座岛的「居中巨型主岛 + 云海错落四岛」满屏布局
  const islandTransforms = useMemo(() => {
    const { w, h } = viewport;
    const { heroSize, slots } = getCloudArchipelagoLayout(w, h);
    const count = WORLD_ISLANDS.length;

    return WORLD_ISLANDS.map((island, idx) => {
      const slotOffset = getSignedSlotOffset(idx, activeIndex, count);
      const slot = slots[slotOffset] ?? slots[0];
      const isFocused = slotOffset === 0;

      return {
        island,
        idx,
        slotOffset,
        x: slot.x,
        y: slot.y,
        scale: slot.scale,
        opacity: slot.opacity,
        zIndex: slot.zIndex,
        size: heroSize,
        isFocused,
      };
    });
  }, [activeIndex, viewport]);

  // 全局双氛围 Canvas：发光星轨粒子、晴空樱花瓣 / 星夜极光流星 + 远空游弋发光星鲸 + 萤火虫
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const fxCanvas = fxCanvasRef.current;
    const fxCtx = fxCanvas ? fxCanvas.getContext("2d") : null;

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

      if (fxCanvas && fxCtx) {
        fxCanvas.width = Math.floor(width * dpr);
        fxCanvas.height = Math.floor(height * dpr);
        fxCanvas.style.width = `${width}px`;
        fxCanvas.style.height = `${height}px`;
        fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };
    resize();

    // 全局昼夜鼠标滑动特效状态（丝滑柔光拖尾 + 樱花爱心/星芒星泡 + 点击柔光涟漪）
    const cursorTrail: CursorTrailPoint[] = [];
    const cursorParticles: CursorParticle[] = [];
    const cursorRipples: CursorRipple[] = [];
    let pointerPos = { x: -999, y: -999, vx: 0, vy: 0, active: false };
    let lastEmitX = -999;
    let lastEmitY = -999;
    let fxDirty = false;

    const onGlobalPointerMove = (e: PointerEvent) => {
      const nx = e.clientX;
      const ny = e.clientY;
      const vx = pointerPos.active ? nx - pointerPos.x : 0;
      const vy = pointerPos.active ? ny - pointerPos.y : 0;
      pointerPos = { x: nx, y: ny, vx, vy, active: true };

      cursorTrail.push({ x: nx, y: ny, age: 0 });
      if (cursorTrail.length > 16) cursorTrail.shift();

      const dist = Math.hypot(nx - lastEmitX, ny - lastEmitY);
      if (dist > 18 && cursorParticles.length < 48) {
        lastEmitX = nx;
        lastEmitY = ny;
        const speed = Math.min(28, Math.hypot(vx, vy));
        const count = speed > 14 ? 2 : 1;
        for (let i = 0; i < count && cursorParticles.length < 48; i += 1) {
          const r = Math.random();
          if (isNight) {
            const isBubble = r < 0.28;
            cursorParticles.push({
              x: nx + (Math.random() - 0.5) * 14,
              y: ny + (Math.random() - 0.5) * 14,
              vx: vx * 1.1 + (Math.random() - 0.5) * 34,
              vy: vy * 0.9 - 14 - Math.random() * 24,
              size: isBubble ? 2.8 + Math.random() * 3.4 : 2.6 + Math.random() * 3.8,
              rot: Math.random() * Math.PI * 2,
              rotSpeed: (Math.random() - 0.5) * 3.2,
              life: 0,
              maxLife: 0.72 + Math.random() * 0.52,
              kind: isBubble ? "bubble" : "star",
              color:
                r < 0.45 ? "#a6e6ff" : r < 0.78 ? "#e0c8ff" : "#fff4c2",
            });
          } else {
            const kind: CursorParticle["kind"] =
              r < 0.36 ? "heart" : r < 0.74 ? "petal" : "star";
            cursorParticles.push({
              x: nx + (Math.random() - 0.5) * 14,
              y: ny + (Math.random() - 0.5) * 14,
              vx: vx * 1.0 + (Math.random() - 0.5) * 36,
              vy: vy * 0.8 + (kind === "heart" ? -26 - Math.random() * 22 : 10 + Math.random() * 24),
              size:
                kind === "heart"
                  ? 4.2 + Math.random() * 3.6
                  : kind === "petal"
                    ? 4.0 + Math.random() * 3.8
                    : 2.5 + Math.random() * 3.0,
              rot: Math.random() * Math.PI * 2,
              rotSpeed: (Math.random() - 0.5) * 3.4,
              life: 0,
              maxLife: 0.78 + Math.random() * 0.55,
              kind,
              color:
                kind === "heart"
                  ? r < 0.18
                    ? "#ff84b2"
                    : "#ffb5d2"
                  : kind === "petal"
                    ? r < 0.55
                      ? "#ffd1e4"
                      : "#ffe8f2"
                    : "#fff5c8",
            });
          }
        }
      }
    };

    const onGlobalPointerDown = (e: PointerEvent) => {
      if (cursorRipples.length > 6) cursorRipples.shift();
      cursorRipples.push({ x: e.clientX, y: e.clientY, life: 0, maxLife: 0.62 });
      for (let i = 0; i < 6 && cursorParticles.length < 52; i += 1) {
        const ang = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 48 + Math.random() * 54;
        cursorParticles.push({
          x: e.clientX,
          y: e.clientY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 12,
          size: isNight ? 3.2 + Math.random() * 2.8 : 4.2 + Math.random() * 3.2,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 4,
          life: 0,
          maxLife: 0.65 + Math.random() * 0.4,
          kind: isNight ? (i % 3 === 0 ? "bubble" : "star") : i % 2 === 0 ? "heart" : "petal",
          color: isNight
            ? i % 2 === 0
              ? "#a8e6ff"
              : "#fff3be"
            : i % 2 === 0
              ? "#ff8eb8"
              : "#ffe1ef",
        });
      }
    };

    const onGlobalPointerLeave = () => {
      pointerPos.active = false;
    };

    window.addEventListener("pointermove", onGlobalPointerMove, { passive: true });
    window.addEventListener("pointerdown", onGlobalPointerDown, { passive: true });
    window.addEventListener("pointerleave", onGlobalPointerLeave);

    // ☀️ 白天（晴空晚霞）专属天空动态状态：
    // 1) 远空柔和半透明云丝
    const dayClouds: DayCloudWisp[] = Array.from({ length: 5 }, (_, i) => ({
      x: (i / 5) * width + Math.random() * 140,
      y: height * (0.14 + i * 0.145) + (Math.random() - 0.5) * 32,
      w: 220 + Math.random() * 220,
      h: 34 + Math.random() * 24,
      speed: 7 + Math.random() * 9,
      alpha: 0.14 + Math.random() * 0.12,
    }));

    // 2) 结伴飞跃晴空的白羽云雀小鸟群（4 只优雅阵型，左右交替沿大弧线掠过岛屿后方）
    let birdFlockProgress = 0.22;
    let birdFlockDir: 1 | -1 = 1;
    let birdFlockStartY = 0.24;
    let birdFlockEndY = 0.38;
    let birdFlockArc = -0.1;
    let birdFlockCooldown = 0;
    const BIRD_OFFSETS = [
      { dx: 0, dy: 0, scale: 1.0, phase: 0 },
      { dx: -36, dy: -16, scale: 0.88, phase: 1.1 },
      { dx: -44, dy: 18, scale: 0.84, phase: 2.3 },
      { dx: -78, dy: 4, scale: 0.74, phase: 3.4 },
    ];

    // 3) 远空彩蛋：优雅翻筋斗的迷你纸飞机
    const dayPlane: DayPaperPlane = {
      active: false,
      progress: 0,
      duration: 9.5,
      cooldown: 4.5,
      startX: -80,
      startY: height * 0.62,
      endX: width + 90,
      endY: height * 0.24,
      loopCenterX: width * 0.52,
      loopCenterY: height * 0.32,
      loopR: 62,
      trail: [],
    };

    const pCount = width < 768 ? 38 : Math.round(62 * Math.min(1.6, width / 1440));
    const particles: SkyParticle[] = Array.from({ length: pCount }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: 10 + Math.random() * 24,
      vy: (Math.random() - 0.4) * 18,
      size: 2.2 + Math.random() * 5.2,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.55,
      kind: idx % 3 === 0 ? "petal" : idx % 3 === 1 ? "firefly" : "star",
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 2.2,
    }));

    const shootingStars: ShootingStar[] = [];
    const kunSparks: KunSpark[] = [];
    let shootTimer = 0.55;
    let showerTimer = 4.5;
    let kunSparkTimer = 0;

    // 预加载星夜专属透明水波光纱星鲲（精修版 1：清透冰蓝焦散丝纱）
    // 预缩放离屏缓存，彻底消除 2K 高分屏下每帧切图重采样带来的卡顿感
    const kunImg = new Image();
    kunImg.decoding = "async";
    let kunSprite: HTMLCanvasElement | null = null;
    const rebuildKunSprite = () => {
      if (!kunImg.complete || kunImg.naturalWidth <= 0) return;
      const targetW = Math.round(Math.max(280, Math.min(width * 0.245, 520)) * 1.15 * dpr);
      const targetH = Math.round(targetW * (kunImg.naturalHeight / kunImg.naturalWidth));
      if (kunSprite && Math.abs(kunSprite.width - targetW) < 24) return;
      const off = document.createElement("canvas");
      off.width = targetW;
      off.height = targetH;
      const octx = off.getContext("2d");
      if (!octx) return;
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = "high";
      octx.drawImage(kunImg, 0, 0, targetW, targetH);
      kunSprite = off;
    };
    kunImg.onload = rebuildKunSprite;
    kunImg.src = "/images/hub/night-spirit-kun.webp?v=2";

    // 6 条覆盖全屏星海的三次贝塞尔广角大航道（上/中/下、左→右与右→左交替自由漫游）
    interface KunRoute {
      p0: [number, number];
      p1: [number, number];
      p2: [number, number];
      p3: [number, number];
      scale: number;
      alpha: number;
      duration: number;
    }
    const KUN_ROUTES: KunRoute[] = [
      // 0: 左上极光轻潜穿过中央星海 → 右中云海（迎宾开场航道）
      { p0: [-0.18, 0.21], p1: [0.3, 0.12], p2: [0.66, 0.44], p3: [1.2, 0.54], scale: 1.04, alpha: 0.94, duration: 21 },
      // 1: 右下深海大弧优雅拉升 → 左上极光
      { p0: [1.2, 0.78], p1: [0.7, 0.84], p2: [0.34, 0.42], p3: [-0.2, 0.24], scale: 0.96, alpha: 0.92, duration: 23 },
      // 2: 左下云海柔和穿行中下星海 → 右下云层（远处景深）
      { p0: [-0.2, 0.76], p1: [0.28, 0.58], p2: [0.72, 0.8], p3: [1.2, 0.6], scale: 0.86, alpha: 0.86, duration: 24 },
      // 3: 右上极光轻掠中空大波浪 → 左中上方
      { p0: [1.2, 0.18], p1: [0.68, 0.38], p2: [0.32, 0.14], p3: [-0.2, 0.34], scale: 1.08, alpha: 0.95, duration: 20 },
      // 4: 左中偏下对角线舒展飞跃 → 右上极光
      { p0: [-0.2, 0.64], p1: [0.36, 0.56], p2: [0.64, 0.24], p3: [1.2, 0.16], scale: 0.98, alpha: 0.92, duration: 22 },
      // 5: 右中偏上宽广 S 潜游 → 左下星海
      { p0: [1.2, 0.38], p1: [0.68, 0.68], p2: [0.3, 0.84], p3: [-0.2, 0.66], scale: 0.9, alpha: 0.88, duration: 24 },
    ];

    let kunRouteIdx = 0;
    let kunProgress = 0.22; // 切换星夜瞬间就能看到它优雅游在左上方星海，随后自然下潜穿行全屏！
    let kunSwimPhase = 0;
    let smoothHeading = 0;
    let smoothCurvature = 0;
    let kunInitialized = false;

    const meteorPalettes = [
      { tint: "242, 250, 255", glow: "148, 218, 255" }, // 冰蓝星光
      { tint: "255, 250, 232", glow: "255, 218, 146" }, // 暖金星辉
      { tint: "255, 238, 252", glow: "212, 178, 255" }, // 丁香樱紫
    ];

    const spawnShootingStar = (forceHero = false, offsetX = 0, offsetY = 0, initialLife = 0) => {
      const isHero = forceHero || Math.random() < 0.66;
      const palette = meteorPalettes[Math.floor(Math.random() * meteorPalettes.length)];
      const angle = (Math.PI * (145 + Math.random() * 14)) / 180; // 右上向西南优雅斜掠
      // 放慢节奏：每颗流星柔缓划过约 1.5~2.3 秒，从容可许愿
      const speed = isHero
        ? 440 + Math.random() * 240
        : 540 + Math.random() * 220;
      const maxLife = isHero
        ? 1.55 + Math.random() * 0.72
        : 1.18 + Math.random() * 0.48;
      const baseX = width * (0.28 + Math.random() * 0.78) + offsetX;
      const baseY = height * (0.02 + Math.random() * 0.36) + offsetY;
      shootingStars.push({
        x: baseX + Math.cos(angle) * speed * initialLife,
        y: baseY + Math.sin(angle) * speed * initialLife,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        len: isHero ? 175 + Math.random() * 120 : 105 + Math.random() * 68,
        life: initialLife,
        maxLife,
        tier: isHero ? "hero" : "distant",
        tint: palette.tint,
        glowTint: palette.glow,
        width: isHero ? 2.1 + Math.random() * 1.2 : 1.15 + Math.random() * 0.5,
      });
    };

    if (isNight) {
      // 进入星夜先送上两颗舒缓错落的迎宾流星
      spawnShootingStar(true, 0, 0, 0.25);
      spawnShootingStar(false, -140, 42, 0.05);
    }

    const handleResize = () => {
      resize();
      rebuildKunSprite();
    };
    window.addEventListener("resize", handleResize);

    let frameId = 0;
    let lastTime = performance.now();
    const startedAt = lastTime;

    const animate = (now: number) => {
      frameId = window.requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const elapsed = (now - startedAt) / 1000;

      ctx.clearRect(0, 0, width, height);

      // 1. 强连接云海星光魔法航线（外环星图 + 4 条双层柔光星桥 + 往返流星光梭 + 悬停/切岛光浪脉冲）
      const { slots } = getCloudArchipelagoLayout(width, height);
      const centerX = width * 0.5;
      const centerY = slots[0].y;
      const hoveredSlot = hoveredSlotRef.current;
      const pulseAge = (now - switchPulseRef.current) / 1000;
      const switchBoost =
        pulseAge >= 0 && pulseAge < 1.05 ? Math.sin((pulseAge / 1.05) * Math.PI) : 0;

      ctx.save();
      ctx.lineCap = "round";

      // 1a) 外围星图轻柔环线：串联左上(-2) -> 右上(2) -> 右下(1) -> 左下(-1) -> 左上(-2)
      const outerOrder = [-2, 2, 1, -1];
      ctx.save();
      for (let i = 0; i < outerOrder.length; i += 1) {
        const a = slots[outerOrder[i]];
        const b = slots[outerOrder[(i + 1) % outerOrder.length]];
        const ax = centerX + a.x;
        const ay = a.y;
        const bx = centerX + b.x;
        const by = b.y;
        const mx = (ax + bx) * 0.5;
        const my = (ay + by) * 0.5 + (i === 0 ? -height * 0.08 : i === 2 ? height * 0.08 : 0);

        ctx.strokeStyle = isNight
          ? `rgba(182, 208, 255, ${0.22 + switchBoost * 0.24})`
          : `rgba(255, 246, 224, ${0.32 + switchBoost * 0.28})`;
        ctx.lineWidth = isNight ? 1.8 : 1.6;
        ctx.setLineDash([4, 12]);
        ctx.lineDashOffset = -elapsed * 12;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(mx, my, bx, by);
        ctx.stroke();
      }
      ctx.restore();

      // 1b) 4 条核心双层柔光魔法星桥（中央主岛 <-> 周边四座卫星岛）
      const satelliteKeys = [-2, -1, 1, 2];
      satelliteKeys.forEach((key, routeIdx) => {
        const target = slots[key];
        const tx = centerX + target.x;
        const ty = target.y;
        const midX = (centerX + tx) * 0.5;
        const curveLift = key === -2 || key === 2 ? -height * 0.085 : height * 0.08;
        const midY = (centerY + ty) * 0.5 + curveLift;
        const isHot = hoveredSlot === key;
        const boost = Math.max(isHot ? 1 : 0, switchBoost * 0.9);

        // 底层宽柔光丝带（在粉霞亮背景和星夜暗背景下都一眼通透可见）
        const glowGrad = ctx.createLinearGradient(centerX, centerY, tx, ty);
        if (isNight) {
          glowGrad.addColorStop(0, `rgba(255, 226, 168, ${0.14 + boost * 0.22})`);
          glowGrad.addColorStop(0.5, `rgba(186, 214, 255, ${0.28 + boost * 0.34})`);
          glowGrad.addColorStop(1, `rgba(255, 190, 224, ${0.18 + boost * 0.24})`);
        } else {
          glowGrad.addColorStop(0, `rgba(255, 248, 222, ${0.22 + boost * 0.26})`);
          glowGrad.addColorStop(0.5, `rgba(255, 226, 174, ${0.36 + boost * 0.36})`);
          glowGrad.addColorStop(1, `rgba(255, 198, 222, ${0.26 + boost * 0.28})`);
        }
        ctx.setLineDash([]);
        ctx.strokeStyle = glowGrad;
        ctx.lineWidth = (isNight ? 13 : 11) + boost * 7;
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.quadraticCurveTo(midX, midY, tx, ty);
        ctx.stroke();

        // 中层柔和实线主光弧
        const coreGrad = ctx.createLinearGradient(centerX, centerY, tx, ty);
        if (isNight) {
          coreGrad.addColorStop(0, `rgba(255, 240, 196, ${0.24 + boost * 0.35})`);
          coreGrad.addColorStop(0.5, `rgba(255, 244, 214, ${0.62 + boost * 0.34})`);
          coreGrad.addColorStop(1, `rgba(202, 226, 255, ${0.42 + boost * 0.36})`);
        } else {
          coreGrad.addColorStop(0, `rgba(255, 255, 255, ${0.32 + boost * 0.32})`);
          coreGrad.addColorStop(0.5, `rgba(255, 252, 236, ${0.76 + boost * 0.24})`);
          coreGrad.addColorStop(1, `rgba(255, 234, 212, ${0.52 + boost * 0.3})`);
        }
        ctx.strokeStyle = coreGrad;
        ctx.lineWidth = (isNight ? 2.4 : 2.2) + boost * 1.3;
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.quadraticCurveTo(midX, midY, tx, ty);
        ctx.stroke();

        // 上层流动星尘虚线点缀
        ctx.strokeStyle = isNight
          ? `rgba(255, 248, 220, ${0.55 + boost * 0.35})`
          : `rgba(255, 255, 255, ${0.68 + boost * 0.28})`;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 14]);
        ctx.lineDashOffset = -elapsed * (28 + boost * 42) * (routeIdx % 2 === 0 ? 1 : -1);
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.quadraticCurveTo(midX, midY, tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);

        // 每条航线上 3 颗带曳尾光晕的往返流星光梭
        const cometSpeed = 0.16 + boost * 0.24;
        for (let k = 0; k < 3; k += 1) {
          const p = (elapsed * cometSpeed + routeIdx * 0.21 + k / 3) % 1;
          const fade = Math.sin(p * Math.PI);
          // 柔和曳尾（5 段渐变小圆点）
          for (let tail = 4; tail >= 0; tail -= 1) {
            const tp = Math.max(0, p - tail * 0.018);
            const mt = 1 - tp;
            const sx = mt * mt * centerX + 2 * mt * tp * midX + tp * tp * tx;
            const sy = mt * mt * centerY + 2 * mt * tp * midY + tp * tp * ty;
            const tailFactor = (5 - tail) / 5;
            const r = (2.4 + boost * 1.4) * tailFactor;
            ctx.fillStyle = isNight
              ? `rgba(255, 240, 190, ${0.85 * fade * tailFactor})`
              : `rgba(255, 255, 250, ${0.92 * fade * tailFactor})`;
            ctx.beginPath();
            ctx.arc(sx, sy, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 切岛光浪爆发脉冲球（沿 4 条航线同步扩散）
        if (switchBoost > 0.02) {
          const wp = Math.min(1, pulseAge / 0.9);
          const mt = 1 - wp;
          const wx = mt * mt * centerX + 2 * mt * wp * midX + wp * wp * tx;
          const wy = mt * mt * centerY + 2 * mt * wp * midY + wp * wp * ty;
          const rGrad = ctx.createRadialGradient(wx, wy, 0, wx, wy, 22);
          rGrad.addColorStop(0, `rgba(255, 252, 232, ${0.95 * switchBoost})`);
          rGrad.addColorStop(0.5, `rgba(255, 206, 230, ${0.55 * switchBoost})`);
          rGrad.addColorStop(1, "rgba(255, 206, 230, 0)");
          ctx.fillStyle = rGrad;
          ctx.beginPath();
          ctx.arc(wx, wy, 22, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      ctx.restore();

      // 2. 星夜专属彩蛋：全屏立体贝塞尔航道 60fps 丝滑漫游的透明水波光纱星鲲 + 柔缓许愿流星雨
      if (isNight) {
        const route = KUN_ROUTES[kunRouteIdx];
        // 柔和摆尾推进 + 滑翔韵律（摆尾时微幅加速，展开时顺滑滑翔）
        kunSwimPhase += dt * 1.95;
        const glideRhythm = 1 + 0.1 * Math.sin(kunSwimPhase);
        kunProgress += (dt / route.duration) * glideRhythm;

        if (kunProgress >= 1) {
          kunProgress = 0;
          kunInitialized = false;
          // 游出屏幕后切换到另一条不同方向的优雅全屏航道
          const candidates = KUN_ROUTES.map((_, idx) => idx).filter((idx) => idx !== kunRouteIdx);
          kunRouteIdx = candidates[Math.floor(Math.random() * candidates.length)];
        }

        const activeRoute = KUN_ROUTES[kunRouteIdx];
        const t = Math.max(0, Math.min(1, kunProgress));
        const mt = 1 - t;
        const x0 = activeRoute.p0[0] * width;
        const y0 = activeRoute.p0[1] * height;
        const x1 = activeRoute.p1[0] * width;
        const y1 = activeRoute.p1[1] * height;
        const x2 = activeRoute.p2[0] * width;
        const y2 = activeRoute.p2[1] * height;
        const x3 = activeRoute.p3[0] * width;
        const y3 = activeRoute.p3[1] * height;

        // 三次贝塞尔精确解析位置、一阶切线速度、二阶曲率（彻底消除帧差分抖动）
        const whaleX =
          mt * mt * mt * x0 +
          3 * mt * mt * t * x1 +
          3 * mt * t * t * x2 +
          t * t * t * x3;
        const whaleY =
          mt * mt * mt * y0 +
          3 * mt * mt * t * y1 +
          3 * mt * t * t * y2 +
          t * t * t * y3;

        const dxdt =
          3 * mt * mt * (x1 - x0) +
          6 * mt * t * (x2 - x1) +
          3 * t * t * (x3 - x2);
        const dydt =
          3 * mt * mt * (y1 - y0) +
          6 * mt * t * (y2 - y1) +
          3 * t * t * (y3 - y2);
        const d2x = 6 * mt * (x2 - 2 * x1 + x0) + 6 * t * (x3 - 2 * x2 + x1);
        const d2y = 6 * mt * (y2 - 2 * y1 + y0) + 6 * t * (y3 - 2 * y2 + y1);

        const rawHeading = Math.atan2(dydt, dxdt);
        const speedSq = dxdt * dxdt + dydt * dydt + 1e-4;
        const rawCurvature = ((dxdt * d2y - dydt * d2x) / Math.pow(speedSq, 1.5)) * width;

        if (!kunInitialized) {
          smoothHeading = rawHeading;
          smoothCurvature = rawCurvature;
          kunInitialized = true;
        } else {
          let hDiff = rawHeading - smoothHeading;
          while (hDiff > Math.PI) hDiff -= Math.PI * 2;
          while (hDiff < -Math.PI) hDiff += Math.PI * 2;
          smoothHeading += hDiff * Math.min(1, dt * 6.5);
          smoothCurvature += (rawCurvature - smoothCurvature) * Math.min(1, dt * 4.5);
        }

        const facingLeft = activeRoute.p3[0] < activeRoute.p0[0];
        const baseKunW = Math.max(260, Math.min(width * 0.235, 490));
        const kunWFinal = baseKunW * activeRoute.scale;
        const aspect =
          kunImg.complete && kunImg.naturalWidth > 0
            ? kunImg.naturalHeight / kunImg.naturalWidth
            : 0.45;
        const kunH = kunWFinal * aspect;

        // 实时计算鱼尾尖端的真实世界坐标，让星泡与星尘精准从摆动的尾翼轻盈飘出
        const dirX = Math.cos(smoothHeading);
        const dirY = Math.sin(smoothHeading);
        const perpX = -dirY;
        const perpY = dirX;
        const tailLocalY =
          (Math.sin(kunSwimPhase - 3.1) * kunH * 0.068 +
            Math.max(-1.4, Math.min(1.4, smoothCurvature)) *
              (facingLeft ? -1 : 1) *
              kunH *
              0.22) *
          (facingLeft ? -1 : 1);
        const tailWorldX = whaleX - dirX * (kunWFinal * 0.42) + perpX * tailLocalY;
        const tailWorldY = whaleY - dirY * (kunWFinal * 0.42) + perpY * tailLocalY;

        kunSparkTimer -= dt;
        if (kunSparkTimer <= 0 && kunSparks.length < 36) {
          kunSparkTimer = 0.085;
          const isBubble = Math.random() < 0.45;
          const jitter = (Math.random() - 0.5) * kunH * 0.28;
          kunSparks.push({
            x: tailWorldX + perpX * jitter,
            y: tailWorldY + perpY * jitter,
            vx: -dirX * (16 + Math.random() * 26) + (Math.random() - 0.5) * 10,
            vy: -dirY * (14 + Math.random() * 22) + (isBubble ? -12 - Math.random() * 14 : (Math.random() - 0.5) * 10),
            size: isBubble ? 2.2 + Math.random() * 3.4 : 1.7 + Math.random() * 2.8,
            life: 0,
            maxLife: 1.5 + Math.random() * 1.3,
            kind: isBubble ? "bubble" : "spark",
            color:
              Math.random() < 0.58
                ? "#9be6ff"
                : Math.random() < 0.82
                  ? "#d8c2ff"
                  : "#fff7dc",
          });
        }

        // 绘制星鲲尾迹星泡与星河碎光
        for (let i = kunSparks.length - 1; i >= 0; i -= 1) {
          const sp = kunSparks[i];
          sp.life += dt;
          if (sp.life >= sp.maxLife) {
            kunSparks.splice(i, 1);
            continue;
          }
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          const p = sp.life / sp.maxLife;
          const fade = Math.sin(p * Math.PI);
          ctx.save();
          ctx.globalAlpha = fade * (sp.kind === "bubble" ? 0.55 : 0.82) * activeRoute.alpha;
          if (sp.kind === "bubble") {
            ctx.strokeStyle = sp.color;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.size * (0.82 + p * 0.38), 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = "rgba(255, 255, 255, 0.68)";
            ctx.beginPath();
            ctx.arc(sp.x - sp.size * 0.28, sp.y - sp.size * 0.28, sp.size * 0.24, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.translate(sp.x, sp.y);
            ctx.fillStyle = sp.color;
            const r = sp.size * (0.7 + 0.45 * Math.sin(elapsed * 7 + i));
            ctx.beginPath();
            ctx.moveTo(0, -r * 1.85);
            ctx.quadraticCurveTo(r * 0.22, -r * 0.22, r * 1.85, 0);
            ctx.quadraticCurveTo(r * 0.22, r * 0.22, 0, r * 1.85);
            ctx.quadraticCurveTo(-r * 0.22, r * 0.22, -r * 1.85, 0);
            ctx.quadraticCurveTo(-r * 0.22, -r * 0.22, 0, -r * 1.85);
            ctx.fill();
          }
          ctx.restore();
        }

        // 绘制 16 段高速平滑弯身游动的透明水波光纱星鲲（使用预缩放离屏缓存，60fps 零卡顿）
        const spriteSrc = kunSprite || (kunImg.complete && kunImg.naturalWidth > 0 ? kunImg : null);
        if (spriteSrc) {
          const srcW = spriteSrc instanceof HTMLCanvasElement ? spriteSrc.width : spriteSrc.naturalWidth;
          const srcH = spriteSrc instanceof HTMLCanvasElement ? spriteSrc.height : spriteSrc.naturalHeight;
          const edgeFade = Math.min(1, t * 7, (1 - t) * 7);
          // 曲率弯身系数：拐弯时脊椎顺着弯道弧线自然弯曲，游姿舒展柔美
          const bendFactor = Math.max(-1.4, Math.min(1.4, smoothCurvature)) * (facingLeft ? -1 : 1);

          ctx.save();
          ctx.translate(whaleX, whaleY);
          ctx.rotate(smoothHeading);
          if (facingLeft) {
            ctx.scale(1, -1); // 向左游时保持鱼背始终优雅朝上
          }

          const slices = 16;
          const sw = srcW / slices;
          const dw = kunWFinal / slices;
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "medium";
          ctx.globalAlpha = activeRoute.alpha * edgeFade;

          for (let i = 0; i < slices; i += 1) {
            const u = i / (slices - 1); // 0 = 燕尾尖, 1 = 鲲首
            const tailWeight = 1 - u;
            const flex = Math.pow(tailWeight, 1.55);
            const swimWave = Math.sin(kunSwimPhase - tailWeight * 3.1) * kunH * 0.068 * flex;
            const turnBend = bendFactor * tailWeight * tailWeight * kunH * 0.22;
            const sx = i * sw;
            const dx = -kunWFinal * 0.5 + i * dw;
            ctx.drawImage(
              spriteSrc,
              sx,
              0,
              sw + 1.2,
              srcH,
              dx,
              -kunH * 0.5 + swimWave + turnBend,
              dw + 1.0,
              kunH,
            );
          }

          ctx.restore();
        }

        // 柔缓许愿级多层次星夜流星雨（每颗划过约 1.5~2.3 秒，优雅浪漫）
        shootTimer -= dt;
        if (shootTimer <= 0) {
          shootTimer = 0.78 + Math.random() * 0.82;
          spawnShootingStar();
        }
        showerTimer -= dt;
        if (showerTimer <= 0) {
          showerTimer = 4.2 + Math.random() * 2.4;
          const burst = 2 + Math.floor(Math.random() * 2);
          for (let b = 0; b < burst; b += 1) {
            spawnShootingStar(b === 0, (b - 0.5) * 130, b * 44);
          }
        }

        for (let i = shootingStars.length - 1; i >= 0; i -= 1) {
          const s = shootingStars[i];
          s.life += dt;
          if (s.life >= s.maxLife) {
            shootingStars.splice(i, 1);
            continue;
          }
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          const progress = s.life / s.maxLife;
          const fade = Math.sin(progress * Math.PI);
          const mag = Math.hypot(s.vx, s.vy);
          const ux = s.vx / mag;
          const uy = s.vy / mag;
          const currentLen = s.len * (0.55 + 0.45 * fade);
          const tx = s.x - ux * currentLen;
          const ty = s.y - uy * currentLen;

          ctx.save();
          ctx.lineCap = "round";
          // 外层彩色流光彗尾
          if (s.tier === "hero") {
            const outerGrad = ctx.createLinearGradient(s.x, s.y, tx, ty);
            outerGrad.addColorStop(0, `rgba(${s.glowTint}, ${0.58 * fade})`);
            outerGrad.addColorStop(0.45, `rgba(${s.glowTint}, ${0.22 * fade})`);
            outerGrad.addColorStop(1, `rgba(${s.glowTint}, 0)`);
            ctx.strokeStyle = outerGrad;
            ctx.lineWidth = s.width * 2.8;
            ctx.beginPath();
            ctx.moveTo(s.x, s.y);
            ctx.lineTo(tx, ty);
            ctx.stroke();
          }

          // 内核锋利冰白彗尾
          const coreGrad = ctx.createLinearGradient(s.x, s.y, tx, ty);
          coreGrad.addColorStop(0, `rgba(255, 255, 255, ${0.98 * fade})`);
          coreGrad.addColorStop(0.32, `rgba(${s.tint}, ${0.72 * fade})`);
          coreGrad.addColorStop(1, `rgba(${s.tint}, 0)`);
          ctx.strokeStyle = coreGrad;
          ctx.lineWidth = s.width;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();

          // 主流星头部璀璨十字星芒 + 柔光核
          if (s.tier === "hero") {
            const headGlow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 13);
            headGlow.addColorStop(0, `rgba(255, 255, 255, ${0.95 * fade})`);
            headGlow.addColorStop(0.4, `rgba(${s.glowTint}, ${0.55 * fade})`);
            headGlow.addColorStop(1, `rgba(${s.glowTint}, 0)`);
            ctx.fillStyle = headGlow;
            ctx.beginPath();
            ctx.arc(s.x, s.y, 13, 0, Math.PI * 2);
            ctx.fill();

            const sr = 5.5 + 3.5 * fade;
            ctx.fillStyle = `rgba(255, 255, 255, ${0.95 * fade})`;
            ctx.beginPath();
            ctx.moveTo(s.x, s.y - sr);
            ctx.quadraticCurveTo(s.x + 1.1, s.y - 1.1, s.x + sr, s.y);
            ctx.quadraticCurveTo(s.x + 1.1, s.y + 1.1, s.x, s.y + sr);
            ctx.quadraticCurveTo(s.x - 1.1, s.y + 1.1, s.x - sr, s.y);
            ctx.quadraticCurveTo(s.x - 1.1, s.y - 1.1, s.x, s.y - sr);
            ctx.fill();
          }
          ctx.restore();
        }
      } else {
        // ☀️ 白天（晴空晚霞）专属吉卜力/新海诚治愈天空动态：
        // 2a) 呼吸感丁达尔暖金光柱（自右上天际柔和斜洒，横向羽化零硬边）
        ctx.save();
        for (let r = 0; r < 4; r += 1) {
          const rayPulse = 0.55 + 0.45 * Math.sin(elapsed * (0.45 + r * 0.12) + r * 1.6);
          const originX = width * (0.62 + r * 0.12) + Math.sin(elapsed * 0.22 + r) * 28;
          const beamHalfW = width * (0.048 + (r % 2) * 0.022);
          ctx.save();
          ctx.translate(originX, -40);
          ctx.rotate(0.46);
          const g = ctx.createLinearGradient(-beamHalfW, 0, beamHalfW, 0);
          g.addColorStop(0, "rgba(255, 240, 212, 0)");
          g.addColorStop(0.5, `rgba(255, 244, 216, ${0.11 * rayPulse})`);
          g.addColorStop(1, "rgba(255, 240, 212, 0)");
          ctx.fillStyle = g;
          ctx.fillRect(-beamHalfW, 0, beamHalfW * 2, height * 1.45);
          ctx.restore();
        }
        ctx.restore();

        // 2b) 远空缓飘半透明流云丝
        ctx.save();
        for (const cl of dayClouds) {
          cl.x += cl.speed * dt;
          if (cl.x - cl.w > width + 80) cl.x = -cl.w - 60;
          const cg = ctx.createRadialGradient(cl.x, cl.y, cl.h * 0.2, cl.x, cl.y, cl.w * 0.52);
          cg.addColorStop(0, `rgba(255, 250, 246, ${cl.alpha})`);
          cg.addColorStop(0.55, `rgba(255, 228, 236, ${cl.alpha * 0.55})`);
          cg.addColorStop(1, "rgba(255, 228, 236, 0)");
          ctx.save();
          ctx.translate(cl.x, cl.y);
          ctx.scale(1, cl.h / (cl.w * 0.5));
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.arc(0, 0, cl.w * 0.52, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();

        // 2c) 结伴飞跃晴空的暖白柔光飞鸟群（4 只阵型穿行浮空岛后方云海）
        if (birdFlockCooldown > 0) {
          birdFlockCooldown -= dt;
        } else {
          birdFlockProgress += dt / 15.5;
          if (birdFlockProgress >= 1.12) {
            birdFlockProgress = -0.1;
            birdFlockCooldown = 4.2 + Math.random() * 5.2;
            birdFlockDir = Math.random() < 0.5 ? 1 : -1;
            birdFlockStartY = 0.16 + Math.random() * 0.34;
            birdFlockEndY = 0.14 + Math.random() * 0.36;
            birdFlockArc = (Math.random() - 0.5) * 0.22;
          } else if (birdFlockProgress > -0.06) {
            const p = birdFlockProgress;
            const leadX =
              birdFlockDir === 1
                ? (-0.08 + p * 1.16) * width
                : (1.08 - p * 1.16) * width;
            const leadY =
              (birdFlockStartY * (1 - p) +
                birdFlockEndY * p +
                Math.sin(p * Math.PI) * birdFlockArc) *
              height;
            const edgeA = Math.min(1, (p + 0.06) * 5, (1.12 - p) * 5);

            ctx.save();
            ctx.lineCap = "round";
            for (const b of BIRD_OFFSETS) {
              const bx = leadX + b.dx * birdFlockDir;
              const by = leadY + b.dy + Math.sin(elapsed * 2.8 + b.phase) * 5;
              // 自然扑翅 + 短暂滑翔节奏
              const flapCycle = Math.sin(elapsed * 6.8 + b.phase);
              const glideMask = 0.55 + 0.45 * Math.sin(elapsed * 1.1 + b.phase);
              const wingLift = flapCycle * 9.5 * b.scale * glideMask;
              const span = 15 * b.scale;

              ctx.save();
              ctx.translate(bx, by);
              ctx.globalAlpha = 0.78 * edgeA;
              ctx.strokeStyle = "rgba(255, 252, 246, 0.96)";
              ctx.lineWidth = 2.3 * b.scale;
              ctx.shadowColor = "rgba(255, 212, 186, 0.65)";
              ctx.shadowBlur = 8;
              ctx.beginPath();
              ctx.moveTo(-span, -wingLift);
              ctx.quadraticCurveTo(-span * 0.45, -wingLift * 0.45 - 4 * b.scale, 0, 1.5);
              ctx.quadraticCurveTo(span * 0.45, -wingLift * 0.45 - 4 * b.scale, span, -wingLift);
              ctx.stroke();
              ctx.restore();
            }
            ctx.restore();
          }
        }

        // 2d) 晴空小彩蛋：偶尔掠过远空并轻巧翻一个小回环的迷你白色纸飞机
        if (!dayPlane.active) {
          dayPlane.cooldown -= dt;
          if (dayPlane.cooldown <= 0) {
            dayPlane.active = true;
            dayPlane.progress = 0;
            dayPlane.duration = 9.2 + Math.random() * 2.6;
            const fromLeft = Math.random() < 0.6;
            dayPlane.startX = fromLeft ? -60 : width + 60;
            dayPlane.endX = fromLeft ? width + 80 : -80;
            dayPlane.startY = height * (0.48 + Math.random() * 0.24);
            dayPlane.endY = height * (0.16 + Math.random() * 0.24);
            dayPlane.loopCenterX = width * (0.38 + Math.random() * 0.24);
            dayPlane.loopCenterY = height * (0.24 + Math.random() * 0.16);
            dayPlane.loopR = Math.min(68, height * 0.065);
            dayPlane.trail = [];
          }
        } else {
          dayPlane.progress += dt / dayPlane.duration;
          if (dayPlane.progress >= 1) {
            dayPlane.active = false;
            dayPlane.cooldown = 10 + Math.random() * 8;
            dayPlane.trail = [];
          } else {
            const p = dayPlane.progress;
            const dir = dayPlane.endX > dayPlane.startX ? 1 : -1;
            const baseX = dayPlane.startX + (dayPlane.endX - dayPlane.startX) * p;
            const baseY =
              dayPlane.startY +
              (dayPlane.endY - dayPlane.startY) * p -
              Math.sin(p * Math.PI) * height * 0.1;
            // 在中段 (0.40 ~ 0.62) 轻巧画一个温柔小圆弧回环
            let px = baseX;
            let py = baseY;
            if (p > 0.4 && p < 0.62) {
              const lp = (p - 0.4) / 0.22;
              const loopAng = lp * Math.PI * 2;
              const env = Math.sin(lp * Math.PI);
              px += Math.sin(loopAng) * dayPlane.loopR * dir * env;
              py -= (1 - Math.cos(loopAng)) * dayPlane.loopR * 0.65 * env;
            }
            const lastPt = dayPlane.trail[dayPlane.trail.length - 1];
            const heading = lastPt
              ? Math.atan2(py - lastPt.y, px - lastPt.x)
              : dir > 0
                ? -0.2
                : Math.PI + 0.2;
            dayPlane.trail.push({ x: px, y: py, alpha: 1 });
            if (dayPlane.trail.length > 42) dayPlane.trail.shift();

            // 淡白虚线云痕尾迹
            ctx.save();
            ctx.strokeStyle = "rgba(255, 255, 255, 0.56)";
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 7]);
            ctx.beginPath();
            dayPlane.trail.forEach((pt, idx) => {
              if (idx === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            });
            ctx.stroke();
            ctx.setLineDash([]);

            // 精致双面迷你折纸小飞机
            ctx.translate(px, py);
            ctx.rotate(heading);
            ctx.globalAlpha = 0.9 * Math.min(1, p * 8, (1 - p) * 8);
            ctx.fillStyle = "#fffdf9";
            ctx.beginPath();
            ctx.moveTo(15, 0);
            ctx.lineTo(-11, -7.5);
            ctx.lineTo(-6, 0);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = "#ffdce9";
            ctx.beginPath();
            ctx.moveTo(15, 0);
            ctx.lineTo(-6, 0);
            ctx.lineTo(-11, 7.5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // 3. 全局飘舞樱花瓣 & 白色蒲公英绒伞（白天响应鼠标微风！）/ 暖金蓝紫萤火微光（夜晚）
      for (const p of particles) {
        // 鼠标滑过时给予附近花瓣/蒲公英一丝轻柔微风推力
        if (pointerPos.active) {
          const dx = p.x - pointerPos.x;
          const dy = p.y - pointerPos.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 130 && dist > 1) {
            const push = (1 - dist / 130) * 58 * dt;
            p.x += ((dx / dist) * push + pointerPos.vx * 0.25 * (1 - dist / 130));
            p.y += ((dy / dist) * push + pointerPos.vy * 0.25 * (1 - dist / 130));
          }
        }

        p.x += p.vx * dt;
        p.y += (p.vy + Math.sin(elapsed * 1.4 + p.phase) * 14) * dt;
        p.rot += p.rotSpeed * dt;

        if (p.x > width + 30) p.x = -24;
        if (p.y > height + 30) p.y = -24;
        if (p.y < -30) p.y = height + 24;

        const pulse = 0.55 + 0.45 * Math.sin(elapsed * 2.4 + p.phase);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.alpha * pulse;

        if (!isNight && p.kind === "petal") {
          const flip = 0.42 + 0.58 * Math.abs(Math.sin(elapsed * 2.8 + p.phase));
          ctx.fillStyle = p.phase > 3.1 ? "#ffd7e8" : "#ffc0da";
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.45, p.size * 0.78 * flip, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (!isNight && p.kind === "firefly") {
          // 白天化作轻盈半透明小蒲公英绒伞
          ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, p.size * 1.7);
          ctx.moveTo(0, 0);
          ctx.lineTo(-p.size * 0.9, -p.size * 0.7);
          ctx.moveTo(0, 0);
          ctx.lineTo(0, -p.size * 0.95);
          ctx.moveTo(0, 0);
          ctx.lineTo(p.size * 0.9, -p.size * 0.7);
          ctx.stroke();
          ctx.fillStyle = "rgba(255, 253, 245, 0.92)";
          ctx.beginPath();
          ctx.arc(0, p.size * 1.8, 1.35, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = isNight
            ? p.kind === "firefly"
              ? "#ffe694"
              : "#d8c8ff"
            : "#fff8f2";
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 4. 顶层穿透全局鼠标魔法拖尾与涟漪（仅活跃时重绘，静止 0 开销）
      if (fxCtx) {
        const hasFx =
          cursorTrail.length > 0 || cursorParticles.length > 0 || cursorRipples.length > 0;
        if (hasFx || fxDirty) {
          fxCtx.clearRect(0, 0, width, height);
          fxDirty = hasFx;

          // 4a) 轻盈柔光鼠标丝带
          for (let i = cursorTrail.length - 1; i >= 0; i -= 1) {
            cursorTrail[i].age += dt;
            if (cursorTrail[i].age > 0.28) cursorTrail.splice(i, 1);
          }
          if (cursorTrail.length > 1) {
            fxCtx.save();
            fxCtx.lineCap = "round";
            fxCtx.lineJoin = "round";
            for (let i = 1; i < cursorTrail.length; i += 1) {
              const prev = cursorTrail[i - 1];
              const curr = cursorTrail[i];
              const ratio = i / cursorTrail.length;
              const fade = Math.max(0, 1 - curr.age / 0.28) * ratio;
              fxCtx.strokeStyle = isNight
                ? `rgba(176, 224, 255, ${0.42 * fade})`
                : `rgba(255, 228, 240, ${0.5 * fade})`;
              fxCtx.lineWidth = (isNight ? 3.2 : 3.6) * fade;
              fxCtx.beginPath();
              fxCtx.moveTo(prev.x, prev.y);
              fxCtx.lineTo(curr.x, curr.y);
              fxCtx.stroke();
            }
            fxCtx.restore();
          }

          // 4b) 点击扩散柔光涟漪
          for (let i = cursorRipples.length - 1; i >= 0; i -= 1) {
            const rp = cursorRipples[i];
            rp.life += dt;
            if (rp.life >= rp.maxLife) {
              cursorRipples.splice(i, 1);
              continue;
            }
            const p = rp.life / rp.maxLife;
            const radius = 8 + (1 - Math.pow(1 - p, 2.5)) * 46;
            const alpha = (1 - p) * 0.58;
            fxCtx.save();
            fxCtx.strokeStyle = isNight
              ? `rgba(168, 224, 255, ${alpha})`
              : `rgba(255, 186, 214, ${alpha})`;
            fxCtx.lineWidth = 2.0 * (1 - p * 0.5);
            fxCtx.beginPath();
            fxCtx.arc(rp.x, rp.y, radius, 0, Math.PI * 2);
            fxCtx.stroke();
            fxCtx.restore();
          }

          // 4c) 昼夜专属光标微粒（白天爱心/樱花/暖星；夜晚星芒/星泡）
          for (let i = cursorParticles.length - 1; i >= 0; i -= 1) {
            const cp = cursorParticles[i];
            cp.life += dt;
            if (cp.life >= cp.maxLife) {
              cursorParticles.splice(i, 1);
              continue;
            }
            cp.x += cp.vx * dt;
            cp.y += cp.vy * dt;
            cp.vx *= Math.exp(-dt * 2.4);
            cp.vy += (cp.kind === "petal" ? 26 : cp.kind === "heart" ? -12 : 4) * dt;
            cp.rot += cp.rotSpeed * dt;

            const p = cp.life / cp.maxLife;
            const alpha = Math.sin(p * Math.PI) * 0.88;
            const sc = cp.size * (0.72 + 0.36 * (1 - p));
            fxCtx.save();
            fxCtx.globalAlpha = alpha;
            fxCtx.translate(cp.x, cp.y);
            fxCtx.rotate(cp.rot);

            if (cp.kind === "heart") {
              fxCtx.fillStyle = cp.color;
              fxCtx.scale(sc * 0.28, sc * 0.28);
              fxCtx.beginPath();
              fxCtx.moveTo(0, 3.2);
              fxCtx.bezierCurveTo(-5.8, -1.2, -2.1, -5.2, 0, -2.0);
              fxCtx.bezierCurveTo(2.1, -5.2, 5.8, -1.2, 0, 3.2);
              fxCtx.fill();
            } else if (cp.kind === "petal") {
              fxCtx.fillStyle = cp.color;
              fxCtx.beginPath();
              fxCtx.ellipse(0, 0, sc, sc * 0.54, 0, 0, Math.PI * 2);
              fxCtx.fill();
            } else if (cp.kind === "bubble") {
              fxCtx.strokeStyle = cp.color;
              fxCtx.lineWidth = 1.25;
              fxCtx.beginPath();
              fxCtx.arc(0, 0, sc, 0, Math.PI * 2);
              fxCtx.stroke();
              fxCtx.fillStyle = "rgba(255, 255, 255, 0.72)";
              fxCtx.beginPath();
              fxCtx.arc(-sc * 0.28, -sc * 0.28, sc * 0.24, 0, Math.PI * 2);
              fxCtx.fill();
            } else {
              fxCtx.fillStyle = cp.color;
              fxCtx.beginPath();
              fxCtx.moveTo(0, -sc * 1.4);
              fxCtx.quadraticCurveTo(sc * 0.18, -sc * 0.18, sc * 1.4, 0);
              fxCtx.quadraticCurveTo(sc * 0.18, sc * 0.18, 0, sc * 1.4);
              fxCtx.quadraticCurveTo(-sc * 0.18, sc * 0.18, -sc * 1.4, 0);
              fxCtx.quadraticCurveTo(-sc * 0.18, -sc * 0.18, 0, -sc * 1.4);
              fxCtx.fill();
            }
            fxCtx.restore();
          }
        }
      }
    };

    frameId = window.requestAnimationFrame(animate);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", onGlobalPointerMove);
      window.removeEventListener("pointerdown", onGlobalPointerDown);
      window.removeEventListener("pointerleave", onGlobalPointerLeave);
    };
  }, [isNight]);

  return (
    <div
      className={`world-hub${isNight ? " is-night" : " is-day"}${
        enteringState ? " is-launching" : ""
      }`}
      onWheel={handleWheel}
    >
      {/* 双氛围纯净 2.7K 天空云海背景（一键丝滑交叉渐变） */}
      <div className="hub-sky-layers" aria-hidden="true">
        <img
          src="/images/hub/sky-day.webp"
          alt=""
          className={`hub-sky-img${!isNight ? " is-active" : ""}`}
          decoding="async"
        />
        <img
          src="/images/hub/sky-night.webp"
          alt=""
          className={`hub-sky-img${isNight ? " is-active" : ""}`}
          decoding="async"
        />
        <div className="hub-sky-veil" />
      </div>

      {/* 全局动态星轨、白昼飞鸟暖阳纸飞机 / 星夜灵鲲流星 Canvas 层 */}
      <canvas ref={canvasRef} className="hub-ambient-canvas" aria-hidden="true" />

      {/* 顶层穿透全局昼夜鼠标滑动魔法拖尾与涟漪 Canvas 层 */}
      <canvas ref={fxCanvasRef} className="hub-cursor-fx-canvas" aria-hidden="true" />

      {hasMusic ? <audio ref={audioRef} src={musicUrl} loop /> : null}

      {/* 顶部极简四角 HUD */}
      <header className="hub-hud-top">
        <div className="hub-brand-group">
          <button
            type="button"
            className="hub-pill-btn hub-brand-btn"
            onClick={onReplayOpening}
            title="回到花门开场页"
          >
            <span className="hub-brand-heart" aria-hidden="true">
              ♥
            </span>
            <span>小芦 ♥ 小冉</span>
            <small>第 {daysTogether} 天</small>
          </button>
        </div>

        {/* 顶部正中央通透英文世界标题 */}
        <div className="hub-world-heading" aria-label="Sky Archipelago">
          <h1 className="hub-world-title">Sky Archipelago</h1>
          <p className="hub-world-subtitle">A Floating World of Lu &amp; Ran</p>
        </div>

        <div className="hub-top-actions">
          <button
            type="button"
            className="hub-pill-btn hub-theme-btn"
            onClick={onToggleAtmosphere}
            aria-label={isNight ? "切换为晴空晚霞" : "切换为璀璨星夜"}
          >
            <span>{isNight ? "☀️ 晴空晚霞" : "🌙 璀璨星夜"}</span>
          </button>

          {hasMusic ? (
            <button
              type="button"
              className="hub-circle-btn"
              onClick={toggleMusic}
              title={isPlayingMusic ? "暂停音乐" : "播放音乐"}
              aria-pressed={isPlayingMusic}
            >
              {isPlayingMusic ? "⏸" : "♪"}
            </button>
          ) : null}

          <button
            type="button"
            className="hub-circle-btn"
            onClick={onOpenSettings}
            title="管理设置"
            aria-label="打开管理设置"
          >
            ⚙
          </button>

          {onSignOut ? (
            <button
              type="button"
              className="hub-pill-btn"
              onClick={onSignOut}
            >
              退出
            </button>
          ) : null}
        </div>
      </header>

      {/* 中央巨型主岛 + 云海错落四岛舞台 */}
      <main className="hub-orbit-stage" aria-label="云端浮空群岛导航">
        {islandTransforms.map(
          ({ island, idx, slotOffset, x, y, scale, opacity, zIndex, size, isFocused }) => (
            <button
              key={island.id}
              type="button"
              className={`hub-island-node${isFocused ? " is-focused" : ""}`}
              style={{
                width: `${size}px`,
                height: `${size}px`,
                zIndex,
                opacity,
                transform: `translate3d(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(
                  1,
                )}px), 0) scale(${scale.toFixed(3)})`,
                ["--island-accent" as string]: island.accentColor,
                ["--island-glow" as string]: island.glowColor,
                ["--label-inv-scale" as string]: (1 / Math.max(scale, 0.25)).toFixed(3),
              }}
              onClick={() => handleIslandClick(idx, island)}
              onMouseEnter={() => {
                if (!isFocused) hoveredSlotRef.current = slotOffset;
              }}
              onMouseLeave={() => {
                if (hoveredSlotRef.current === slotOffset) hoveredSlotRef.current = null;
              }}
              aria-label={
                isFocused
                  ? `进入 ${island.name}`
                  : `切换聚焦到 ${island.name}`
              }
            >
              <div
                className="hub-island-float"
                style={{ animationDelay: `${idx * -1.1}s` }}
              >
                <IslandArtwork
                  id={island.id}
                  image={island.image}
                  name={island.name}
                  isNight={isNight}
                  isFocused={isFocused}
                  visualScale={scale}
                />
              </div>

              {/* 仅在侧边非聚焦岛显示极简名称小标；中央聚焦岛的信息已整合至底部轻透控制条，避免标题重复 */}
              {!isFocused ? (
                <span className="hub-island-label">
                  <strong>{island.name}</strong>
                </span>
              ) : null}
            </button>
          ),
        )}
      </main>

      {/* 底部极简轻透选岛控制条 + 专属双人台词彩蛋气泡 */}
      <footer className="hub-bottom-dock">
        {/* 小巧思：聚焦到带台词的岛（如「一起吃」甜品岛）时，在底部控制条上方弹出可爱对话气泡 */}
        {activeIsland.coupleQuote && !enteringState ? (
          <div
            key={activeIsland.id}
            className={`hub-couple-quote is-${activeIsland.coupleQuote.speaker}`}
            aria-live="polite"
          >
            <div className="hub-quote-bubble is-main">
              <span className="hub-quote-tag is-ran">♡ 小冉</span>
              <span>{activeIsland.coupleQuote.text}</span>
            </div>
            {activeIsland.coupleQuote.reply ? (
              <div className="hub-quote-bubble is-reply">
                <span className="hub-quote-tag is-lu">小芦</span>
                <span>{activeIsland.coupleQuote.reply}</span>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="hub-dock-switcher">
          <button
            type="button"
            className="hub-dock-arrow"
            onClick={() => stepOrbit(-1)}
            aria-label="上一个浮空岛"
          >
            ‹
          </button>

          <div
            className="hub-dock-bar"
            role="button"
            tabIndex={0}
            onClick={() => launchIntoIsland(activeIsland)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                launchIntoIsland(activeIsland);
              }
            }}
          >
            <div className="hub-dock-meta">
              <div className="hub-dock-title-row">
                <strong className="hub-dock-title">{activeIsland.name}</strong>
                <span className="hub-dock-badge">{islandBadgeText}</span>
              </div>
              <span className="hub-dock-hint">
                {activeIsland.id === "gift"
                  ? "点蝴蝶结拆礼物 · 点小门登岛"
                  : activeIsland.id === "ferris"
                    ? "点摩天轮/风车/彩旗互动 · 点热气球起飞登岛"
                    : activeIsland.id === "moon"
                      ? "点秋千高飞 · 点小玉兔 · 点池塘戏锦鲤"
                      : activeIsland.id === "cake"
                        ? "点餐桌吃瘦肉丸看橘猫 · 点茶壶倒热茶"
                        : activeIsland.id === "camera"
                          ? "点拍照咔嚓拍立得 · 点相簿翻页 · 点击进入"
                          : activeIsland.subtitle}
              </span>
            </div>

            <span className="hub-dock-cta">
              ✨{" "}
              {activeIsland.id === "camera" && isNight
                ? "乘蒲公英飘飞"
                : activeIsland.ctaText}{" "}
              ›
            </span>
          </div>

          <button
            type="button"
            className="hub-dock-arrow"
            onClick={() => stepOrbit(1)}
            aria-label="下一个浮空岛"
          >
            ›
          </button>
        </div>

        <div className="hub-dock-dots" role="tablist" aria-label="切换浮空岛">
          {WORLD_ISLANDS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={idx === activeIndex}
              className={`hub-dock-dot${idx === activeIndex ? " is-active" : ""}`}
              onClick={() => selectIslandByIndex(idx)}
              title={item.name}
            />
          ))}
        </div>
      </footer>

      {/* 点击中央岛屿后播放该岛独有的 60fps 角色登岛剧场动画 */}
      {enteringState ? (
        <EntryAnimationOverlay
          island={enteringState.island}
          action={enteringState.action}
          isNight={isNight}
          onComplete={() => {
            const targetId = enteringState.island.id;
            setEnteringState(null);
            onEnterIsland(targetId);
          }}
        />
      ) : null}
    </div>
  );
}
