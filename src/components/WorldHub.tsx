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
}

function getDefaultIndex(id: IslandId): number {
  const idx = WORLD_ISLANDS.findIndex((item) => item.id === id);
  return idx >= 0 ? idx : 0;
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
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wheelLockRef = useRef(0);

  const [activeIndex, setActiveIndex] = useState(() =>
    getDefaultIndex(activeIslandId),
  );
  // 连续角度状态（支持最短路径顺/逆时针无缝旋转，永不倒转 288°）
  const [orbitStep, setOrbitStep] = useState(() =>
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

  /** 选择某座岛，以最短路径丝滑轮转到屏幕正中央 */
  const selectIslandByIndex = useCallback(
    (targetIdx: number) => {
      if (enteringState) return;
      const count = WORLD_ISLANDS.length;
      const normalized = ((targetIdx % count) + count) % count;
      setActiveIndex(normalized);
      onActiveIslandChange(WORLD_ISLANDS[normalized].id);

      setOrbitStep((prev) => {
        const currentMod = ((prev % count) + count) % count;
        let delta = normalized - currentMod;
        if (delta > count / 2) delta -= count;
        if (delta < -count / 2) delta += count;
        return prev + delta;
      });
    },
    [enteringState, onActiveIslandChange],
  );

  const stepOrbit = useCallback(
    (dir: -1 | 1) => {
      if (enteringState) return;
      const count = WORLD_ISLANDS.length;
      const nextIdx = (activeIndex + dir + count) % count;
      setActiveIndex(nextIdx);
      onActiveIslandChange(WORLD_ISLANDS[nextIdx].id);
      setOrbitStep((prev) => prev + dir);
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

  // 计算 5 座岛的 2.5D 黄金五角椭圆星轨坐标（完美适配 2560×1440、1440×900 与手机端）
  const islandTransforms = useMemo(() => {
    const { w, h } = viewport;
    const isCompact = w < 768;
    const count = WORLD_ISLANDS.length;

    // 椭圆轨道几何参数：正前方焦点位(0°)在画面中上方黄金焦点，左右2:2对称分布，顶部天然留白
    const rx = isCompact ? w * 0.42 : Math.min(w * 0.345, 760);
    const ry = isCompact ? h * 0.13 : Math.min(h * 0.175, 225);
    const centerY = isCompact ? h * 0.36 : h * 0.355;
    const baseIslandSize = isCompact
      ? Math.min(w * 0.56, 250)
      : Math.min(Math.max(255, w * 0.215), h * 0.355, 440);

    return WORLD_ISLANDS.map((island, idx) => {
      // 相对当前 orbitStep 的角位移（0 = 正前方中央焦点）
      const rel = idx - orbitStep;
      const angle = (rel / count) * Math.PI * 2;
      const depth = (Math.cos(angle) + 1) / 2; // 1 = 正中央焦点, 0 = 最远后方两侧

      const x = Math.sin(angle) * rx;
      // 前方居中岛略偏下聚焦、后方左右岛自然升高形成云端群岛纵深感
      const orbitY = centerY + Math.cos(angle) * ry * 0.78 - (1 - depth) * (h * 0.035);
      const isFocused = idx === activeIndex;
      const scale = isCompact
        ? 0.54 + depth * 0.5
        : isFocused && island.id === "gift" && w >= 1080 && h >= 690
          ? 1.19
          : 0.58 + depth * 0.46;
      const opacity = 0.74 + depth * 0.26;
      const zIndex = Math.round(10 + depth * 30);
      // Reserve the bottom 44% for the terrace and 64px below the island for its label.
      const y = isFocused && !isCompact
        ? Math.min(centerY, h * 0.56 - (baseIslandSize * scale) / 2 - 64)
        : orbitY;

      return {
        island,
        idx,
        x,
        y,
        scale,
        opacity,
        zIndex,
        depth,
        size: baseIslandSize,
        isFocused,
      };
    });
  }, [activeIndex, orbitStep, viewport]);

  // 全局双氛围 Canvas：发光星轨粒子、晴空樱花瓣 / 星夜极光流星 + 远空游弋发光星鲸 + 萤火虫
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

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
    let shootTimer = 1.6;
    let whaleX = -220;

    window.addEventListener("resize", resize);

    let frameId = 0;
    let lastTime = performance.now();
    const startedAt = lastTime;

    const animate = (now: number) => {
      frameId = window.requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const elapsed = (now - startedAt) / 1000;

      ctx.clearRect(0, 0, width, height);

      // 1. 柔和发光椭圆星轨光带（连接 5 座岛的视觉星轨）
      const isCompact = width < 768;
      const rx = isCompact ? width * 0.42 : Math.min(width * 0.345, 760);
      const ry = isCompact ? height * 0.13 : Math.min(height * 0.175, 225);
      const cx = width * 0.5;
      const cy = (isCompact ? height * 0.36 : height * 0.355) + height * 0.015;

      ctx.save();
      const ringGrad = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy);
      if (isNight) {
        ringGrad.addColorStop(0, "rgba(168, 210, 255, 0.2)");
        ringGrad.addColorStop(0.5, "rgba(255, 224, 176, 0.58)");
        ringGrad.addColorStop(1, "rgba(216, 172, 255, 0.24)");
      } else {
        ringGrad.addColorStop(0, "rgba(255, 236, 198, 0.25)");
        ringGrad.addColorStop(0.5, "rgba(255, 248, 226, 0.68)");
        ringGrad.addColorStop(1, "rgba(255, 216, 234, 0.28)");
      }

      ctx.strokeStyle = ringGrad;
      ctx.lineWidth = isNight ? 2.4 : 2.0;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry * 0.78, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 沿星轨匀速流淌的发光星尘点
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2 + elapsed * 0.14;
        const sx = cx + Math.sin(a) * rx;
        const sy = cy + Math.cos(a) * ry * 0.78;
        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 3.1 + i * 1.4);
        ctx.fillStyle = isNight
          ? `rgba(255, 236, 186, ${0.85 * twinkle})`
          : `rgba(255, 255, 255, ${0.9 * twinkle})`;
        ctx.beginPath();
        ctx.arc(sx, sy, (1.8 + (i % 3) * 0.8) * twinkle, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 2. 星夜专属彩蛋：半透明星尘发光云鲸在远空星海中悠然游弋 + 随机流星
      if (isNight) {
        whaleX += 24 * dt;
        if (whaleX > width + 260) {
          whaleX = -260;
        }
        const whaleY = height * 0.17 + Math.sin(elapsed * 0.65) * 18;
        const tailWave = Math.sin(elapsed * 3.2) * 7;

        ctx.save();
        ctx.translate(whaleX, whaleY);
        ctx.globalAlpha = 0.44;
        const wGrad = ctx.createLinearGradient(-85, 0, 85, 0);
        wGrad.addColorStop(0, "rgba(182, 160, 255, 0.2)");
        wGrad.addColorStop(0.55, "rgba(148, 212, 255, 0.78)");
        wGrad.addColorStop(1, "rgba(255, 230, 250, 0.92)");
        ctx.fillStyle = wGrad;
        ctx.beginPath();
        ctx.moveTo(74, 4);
        ctx.bezierCurveTo(72, -26, 16, -34, -36, -12);
        ctx.quadraticCurveTo(-66, -2, -92, -14 + tailWave);
        ctx.quadraticCurveTo(-78, 2 + tailWave * 0.5, -96, 18 + tailWave);
        ctx.quadraticCurveTo(-64, 14, -36, 14);
        ctx.bezierCurveTo(16, 26, 70, 24, 74, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 周期性划过夜空的柔美流星
        shootTimer -= dt;
        if (shootTimer <= 0) {
          shootTimer = 2.8 + Math.random() * 3.5;
          shootingStars.push({
            x: width * (0.2 + Math.random() * 0.7),
            y: height * (0.04 + Math.random() * 0.22),
            vx: -340 - Math.random() * 180,
            vy: 140 + Math.random() * 90,
            len: 95 + Math.random() * 65,
            life: 0,
            maxLife: 0.72,
          });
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
          const fade = Math.sin((s.life / s.maxLife) * Math.PI);
          const mag = Math.hypot(s.vx, s.vy);
          const tx = s.x - (s.vx / mag) * s.len;
          const ty = s.y - (s.vy / mag) * s.len;
          const sg = ctx.createLinearGradient(s.x, s.y, tx, ty);
          sg.addColorStop(0, `rgba(255, 252, 240, ${0.95 * fade})`);
          sg.addColorStop(1, "rgba(255, 252, 240, 0)");
          ctx.strokeStyle = sg;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();
        }
      }

      // 3. 全局飘舞樱花瓣（白天）/ 暖金蓝紫萤火微光（夜晚）
      for (const p of particles) {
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
          ctx.fillStyle = "#ffc2db";
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.35, p.size * 0.72, 0, 0, Math.PI * 2);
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
    };

    frameId = window.requestAnimationFrame(animate);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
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

      {/* 全局动态星轨、樱花瓣 / 极光流星与星鲸 Canvas 层 */}
      <canvas ref={canvasRef} className="hub-ambient-canvas" aria-hidden="true" />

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

      {/* 中央 2.5D 黄金五角星轨浮空群岛舞台 */}
      <main className="hub-orbit-stage" aria-label="云端浮空群岛导航">
        {islandTransforms.map(
          ({ island, idx, x, y, scale, opacity, zIndex, size, isFocused }) => (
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
              }}
              onClick={() => handleIslandClick(idx, island)}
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
                />
              </div>

              {/* 侧边岛极简漂浮名称标签；中央聚焦岛显示完整浪漫名片与点击登岛引导 */}
              <span
                className={`hub-island-label${isFocused ? " is-focused" : ""}`}
              >
                <strong>{island.name}</strong>
                {isFocused ? (
                  <small>
                    {island.id === "gift"
                      ? "点蝴蝶结拆礼物 · 点小门登岛"
                      : (isNight ? island.actionLabelNight : island.actionLabelDay) + " · 点击进入"}
                  </small>
                ) : null}
              </span>
            </button>
          ),
        )}
      </main>

      {/* 前景：弧形白玉镂空鎏金星盘花藤观云台 + 牵手小芦小冉 + 专属对话气泡 */}
      <div className="hub-terrace-layer" aria-hidden="true">
        {/* 夜晚模式下在露台两侧星灯柱与地面星盘点亮温暖橘金光晕 */}
        <div className="hub-terrace-lantern is-left" />
        <div className="hub-terrace-lantern is-right" />
        <div className="hub-terrace-compass-glow" />

        <img
          src="/images/hub/terrace-couple.webp"
          alt=""
          className="hub-terrace-img"
          decoding="async"
        />

        {/* 小巧思：当聚焦到带台词的岛（如「一起吃」甜品岛），小冉弹出「我要吃瘦肉丸！」气泡 */}
        {activeIsland.coupleQuote && !enteringState ? (
          <div
            key={activeIsland.id}
            className={`hub-couple-quote is-${activeIsland.coupleQuote.speaker}`}
          >
            <div className="hub-quote-bubble is-main">
              <span className="hub-quote-heart">♡</span>
              {activeIsland.coupleQuote.text}
            </div>
            {activeIsland.coupleQuote.reply ? (
              <div className="hub-quote-bubble is-reply">
                {activeIsland.coupleQuote.reply}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* 底部极简胶囊切换器（呼应视频二的高级克制感） */}
      <footer className="hub-bottom-dock">
        <div className="hub-dock-switcher">
          <button
            type="button"
            className="hub-dock-arrow"
            onClick={() => stepOrbit(-1)}
            aria-label="上一个浮空岛"
          >
            ‹
          </button>

          <button
            type="button"
            className="hub-dock-center"
            onClick={() => launchIntoIsland(activeIsland)}
          >
            <span className="hub-dock-eyebrow">
              {activeIsland.englishTag} · {islandBadgeText}
            </span>
            <strong className="hub-dock-title">{activeIsland.name}</strong>
            <span className="hub-dock-sub">
              {activeIsland.subtitle}
            </span>
            <span className="hub-dock-cta">
              ✨ {activeIsland.ctaText} ›
            </span>
          </button>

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
