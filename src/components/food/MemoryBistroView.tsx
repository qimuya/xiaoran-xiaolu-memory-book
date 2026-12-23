import { useEffect, useMemo, useState } from "react";
import type { FoodPlace } from "../../types";
import { getCombinedRating } from "../../hooks/useFoodPlaces";
import { getAmapUrl, getCuisineEmoji, renderStarsText } from "./foodConstants";

interface MemoryBistroViewProps {
  places: FoodPlace[];
  onAdd: () => void;
  onEdit: (place: FoodPlace) => void;
  onVisitAgain: (place: FoodPlace) => Promise<void>;
}

const BOOKMARK_COLORS = [
  "#ffb3c6",
  "#ffd68a",
  "#a8e6cf",
  "#b5d8ff",
  "#d8b8ff",
  "#ffc19e",
  "#f9c6e0",
];

export function MemoryBistroView({
  places,
  onAdd,
  onEdit,
  onVisitAgain,
}: MemoryBistroViewProps) {
  const [cuisine, setCuisine] = useState("全部");
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<"book" | "wall">("book");
  const [pageIdx, setPageIdx] = useState(0);
  const [flipDir, setFlipDir] = useState<"none" | "next" | "prev">("none");
  const [stampSlam, setStampSlam] = useState(false);
  const [bumping, setBumping] = useState(false);

  const visited = useMemo(() => places.filter((p) => p.status === "visited"), [places]);

  const cuisines = useMemo(() => {
    const set = new Set<string>();
    visited.forEach((p) => {
      if (p.cuisine) set.add(p.cuisine);
    });
    return ["全部", ...Array.from(set)];
  }, [visited]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visited.filter((p) => {
      if (cuisine !== "全部" && p.cuisine !== cuisine) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.cuisine.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q) ||
        p.note.toLowerCase().includes(q)
      );
    });
  }, [visited, cuisine, query]);

  useEffect(() => {
    if (pageIdx >= filtered.length) {
      setPageIdx(Math.max(0, filtered.length - 1));
    }
  }, [filtered.length, pageIdx]);

  const current = filtered[pageIdx] ?? null;

  const flipTo = (nextIdx: number, dir: "next" | "prev") => {
    if (!filtered.length) return;
    const wrapped = (nextIdx + filtered.length) % filtered.length;
    setFlipDir(dir);
    setPageIdx(wrapped);
    window.setTimeout(() => setFlipDir("none"), 480);
  };

  const handleStampAgain = async (place: FoodPlace) => {
    if (bumping) return;
    setBumping(true);
    try {
      await onVisitAgain(place);
      setStampSlam(false);
      window.requestAnimationFrame(() => setStampSlam(true));
      window.setTimeout(() => setStampSlam(false), 600);
    } finally {
      setBumping(false);
    }
  };

  if (!visited.length) {
    return (
      <div className="sg-empty-state" style={{ margin: "auto" }}>
        <div style={{ fontSize: 52 }}>📖</div>
        <strong style={{ fontSize: 20 }}>这本美食手账本正等着贴上第一张拍立得~</strong>
        <p style={{ margin: 0, opacity: 0.8 }}>记下小芦和小冉一起吃过的第一家宝藏小馆吧！</p>
        <button type="button" className="sg-cta-btn" onClick={onAdd}>
          + 贴第一张拍立得
        </button>
      </div>
    );
  }

  return (
    <div className="bistro-stage">
      {/* 顶部轻盈手账切换与搜索栏 */}
      <div className="bistro-bar">
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className={`sg-chip${viewMode === "book" ? " is-active" : ""}`}
            onClick={() => setViewMode("book")}
          >
            📖 翻页手账本
          </button>
          <button
            type="button"
            className={`sg-chip${viewMode === "wall" ? " is-active" : ""}`}
            onClick={() => setViewMode("wall")}
          >
            📸 拍立得相片墙（{filtered.length}）
          </button>
        </div>

        <input
          className="bistro-search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPageIdx(0);
          }}
          placeholder="🔍 搜店名、城市、类型或回忆…"
        />
      </div>

      {!filtered.length ? (
        <div className="sg-empty-state" style={{ margin: "auto" }}>
          <div style={{ fontSize: 42 }}>🔍</div>
          <strong>没有翻到符合条件的美食手账页</strong>
          <button
            type="button"
            className="sg-mini-btn accent"
            onClick={() => {
              setCuisine("全部");
              setQuery("");
            }}
          >
            查看全部手账
          </button>
        </div>
      ) : viewMode === "wall" ? (
        /* 桌面散落拍立得相片墙模式 */
        <div className="bistro-wall">
          {filtered.map((place, idx) => {
            const tilts = [-2.4, 1.8, -1.2, 2.2, -1.8, 1.4];
            const combined = getCombinedRating(place);
            return (
              <article
                key={place.id}
                className="bistro-wall-card"
                style={{ ["--tilt" as string]: `${tilts[idx % tilts.length]}deg` }}
                onClick={() => {
                  setPageIdx(idx);
                  setViewMode("book");
                }}
              >
                <div className="bistro-tape" />
                <div className="bistro-polaroid-photo" style={{ height: 175 }}>
                  {place.coverImage ? (
                    <img src={place.coverImage} alt={place.name} loading="lazy" />
                  ) : (
                    <>
                      <span style={{ fontSize: 42 }}>{getCuisineEmoji(place.cuisine)}</span>
                      <small style={{ color: "#9c6c68" }}>{place.cuisine}</small>
                    </>
                  )}
                </div>
                <div style={{ marginTop: 10, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                  <strong style={{ fontSize: 15, color: "#4b302a" }}>{place.name}</strong>
                  <span style={{ fontSize: 12, color: "#c95f4a", fontWeight: 700 }}>
                    {combined ? `⭐ ${combined}` : place.cuisine}
                  </span>
                </div>
                <div style={{ marginTop: 4, fontSize: 12, color: "#7f5a52", display: "flex", justifyContent: "space-between" }}>
                  <span>{place.city || place.cuisine}</span>
                  <span>去过 {Math.max(1, place.visitCount || 1)} 次</span>
                </div>
              </article>
            );
          })}
        </div>
      ) : current ? (
        /* 实体 3D 翻页布面美食手账本 */
        <>
          <div className="bistro-book-wrap">
            <div
              className={`bistro-book${
                flipDir === "next" ? " flip-next" : flipDir === "prev" ? " flip-prev" : ""
              }`}
            >
              {/* 左页：胶带拍立得美食照 + 实体盖章印记 */}
              <div className="bistro-page left">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, opacity: 0.7 }}>
                  <span>SWEET GARDEN · MEMORY NO.{String(pageIdx + 1).padStart(2, "0")}</span>
                  <span>
                    {current.tier === "top"
                      ? "👑 封神好吃榜"
                      : current.tier === "avoid"
                        ? "⚡ 避雷警告"
                        : `🍽️ ${current.cuisine}`}
                  </span>
                </div>

                <div className="bistro-polaroid">
                  <div className="bistro-tape" />
                  <div className="bistro-polaroid-photo">
                    {current.coverImage ? (
                      <img src={current.coverImage} alt={current.name} />
                    ) : (
                      <>
                        <span style={{ fontSize: 64 }}>{getCuisineEmoji(current.cuisine)}</span>
                        <small style={{ color: "#9c6c68", fontSize: 13 }}>
                          {current.cuisine} · 还没贴实拍美照
                        </small>
                      </>
                    )}
                  </div>
                  <div className="bistro-polaroid-caption">
                    <span>{current.visitDate || "美好的一天"}</span>
                    <span>{current.city || "我们的味道"}</span>
                  </div>

                  {/* 实体红色圆印章 */}
                  <div className={`bistro-stamp${stampSlam ? " is-slamming" : ""}`}>
                    <small>又来炫啦</small>
                    <strong>×{Math.max(1, current.visitCount || 1)}</strong>
                  </div>
                </div>

                <div style={{ marginTop: "auto", display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="sg-cta-btn"
                    disabled={bumping}
                    onClick={() => void handleStampAgain(current)}
                  >
                    {bumping ? "盖章中…" : "🔴 盖章：又去吃了一次 +1"}
                  </button>
                  <button
                    type="button"
                    className="sg-mini-btn"
                    style={{ background: "rgba(255,255,255,0.85)", color: "#5c3932" }}
                    onClick={() => onEdit(current)}
                  >
                    ✏️ 编辑这页手账
                  </button>
                </div>
              </div>

              {/* 右页：手账横线纸 · 店名、双人打分、车票地点、手写感回忆 */}
              <div className="bistro-page right">
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                  <div>
                    <small style={{ color: "#b6685e", fontWeight: 700, letterSpacing: "0.08em" }}>
                      {getCuisineEmoji(current.cuisine)} {current.cuisine}
                    </small>
                    <h3 style={{ margin: "4px 0 0", fontSize: 25, color: "#4a2c26" }}>
                      {current.name}
                    </h3>
                  </div>
                  {current.avgCost !== null ? (
                    <span className="sg-cost-pill" style={{ fontSize: 13, padding: "5px 12px" }}>
                      人均 ¥{current.avgCost}
                    </span>
                  ) : null}
                </div>

                <div className="bistro-ticket" style={{ marginTop: 14 }}>
                  <span>
                    📍 {[current.city, current.address].filter(Boolean).join(" · ") || "未填写详细地址"}
                  </span>
                  <a
                    className="sg-mini-btn accent"
                    href={getAmapUrl(current)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    🧭 出发
                  </a>
                </div>

                <div className="bistro-duo-score" style={{ marginTop: 12 }}>
                  <div className="bistro-score-card">
                    <small style={{ color: "#80554b", fontWeight: 700 }}>👦 小芦打分</small>
                    <span className="bistro-score-stars">{renderStarsText(current.luRating)}</span>
                  </div>
                  <div className="bistro-score-card">
                    <small style={{ color: "#80554b", fontWeight: 700 }}>👧 小冉打分</small>
                    <span className="bistro-score-stars">{renderStarsText(current.ranRating)}</span>
                  </div>
                </div>

                {current.tier === "avoid" && current.avoidReason ? (
                  <div
                    style={{
                      marginTop: 10,
                      padding: "8px 12px",
                      borderRadius: 10,
                      background: "rgba(128, 92, 178, 0.14)",
                      borderLeft: "3px solid #7f5cb2",
                      color: "#4a306b",
                      fontSize: 13,
                      fontWeight: 600,
                    }}
                  >
                    ⚡ 避雷备忘：{current.avoidReason}
                  </div>
                ) : null}

                <div className="bistro-handwriting">
                  {current.note || "“这顿饭光顾着开心炫饭啦，点左下角编辑可以补写我们的美食小故事~”"}
                </div>

                <div
                  style={{
                    marginTop: 10,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: 12.5,
                    color: "#8a6054",
                  }}
                >
                  <span>
                    综合评分：{getCombinedRating(current) ? `⭐ ${getCombinedRating(current)} / 5` : "待打分"}
                  </span>
                  <span>
                    第 {pageIdx + 1} / {filtered.length} 页
                  </span>
                </div>
              </div>
            </div>

            {/* 书本右侧彩色索引书签（按菜系一键翻页！） */}
            <div className="bistro-bookmarks" role="tablist" aria-label="菜系书签索引">
              {cuisines.slice(0, 7).map((tag, idx) => (
                <button
                  key={tag}
                  type="button"
                  className={`bistro-bookmark${cuisine === tag ? " is-active" : ""}`}
                  style={{ ["--bm-bg" as string]: BOOKMARK_COLORS[idx % BOOKMARK_COLORS.length] }}
                  onClick={() => {
                    setCuisine(tag);
                    setPageIdx(0);
                    setFlipDir("next");
                    window.setTimeout(() => setFlipDir("none"), 460);
                  }}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {/* 底部翻页控制 */}
          {filtered.length > 1 ? (
            <div className="story-nav-row">
              <button
                type="button"
                className="sg-pill-btn"
                onClick={() => flipTo(pageIdx - 1, "prev")}
              >
                ‹ 翻上一页
              </button>
              <span style={{ fontSize: 13, opacity: 0.85, fontWeight: 700 }}>
                {pageIdx + 1} / {filtered.length}
              </span>
              <button
                type="button"
                className="sg-pill-btn"
                onClick={() => flipTo(pageIdx + 1, "next")}
              >
                翻下一页 ›
              </button>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
