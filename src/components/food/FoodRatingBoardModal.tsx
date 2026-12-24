import { useMemo, useState } from "react";
import type { FoodPlace } from "../../types";
import { getCombinedRating } from "../../hooks/useFoodPlaces";
import { getCuisineEmoji } from "./foodConstants";

export type FoodRatingPatch = {
  luRating?: number | null;
  ranRating?: number | null;
};

export function getRatingPendingInfo(place: FoodPlace): {
  luMissing: boolean;
  ranMissing: boolean;
  anyMissing: boolean;
  label: string;
} {
  if (place.status !== "visited") {
    return { luMissing: false, ranMissing: false, anyMissing: false, label: "" };
  }
  const luMissing = place.luRating === null;
  const ranMissing = place.ranRating === null;
  if (luMissing && ranMissing) {
    return { luMissing, ranMissing, anyMissing: true, label: "两人都待打分" };
  }
  if (luMissing) {
    return { luMissing, ranMissing, anyMissing: true, label: "等小芦打分" };
  }
  if (ranMissing) {
    return { luMissing, ranMissing, anyMissing: true, label: "等小冉打分" };
  }
  return { luMissing: false, ranMissing: false, anyMissing: false, label: "双人已评完" };
}

interface InlineStarRaterProps {
  who: "lu" | "ran";
  value: number | null;
  busy?: boolean;
  compact?: boolean;
  darkSurface?: boolean;
  onRate: (next: number | null) => Promise<void> | void;
}

/** 可外置直接点击的 1~5 星互动打分器（未打分时自动亮出醒目「待打分」提示） */
export function InlineStarRater({
  who,
  value,
  busy = false,
  compact = false,
  darkSurface = false,
  onRate,
}: InlineStarRaterProps) {
  const [hoverVal, setHoverVal] = useState<number | null>(null);
  const displayVal = hoverVal ?? value ?? 0;
  const isMissing = value === null;
  const label = who === "lu" ? "👦 小芦" : "👧 小冉";

  return (
    <div
      className={`sg-rater-card${isMissing ? " is-missing" : " is-rated"}${compact ? " is-compact" : ""}${darkSurface ? " is-dark" : ""}`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="sg-rater-head">
        <span className="sg-rater-who">{label}</span>
        {isMissing ? (
          <span className="sg-pending-pill">
            <i className="sg-pending-dot" aria-hidden="true" />
            待打分
          </span>
        ) : (
          <span className="sg-rated-score">{value} / 5 分</span>
        )}
      </div>

      <div
        className="sg-rater-stars"
        role="group"
        aria-label={`${label}评分`}
        onMouseLeave={() => setHoverVal(null)}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            disabled={busy}
            className={`sg-rater-star${n <= displayVal ? " is-lit" : ""}${hoverVal !== null && n <= hoverVal ? " is-hover" : ""}`}
            title={value === n ? "再次点击可清空评分" : `给 ${n} 颗星`}
            aria-label={`${label}打 ${n} 分`}
            onMouseEnter={() => setHoverVal(n)}
            onFocus={() => setHoverVal(n)}
            onBlur={() => setHoverVal(null)}
            onClick={(e) => {
              e.stopPropagation();
              if (busy) return;
              void onRate(value === n ? null : n);
            }}
          >
            ★
          </button>
        ))}
      </div>
    </div>
  );
}

interface FoodRatingBoardModalProps {
  places: FoodPlace[];
  onRate: (place: FoodPlace, patch: FoodRatingPatch) => Promise<void>;
  onEdit: (place: FoodPlace) => void;
  onAddVisited: () => void;
  onClose: () => void;
}

type BoardFilter = "pending" | "lu" | "ran" | "all";

export function FoodRatingBoardModal({
  places,
  onRate,
  onEdit,
  onAddVisited,
  onClose,
}: FoodRatingBoardModalProps) {
  const visited = useMemo(() => places.filter((p) => p.status === "visited"), [places]);

  const stats = useMemo(() => {
    const luPending = visited.filter((p) => p.luRating === null).length;
    const ranPending = visited.filter((p) => p.ranRating === null).length;
    const anyPending = visited.filter((p) => p.luRating === null || p.ranRating === null).length;
    const done = visited.length - anyPending;
    return { luPending, ranPending, anyPending, done };
  }, [visited]);

  const [filter, setFilter] = useState<BoardFilter>(() =>
    stats.anyPending > 0 ? "pending" : "all",
  );
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const displayList = useMemo(() => {
    const base = visited.filter((p) => {
      if (filter === "pending") return p.luRating === null || p.ranRating === null;
      if (filter === "lu") return p.luRating === null;
      if (filter === "ran") return p.ranRating === null;
      return true;
    });

    // 永远把待打分数量多的排在前面，方便优先补评
    return [...base].sort((a, b) => {
      const missA = (a.luRating === null ? 1 : 0) + (a.ranRating === null ? 1 : 0);
      const missB = (b.luRating === null ? 1 : 0) + (b.ranRating === null ? 1 : 0);
      if (missB !== missA) return missB - missA;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [visited, filter]);

  const handleRate = async (place: FoodPlace, who: "lu" | "ran", next: number | null) => {
    const key = `${place.id}:${who}`;
    if (savingKey === key) return;
    setSavingKey(key);
    try {
      await onRate(place, who === "lu" ? { luRating: next } : { ranRating: next });
    } finally {
      setSavingKey((cur) => (cur === key ? null : cur));
    }
  };

  return (
    <div className="sg-pavilion-backdrop" style={{ zIndex: 72 }} onClick={onClose}>
      <section
        className="sg-rating-board-modal"
        onClick={(e) => e.stopPropagation()}
        aria-label="双人打分板"
      >
        <header className="sg-sheet-header">
          <div className="sg-sheet-title">
            <span className="sg-sheet-icon">⭐</span>
            <div>
              <h2>小芦 ♥ 小冉 · 双人打分板</h2>
              <p>
                {stats.anyPending > 0
                  ? `还有 ${stats.anyPending} 家店等你俩补完打分（等小芦 ${stats.luPending} 家 · 等小冉 ${stats.ranPending} 家），直接点星星即刻保存！`
                  : visited.length > 0
                    ? `太棒啦！${visited.length} 家已吃过的店两个人都评完啦，随时可点星星调整分数~`
                    : "记下一起吃过的餐厅后，就能在这里各自独立打分啦~"}
              </p>
            </div>
          </div>
          <div className="sg-sheet-header-right">
            <button type="button" className="sg-mini-btn accent" onClick={onAddVisited}>
              + 记一家新店
            </button>
            <button type="button" className="sg-pill-btn" onClick={onClose}>
              关闭
            </button>
          </div>
        </header>

        {/* 筛选与双方进度概览条 */}
        <div className="sg-rating-board-tabs">
          <button
            type="button"
            className={`sg-chip${filter === "pending" ? " is-active" : ""}`}
            onClick={() => setFilter("pending")}
          >
            ⏳ 待打分（{stats.anyPending}）
          </button>
          <button
            type="button"
            className={`sg-chip${filter === "lu" ? " is-active" : ""}`}
            onClick={() => setFilter("lu")}
          >
            👦 等小芦评（{stats.luPending}）
          </button>
          <button
            type="button"
            className={`sg-chip${filter === "ran" ? " is-active" : ""}`}
            onClick={() => setFilter("ran")}
          >
            👧 等小冉评（{stats.ranPending}）
          </button>
          <button
            type="button"
            className={`sg-chip${filter === "all" ? " is-active" : ""}`}
            onClick={() => setFilter("all")}
          >
            📋 全部已打卡（{visited.length}）
          </button>
        </div>

        <div className="sg-rating-board-body">
          {!visited.length ? (
            <div className="sg-empty-state">
              <div style={{ fontSize: 48 }}>🍽️</div>
              <strong>还没有已打卡的餐厅</strong>
              <p style={{ margin: 0 }}>先记下一起吃过的第一家店，再来这里各自打分吧~</p>
              <button type="button" className="sg-cta-btn" onClick={onAddVisited}>
                + 记一家一起吃过的店
              </button>
            </div>
          ) : !displayList.length ? (
            <div className="sg-empty-state">
              <div style={{ fontSize: 48 }}>🎉</div>
              <strong>当前分类里没有待打分的店啦！</strong>
              <p style={{ margin: 0 }}>
                {filter === "lu"
                  ? "小芦把所有吃过的店都打完分啦~"
                  : filter === "ran"
                    ? "小冉把所有吃过的店都打完分啦~"
                    : "你们俩把全部吃过的店都双人评完啦！"}
              </p>
              <button type="button" className="sg-mini-btn accent" onClick={() => setFilter("all")}>
                查看全部 {visited.length} 家评分
              </button>
            </div>
          ) : (
            <div className="sg-rating-board-list">
              {displayList.map((place) => {
                const pending = getRatingPendingInfo(place);
                const combined = getCombinedRating(place);
                return (
                  <article
                    key={place.id}
                    className={`sg-rating-row${pending.anyMissing ? " is-pending" : ""}`}
                  >
                    <div className="sg-rating-row-info">
                      <div className="sg-rating-thumb">
                        {place.coverImage ? (
                          <img src={place.coverImage} alt={place.name} loading="lazy" />
                        ) : (
                          <span>{getCuisineEmoji(place.cuisine)}</span>
                        )}
                      </div>

                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="sg-rating-title-line">
                          <strong>{place.name}</strong>
                          {pending.anyMissing ? (
                            <span className="sg-pending-pill">
                              <i className="sg-pending-dot" aria-hidden="true" />
                              {pending.label}
                            </span>
                          ) : (
                            <span className="sg-done-pill">
                              ✨ 均分 {combined} ★
                            </span>
                          )}
                        </div>
                        <div className="sg-rating-meta-line">
                          <span>{place.cuisine}</span>
                          {place.city ? <span>· {place.city}</span> : null}
                          {place.avgCost !== null ? <span>· 人均 ¥{place.avgCost}</span> : null}
                          {place.visitDate ? <span>· {place.visitDate}</span> : null}
                          <button
                            type="button"
                            className="sg-inline-link-btn"
                            onClick={() => {
                              onClose();
                              onEdit(place);
                            }}
                          >
                            编辑详情
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="sg-rating-row-pickers">
                      <InlineStarRater
                        who="lu"
                        value={place.luRating}
                        busy={savingKey === `${place.id}:lu`}
                        onRate={(next) => handleRate(place, "lu", next)}
                      />
                      <InlineStarRater
                        who="ran"
                        value={place.ranRating}
                        busy={savingKey === `${place.id}:ran`}
                        onRate={(next) => handleRate(place, "ran", next)}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
