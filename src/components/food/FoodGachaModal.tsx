import { useEffect, useMemo, useRef, useState } from "react";
import type { FoodPlace } from "../../types";
import { getCombinedRating } from "../../hooks/useFoodPlaces";
import { FOOD_CUISINES, getAmapUrl, getCuisineEmoji } from "./foodConstants";

interface FoodGachaModalProps {
  places: FoodPlace[];
  onClose: () => void;
  onCheckin: (place: FoodPlace) => void;
  onAddNew: () => void;
}

type GachaPool = "wishlist" | "top" | "all";
type GachaPhase = "idle" | "coin" | "tumble" | "drop" | "reveal";

interface BallSpec {
  id: number;
  baseX: number;
  baseY: number;
  topColor: string;
  bottomColor: string;
  bounceDelay: number;
}

const GACHA_BALLS: BallSpec[] = [
  { id: 0, baseX: 20, baseY: 98, topColor: "#ff9ec0", bottomColor: "#fff4f8", bounceDelay: 0.0 },
  { id: 1, baseX: 58, baseY: 102, topColor: "#ffd470", bottomColor: "#fff9e8", bounceDelay: 0.12 },
  { id: 2, baseX: 96, baseY: 100, topColor: "#8edbff", bottomColor: "#effaff", bounceDelay: 0.24 },
  { id: 3, baseX: 134, baseY: 96, topColor: "#caa8ff", bottomColor: "#f7f1ff", bounceDelay: 0.08 },
  { id: 4, baseX: 164, baseY: 98, topColor: "#8ce8b8", bottomColor: "#f0fff7", bounceDelay: 0.18 },
  { id: 5, baseX: 34, baseY: 66, topColor: "#ffba92", bottomColor: "#fff5ee", bounceDelay: 0.28 },
  { id: 6, baseX: 74, baseY: 62, topColor: "#ffa8dd", bottomColor: "#fff2fa", bounceDelay: 0.05 },
  { id: 7, baseX: 114, baseY: 64, topColor: "#ffe57f", bottomColor: "#fffceb", bounceDelay: 0.2 },
  { id: 8, baseX: 150, baseY: 68, topColor: "#98c8ff", bottomColor: "#f2f8ff", bounceDelay: 0.14 },
  { id: 9, baseX: 54, baseY: 36, topColor: "#ff8fb1", bottomColor: "#fff2f6", bounceDelay: 0.26 },
  { id: 10, baseX: 96, baseY: 32, topColor: "#a2e8d4", bottomColor: "#f2fffb", bounceDelay: 0.1 },
  { id: 11, baseX: 136, baseY: 38, topColor: "#ffc48a", bottomColor: "#fff6ed", bounceDelay: 0.22 },
];

const CONFETTI_PIECES = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2;
  const dist = 78 + (i % 4) * 28;
  const colors = ["#ff88b2", "#ffd166", "#7bd3ff", "#b89aff", "#7de5b3", "#ffa87a"];
  return {
    id: i,
    tx: `${Math.round(Math.cos(angle) * dist)}px`,
    ty: `${Math.round(Math.sin(angle) * dist - 14)}px`,
    rot: `${(i * 47) % 360}deg`,
    color: colors[i % colors.length],
  };
});

export function FoodGachaModal({
  places,
  onClose,
  onCheckin,
  onAddNew,
}: FoodGachaModalProps) {
  const [pool, setPool] = useState<GachaPool>("wishlist");
  const [cuisineFilter, setCuisineFilter] = useState<string>("全部");
  const [phase, setPhase] = useState<GachaPhase>("idle");
  const [picked, setPicked] = useState<FoodPlace | null>(null);
  const [pickedColor, setPickedColor] = useState<[string, string]>(["#ff9ec0", "#fff4f8"]);
  const [message, setMessage] = useState("投入幸运金币，转动旋钮揭晓今天吃哪一家~");

  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  const candidates = useMemo(() => {
    const nonAvoid = places.filter((p) => p.tier !== "avoid");
    let base = nonAvoid;
    if (pool === "wishlist") {
      base = nonAvoid.filter((p) => p.status === "wishlist");
    } else if (pool === "top") {
      base = nonAvoid.filter((p) => p.tier === "top");
    }
    if (cuisineFilter !== "全部") {
      base = base.filter((p) => p.cuisine === cuisineFilter);
    }
    return base;
  }, [places, pool, cuisineFilter]);

  const availableCuisines = useMemo(() => {
    const set = new Set<string>(FOOD_CUISINES);
    places.forEach((p) => {
      if (p.cuisine) set.add(p.cuisine);
    });
    return ["全部", ...Array.from(set)];
  }, [places]);

  const isBusy = phase === "coin" || phase === "tumble" || phase === "drop";

  const spin = () => {
    if (isBusy) return;
    if (!candidates.length) {
      setPicked(null);
      setPhase("idle");
      setMessage("当前抽签池里还没有符合条件的店铺哦，换个池子或先去添一家店吧~");
      return;
    }

    clearTimers();
    const winner = candidates[Math.floor(Math.random() * candidates.length)];
    const winnerBall = GACHA_BALLS[Math.floor(Math.random() * GACHA_BALLS.length)];
    setPicked(winner);
    setPickedColor([winnerBall.topColor, winnerBall.bottomColor]);

    // 阶段 1（0 ~ 700ms）：投币 & 旋转把手
    setPhase("coin");
    setMessage("🪙 投入幸运爱心币，咔哒咔哒拧动旋钮…");

    // 阶段 2（700 ~ 2250ms）：12 颗扭蛋球高速翻滚弹跳
    timersRef.current.push(
      window.setTimeout(() => {
        setPhase("tumble");
        setMessage("✨ 扭蛋舱沸腾翻滚中！正在挑选最香的一颗…");
      }, 700),
    );

    // 阶段 3（2250 ~ 3100ms）：专属大号扭蛋滚落出货口并放大发光
    timersRef.current.push(
      window.setTimeout(() => {
        setPhase("drop");
        setMessage("🎁 咕噜噜——一颗马卡龙扭蛋滚出来啦！");
      }, 2250),
    );

    // 阶段 4（3100ms+）：啪！开壳撒彩带，揭晓命运餐厅
    timersRef.current.push(
      window.setTimeout(() => {
        setPhase("reveal");
        setMessage("🎉 叮咚！今天就是它啦，快拉着小冉出发吧！");
      }, 3150),
    );
  };

  const combined = picked ? getCombinedRating(picked) : null;

  return (
    <div className="sg-pavilion-backdrop" style={{ zIndex: 58 }} onClick={onClose}>
      <div className="sg-gacha-modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 22 }}>🎰 美食扭蛋机</h2>
            <p style={{ margin: "4px 0 0", fontSize: 13, opacity: 0.8 }}>{message}</p>
          </div>
          <button type="button" className="sg-mini-btn" onClick={onClose}>
            ✕ 关闭
          </button>
        </div>

        {/* 抽签池选择 */}
        <div className="sg-chip-row">
          <button
            type="button"
            className={`sg-chip${pool === "wishlist" ? " is-active" : ""}`}
            disabled={isBusy}
            onClick={() => setPool("wishlist")}
          >
            🌸 从想吃清单抽
          </button>
          <button
            type="button"
            className={`sg-chip${pool === "top" ? " is-active" : ""}`}
            disabled={isBusy}
            onClick={() => setPool("top")}
          >
            👑 从好吃榜抽
          </button>
          <button
            type="button"
            className={`sg-chip${pool === "all" ? " is-active" : ""}`}
            disabled={isBusy}
            onClick={() => setPool("all")}
          >
            ✨ 全部随机（排除避雷）
          </button>
        </div>

        {/* 菜系筛选 */}
        <div className="sg-chip-row">
          {availableCuisines.slice(0, 9).map((c) => (
            <button
              key={c}
              type="button"
              className={`sg-chip${cuisineFilter === c ? " is-active" : ""}`}
              style={{ padding: "4px 11px", fontSize: 12 }}
              disabled={isBusy}
              onClick={() => setCuisineFilter(c)}
            >
              {c}
            </button>
          ))}
        </div>

        {/* 3.5 秒四阶段电影级扭蛋机舞台 */}
        <div className={`sg-gacha-stage phase-${phase}`}>
          {/* 投币动画：金色爱心币 */}
          {phase === "coin" ? <div className="sg-gacha-coin" aria-hidden="true">♥</div> : null}

          <div className={`sg-gacha-machine phase-${phase}`}>
            {/* 顶部金色皇冠小灯盖 */}
            <div className="sg-gacha-cap" aria-hidden="true">
              <span className="sg-gacha-led" />
              <span className="sg-gacha-led" />
              <span className="sg-gacha-led" />
              <span className="sg-gacha-led" />
              <span className="sg-gacha-led" />
            </div>

            {/* 透明玻璃扭蛋球舱（12 颗双色马卡龙扭蛋真实弹跳翻滚） */}
            <div className="sg-gacha-dome">
              {GACHA_BALLS.map((ball) => (
                <div
                  key={ball.id}
                  className="sg-gacha-ball"
                  style={{
                    left: ball.baseX,
                    top: ball.baseY,
                    background: `linear-gradient(180deg, ${ball.topColor} 0%, ${ball.topColor} 49%, rgba(255,255,255,0.95) 50%, ${ball.bottomColor} 52%, ${ball.bottomColor} 100%)`,
                    animationDelay: `${ball.bounceDelay}s`,
                  }}
                />
              ))}
              <div className="sg-gacha-glass-glare" aria-hidden="true" />
            </div>

            {/* 粉色复古机身 + 旋钮 + 出货门 */}
            <div className="sg-gacha-base">
              <div className="sg-gacha-controls">
                <div className="sg-gacha-coin-slot" title="投币口" />
                <button
                  type="button"
                  className="sg-gacha-knob"
                  disabled={isBusy}
                  onClick={spin}
                >
                  <span>{isBusy ? "转动中" : "拧一拧"}</span>
                </button>
                <div className="sg-gacha-chute" aria-hidden="true">
                  <span className="sg-gacha-chute-flap" />
                </div>
              </div>
              <small style={{ color: "#fff8f0", fontWeight: 700, fontSize: 12 }}>
                当前候选：{candidates.length} 家餐厅
              </small>
            </div>
          </div>

          {/* 阶段 3 & 4：滚落放大开壳的大号扭蛋 + 漫天彩带绽放 */}
          {(phase === "drop" || phase === "reveal") ? (
            <div className={`sg-capsule-hero phase-${phase}`} aria-hidden="true">
              <div
                className="sg-capsule-half top"
                style={{ background: pickedColor[0] }}
              />
              <div
                className="sg-capsule-half bottom"
                style={{ background: pickedColor[1] }}
              />
              {phase === "reveal" ? (
                <div className="sg-confetti-burst">
                  {CONFETTI_PIECES.map((c) => (
                    <span
                      key={c.id}
                      className="sg-confetti-dot"
                      style={{
                        background: c.color,
                        ["--tx" as string]: c.tx,
                        ["--ty" as string]: c.ty,
                        ["--rot" as string]: c.rot,
                      }}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* 揭晓结果卡片 */}
        {phase === "reveal" && picked ? (
          <div className="sg-gacha-result">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <strong style={{ fontSize: 18 }}>
                {getCuisineEmoji(picked.cuisine)} {picked.name}
              </strong>
              <span className="sg-tag">{picked.cuisine}</span>
            </div>
            <div className="sg-meta-line">
              {picked.city || picked.address ? (
                <span>📍 {[picked.city, picked.address].filter(Boolean).join(" · ")}</span>
              ) : null}
              {picked.avgCost !== null ? <span>💰 人均 ¥{picked.avgCost}</span> : null}
              {combined ? <span>⭐ 综合 {combined} 分</span> : null}
            </div>
            {picked.note ? <p className="sg-note-box">{picked.note}</p> : null}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
              <a
                className="sg-mini-btn accent"
                href={getAmapUrl(picked)}
                target="_blank"
                rel="noreferrer"
              >
                🧭 高德出发
              </a>
              {picked.status === "wishlist" ? (
                <button
                  type="button"
                  className="sg-mini-btn"
                  onClick={() => {
                    onClose();
                    onCheckin(picked);
                  }}
                >
                  🎉 去拔草打卡
                </button>
              ) : null}
              <button type="button" className="sg-mini-btn" onClick={spin}>
                🔄 再拧一颗
              </button>
            </div>
          </div>
        ) : !candidates.length ? (
          <div style={{ textAlign: "center" }}>
            <button type="button" className="sg-cta-btn" onClick={onAddNew}>
              + 添一家想吃的店
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
