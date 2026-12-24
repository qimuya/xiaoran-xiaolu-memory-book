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

type BottleKind = "heart" | "orb" | "mason" | "teardrop" | "prism" | "milk";

interface BottlePreset {
  kind: BottleKind;
  name: string;
  badge: string;
  liquidTop: string;
  liquidBottom: string;
  glassTint: string;
  ribbon: string;
  ribbonDark: string;
  accent: string;
}

const BOTTLE_PRESETS: Record<BottleKind, BottlePreset> = {
  heart: {
    kind: "heart",
    name: "爱心蜜桃瓶",
    badge: "🌸 蜜桃心愿",
    liquidTop: "rgba(255, 198, 218, 0.56)",
    liquidBottom: "rgba(255, 134, 174, 0.72)",
    glassTint: "rgba(255, 240, 246, 0.42)",
    ribbon: "#ff8eb4",
    ribbonDark: "#d85c87",
    accent: "#ff72a0",
  },
  orb: {
    kind: "orb",
    name: "炼金星砂瓶",
    badge: "✨ 星砂魔药",
    liquidTop: "rgba(255, 232, 168, 0.54)",
    liquidBottom: "rgba(246, 178, 96, 0.72)",
    glassTint: "rgba(255, 250, 234, 0.4)",
    ribbon: "#f6be58",
    ribbonDark: "#c8862b",
    accent: "#eba034",
  },
  mason: {
    kind: "mason",
    name: "复古梅森罐",
    badge: "🍯 暖光果酱",
    liquidTop: "rgba(255, 206, 152, 0.55)",
    liquidBottom: "rgba(238, 128, 94, 0.72)",
    glassTint: "rgba(255, 246, 236, 0.4)",
    ribbon: "#f0826c",
    ribbonDark: "#bf5242",
    accent: "#e26a56",
  },
  teardrop: {
    kind: "teardrop",
    name: "晴空漂流瓶",
    badge: "💧 晴空海风",
    liquidTop: "rgba(176, 234, 255, 0.56)",
    liquidBottom: "rgba(102, 186, 242, 0.72)",
    glassTint: "rgba(238, 250, 255, 0.42)",
    ribbon: "#6cc2f0",
    ribbonDark: "#3a8fc2",
    accent: "#4daae0",
  },
  prism: {
    kind: "prism",
    name: "水晶棱面瓶",
    badge: "💎 紫晶秘境",
    liquidTop: "rgba(218, 198, 255, 0.56)",
    liquidBottom: "rgba(164, 132, 236, 0.72)",
    glassTint: "rgba(246, 240, 255, 0.42)",
    ribbon: "#b490f2",
    ribbonDark: "#8059c9",
    accent: "#9a72e6",
  },
  milk: {
    kind: "milk",
    name: "奶油胖牛奶瓶",
    badge: "🥛 奶霜薄荷",
    liquidTop: "rgba(182, 244, 214, 0.54)",
    liquidBottom: "rgba(116, 208, 174, 0.72)",
    glassTint: "rgba(242, 255, 249, 0.44)",
    ribbon: "#6ecba8",
    ribbonDark: "#3e9b79",
    accent: "#4cb48e",
  },
};

const BOTTLE_KINDS: BottleKind[] = ["heart", "mason", "orb", "teardrop", "prism", "milk"];
const BOTTLE_PREF_STORAGE_KEY = "sg_wish_bottle_kinds_v1";

function loadBottlePrefs(): Record<string, BottleKind> {
  try {
    const raw = window.localStorage.getItem(BOTTLE_PREF_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string>;
    const valid: Record<string, BottleKind> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (BOTTLE_KINDS.includes(v as BottleKind)) {
        valid[k] = v as BottleKind;
      }
    }
    return valid;
  } catch {
    return {};
  }
}

function saveBottlePrefs(next: Record<string, BottleKind>) {
  try {
    window.localStorage.setItem(BOTTLE_PREF_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // 忽略本地存储空间限制
  }
}

function pickDefaultBottleKind(place: FoodPlace, idx: number): BottleKind {
  const c = (place.cuisine || "").toLowerCase();
  if (/甜品|奶茶|蛋糕|冰|漂亮饭|法餐|brunch/.test(c)) return "heart";
  if (/烤肉|火锅|自助|串|寿喜/.test(c)) return "mason";
  if (/日料|西餐|意面|牛排|酒吧/.test(c)) return "orb";
  if (/海鲜|粤|泰|东南亚|鱼/.test(c)) return "teardrop";
  if (/小吃|面|粉|炸|地方/.test(c)) return "prism";
  if (/咖啡|烘焙|面包|早|茶/.test(c)) return "milk";
  return BOTTLE_KINDS[idx % BOTTLE_KINDS.length];
}

/** 6 种手工吹制玻璃许愿瓶精致 SVG 轮廓 + 镜面高光 + 瓶内微粒 + 专属盖帽与丝带 */
function CraftBottleArt({
  preset,
  uid,
}: {
  preset: BottlePreset;
  uid: string;
}) {
  const gradId = `wb-liq-${uid}`;
  const glassId = `wb-gl-${uid}`;
  const clipId = `wb-clip-${uid}`;

  // 每种瓶子的独特器型路径（画布 220x268）
  const bodyPath: Record<BottleKind, string> = {
    // 1. 圆润爱心蜜桃瓶
    heart:
      "M 88 64 L 132 64 C 134 78 156 80 176 92 C 204 108 212 146 196 184 C 180 220 132 246 110 256 C 88 246 40 220 24 184 C 8 146 16 108 44 92 C 64 80 86 78 88 64 Z",
    // 2. 炼金星砂圆肚球瓶
    orb:
      "M 90 64 L 130 64 C 130 82 140 88 156 98 C 194 120 206 166 190 206 C 176 238 144 256 110 256 C 76 256 44 238 30 206 C 14 166 26 120 64 98 C 80 88 90 82 90 64 Z",
    // 3. 复古梅森果酱罐
    mason:
      "M 62 66 L 158 66 C 160 80 184 86 188 106 L 190 222 C 190 244 176 256 154 256 L 66 256 C 44 256 30 244 30 222 L 32 106 C 36 86 60 80 62 66 Z",
    // 4. 晴空水滴漂流瓶
    teardrop:
      "M 92 60 L 128 60 C 128 84 150 108 172 138 C 198 174 196 218 168 242 C 150 256 70 256 52 242 C 24 218 22 174 48 138 C 70 108 92 84 92 60 Z",
    // 5. 六角水晶棱面香水瓶
    prism:
      "M 86 64 L 134 64 L 138 82 L 194 114 L 194 212 L 150 256 L 70 256 L 26 212 L 26 114 L 82 82 Z",
    // 6. 奶油胖墩牛奶瓶
    milk:
      "M 80 62 L 140 62 C 142 84 164 102 174 126 C 186 154 186 214 178 234 C 172 248 158 256 138 256 L 82 256 C 62 256 48 248 42 234 C 34 214 34 154 46 126 C 56 102 78 84 80 62 Z",
  };

  const pathD = bodyPath[preset.kind];

  return (
    <svg
      className="wish-bottle-svg"
      viewBox="0 0 220 268"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={preset.liquidTop} />
          <stop offset="100%" stopColor={preset.liquidBottom} />
        </linearGradient>
        <linearGradient id={glassId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="rgba(255,255,255,0.68)" />
          <stop offset="38%" stopColor={preset.glassTint} />
          <stop offset="100%" stopColor="rgba(255,255,255,0.16)" />
        </linearGradient>
        <clipPath id={clipId}>
          <path d={pathD} />
        </clipPath>
      </defs>

      {/* 顶部瓶塞 / 梅森布艺盖帽（悬停时会俏皮弹起） */}
      <g className="wish-svg-stopper">
        {preset.kind === "mason" ? (
          <>
            {/* 复古格纹布艺盖帽 */}
            <path
              d="M 54 46 Q 110 26 166 46 L 172 64 Q 156 72 142 64 Q 126 72 110 64 Q 94 72 78 64 Q 64 72 48 64 Z"
              fill={preset.ribbon}
              stroke="#fff8ee"
              strokeWidth="2.5"
            />
            <path
              d="M 62 46 Q 110 34 158 46"
              stroke="rgba(255,255,255,0.55)"
              strokeWidth="2"
              strokeDasharray="6 5"
            />
            <rect x="60" y="59" width="100" height="8" rx="4" fill="#e9c48c" stroke="#fff6e6" strokeWidth="1.5" />
          </>
        ) : preset.kind === "prism" ? (
          <>
            {/* 水晶钻石盖帽 */}
            <polygon
              points="110,16 134,36 124,58 96,58 86,36"
              fill="rgba(244, 232, 255, 0.88)"
              stroke="#ffffff"
              strokeWidth="2.2"
            />
            <polygon points="110,16 122,36 110,56 98,36" fill="rgba(255,255,255,0.52)" />
            <rect x="86" y="54" width="48" height="10" rx="4" fill="#f3d49b" stroke="#fff9eb" strokeWidth="1.4" />
          </>
        ) : (
          <>
            {/* 手工木纹软木塞 */}
            <path
              d="M 92 28 C 92 22 128 22 128 28 L 124 62 L 96 62 Z"
              fill="#d89d68"
              stroke="#fbe2c0"
              strokeWidth="2"
            />
            <ellipse cx="110" cy="27" rx="17" ry="4.5" fill="#e8b482" />
            <circle cx="103" cy="40" r="1.5" fill="#a86d3d" opacity="0.65" />
            <circle cx="117" cy="46" r="1.6" fill="#a86d3d" opacity="0.55" />
            <circle cx="109" cy="50" r="1.2" fill="#a86d3d" opacity="0.6" />
          </>
        )}
      </g>

      {/* 玻璃瓶身底色 */}
      <path d={pathD} fill={`url(#${glassId})`} />

      {/* 瓶内半透明魔法星光液面 + 漂浮星砂/花瓣/泡泡（精准裁切在瓶身内） */}
      <g clipPath={`url(#${clipId})`}>
        <path
          d="M 10 154 Q 60 142 110 154 T 212 152 L 212 268 L 10 268 Z"
          fill={`url(#${gradId})`}
        />
        <path
          d="M 14 156 Q 64 146 112 156 T 208 154"
          stroke="rgba(255,255,255,0.68)"
          strokeWidth="2.4"
          fill="none"
        />

        {/* 瓶内闪烁星砂与小气泡 */}
        <circle className="wish-sparkle-dot d1" cx="56" cy="212" r="5" fill="rgba(255,255,255,0.68)" />
        <circle className="wish-sparkle-dot d2" cx="164" cy="206" r="4" fill="rgba(255,255,255,0.62)" />
        <circle className="wish-sparkle-dot d3" cx="84" cy="236" r="3.2" fill="#fff7cc" />
        <circle className="wish-sparkle-dot d1" cx="144" cy="234" r="3.6" fill="#fff7cc" />
        <path
          className="wish-sparkle-dot d2"
          d="M 168 134 L 171 141 L 178 144 L 171 147 L 168 154 L 165 147 L 158 144 L 165 141 Z"
          fill="#fffbe0"
        />
        <path
          className="wish-sparkle-dot d3"
          d="M 52 128 L 54 133 L 59 135 L 54 137 L 52 142 L 50 137 L 45 135 L 50 133 Z"
          fill="#fffbe0"
        />

        {/* 水晶棱面瓶专属切面反光 */}
        {preset.kind === "prism" ? (
          <g stroke="rgba(255,255,255,0.44)" strokeWidth="1.6">
            <line x1="82" y1="82" x2="70" y2="256" />
            <line x1="138" y1="82" x2="150" y2="256" />
            <line x1="26" y1="114" x2="194" y2="114" opacity="0.35" />
          </g>
        ) : null}

        {/* 梅森罐专属螺纹瓶肩装饰 */}
        {preset.kind === "mason" ? (
          <g stroke="rgba(255,255,255,0.52)" strokeWidth="2.4" strokeLinecap="round">
            <line x1="66" y1="74" x2="154" y2="74" />
            <line x1="64" y1="82" x2="156" y2="82" />
          </g>
        ) : null}

        {/* 底部厚玻璃折光月牙 */}
        <path
          d="M 52 242 Q 110 256 168 242"
          stroke="rgba(255,255,255,0.62)"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </g>

      {/* 玻璃外轮廓描边 + 左侧晶莹弯月高光 */}
      <path d={pathD} stroke="rgba(255,255,255,0.88)" strokeWidth="3.2" />
      <path
        d={
          preset.kind === "mason"
            ? "M 44 114 L 44 214"
            : preset.kind === "prism"
              ? "M 40 124 L 40 198"
              : "M 42 132 Q 30 170 48 210"
        }
        stroke="rgba(255,255,255,0.74)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <circle cx="52" cy="112" r="4" fill="rgba(255,255,255,0.85)" />

      {/* 瓶颈玻璃卷口 + 精致蝴蝶结丝带 / 吊坠 */}
      {preset.kind !== "mason" ? (
        <>
          <rect
            x={preset.kind === "milk" ? "74" : "82"}
            y="56"
            width={preset.kind === "milk" ? "72" : "56"}
            height="12"
            rx="6"
            fill="rgba(255,255,255,0.58)"
            stroke="#ffffff"
            strokeWidth="2.2"
          />
          {/* 丝带围颈 */}
          <rect
            x={preset.kind === "milk" ? "76" : "84"}
            y="69"
            width={preset.kind === "milk" ? "68" : "52"}
            height="9"
            rx="4.5"
            fill={preset.ribbon}
            stroke={preset.ribbonDark}
            strokeWidth="1.2"
          />
          {/* 双耳蝴蝶结 */}
          <path
            d="M 110 73 C 98 62 84 66 86 75 C 88 83 102 80 110 74 Z"
            fill={preset.ribbon}
            stroke={preset.ribbonDark}
            strokeWidth="1.2"
          />
          <path
            d="M 110 73 C 122 62 136 66 134 75 C 132 83 118 80 110 74 Z"
            fill={preset.ribbon}
            stroke={preset.ribbonDark}
            strokeWidth="1.2"
          />
          <path d="M 107 76 L 97 92 M 113 76 L 123 92" stroke={preset.ribbon} strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="110" cy="74" r="4.5" fill="#fff7ef" stroke={preset.ribbonDark} strokeWidth="1.4" />
        </>
      ) : null}
    </svg>
  );
}

export function WishlistPavilionView({
  places,
  onAdd,
  onEdit,
  onCheckin,
  onOpenGacha,
}: WishlistPavilionViewProps) {
  const [cuisine, setCuisine] = useState("全部");
  const [openedBottle, setOpenedBottle] = useState<FoodPlace | null>(null);
  const [bottlePrefs, setBottlePrefs] = useState<Record<string, BottleKind>>(() =>
    loadBottlePrefs(),
  );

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

  const getBottlePreset = (place: FoodPlace, idx: number): BottlePreset => {
    const saved = bottlePrefs[place.id];
    const kind = saved || pickDefaultBottleKind(place, idx);
    return BOTTLE_PRESETS[kind];
  };

  const handleChangeBottleKind = (placeId: string, kind: BottleKind) => {
    setBottlePrefs((prev) => {
      const next = { ...prev, [placeId]: kind };
      saveBottlePrefs(next);
      return next;
    });
  };

  return (
    <div className="wish-conservatory">
      {/* 阳光花房拱形玻璃窗景 + 柔和漂浮光斑 */}
      <div className="wish-arch-backdrop" aria-hidden="true">
        <span className="wish-glass-arch" />
        <span className="wish-glass-arch" />
        <span className="wish-glass-arch" />
        <span className="wish-bokeh b1" />
        <span className="wish-bokeh b2" />
        <span className="wish-bokeh b3" />
        <span className="wish-bokeh b4" />
      </div>

      {/* 顶部欧式蔷薇藤蔓 + 垂落暖光串灯花架 */}
      <div className="wish-trellis" aria-hidden="true">
        <svg
          className="wish-vine-svg"
          viewBox="0 0 1200 54"
          preserveAspectRatio="none"
        >
          <path
            d="M 0 10 Q 150 38 300 14 T 600 16 T 900 14 T 1200 10"
            stroke="rgba(126, 174, 128, 0.72)"
            strokeWidth="3.2"
            fill="none"
          />
          <path
            d="M 0 18 Q 180 4 360 22 T 720 18 T 1080 22 L 1200 14"
            stroke="rgba(232, 186, 134, 0.75)"
            strokeWidth="1.8"
            fill="none"
          />
          {[80, 210, 340, 480, 610, 750, 890, 1020, 1130].map((x, idx) => (
            <g key={x} transform={`translate(${x}, ${idx % 2 === 0 ? 18 : 26})`}>
              <ellipse cx="-8" cy="-3" rx="8" ry="4" transform="rotate(-24)" fill="rgba(124, 184, 132, 0.78)" />
              <ellipse cx="8" cy="-2" rx="8" ry="4" transform="rotate(24)" fill="rgba(146, 198, 144, 0.78)" />
              <circle cx="0" cy="0" r="5.5" fill={idx % 2 === 0 ? "#ffb2ca" : "#ffd6a0"} />
              <circle cx="0" cy="0" r="2.2" fill="#fff7dd" />
            </g>
          ))}
        </svg>
        <div className="wish-bulb-row">
          {Array.from({ length: 14 }, (_, i) => (
            <span key={i} className="wish-fairy-bulb" />
          ))}
        </div>
      </div>

      {/* 极简轻浮筛选条 */}
      <div className="wish-toolbar">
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

      {/* 悬垂微风摇曳的 6 款手工玻璃许愿瓶花房 */}
      {!filtered.length ? (
        <div className="sg-empty-state" style={{ margin: "auto", position: "relative", zIndex: 2 }}>
          <div style={{ fontSize: 52 }}>🫧</div>
          <strong style={{ fontSize: 20 }}>阳光玻璃花房里还没有挂上许愿瓶~</strong>
          <p style={{ margin: 0, opacity: 0.85 }}>
            刷到想一起去吃的漂亮饭、烤肉或甜品，装进专属玻璃许愿瓶挂起来吧！
          </p>
          <button type="button" className="sg-cta-btn" onClick={onAdd}>
            + 挂第一只星光许愿瓶
          </button>
        </div>
      ) : (
        <div className="wish-garden-gallery">
          {filtered.map((place, idx) => {
            const preset = getBottlePreset(place, idx);
            const stringLen = 22 + (idx % 4) * 16;
            const swayDur = 3.8 + (idx % 5) * 0.65;
            const swayDeg = 2.0 + (idx % 3) * 0.65;
            return (
              <div
                key={place.id}
                role="button"
                tabIndex={0}
                className={`wish-bottle-hanger kind-${preset.kind}`}
                style={{
                  ["--string-len" as string]: `${stringLen}px`,
                  ["--sway-dur" as string]: `${swayDur}s`,
                  ["--sway-delay" as string]: `${-(idx * 0.7)}s`,
                  ["--sway-deg" as string]: `${swayDeg}deg`,
                  ["--bottle-accent" as string]: preset.accent,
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

                <div className="wish-craft-shell">
                  <CraftBottleArt preset={preset} uid={`${place.id}-${idx}`} />

                  {/* 贴在玻璃瓶身中央的复古手工纸标签 */}
                  <div className="wish-bottle-overlay">
                    <span className="wish-bottle-emoji">{getCuisineEmoji(place.cuisine)}</span>

                    <div className="wish-craft-label">
                      <strong className="wish-label-name">{place.name}</strong>
                      <small className="wish-label-meta">
                        {place.cuisine}
                        {place.avgCost !== null ? ` · ¥${place.avgCost}/人` : ""}
                      </small>
                      {place.city || place.address ? (
                        <small className="wish-label-addr">
                          📍 {[place.city, place.address].filter(Boolean).join(" ")}
                        </small>
                      ) : null}
                    </div>
                  </div>
                </div>

                <span className="wish-bottle-foot-tag">{preset.badge} · 点开拔塞</span>
              </div>
            );
          })}
        </div>
      )}

      {/* 拔开软木塞展开的羊皮纸种草卷轴（支持随心更换这只瓶子的 6 种器型！） */}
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
                  ✨ 许愿瓶纸条 · {openedBottle.cuisine}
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

            {(() => {
              const photos = openedBottle.photos?.length
                ? openedBottle.photos
                : openedBottle.coverImage
                  ? [openedBottle.coverImage]
                  : [];
              if (!photos.length) return null;
              if (photos.length === 1) {
                return (
                  <img
                    src={photos[0]}
                    alt={openedBottle.name}
                    style={{ width: "100%", height: 190, objectFit: "cover", borderRadius: 14 }}
                  />
                );
              }
              return (
                <div className="wish-scroll-gallery">
                  {photos.map((url, idx) => (
                    <img
                      key={`wish-img-${idx}`}
                      src={url}
                      alt={`${openedBottle.name} ${idx + 1}`}
                    />
                  ))}
                </div>
              );
            })()}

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
              {openedBottle.note || "“先装进玻璃许愿瓶里，挑个晴朗的周末拉着小冉去拔草~”"}
            </div>

            {/* 自由切换这只许愿瓶的 6 种手工玻璃器型 */}
            <div className="wish-kind-picker">
              <small>🫧 更换这只许愿瓶的样式：</small>
              <div className="sg-chip-row">
                {BOTTLE_KINDS.map((k) => {
                  const p = BOTTLE_PRESETS[k];
                  const curIdx = Math.max(
                    0,
                    wishlist.findIndex((item) => item.id === openedBottle.id),
                  );
                  const activeKind =
                    bottlePrefs[openedBottle.id] || pickDefaultBottleKind(openedBottle, curIdx);
                  return (
                    <button
                      key={k}
                      type="button"
                      className={`sg-chip${activeKind === k ? " is-active" : ""}`}
                      style={{ padding: "5px 10px", fontSize: 12 }}
                      onClick={() => handleChangeBottleKind(openedBottle.id, k)}
                    >
                      {p.badge.split(" ")[0]} {p.name}
                    </button>
                  );
                })}
              </div>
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
