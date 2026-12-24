import { useMemo } from "react";
import type { FoodPlace } from "../../types";
import { getCombinedRating } from "../../hooks/useFoodPlaces";
import { getAmapUrl, getCuisineEmoji } from "./foodConstants";
import { InlineStarRater, type FoodRatingPatch } from "./FoodRatingBoardModal";

interface RankingHallViewProps {
  places: FoodPlace[];
  board: "top" | "avoid";
  onBoardChange: (next: "top" | "avoid") => void;
  onEdit: (place: FoodPlace) => void;
  onAdd: () => void;
  onRate: (place: FoodPlace, patch: FoodRatingPatch) => Promise<void>;
}

export function RankingHallView({
  places,
  board,
  onBoardChange,
  onEdit,
  onAdd,
  onRate,
}: RankingHallViewProps) {
  const visited = useMemo(() => places.filter((p) => p.status === "visited"), [places]);

  const topList = useMemo(() => {
    return [...visited.filter((p) => p.tier === "top")].sort((a, b) => {
      const scoreDiff = (getCombinedRating(b) ?? 0) - (getCombinedRating(a) ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      return (b.visitCount || 1) - (a.visitCount || 1);
    });
  }, [visited]);

  const avoidList = useMemo(() => {
    return [...visited.filter((p) => p.tier === "avoid")].sort(
      (a, b) => (getCombinedRating(a) ?? 5) - (getCombinedRating(b) ?? 5),
    );
  }, [visited]);

  // 立体三层领奖台顺序：[第2名(左), 第1名(中最高), 第3名(右)]
  const podiumSlots: Array<{ rank: 1 | 2 | 3; place: FoodPlace | null }> = [
    { rank: 2, place: topList[1] ?? null },
    { rank: 1, place: topList[0] ?? null },
    { rank: 3, place: topList[2] ?? null },
  ];
  const restTop = topList.slice(3);

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "4px 26px 32px" }}>
      {/* 居中红黑榜戏剧切换开关 */}
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 18 }}>
        <div className="rank-switch-pill" role="tablist">
          <button
            type="button"
            className={`rank-switch-btn${board === "top" ? " is-active-top" : ""}`}
            onClick={() => onBoardChange("top")}
          >
            👑 红榜 · 好吃封神殿（{topList.length}）
          </button>
          <button
            type="button"
            className={`rank-switch-btn${board === "avoid" ? " is-active-avoid" : ""}`}
            onClick={() => onBoardChange("avoid")}
          >
            ⚡ 黑榜 · 狠狠避雷屋（{avoidList.length}）
          </button>
        </div>
      </div>

      {board === "top" ? (
        !topList.length ? (
          <div className="sg-empty-state">
            <div style={{ fontSize: 50 }}>🏆</div>
            <strong style={{ fontSize: 20 }}>封神领奖台正虚位以待~</strong>
            <p style={{ margin: 0 }}>在记店时勾选「👑 加入好吃榜」，就能登上金穹殿堂领奖台！</p>
            <button type="button" className="sg-cta-btn" onClick={onAdd}>
              + 记一家封神好店
            </button>
          </div>
        ) : (
          <>
            {/* 真正的立体金银铜三层荣誉领奖台 */}
            <div className="rank-podium-stage">
              {podiumSlots.map(({ rank, place }) => (
                <div
                  key={rank}
                  className={`rank-podium-col rank-${rank}`}
                  onClick={() => (place ? onEdit(place) : onAdd())}
                >
                  {place ? (
                    <div className="rank-podium-card">
                      <span style={{ fontSize: rank === 1 ? 26 : 20 }}>
                        {rank === 1 ? "👑" : rank === 2 ? "🥈" : "🥉"}
                      </span>
                      <div className="rank-avatar-ring">
                        {place.coverImage ? (
                          <img src={place.coverImage} alt={place.name} />
                        ) : (
                          <span>{getCuisineEmoji(place.cuisine)}</span>
                        )}
                      </div>
                      <strong style={{ fontSize: rank === 1 ? 18 : 16, color: "#fff6e6" }}>
                        {place.name}
                      </strong>
                      <div style={{ fontSize: 12.5, color: "#ffd884", fontWeight: 700 }}>
                        {place.cuisine}
                        {getCombinedRating(place) ? ` · ⭐ ${getCombinedRating(place)} 分` : ""}
                        {place.avgCost !== null ? ` · ¥${place.avgCost}/人` : ""}
                      </div>
                      <div className="rank-inline-raters">
                        <InlineStarRater
                          who="lu"
                          compact
                          darkSurface
                          value={place.luRating}
                          onRate={(next) => onRate(place, { luRating: next })}
                        />
                        <InlineStarRater
                          who="ran"
                          compact
                          darkSurface
                          value={place.ranRating}
                          onRate={(next) => onRate(place, { ranRating: next })}
                        />
                      </div>
                      <small style={{ opacity: 0.72 }}>
                        🔁 一起回购 {Math.max(1, place.visitCount || 1)} 次
                      </small>
                    </div>
                  ) : (
                    <div className="rank-podium-card" style={{ opacity: 0.52, minHeight: 168, justifyContent: "center" }}>
                      <span style={{ fontSize: 28 }}>✨</span>
                      <small>TOP {rank} 席位虚位以待</small>
                      <small>点我添加新神店</small>
                    </div>
                  )}

                  <div className={`rank-pedestal p${rank}`}>
                    <span>TOP {rank}</span>
                    <small style={{ fontSize: 11, opacity: 0.8 }}>
                      {rank === 1 ? "殿堂金冠" : rank === 2 ? "白银挚爱" : "青铜宝藏"}
                    </small>
                  </div>
                </div>
              ))}
            </div>

            {/* 殿堂其余封神荣誉名录 */}
            {restTop.length > 0 ? (
              <div style={{ width: "min(1040px, 94%)", margin: "0 auto" }}>
                <h4 style={{ margin: "0 0 12px", color: "#ffd88a", fontSize: 15 }}>
                  🏅 殿堂封神名录
                </h4>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))", gap: 14 }}>
                  {restTop.map((place, idx) => (
                    <div
                      key={place.id}
                      className="rank-podium-card"
                      style={{ flexDirection: "row", textAlign: "left", justifyContent: "space-between", cursor: "pointer" }}
                      onClick={() => onEdit(place)}
                    >
                      <div>
                        <strong style={{ color: "#fff6e6" }}>
                          #{idx + 4} {getCuisineEmoji(place.cuisine)} {place.name}
                        </strong>
                        <div style={{ fontSize: 12, opacity: 0.78, marginTop: 4 }}>
                          {place.cuisine} · 去过 {Math.max(1, place.visitCount || 1)} 次
                          {place.avgCost !== null ? ` · ¥${place.avgCost}/人` : ""}
                        </div>
                      </div>
                      <span style={{ color: "#ffd472", fontWeight: 800 }}>
                        ⭐ {getCombinedRating(place) ?? "-"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </>
        )
      ) : !avoidList.length ? (
        <div className="sg-empty-state">
          <div style={{ fontSize: 50 }}>🛡️</div>
          <strong style={{ fontSize: 20 }}>避雷封印屋空空如也！</strong>
          <p style={{ margin: 0 }}>小芦和小冉挑店眼光太准啦，以后遇到踩雷的店记到这里永久拉黑~</p>
        </div>
      ) : (
        /* 搞怪黄黑警戒封条 · 避雷档案墙 */
        <div className="avoid-grid">
          {avoidList.map((place) => (
            <article key={place.id} className="avoid-dossier">
              <div className="avoid-tape">DO NOT GO · 避雷</div>
              <span className="avoid-stamp">⚡ 踩雷永久拉黑</span>

              <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 4 }}>
                <span style={{ fontSize: 34 }}>{getCuisineEmoji(place.cuisine)}</span>
                <div>
                  <h3 style={{ margin: 0, fontSize: 19, color: "#fff4ff" }}>{place.name}</h3>
                  <div style={{ fontSize: 12, opacity: 0.76, marginTop: 3 }}>
                    {place.cuisine}
                    {place.avgCost !== null ? ` · 冤枉钱 ¥${place.avgCost}/人` : ""}
                    {place.city ? ` · ${place.city}` : ""}
                  </div>
                </div>
              </div>

              <div
                style={{
                  padding: "12px 14px",
                  borderRadius: 12,
                  background: "rgba(255, 212, 71, 0.14)",
                  borderLeft: "4px solid #ffd447",
                  fontSize: 13.5,
                  lineHeight: 1.6,
                  color: "#fff5d6",
                }}
              >
                <strong>💣 劝退理由：</strong>
                {place.avoidReason || place.note || "吃过一次就拉黑，千万别再忘记踩第二次坑！"}
              </div>

              <div className="rank-inline-raters">
                <InlineStarRater
                  who="lu"
                  compact
                  darkSurface
                  value={place.luRating}
                  onRate={(next) => onRate(place, { luRating: next })}
                />
                <InlineStarRater
                  who="ran"
                  compact
                  darkSurface
                  value={place.ranRating}
                  onRate={(next) => onRate(place, { ranRating: next })}
                />
              </div>

              <div style={{ display: "flex", gap: 8, marginTop: "auto", paddingTop: 6 }}>
                <a
                  className="sg-mini-btn"
                  href={getAmapUrl(place)}
                  target="_blank"
                  rel="noreferrer"
                >
                  🧭 查避坑位置
                </a>
                <button type="button" className="sg-mini-btn" onClick={() => onEdit(place)}>
                  ✏️ 修改吐槽
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
