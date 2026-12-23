import { useMemo, useState } from "react";
import type { FoodPlace } from "../../types";
import { getCombinedRating } from "../../hooks/useFoodPlaces";
import { getCuisineEmoji } from "./foodConstants";

interface AnnualReportViewProps {
  places: FoodPlace[];
  onEdit: (place: FoodPlace) => void;
}

const DONUT_COLORS = ["#ff8cb4", "#ffd166", "#7fd4ff", "#c4a1ff", "#86e3b6", "#ffad85"];

export function AnnualReportView({ places, onEdit }: AnnualReportViewProps) {
  const visitedAll = useMemo(() => places.filter((p) => p.status === "visited"), [places]);

  const years = useMemo(() => {
    const set = new Set<string>();
    visitedAll.forEach((p) => {
      const y = (p.visitDate || p.createdAt || "").slice(0, 4);
      if (/^\d{4}$/.test(y)) set.add(y);
    });
    return ["全部时光", ...Array.from(set).sort((a, b) => b.localeCompare(a))];
  }, [visitedAll]);

  const [selectedYear, setSelectedYear] = useState("全部时光");
  const [slideIdx, setSlideIdx] = useState(0);
  const [overviewMode, setOverviewMode] = useState(false);

  const scoped = useMemo(() => {
    if (selectedYear === "全部时光") return visitedAll;
    return visitedAll.filter(
      (p) => (p.visitDate || p.createdAt || "").slice(0, 4) === selectedYear,
    );
  }, [visitedAll, selectedYear]);

  const stats = useMemo(() => {
    const totalVisits = scoped.reduce((sum, p) => sum + Math.max(1, p.visitCount || 1), 0);
    const cities = Array.from(new Set(scoped.map((p) => p.city.trim()).filter(Boolean)));
    const costList = scoped
      .map((p) => p.avgCost)
      .filter((c): c is number => typeof c === "number" && Number.isFinite(c) && c > 0);
    const avgCost = costList.length
      ? Math.round(costList.reduce((a, b) => a + b, 0) / costList.length)
      : null;

    const cuisineMap = new Map<string, number>();
    scoped.forEach((p) => {
      const key = p.cuisine || "其他";
      cuisineMap.set(key, (cuisineMap.get(key) || 0) + 1);
    });
    const cuisineRank = Array.from(cuisineMap.entries()).sort((a, b) => b[1] - a[1]);
    const favCuisine = cuisineRank[0]?.[0] || "美食探索";

    const perfectTen = scoped.filter((p) => p.luRating === 5 && p.ranRating === 5);
    const mostVisited =
      [...scoped].sort((a, b) => (b.visitCount || 1) - (a.visitCount || 1))[0] ?? null;
    const topCount = scoped.filter((p) => p.tier === "top").length;
    const avoidCount = scoped.filter((p) => p.tier === "avoid").length;

    let title = "云端初遇甜味搭档";
    if (scoped.length >= 15) title = "横扫千城·满级干饭灵魂伴侣";
    else if (perfectTen.length >= 2) title = "默契满分·神仙品味觅食搭子";
    else if (favCuisine.includes("烤肉") || favCuisine.includes("火锅"))
      title = "热辣滚烫·深夜碳水快乐合伙人";
    else if (favCuisine.includes("漂亮饭")) title = "仪式感拉满·浪漫氛围鉴赏家";

    return {
      totalPlaces: scoped.length,
      totalVisits,
      cities,
      avgCost,
      cuisineRank,
      favCuisine,
      perfectTen,
      mostVisited,
      topCount,
      avoidCount,
      title,
    };
  }, [scoped]);

  // SVG 环形星盘分段数据
  const donutSegments = useMemo(() => {
    if (!stats.totalPlaces) return [];
    const radius = 78;
    const circumference = 2 * Math.PI * radius;
    let acc = 0;
    return stats.cuisineRank.slice(0, 6).map(([name, count], idx) => {
      const frac = count / stats.totalPlaces;
      const len = frac * circumference;
      const seg = {
        name,
        count,
        pct: Math.round(frac * 100),
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
        dashArray: `${len} ${circumference - len}`,
        dashOffset: -acc,
      };
      acc += len;
      return seg;
    });
  }, [stats]);

  if (!scoped.length) {
    return (
      <div className="sg-empty-state" style={{ margin: "auto" }}>
        <div style={{ fontSize: 52 }}>📖</div>
        <strong style={{ fontSize: 20 }}>这份年度食光故事书正等待翻开第一页</strong>
        <p style={{ margin: 0, opacity: 0.8 }}>
          去「记忆小馆」记录几家一起吃过的餐厅，这里会自动生成你们的专属年度美食剧场~
        </p>
      </div>
    );
  }

  return (
    <div className="story-theater">
      {/* 顶部年份选择 & 剧场/一图总览切换 */}
      <div
        style={{
          width: "min(960px, 94%)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div className="sg-chip-row">
          {years.map((y) => (
            <button
              key={y}
              type="button"
              className={`sg-chip${selectedYear === y ? " is-active" : ""}`}
              onClick={() => {
                setSelectedYear(y);
                setSlideIdx(0);
              }}
            >
              ✨ {y}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="sg-chip"
          onClick={() => setOverviewMode((v) => !v)}
        >
          {overviewMode ? "🎬 回到 4 幕翻页剧场" : "📋 一图总览"}
        </button>
      </div>

      {overviewMode ? (
        /* 一图总览模式（方便截图留念） */
        <div className="story-slide-card" style={{ minHeight: "auto", gap: 18 }}>
          <div style={{ textAlign: "center" }}>
            <small style={{ letterSpacing: "0.2em", color: "#ffd88a" }}>
              SWEET GARDEN · {selectedYear} 食光全览
            </small>
            <h3 style={{ margin: "8px 0 0", fontSize: 26, color: "#fff5e8" }}>
              🏆 {stats.title}
            </h3>
          </div>
          <div className="sg-kpi-grid">
            <div className="sg-kpi-card">
              <small>一起打卡</small>
              <strong>{stats.totalPlaces} 家</strong>
              <small>累计干饭 {stats.totalVisits} 顿</small>
            </div>
            <div className="sg-kpi-card">
              <small>足迹城市</small>
              <strong>{stats.cities.length} 座</strong>
              <small>{stats.cities.slice(0, 4).join(" · ") || "持续解锁中"}</small>
            </div>
            <div className="sg-kpi-card">
              <small>双 5★ 神店</small>
              <strong>{stats.perfectTen.length} 家</strong>
              <small>头号最爱：{stats.favCuisine}</small>
            </div>
            <div className="sg-kpi-card">
              <small>平均人均</small>
              <strong>{stats.avgCost !== null ? `¥${stats.avgCost}` : "—"}</strong>
              <small>👑{stats.topCount}封神 · ⚡{stats.avoidCount}避雷</small>
            </div>
          </div>
        </div>
      ) : (
        /* 4 幕网易云年度报告式浪漫翻页故事剧场 */
        <>
          <div key={slideIdx} className="story-slide-card">
            {slideIdx === 0 ? (
              /* 第 1 幕：味蕾启幕 */
              <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
                <small style={{ letterSpacing: "0.22em", color: "#ffd88a", fontWeight: 700 }}>
                  CHAPTER 01 · 味蕾漫游启幕
                </small>
                <h3 style={{ margin: 0, fontSize: 30, color: "#fff6e8" }}>
                  在「{selectedYear}」里，小芦与小冉一起
                </h3>
                <div style={{ display: "flex", gap: 42, flexWrap: "wrap", justifyContent: "center", margin: "12px 0" }}>
                  <div>
                    <div className="story-big-num">{stats.totalPlaces}</div>
                    <div style={{ fontSize: 15, opacity: 0.85, marginTop: 4 }}>打卡了家宝藏餐厅</div>
                  </div>
                  <div>
                    <div className="story-big-num">{stats.totalVisits}</div>
                    <div style={{ fontSize: 15, opacity: 0.85, marginTop: 4 }}>顿热气腾腾的相伴</div>
                  </div>
                  <div>
                    <div className="story-big-num">{stats.cities.length}</div>
                    <div style={{ fontSize: 15, opacity: 0.85, marginTop: 4 }}>座被美味点亮的城市</div>
                  </div>
                </div>
                <p style={{ margin: 0, fontSize: 15, opacity: 0.82, maxWidth: 560, lineHeight: 1.7 }}>
                  {stats.cities.length > 0
                    ? `从 ${stats.cities.join("、")} 的街角巷尾，每一顿饭都在替我们悄悄记住相爱的日子。`
                    : "烟火气里藏着最温柔的浪漫，我们还要一起吃遍好多好多顿饭。"}
                </p>
              </div>
            ) : slideIdx === 1 ? (
              /* 第 2 幕：风味偏爱星盘（SVG 精致环图） */
              <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 280px) 1fr", gap: 32, alignItems: "center" }}>
                <div style={{ position: "relative", display: "grid", placeItems: "center" }}>
                  <svg viewBox="0 0 200 200" width="220" height="220" style={{ transform: "rotate(-90deg)" }}>
                    <circle cx="100" cy="100" r="78" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="22" />
                    {donutSegments.map((seg) => (
                      <circle
                        key={seg.name}
                        cx="100"
                        cy="100"
                        r="78"
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="22"
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                        strokeLinecap="round"
                      />
                    ))}
                  </svg>
                  <div style={{ position: "absolute", textAlign: "center" }}>
                    <div style={{ fontSize: 32 }}>{getCuisineEmoji(stats.favCuisine)}</div>
                    <strong style={{ fontSize: 15, color: "#ffe5a3" }}>{stats.favCuisine}</strong>
                    <div style={{ fontSize: 11, opacity: 0.72 }}>年度头号挚爱</div>
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <small style={{ letterSpacing: "0.2em", color: "#ffd88a", fontWeight: 700 }}>
                    CHAPTER 02 · 你们的风味星盘
                  </small>
                  <h3 style={{ margin: 0, fontSize: 24, color: "#fff6e8" }}>
                    最让小芦和小冉上头的味道是「{stats.favCuisine}」
                  </h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 6 }}>
                    {donutSegments.map((seg) => (
                      <div key={seg.name} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}>
                          <span>
                            {getCuisineEmoji(seg.name)} {seg.name}
                          </span>
                          <span style={{ color: seg.color, fontWeight: 700 }}>
                            {seg.count} 家 · {seg.pct}%
                          </span>
                        </div>
                        <div className="sg-bar-track">
                          <div className="sg-bar-fill" style={{ width: `${seg.pct}%`, background: seg.color }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : slideIdx === 2 ? (
              /* 第 3 幕：年度真爱食堂 & 双 5★ 默契时刻 */
              <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                <small style={{ letterSpacing: "0.2em", color: "#ffd88a", fontWeight: 700 }}>
                  CHAPTER 03 · 默契满分的高光时刻
                </small>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 22 }}>
                  {stats.mostVisited ? (
                    <div
                      style={{
                        padding: "22px 24px",
                        borderRadius: 20,
                        background: "rgba(255, 224, 152, 0.14)",
                        border: "1px solid rgba(255, 224, 152, 0.42)",
                        cursor: "pointer",
                      }}
                      onClick={() => onEdit(stats.mostVisited!)}
                    >
                      <small style={{ color: "#ffd88a", fontWeight: 700 }}>🔁 年度最高回购 · 真爱食堂</small>
                      <h3 style={{ margin: "10px 0 6px", fontSize: 24, color: "#fff6e8" }}>
                        {getCuisineEmoji(stats.mostVisited.cuisine)} {stats.mostVisited.name}
                      </h3>
                      <p style={{ margin: 0, fontSize: 14, opacity: 0.88 }}>
                        已经携手去了 <b>{Math.max(1, stats.mostVisited.visitCount || 1)}</b> 次！
                        {getCombinedRating(stats.mostVisited)
                          ? ` 综合评分 ⭐ ${getCombinedRating(stats.mostVisited)} 分。`
                          : ""}
                      </p>
                      {stats.mostVisited.note ? (
                        <p style={{ margin: "10px 0 0", fontSize: 13.5, opacity: 0.78, fontStyle: "italic" }}>
                          “{stats.mostVisited.note}”
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  <div
                    style={{
                      padding: "22px 24px",
                      borderRadius: 20,
                      background: "rgba(255, 168, 206, 0.14)",
                      border: "1px solid rgba(255, 182, 214, 0.4)",
                    }}
                  >
                    <small style={{ color: "#ffb8d2", fontWeight: 700 }}>
                      💖 小芦 & 小冉双 5★ 默契神店（{stats.perfectTen.length} 家）
                    </small>
                    {stats.perfectTen.length > 0 ? (
                      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
                        {stats.perfectTen.slice(0, 4).map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            className="sg-mini-btn"
                            style={{ justifyContent: "space-between", padding: "9px 14px", fontSize: 13.5 }}
                            onClick={() => onEdit(p)}
                          >
                            <span>
                              👑 {getCuisineEmoji(p.cuisine)} {p.name}
                            </span>
                            <span style={{ color: "#ffd472" }}>★★★★★</span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p style={{ margin: "12px 0 0", fontSize: 14, opacity: 0.8 }}>
                        给两人都觉得超好吃的餐厅一起点亮 5 颗星，就会登上我们的默契神店榜哦~
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              /* 第 4 幕：火漆印章年度吃货荣誉证书 */
              <div className="story-certificate">
                <small style={{ letterSpacing: "0.24em", color: "#a86b3e", fontWeight: 800 }}>
                  SWEET GARDEN · 专属美食荣誉证书
                </small>
                <h3 style={{ margin: "6px 0 2px", fontSize: 28, color: "#4c2c24" }}>
                  🏆 {stats.title}
                </h3>
                <p style={{ margin: "4px 0 10px", fontSize: 15, maxWidth: 560, lineHeight: 1.75, color: "#684438" }}>
                  兹证明 <b>小芦 ♥ 小冉</b> 在「{selectedYear}」中共同探索了{" "}
                  <b>{stats.totalPlaces} 家</b>餐厅（累计 <b>{stats.totalVisits} 顿</b>），
                  {stats.avgCost !== null ? `平均每顿人均 ¥${stats.avgCost}，` : ""}
                  特颁此证，愿往后余生三餐四季，每一口都甜甜蜜蜜！
                </p>
                <div style={{ display: "flex", gap: 22, fontSize: 13.5, color: "#8c5a46", fontWeight: 700 }}>
                  <span>👑 封神好店：{stats.topCount} 家</span>
                  <span>⚡ 成功避雷：{stats.avoidCount} 家</span>
                  <span>🗺️ 点亮城市：{stats.cities.length} 座</span>
                </div>
                <div className="story-wax-seal" aria-hidden="true">
                  <span>♥</span>
                  <small style={{ fontSize: 9, fontWeight: 800, letterSpacing: "0.06em" }}>
                    LU & RAN
                  </small>
                </div>
              </div>
            )}
          </div>

          {/* 4 幕故事切换导航 */}
          <div className="story-nav-row">
            <button
              type="button"
              className="sg-pill-btn"
              onClick={() => setSlideIdx((i) => (i + 3) % 4)}
            >
              ‹ 上一幕
            </button>
            {[0, 1, 2, 3].map((idx) => (
              <button
                key={idx}
                type="button"
                className={`story-dot${slideIdx === idx ? " is-active" : ""}`}
                aria-label={`第 ${idx + 1} 幕`}
                onClick={() => setSlideIdx(idx)}
              />
            ))}
            <button
              type="button"
              className="sg-pill-btn"
              onClick={() => setSlideIdx((i) => (i + 1) % 4)}
            >
              下一幕 ›
            </button>
          </div>
        </>
      )}
    </div>
  );
}
