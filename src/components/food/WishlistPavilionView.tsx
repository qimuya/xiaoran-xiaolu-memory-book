import { useMemo, useState } from "react";
import type { FoodPlace } from "../../types";
import { getAmapUrl, getCuisineEmoji } from "./foodConstants";

interface WishlistPavilionViewProps {
  places: FoodPlace[];
  onAdd: () => void;
  onEdit: (place: FoodPlace) => void;
  onCheckin: (place: FoodPlace) => void;
  onOpenGacha: () => void;
}

const BOTTLE_GLOWS = [
  "rgba(255, 174, 206, 0.34)",
  "rgba(255, 214, 134, 0.34)",
  "rgba(154, 224, 255, 0.32)",
  "rgba(206, 178, 255, 0.34)",
  "rgba(158, 236, 198, 0.32)",
];

export function WishlistPavilionView({
  places,
  onAdd,
  onEdit,
  onCheckin,
  onOpenGacha,
}: WishlistPavilionViewProps) {
  const [cuisine, setCuisine] = useState("全部");
  const [openedBottle, setOpenedBottle] = useState<FoodPlace | null>(null);

  const wishlist = useMemo(() => places.filter((p) => p.status === "wishlist"), [places]);

  const cuisines = useMemo(() => {
    const set = new Set<string>();
    wishlist.forEach((p) => {
      if (p.cuisine) set.add(p.cuisine);
    });
    return ["全部", ...Array.from(set)];
  }, [wishlist]);

  const filtered = useMemo(() => {
    if (cuisine === "全部") return wishlist;
    return wishlist.filter((p) => p.cuisine === cuisine);
  }, [wishlist, cuisine]);

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
      {/* 顶部欧式星灯花架 */}
      <div className="wish-trellis" aria-hidden="true">
        {Array.from({ length: 14 }, (_, i) => (
          <span key={i} className="wish-fairy-bulb" />
        ))}
      </div>

      {/* 极简轻浮筛选条 */}
      <div
        style={{
          padding: "12px 28px 6px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div className="sg-chip-row">
          {cuisines.map((c) => (
            <button
              key={c}
              type="button"
              className={`sg-chip${cuisine === c ? " is-active" : ""}`}
              onClick={() => setCuisine(c)}
            >
              {c === "全部" ? `✨ 全部许愿瓶 (${wishlist.length})` : c}
            </button>
          ))}
        </div>
        {wishlist.length > 0 ? (
          <button type="button" className="sg-cta-btn" onClick={onOpenGacha}>
            🎰 摇扭蛋挑一只瓶子
          </button>
        ) : null}
      </div>

      {/* 悬垂微风摇曳的透明玻璃许愿瓶花房 */}
      {!filtered.length ? (
        <div className="sg-empty-state" style={{ margin: "auto" }}>
          <div style={{ fontSize: 52 }}>🫧</div>
          <strong style={{ fontSize: 20 }}>玻璃花房里还没有挂上许愿瓶~</strong>
          <p style={{ margin: 0, opacity: 0.82 }}>
            刷到想一起去吃的漂亮饭、烤肉或小吃，装进星光许愿瓶挂起来吧！
          </p>
          <button type="button" className="sg-cta-btn" onClick={onAdd}>
            + 挂第一只星光许愿瓶
          </button>
        </div>
      ) : (
        <div className="wish-garden-gallery">
          {filtered.map((place, idx) => {
            const stringLen = 24 + (idx % 4) * 18;
            const swayDur = 3.6 + (idx % 5) * 0.65;
            const swayDeg = 2.1 + (idx % 3) * 0.7;
            return (
              <div
                key={place.id}
                role="button"
                tabIndex={0}
                className="wish-bottle-hanger"
                style={{
                  ["--string-len" as string]: `${stringLen}px`,
                  ["--sway-dur" as string]: `${swayDur}s`,
                  ["--sway-delay" as string]: `${-(idx * 0.7)}s`,
                  ["--sway-deg" as string]: `${swayDeg}deg`,
                }}
                onClick={() => setOpenedBottle(place)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setOpenedBottle(place);
                  }
                }}
              >
                <div className="wish-gold-string" />
                <div className="wish-bottle-cork" />
                <div className="wish-bottle-neck">
                  <div className="wish-bottle-ribbon" />
                </div>

                <div
                  className="wish-bottle-body"
                  style={{ ["--bottle-glow" as string]: BOTTLE_GLOWS[idx % BOTTLE_GLOWS.length] }}
                >
                  <div style={{ fontSize: 34, filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.22))" }}>
                    {getCuisineEmoji(place.cuisine)}
                  </div>

                  <div className="wish-scroll-tag">
                    <strong style={{ fontSize: 15, lineHeight: 1.3 }}>{place.name}</strong>
                    <small style={{ color: "#b66474", fontWeight: 700 }}>
                      {place.cuisine}
                      {place.avgCost !== null ? ` · 人均 ¥${place.avgCost}` : ""}
                    </small>
                    {place.city || place.address ? (
                      <small style={{ opacity: 0.75, fontSize: 11 }}>
                        📍 {[place.city, place.address].filter(Boolean).join(" ")}
                      </small>
                    ) : null}
                  </div>

                  <small style={{ fontSize: 11.5, color: "#ffe7c2", opacity: 0.92 }}>
                    ✨ 点一下拔开软木塞查看
                  </small>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 拔开软木塞展开的羊皮纸种草卷轴 */}
      {openedBottle ? (
        <div
          className="sg-pavilion-backdrop"
          style={{ zIndex: 62 }}
          onClick={() => setOpenedBottle(null)}
        >
          <div className="wish-scroll-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
              <div>
                <small style={{ color: "#b66b52", fontWeight: 700, letterSpacing: "0.1em" }}>
                  ✨ 星光许愿瓶纸条 · {openedBottle.cuisine}
                </small>
                <h3 style={{ margin: "6px 0 0", fontSize: 24, color: "#4e2f28" }}>
                  {getCuisineEmoji(openedBottle.cuisine)} {openedBottle.name}
                </h3>
              </div>
              <button
                type="button"
                className="sg-mini-btn"
                style={{ color: "#5c3930" }}
                onClick={() => setOpenedBottle(null)}
              >
                ✕ 塞回瓶子
              </button>
            </div>

            {openedBottle.coverImage ? (
              <img
                src={openedBottle.coverImage}
                alt={openedBottle.name}
                style={{ width: "100%", height: 190, objectFit: "cover", borderRadius: 14 }}
              />
            ) : null}

            <div className="bistro-ticket">
              <span>
                📍 {[openedBottle.city, openedBottle.address].filter(Boolean).join(" · ") || "待补充具体地址"}
              </span>
              {openedBottle.avgCost !== null ? <strong>预计 ¥{openedBottle.avgCost}/人</strong> : null}
            </div>

            <div
              style={{
                padding: "14px 16px",
                borderRadius: 14,
                background: "rgba(255, 255, 255, 0.72)",
                fontFamily: '"KaiTi", "STKaiti", serif',
                fontSize: 16,
                lineHeight: 1.7,
              }}
            >
              {openedBottle.note || "“先装进星光许愿瓶里，挑个晴朗的周末拉着小冉去拔草~”"}
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
              <button
                type="button"
                className="sg-cta-btn"
                onClick={() => {
                  const target = openedBottle;
                  setOpenedBottle(null);
                  onCheckin(target);
                }}
              >
                🎉 拔草吃到了！收入记忆小馆
              </button>
              <a
                className="sg-mini-btn"
                style={{ background: "#fff", color: "#5c3930" }}
                href={getAmapUrl(openedBottle)}
                target="_blank"
                rel="noreferrer"
              >
                🧭 高德路线
              </a>
              <button
                type="button"
                className="sg-mini-btn"
                style={{ background: "#fff", color: "#5c3930" }}
                onClick={() => {
                  const target = openedBottle;
                  setOpenedBottle(null);
                  onEdit(target);
                }}
              >
                ✏️ 修改纸条
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
