import { useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { useFoodPlaces } from "../../hooks/useFoodPlaces";
import type { FoodInput, FoodPlace, FoodStatus, WishItem } from "../../types";
import { AccountMenu } from "../AccountMenu";
import { SweetGardenCanvas } from "./SweetGardenCanvas";
import { FoodGachaModal } from "./FoodGachaModal";
import { FoodPlaceModal } from "./FoodPlaceModal";
import { FoodRatingBoardModal, type FoodRatingPatch } from "./FoodRatingBoardModal";
import { MemoryBistroView } from "./MemoryBistroView";
import { WishlistPavilionView } from "./WishlistPavilionView";
import { RankingHallView } from "./RankingHallView";
import { FoodFootprintMapView } from "./FoodFootprintMapView";
import { AnnualReportView } from "./AnnualReportView";
import "../../styles/sweet-garden.css";
import "../../styles/sweet-garden-pavilions.css";

interface SweetGardenWorldProps {
  isNight: boolean;
  onToggleAtmosphere: () => void;
  onBackToHub: () => void;
  user: User | null;
  hasPrivateAccess: boolean;
  displayName?: string | null;
  onSignOut?: () => void;
  legacyWishes: WishItem[];
  onGlobalToast: (message: string) => void;
  onHeartBurst: () => void;
}

type PavilionId = "memory" | "wishlist" | "ranking" | "footprint" | "report";

interface HotspotConfig {
  id: PavilionId | "gacha";
  name: string;
  icon: string;
  subtitle: string;
  ranLine: string;
  left: string;
  top: string;
  width: string;
  height: string;
  originX: string;
  originY: string;
}

const HOTSPOTS: HotspotConfig[] = [
  {
    id: "ranking",
    name: "赏味榜亭",
    icon: "👑",
    subtitle: "好吃封神榜 · 狠狠避雷榜",
    ranLine: "好吃的封神，踩雷的统统记小本本！",
    left: "16.5%",
    top: "6.5%",
    width: "20%",
    height: "39%",
    originX: "26.5%",
    originY: "26%",
  },
  {
    id: "footprint",
    name: "美食足迹",
    icon: "🗺️",
    subtitle: "点亮我们一起吃遍的城市与地图坐标",
    ranLine: "快看看我们一起吃遍了多少地方~",
    left: "49%",
    top: "5.5%",
    width: "17.5%",
    height: "39%",
    originX: "58%",
    originY: "27%",
  },
  {
    id: "report",
    name: "年度食光阁",
    icon: "📖",
    subtitle: "小芦 ♥ 小冉的年度吃货战绩年鉴",
    ranLine: "翻翻我们的年度吃货战绩吧~",
    left: "68%",
    top: "15.5%",
    width: "26.5%",
    height: "36.5%",
    originX: "81%",
    originY: "33%",
  },
  {
    id: "memory",
    name: "记忆小馆",
    icon: "🍲",
    subtitle: "一起吃过的宝藏小馆与双人评分手账",
    ranLine: "那家瘦肉丸和烤肉还想再去吃一次~",
    left: "2%",
    top: "43%",
    width: "27.5%",
    height: "45%",
    originX: "16%",
    originY: "66%",
  },
  {
    id: "wishlist",
    name: "种草小亭",
    icon: "🌸",
    subtitle: "收藏的漂亮饭与待拔草美食清单",
    ranLine: "这些收藏的漂亮饭，下次一家家拔草！",
    left: "31.5%",
    top: "48.5%",
    width: "17.5%",
    height: "35%",
    originX: "40.5%",
    originY: "66%",
  },
  {
    id: "gacha",
    name: "美食扭蛋机",
    icon: "🎰",
    subtitle: "选择困难症救星 · 拧出今天吃什么",
    ranLine: "不知道吃什么？快去拧一下美食扭蛋机！",
    left: "78.5%",
    top: "55.5%",
    width: "10.5%",
    height: "33%",
    originX: "84%",
    originY: "72%",
  },
];

const CAT_RUN_QUOTES = [
  "喵呜~ 出来撒欢啦，先去记忆小馆闻闻瘦肉丸！",
  "哒哒哒~ 追着樱花瓣跑最开心啦！",
  "喵！本橘正在巡视小芦和小冉的美食村~",
];

const CAT_SLEEP_QUOTES = [
  "呼噜呼噜… 跑累了，回木箱继续打盹~",
  "喵呜~ 梦里全是香喷喷的小鱼干和烤肉…",
];

export function SweetGardenWorld({
  isNight,
  onToggleAtmosphere,
  onBackToHub,
  user,
  hasPrivateAccess,
  displayName,
  onSignOut,
  legacyWishes,
  onGlobalToast,
  onHeartBurst,
}: SweetGardenWorldProps) {
  const food = useFoodPlaces(user, hasPrivateAccess);

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [activePavilion, setActivePavilion] = useState<PavilionId | null>(null);
  const [rankingTheme, setRankingTheme] = useState<"top" | "avoid">("top");
  const [zoomOrigin, setZoomOrigin] = useState<{ x: string; y: string } | null>(null);
  const [gachaOpen, setGachaOpen] = useState(false);
  const [ratingBoardOpen, setRatingBoardOpen] = useState(false);

  const [modalState, setModalState] = useState<{
    open: boolean;
    place?: FoodPlace | null;
    defaultStatus?: FoodStatus;
    checkinMode?: boolean;
  }>({ open: false });

  const [catRunning, setCatRunning] = useState(false);
  const [blossomBurstKey, setBlossomBurstKey] = useState(0);
  const [catBurstKey, setCatBurstKey] = useState(0);
  const [catBubble, setCatBubble] = useState<string | null>(null);
  const [importingLegacy, setImportingLegacy] = useState(false);

  const counts = useMemo(() => {
    const visited = food.places.filter((p) => p.status === "visited");
    const wishlist = food.places.filter((p) => p.status === "wishlist");
    const top = visited.filter((p) => p.tier === "top");
    const pendingLu = visited.filter((p) => p.luRating === null).length;
    const pendingRan = visited.filter((p) => p.ranRating === null).length;
    const pendingTotal = visited.filter((p) => p.luRating === null || p.ranRating === null).length;
    return {
      visited: visited.length,
      wishlist: wishlist.length,
      top: top.length,
      pendingLu,
      pendingRan,
      pendingTotal,
    };
  }, [food.places]);

  const legacyFoodToImport = useMemo(() => {
    if (!food.isCloudMode) return [];
    const existing = new Set(food.places.map((p) => p.name.trim()));
    return legacyWishes.filter(
      (w) => w.category === "food" && w.title.trim() && !existing.has(w.title.trim()),
    );
  }, [food.isCloudMode, food.places, legacyWishes]);

  const openHotspot = (spot: HotspotConfig) => {
    if (spot.id === "gacha") {
      setGachaOpen(true);
      return;
    }
    setZoomOrigin({ x: spot.originX, y: spot.originY });
    window.setTimeout(() => {
      setActivePavilion(spot.id as PavilionId);
    }, 240);
  };

  const closePavilion = () => {
    setActivePavilion(null);
    setZoomOrigin(null);
  };

  const handleSavePlace = async (input: FoodInput) => {
    if (modalState.place) {
      await food.editPlace(modalState.place, input);
      onGlobalToast(
        modalState.checkinMode
          ? `🎉 拔草成功！「${input.name}」已收入记忆小馆~`
          : `已更新「${input.name}」的美食记录`,
      );
      if (modalState.checkinMode) onHeartBurst();
    } else {
      await food.addPlace(input);
      onGlobalToast(
        input.status === "visited"
          ? `🍽️ 已将「${input.name}」记入记忆小馆！`
          : `🌸 已把「${input.name}」挂进种草小亭！`,
      );
      onHeartBurst();
    }
  };

  const handleDeletePlace = async () => {
    if (!modalState.place) return;
    const removedName = modalState.place.name;
    await food.removePlace(modalState.place);
    onGlobalToast(`已删除「${removedName}」`);
  };

  const handleVisitAgain = async (place: FoodPlace) => {
    const updated = await food.visitAgain(place);
    onHeartBurst();
    onGlobalToast(`❤️ 又和宝贝去吃「${updated.name}」啦！累计第 ${updated.visitCount} 次`);
  };

  const handleUploadCover = async (place: FoodPlace, file: File) => {
    try {
      const updated = await food.uploadCover(place, file);
      onHeartBurst();
      onGlobalToast(`📸 已把「${updated.name}」的实拍美照贴进手账本啦！`);
    } catch (err) {
      console.error("[SweetGarden] uploadCover failed", err);
      const raw = err instanceof Error ? err.message : "上传失败";
      onGlobalToast(`照片上传失败：${raw}`);
      throw err;
    }
  };

  const handleRatePlace = async (place: FoodPlace, patch: FoodRatingPatch) => {
    try {
      const updated = await food.ratePlace(place, patch);
      const isLu = "luRating" in patch;
      const who = isLu ? "小芦" : "小冉";
      const val = isLu ? updated.luRating : updated.ranRating;
      if (val !== null) {
        if (updated.luRating !== null && updated.ranRating !== null) {
          onHeartBurst();
          onGlobalToast(`✨ ${who}给了「${updated.name}」${val}★，双人评分已集齐！`);
        } else {
          onGlobalToast(`⭐ 已保存${who}对「${updated.name}」的 ${val}★ 评分`);
        }
      } else {
        onGlobalToast(`已清空${who}对「${updated.name}」的评分`);
      }
    } catch (err) {
      console.error("[SweetGarden] ratePlace failed", err);
      onGlobalToast("评分保存失败，请检查网络后再试一次");
    }
  };

  const toggleCatMode = () => {
    setCatBurstKey((k) => k + 1);
    setCatRunning((prev) => {
      const next = !prev;
      const pool = next ? CAT_RUN_QUOTES : CAT_SLEEP_QUOTES;
      const line = pool[Math.floor(Math.random() * pool.length)];
      setCatBubble(line);
      window.setTimeout(() => {
        setCatBubble((cur) => (cur === line ? null : cur));
      }, 3600);
      return next;
    });
  };

  const handleBlossomArch = () => {
    setBlossomBurstKey((k) => k + 1);
    onGlobalToast("🌸 一阵甜甜的樱花雨飘落下来啦~");
  };

  const hoveredSpot = HOTSPOTS.find((h) => h.id === hoveredId) ?? null;
  const activeSpotMeta = HOTSPOTS.find((h) => h.id === activePavilion) ?? null;

  const viewportStyle = zoomOrigin
    ? {
        transformOrigin: `${zoomOrigin.x} ${zoomOrigin.y}`,
        transform: "scale(1.16)",
      }
    : undefined;

  return (
    <div className={`sg-root${isNight ? " is-night" : ""}`}>
      {/* 顶部极简透明悬浮导航（标题左移至赏味榜亭与美食足迹之间的开阔天空，绝不遮挡风向标） */}
      <header className="sg-topbar">
        <button type="button" className="sg-pill-btn" onClick={onBackToHub}>
          ← 返回云端群岛
        </button>

        <div className="sg-title-crest">
          <h1>Sweet Garden</h1>
          <span>小芦 ♥ 小冉的双层云端美食村</span>
        </div>

        <div className="sg-top-actions">
          <button
            type="button"
            className="sg-pill-btn sg-theme-switch"
            onClick={onToggleAtmosphere}
            title={isNight ? "切换晨曦白昼" : "切换璀璨星辰"}
          >
            <span>{isNight ? "☀️" : "🌙"}</span>
            <span>{isNight ? "晨曦白昼" : "璀璨星辰"}</span>
          </button>
          {user && onSignOut ? (
            <AccountMenu user={user} displayName={displayName} onSignOut={onSignOut} />
          ) : null}
        </div>
      </header>

      {/* 双层美食村落 16:9 等比全屏活世界舞台 */}
      <div
        className={`sg-stage-viewport${zoomOrigin ? " is-zooming" : ""}`}
        style={viewportStyle}
      >
        <div className="sg-stage">
          <img
            src="/images/food/sweet-garden-day.webp?v=4k4"
            alt="Sweet Garden 晨曦白昼双层美食村"
            className="sg-bg sg-bg-day"
            decoding="async"
          />
          <img
            src="/images/food/sweet-garden-starlight.webp?v=4k4"
            alt="Sweet Garden 璀璨星辰双层美食村"
            className="sg-bg sg-bg-starlight"
            decoding="async"
          />

          {/* 60fps 全场景活体动态层（三瀑布/炊烟/摇曳花朵/3D樱花瓣/小橘猫双态） */}
          <SweetGardenCanvas
            isNight={isNight}
            catRunning={catRunning}
            blossomBurstKey={blossomBurstKey}
            catBurstKey={catBurstKey}
            hoveredId={hoveredId}
            paused={Boolean(activePavilion || gachaOpen || modalState.open || ratingBoardOpen)}
          />

          {/* 6 个干净无遮挡可交互建筑热区（已按要求移除底部解释文字与外框线） */}
          {HOTSPOTS.map((spot) => (
            <button
              key={spot.id}
              type="button"
              className={`sg-hotspot${hoveredId === spot.id ? " is-hovered" : ""}`}
              style={{
                left: spot.left,
                top: spot.top,
                width: spot.width,
                height: spot.height,
              }}
              aria-label={`${spot.name}：${spot.subtitle}`}
              onMouseEnter={() => setHoveredId(spot.id)}
              onMouseLeave={() => setHoveredId((cur) => (cur === spot.id ? null : cur))}
              onFocus={() => setHoveredId(spot.id)}
              onBlur={() => setHoveredId((cur) => (cur === spot.id ? null : cur))}
              onClick={() => openHotspot(spot)}
            />
          ))}

          {/* 樱花玫瑰花门彩蛋 */}
          <button
            type="button"
            className="sg-easter-egg"
            data-hint="🌸 点一下吹起樱花雨"
            style={{ left: "65%", top: "56%", width: "13%", height: "19%" }}
            aria-label="点击樱花拱门飘起樱花雨"
            onClick={handleBlossomArch}
          />

          {/* 胖橘猫彩蛋：点击切换睡觉/撒欢奔跑 */}
          <button
            type="button"
            className="sg-easter-egg"
            data-hint={catRunning ? "😴 唤小橘猫回箱子打盹" : "🐱 点一下让小橘猫跑起来"}
            style={{ left: "88%", top: "75.5%", width: "8.5%", height: "16%" }}
            aria-label={catRunning ? "唤回小橘猫睡觉" : "让小橘猫跑起来"}
            onClick={toggleCatMode}
          />

          {/* 石桥上小冉的悬停联动台词气泡 */}
          {hoveredSpot && !activePavilion ? (
            <div
              key={hoveredSpot.id}
              className="sg-speech-bubble"
              style={{ left: "58.2%", top: "67.5%" }}
            >
              💗 小冉：{hoveredSpot.ranLine}
            </div>
          ) : null}

          {/* 胖橘猫互动气泡 */}
          {catBubble && !activePavilion ? (
            <div
              key={catBubble}
              className="sg-speech-bubble"
              style={{ left: "88%", top: "74%" }}
            >
              🐱 {catBubble}
            </div>
          ) : null}
        </div>
      </div>

      {/* 底部轻盈操作胶囊（含快捷记店、美食扭蛋机、让小橘猫跑起来开关） */}
      <div className="sg-bottom-dock">
        <span className="sg-dock-summary">
          {food.loading
            ? "正在同步云端美食记录…"
            : `已打卡 ${counts.visited} 家 · 待拔草 ${counts.wishlist} 家 · 👑 ${counts.top} 家封神`}
        </span>
        <button
          type="button"
          className="sg-cta-btn"
          onClick={() => setModalState({ open: true, defaultStatus: "visited" })}
        >
          + 记一家店
        </button>
        <button
          type="button"
          className={`sg-cta-btn ${counts.pendingTotal > 0 ? "sg-pending-alert-btn" : "secondary"}`}
          onClick={() => setRatingBoardOpen(true)}
        >
          {counts.pendingTotal > 0 ? (
            <>
              <span className="sg-pending-dot" aria-hidden="true" />
              ⭐ 待打分 ({counts.pendingTotal})
              {counts.pendingLu > 0 && counts.pendingRan === 0
                ? " · 等小芦"
                : counts.pendingRan > 0 && counts.pendingLu === 0
                  ? " · 等小冉"
                  : ""}
            </>
          ) : (
            "⭐ 双人打分板"
          )}
        </button>
        <button
          type="button"
          className="sg-cta-btn secondary"
          onClick={() => setGachaOpen(true)}
        >
          🎰 美食扭蛋机
        </button>
        <button
          type="button"
          className="sg-cta-btn secondary"
          onClick={toggleCatMode}
        >
          {catRunning ? "😴 唤橘猫睡觉" : "🐱 让橘猫跑起来"}
        </button>
        {legacyFoodToImport.length > 0 ? (
          <button
            type="button"
            className="sg-cta-btn secondary"
            disabled={importingLegacy}
            onClick={async () => {
              setImportingLegacy(true);
              try {
                const n = await food.importLegacyWishes(legacyFoodToImport);
                onGlobalToast(`✨ 已把之前本地记的 ${n} 家餐厅同步到云端！`);
              } finally {
                setImportingLegacy(false);
              }
            }}
          >
            {importingLegacy ? "导入中…" : `☁️ 导入旧记录 (${legacyFoodToImport.length})`}
          </button>
        ) : null}
      </div>

      {/* 进屋功能馆弹层（一馆一世界专属沉浸式空间壳） */}
      {activePavilion && activeSpotMeta ? (
        <div className="sg-pavilion-backdrop is-immersive" onClick={closePavilion}>
          <section
            className={`sg-room-shell ${
              activePavilion === "ranking"
                ? rankingTheme === "top"
                  ? "room-ranking-top"
                  : "room-ranking-avoid"
                : `room-${activePavilion}`
            }`}
            onClick={(e) => e.stopPropagation()}
            aria-label={activeSpotMeta.name}
          >
            <header className="sg-room-topbar">
              <div className="sg-room-brand">
                <span className="sg-sheet-icon">{activeSpotMeta.icon}</span>
                <div>
                  <h2>{activeSpotMeta.name}</h2>
                  <p>{activeSpotMeta.subtitle}</p>
                </div>
              </div>
              <div className="sg-room-controls">
                {activePavilion !== "report" ? (
                  <button
                    type="button"
                    className="sg-cta-btn"
                    onClick={() =>
                      setModalState({
                        open: true,
                        defaultStatus: activePavilion === "wishlist" ? "wishlist" : "visited",
                      })
                    }
                  >
                    + {activePavilion === "wishlist" ? "挂一只新许愿瓶" : "记一家店"}
                  </button>
                ) : null}
                <button type="button" className="sg-pill-btn" onClick={closePavilion}>
                  ← 推门回美食村
                </button>
              </div>
            </header>

            <div className="sg-room-content">
              {food.error ? (
                <div className="sg-avoid-callout" style={{ margin: "0 24px 12px" }}>
                  云端加载遇到小插曲：{food.error}
                </div>
              ) : null}

              {activePavilion === "memory" ? (
                <MemoryBistroView
                  places={food.places}
                  onAdd={() => setModalState({ open: true, defaultStatus: "visited" })}
                  onEdit={(place) => setModalState({ open: true, place })}
                  onVisitAgain={handleVisitAgain}
                  onRate={handleRatePlace}
                  onUploadCover={handleUploadCover}
                  onOpenRatingBoard={() => setRatingBoardOpen(true)}
                />
              ) : null}

              {activePavilion === "wishlist" ? (
                <WishlistPavilionView
                  places={food.places}
                  onAdd={() => setModalState({ open: true, defaultStatus: "wishlist" })}
                  onEdit={(place) => setModalState({ open: true, place })}
                  onCheckin={(place) =>
                    setModalState({ open: true, place, checkinMode: true })
                  }
                  onOpenGacha={() => setGachaOpen(true)}
                />
              ) : null}

              {activePavilion === "ranking" ? (
                <RankingHallView
                  places={food.places}
                  board={rankingTheme}
                  onBoardChange={setRankingTheme}
                  onEdit={(place) => setModalState({ open: true, place })}
                  onAdd={() => setModalState({ open: true, defaultStatus: "visited" })}
                  onRate={handleRatePlace}
                />
              ) : null}

              {activePavilion === "footprint" ? (
                <FoodFootprintMapView
                  places={food.places}
                  onEdit={(place) => setModalState({ open: true, place })}
                  onAdd={() => setModalState({ open: true, defaultStatus: "visited" })}
                  onRate={handleRatePlace}
                />
              ) : null}

              {activePavilion === "report" ? (
                <AnnualReportView
                  places={food.places}
                  onEdit={(place) => setModalState({ open: true, place })}
                />
              ) : null}
            </div>
          </section>
        </div>
      ) : null}

      {/* 原地互动 3.5 秒电影级美食扭蛋机 */}
      {gachaOpen ? (
        <FoodGachaModal
          places={food.places}
          onClose={() => setGachaOpen(false)}
          onCheckin={(place) => setModalState({ open: true, place, checkinMode: true })}
          onAddNew={() => {
            setGachaOpen(false);
            setModalState({ open: true, defaultStatus: "wishlist" });
          }}
        />
      ) : null}

      {/* 外置独立「小芦 ♥ 小冉 双人打分板」弹窗 */}
      {ratingBoardOpen ? (
        <FoodRatingBoardModal
          places={food.places}
          onRate={handleRatePlace}
          onEdit={(place) => setModalState({ open: true, place })}
          onAddVisited={() => {
            setRatingBoardOpen(false);
            setModalState({ open: true, defaultStatus: "visited" });
          }}
          onClose={() => setRatingBoardOpen(false)}
        />
      ) : null}

      {/* 统一新增/编辑餐厅弹窗 */}
      {modalState.open ? (
        <FoodPlaceModal
          initialPlace={modalState.place}
          defaultStatus={modalState.defaultStatus}
          checkinMode={modalState.checkinMode}
          onSave={handleSavePlace}
          onDelete={modalState.place ? handleDeletePlace : undefined}
          onClose={() => setModalState({ open: false })}
        />
      ) : null}
    </div>
  );
}
