import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FoodPlace } from "../../types";
import { getCombinedRating } from "../../hooks/useFoodPlaces";
import {
  attachSmartTiles,
  DEFAULT_HOME_BASE,
  getAmapUrl,
  getCuisineEmoji,
  getHomeBase,
  QUICK_CITIES,
  reverseGeocodeLocation,
  saveHomeBase,
  searchPlaceLocation,
  searchPlaceSuggestions,
  SMOOTH_MAP_OPTIONS,
  type HomeBase,
  type PlaceSuggestion,
} from "./foodConstants";
import {
  getRatingPendingInfo,
  InlineStarRater,
  type FoodRatingPatch,
} from "./FoodRatingBoardModal";

interface FoodFootprintMapViewProps {
  places: FoodPlace[];
  onEdit: (place: FoodPlace) => void;
  onAdd: () => void;
  onRate: (place: FoodPlace, patch: FoodRatingPatch) => Promise<void>;
}

type MapFilter = "all" | "visited" | "wishlist" | "top" | "avoid";
type MapScope = "city" | "global";

function getPinStyle(place: FoodPlace): { cls: string; emoji: string; tag: string } {
  if (place.status === "wishlist") return { cls: "pin-wishlist", emoji: "⭐", tag: "待拔草" };
  if (place.tier === "top") return { cls: "pin-top", emoji: "👑", tag: "封神榜" };
  if (place.tier === "avoid") return { cls: "pin-avoid", emoji: "⚡", tag: "避雷榜" };
  return { cls: "pin-visited", emoji: "❤️", tag: "已打卡" };
}

function normalizeCityName(name: string): string {
  return name.trim().replace(/市$/, "");
}

function matchesHomeCity(place: FoodPlace, homeCity: string): boolean {
  const target = normalizeCityName(homeCity);
  if (!target) return true;
  const placeCity = normalizeCityName(place.city);
  if (placeCity && placeCity === target) return true;
  if (!placeCity && place.address.includes(target)) return true;
  return false;
}

export function FoodFootprintMapView({
  places,
  onEdit,
  onAdd,
  onRate,
}: FoodFootprintMapViewProps) {
  const [homeBase, setHomeBase] = useState<HomeBase>(() => getHomeBase());
  /** 默认进入「单城市常驻地视角」，随时可一键切换到「全球足迹」 */
  const [scope, setScope] = useState<MapScope>("city");
  const [filter, setFilter] = useState<MapFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showRoutes, setShowRoutes] = useState(false);
  const [pocketOpen, setPocketOpen] = useState(false);
  const [tileNotice, setTileNotice] = useState("");

  // 常驻地设置浮窗状态
  const [homeModalOpen, setHomeModalOpen] = useState(false);
  const [pickingHomeOnMap, setPickingHomeOnMap] = useState(false);
  const [draftCity, setDraftCity] = useState(homeBase.city);
  const [draftLabel, setDraftLabel] = useState(homeBase.label);
  const [homeSuggestions, setHomeSuggestions] = useState<PlaceSuggestion[]>([]);
  const [homeDropdownOpen, setHomeDropdownOpen] = useState(false);
  const [searchingHome, setSearchingHome] = useState(false);
  const [homeFeedback, setHomeFeedback] = useState("");
  const homeSearchIdRef = useRef(0);

  useEffect(() => {
    if (!homeModalOpen) return;
    const q = draftLabel.trim();
    if (!q || q.length < 2) {
      setHomeSuggestions([]);
      setHomeDropdownOpen(false);
      return;
    }
    const id = ++homeSearchIdRef.current;
    const timer = window.setTimeout(async () => {
      const list = await searchPlaceSuggestions(q, draftCity);
      if (id !== homeSearchIdRef.current) return;
      setHomeSuggestions(list);
      setHomeDropdownOpen(list.length > 0);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draftLabel, draftCity, homeModalOpen]);

  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const pinLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const homeLayerRef = useRef<L.LayerGroup | null>(null);
  const pickingHomeRef = useRef(false);
  pickingHomeRef.current = pickingHomeOnMap;

  const scopedPlaces = useMemo(() => {
    if (scope === "global") return places;
    return places.filter((p) => matchesHomeCity(p, homeBase.city));
  }, [places, scope, homeBase.city]);

  const filtered = useMemo(() => {
    return scopedPlaces.filter((p) => {
      if (filter === "visited") return p.status === "visited";
      if (filter === "wishlist") return p.status === "wishlist";
      if (filter === "top") return p.status === "visited" && p.tier === "top";
      if (filter === "avoid") return p.status === "visited" && p.tier === "avoid";
      return true;
    });
  }, [scopedPlaces, filter]);

  const mappedPlaces = useMemo(
    () => filtered.filter((p) => p.lat !== null && p.lng !== null),
    [filtered],
  );

  /** 全局所有城市的传送门列表（在「全球足迹」模式下快速飞跃） */
  const cityPortals = useMemo(() => {
    const map = new Map<string, { name: string; count: number; lat: number; lng: number }>();
    places
      .filter((p) => p.lat !== null && p.lng !== null)
      .forEach((p) => {
        const key = normalizeCityName(p.city) || "其他地点";
        const cur = map.get(key);
        if (!cur) {
          map.set(key, { name: key, count: 1, lat: p.lat!, lng: p.lng! });
        } else {
          cur.count += 1;
        }
      });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [places]);

  const selectedPlace = useMemo(
    () => filtered.find((p) => p.id === selectedId) ?? null,
    [filtered, selectedId],
  );

  // 初始化地图：默认直接聚焦在你们的常驻地中心（如：合肥工业大学翡翠湖校区！）
  useEffect(() => {
    const el = mapElRef.current;
    if (!el) return;
    const map = L.map(el, SMOOTH_MAP_OPTIONS);
    mapRef.current = map;
    routeLayerRef.current = L.layerGroup().addTo(map);
    homeLayerRef.current = L.layerGroup().addTo(map);
    pinLayerRef.current = L.layerGroup().addTo(map);

    map.setView([homeBase.lat, homeBase.lng], 14);

    const detachTiles = attachSmartTiles(map, (st) => {
      if (st === "ok") setTileNotice("");
      else if (st === "fallback") setTileNotice("已切换备用地图源");
      else if (st === "error") setTileNotice("地图瓦片加载中…");
    });

    // 支持直接在地图上点击设置新的常驻地中心；平时点地图空白处收起当前选中的店名与明信片
    map.on("click", async (e) => {
      if (!pickingHomeRef.current) {
        setSelectedId(null);
        return;
      }
      const { lat, lng } = e.latlng.wrap();
      setPickingHomeOnMap(false);
      setTileNotice("正在识别新常驻地名称…");
      const geo = await reverseGeocodeLocation(lat, lng);
      const nextCity = geo?.city || draftCity || homeBase.city;
      const nextLabel = geo?.address || `${nextCity}常驻地`;
      const saved = saveHomeBase({ city: nextCity, label: nextLabel, lat, lng });
      setHomeBase(saved);
      setDraftCity(saved.city);
      setDraftLabel(saved.label);
      setScope("city");
      setTileNotice(`🏠 已将常驻地设为「${saved.city} · ${saved.label}」`);
      window.setTimeout(() => setTileNotice(""), 3200);
    });

    const obs = new ResizeObserver(() => map.invalidateSize());
    obs.observe(el);

    return () => {
      obs.disconnect();
      detachTiles();
      map.remove();
      mapRef.current = null;
      pinLayerRef.current = null;
      routeLayerRef.current = null;
      homeLayerRef.current = null;
    };
  }, []);

  // 切换「单城市 ↔ 全球足迹」或更换常驻地时，自动优雅飞往对应视角
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (scope === "city") {
      const cityPts = places
        .filter((p) => matchesHomeCity(p, homeBase.city) && p.lat !== null && p.lng !== null)
        .map((p) => [p.lat!, p.lng!] as [number, number]);
      if (cityPts.length > 0) {
        map.fitBounds([[homeBase.lat, homeBase.lng], ...cityPts], {
          padding: [72, 72],
          maxZoom: 14,
        });
      } else {
        map.flyTo([homeBase.lat, homeBase.lng], 14, { duration: 0.75 });
      }
    } else {
      const allPts = places
        .filter((p) => p.lat !== null && p.lng !== null)
        .map((p) => [p.lat!, p.lng!] as [number, number]);
      const merged: Array<[number, number]> = [[homeBase.lat, homeBase.lng], ...allPts];
      if (merged.length > 1) {
        map.fitBounds(merged, { padding: [76, 76], maxZoom: 12 });
      } else {
        map.flyTo([31.2, 114.5], 4, { duration: 0.8 });
      }
    }
  }, [scope, homeBase.lat, homeBase.lng, homeBase.city]);

  // 渲染常驻地专属 🏠 坐标徽章（如：合肥工业大学翡翠湖校区）
  useEffect(() => {
    const homeGroup = homeLayerRef.current;
    if (!homeGroup) return;
    homeGroup.clearLayers();

    const marker = L.marker([homeBase.lat, homeBase.lng], {
      title: `常驻地：${homeBase.label}`,
      zIndexOffset: 200,
      icon: L.divIcon({
        className: "",
        html: `<div class="atlas-home-pin"><span>🏠</span></div>`,
        iconSize: [38, 38],
        iconAnchor: [19, 19],
      }),
    }).addTo(homeGroup);

    marker.bindTooltip(`🏠 常驻地：${homeBase.label}`, {
      direction: "top",
      offset: [0, -20],
      permanent: scope === "city" && mappedPlaces.length === 0,
    });
  }, [homeBase, scope, mappedPlaces.length]);

  // 渲染餐厅图钉 + 可选「✨ 金色虚线寻味航线」
  useEffect(() => {
    const map = mapRef.current;
    const pinGroup = pinLayerRef.current;
    const routeGroup = routeLayerRef.current;
    if (!map || !pinGroup || !routeGroup) return;

    pinGroup.clearLayers();
    routeGroup.clearLayers();

    if (showRoutes && mappedPlaces.length >= 2) {
      const sortedByTime = [...mappedPlaces].sort((a, b) =>
        (a.visitDate || a.createdAt).localeCompare(b.visitDate || b.createdAt),
      );
      const latlngs = sortedByTime.map((p) => [p.lat!, p.lng!] as [number, number]);
      L.polyline(latlngs, {
        color: "#f6b856",
        weight: 3,
        opacity: 0.78,
        dashArray: "8 10",
      }).addTo(routeGroup);
    }

    for (const place of mappedPlaces) {
      if (place.lat === null || place.lng === null) continue;
      const isActive = selectedPlace?.id === place.id;
      const { cls, emoji } = getPinStyle(place);
      const marker = L.marker([place.lat, place.lng], {
        icon: L.divIcon({
          className: "",
          html: `<div class="sg-map-pin ${cls}${isActive ? " is-active" : ""}"><span>${emoji}</span></div>`,
          iconSize: [34, 34],
          iconAnchor: [17, 34],
        }),
      }).addTo(pinGroup);

      // 未点击时不展示任何名字条，避免遮挡地图视野；仅点击选中后展示
      if (isActive) {
        marker.bindTooltip(place.name, {
          direction: "top",
          offset: [0, -30],
          permanent: true,
        });
      }

      marker.on("click", (ev) => {
        L.DomEvent.stopPropagation(ev);
        if (isActive) {
          setSelectedId(null);
          return;
        }
        setSelectedId(place.id);
        map.flyTo([place.lat!, place.lng!], Math.max(map.getZoom(), 14), { duration: 0.6 });
      });
    }
  }, [mappedPlaces, selectedPlace?.id, showRoutes]);

  const handleApplyHomeBase = async () => {
    const cityTrim = draftCity.trim() || homeBase.city;
    const labelTrim = draftLabel.trim() || cityTrim;
    setSearchingHome(true);
    setHomeFeedback("正在定位新常驻地坐标…");

    // 优先特判默认合肥工业大学翡翠湖校区，保证秒定精准坐标
    if (labelTrim.includes("合肥工业大学") && labelTrim.includes("翡翠湖")) {
      const saved = saveHomeBase({
        city: "合肥",
        label: labelTrim,
        lat: DEFAULT_HOME_BASE.lat,
        lng: DEFAULT_HOME_BASE.lng,
      });
      setHomeBase(saved);
      setScope("city");
      setSearchingHome(false);
      setHomeFeedback("");
      setHomeModalOpen(false);
      return;
    }

    const query = labelTrim.includes(cityTrim) ? labelTrim : `${cityTrim} ${labelTrim}`;
    const found = await searchPlaceLocation(query);
    setSearchingHome(false);

    if (found) {
      const saved = saveHomeBase({
        city: normalizeCityName(cityTrim || found.city),
        label: labelTrim,
        lat: found.lat,
        lng: found.lng,
      });
      setHomeBase(saved);
      setScope("city");
      setHomeFeedback("");
      setHomeModalOpen(false);
    } else {
      const quick = QUICK_CITIES.find((c) => c.name === normalizeCityName(cityTrim));
      if (quick) {
        const saved = saveHomeBase({
          city: quick.name,
          label: labelTrim,
          lat: quick.center[0],
          lng: quick.center[1],
        });
        setHomeBase(saved);
        setScope("city");
        setHomeFeedback("");
        setHomeModalOpen(false);
      } else {
        setHomeFeedback("没搜到这个精确地点，可以点下方「在地图上点选常驻地」直接落点！");
      }
    }
  };

  return (
    <div className={`atlas-full-wrap${pickingHomeOnMap ? " is-picking-home" : ""}`}>
      <div ref={mapElRef} className="sg-leaflet-box" aria-label="复古寻味航海星图" />

      {/* 顶部轻浮航海日志条：单城市常驻地 ↔ 全球足迹 一键切换 */}
      <div className="atlas-hud-top">
        <div className="atlas-glass-strip">
          <button
            type="button"
            className={`sg-chip${scope === "city" ? " is-active" : ""}`}
            style={{ padding: "5px 12px", fontSize: 12.5 }}
            onClick={() => setScope("city")}
          >
            🏙️ 当前城市：{homeBase.city}
          </button>
          <button
            type="button"
            className={`sg-chip${scope === "global" ? " is-active" : ""}`}
            style={{ padding: "5px 12px", fontSize: 12.5 }}
            onClick={() => setScope("global")}
          >
            🌍 全球足迹（{cityPortals.length}城）
          </button>
          <button
            type="button"
            className="sg-chip"
            style={{ padding: "5px 11px", fontSize: 12, borderColor: "rgba(255,214,132,0.65)", color: "#ffe5a8" }}
            onClick={() => {
              setDraftCity(homeBase.city);
              setDraftLabel(homeBase.label);
              setHomeFeedback("");
              setHomeModalOpen(true);
            }}
          >
            🏠 改常驻地
          </button>
        </div>

        <div className="atlas-glass-strip">
          {(
            [
              ["all", "全部"],
              ["top", "👑 好吃"],
              ["visited", "❤️ 已吃"],
              ["wishlist", "⭐ 待吃"],
              ["avoid", "⚡ 避雷"],
            ] as Array<[MapFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`sg-chip${filter === key ? " is-active" : ""}`}
              style={{ padding: "4px 10px", fontSize: 12 }}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="atlas-glass-strip">
          {scope === "city" ? (
            <button
              type="button"
              className="sg-chip"
              style={{ padding: "4px 10px", fontSize: 12 }}
              onClick={() => mapRef.current?.flyTo([homeBase.lat, homeBase.lng], 14, { duration: 0.65 })}
            >
              🎯 回{homeBase.label.length > 8 ? "常驻地" : homeBase.label}
            </button>
          ) : (
            cityPortals.slice(0, 4).map((city) => (
              <button
                key={city.name}
                type="button"
                className="sg-chip"
                style={{ padding: "4px 10px", fontSize: 12 }}
                onClick={() => mapRef.current?.flyTo([city.lat, city.lng], 12, { duration: 0.7 })}
              >
                ✈️ {city.name} ({city.count})
              </button>
            ))
          )}
          <button
            type="button"
            className={`sg-chip${showRoutes ? " is-active" : ""}`}
            style={{ padding: "4px 10px", fontSize: 12 }}
            onClick={() => setShowRoutes((v) => !v)}
          >
            ✨ {showRoutes ? "隐藏航线" : "连线航线"}
          </button>
        </div>
      </div>

      {/* 点选新常驻地提示横幅 */}
      {pickingHomeOnMap ? (
        <div className="atlas-pick-banner">
          <span>📍 请在地图上直接点击你们的新常驻地位置（如学校、新家或酒店）</span>
          <button
            type="button"
            className="sg-mini-btn"
            onClick={() => setPickingHomeOnMap(false)}
          >
            取消
          </button>
        </div>
      ) : tileNotice ? (
        <div
          style={{
            position: "absolute",
            top: 68,
            left: 56,
            zIndex: 620,
            padding: "6px 14px",
            borderRadius: 999,
            background: "rgba(24,32,54,0.88)",
            border: "1px solid rgba(255,216,142,0.45)",
            color: "#ffe4b5",
            fontSize: 12.5,
            fontWeight: 600,
          }}
        >
          {tileNotice}
        </div>
      ) : null}

      {/* 左下可收起/展开的口袋寻味清单 */}
      <div className="atlas-pocket-drawer">
        <button
          type="button"
          style={{
            width: "100%",
            padding: "11px 16px",
            background: "transparent",
            border: "none",
            color: "#ffe8bd",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            cursor: "pointer",
            fontWeight: 700,
            fontSize: 13,
          }}
          onClick={() => setPocketOpen((v) => !v)}
        >
          <span>
            📜 {scope === "city" ? `${homeBase.city}口袋清单` : "全球寻味清单"}（{filtered.length} 家）
          </span>
          <span>{pocketOpen ? "▾ 收起" : "▴ 展开"}</span>
        </button>

        {pocketOpen ? (
          <div style={{ overflowY: "auto", padding: "0 10px 10px", display: "flex", flexDirection: "column", gap: 7 }}>
            {!filtered.length ? (
              <div style={{ padding: 14, textAlign: "center", fontSize: 12.5, opacity: 0.85, display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }}>
                <span>
                  {scope === "city"
                    ? `${homeBase.city}还没有标记美食足迹，快去记下「${homeBase.label}」附近的第一家宝藏店吧！`
                    : "暂无记录"}
                </span>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" className="sg-mini-btn accent" onClick={onAdd}>
                    + 记一家{homeBase.city}好店
                  </button>
                  {scope === "city" ? (
                    <button type="button" className="sg-mini-btn" onClick={() => setScope("global")}>
                      🌍 看全球足迹
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (
              filtered.map((place) => (
                <button
                  key={place.id}
                  type="button"
                  className={`sg-map-item${selectedPlace?.id === place.id ? " is-selected" : ""}`}
                  style={{ padding: "9px 11px" }}
                  onClick={() => {
                    setSelectedId(place.id);
                    if (place.lat !== null && place.lng !== null) {
                      mapRef.current?.flyTo([place.lat, place.lng], 15, { duration: 0.65 });
                    }
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 13 }}>
                    <strong style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {getPinStyle(place).emoji} {place.name}
                    </strong>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                      {getRatingPendingInfo(place).anyMissing ? (
                        <span className="atlas-pending-tag">待打分</span>
                      ) : null}
                      <small>{place.city || place.cuisine}</small>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        ) : null}
      </div>

      {/* 右下复古带邮戳明信片详情卡（当前城市暂无店时显示常驻地欢迎明信片） */}
      {selectedPlace ? (
        <div className="atlas-postcard">
          <div className="atlas-postmark" aria-hidden="true">
            <span>{getCuisineEmoji(selectedPlace.cuisine)}</span>
            <small style={{ fontSize: 9, color: "#9c4e36", fontWeight: 800 }}>
              {getPinStyle(selectedPlace).tag}
            </small>
          </div>

          <small style={{ color: "#b6684c", fontWeight: 800, letterSpacing: "0.08em" }}>
            POSTCARD · {selectedPlace.city || "寻味足迹"}
          </small>
          <h3 style={{ margin: "4px 66px 6px 0", fontSize: 19, color: "#4c2d24" }}>
            {selectedPlace.name}
          </h3>

          <div style={{ fontSize: 12.5, color: "#765045", display: "flex", flexWrap: "wrap", gap: 8 }}>
            <span>🍽️ {selectedPlace.cuisine}</span>
            {selectedPlace.avgCost !== null ? <span>💰 人均 ¥{selectedPlace.avgCost}</span> : null}
            {getCombinedRating(selectedPlace) ? (
              <span>⭐ {getCombinedRating(selectedPlace)} 分</span>
            ) : null}
          </div>

          {selectedPlace.city || selectedPlace.address ? (
            <p style={{ margin: "8px 0 6px", fontSize: 12.5, color: "#68443a" }}>
              📍 {[selectedPlace.city, selectedPlace.address].filter(Boolean).join(" · ")}
            </p>
          ) : null}

          {selectedPlace.status === "visited" ? (
            <div className="atlas-postcard-raters">
              <InlineStarRater
                who="lu"
                compact
                value={selectedPlace.luRating}
                onRate={(next) => onRate(selectedPlace, { luRating: next })}
              />
              <InlineStarRater
                who="ran"
                compact
                value={selectedPlace.ranRating}
                onRate={(next) => onRate(selectedPlace, { ranRating: next })}
              />
            </div>
          ) : null}

          {selectedPlace.note ? (
            <p
              style={{
                margin: "6px 0 10px",
                padding: "8px 10px",
                borderRadius: 10,
                background: "rgba(255,255,255,0.72)",
                fontFamily: '"KaiTi", "STKaiti", serif',
                fontSize: 14.5,
                lineHeight: 1.55,
                color: "#52352c",
              }}
            >
              “{selectedPlace.note}”
            </p>
          ) : null}

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <a
              className="sg-cta-btn"
              style={{ textDecoration: "none", padding: "7px 14px", fontSize: 12.5 }}
              href={getAmapUrl(selectedPlace)}
              target="_blank"
              rel="noreferrer"
            >
              🧭 高德出发
            </a>
            <button
              type="button"
              className="sg-mini-btn"
              style={{ background: "#fff", color: "#5c3930" }}
              onClick={() => onEdit(selectedPlace)}
            >
              ✏️ 编辑 / 改标点
            </button>
            <button
              type="button"
              className="sg-mini-btn"
              style={{ background: "rgba(255,255,255,0.72)", color: "#7a5347" }}
              onClick={() => setSelectedId(null)}
            >
              收起
            </button>
          </div>
        </div>
      ) : scope === "city" && mappedPlaces.length === 0 ? (
        <div className="atlas-postcard">
          <div className="atlas-postmark" aria-hidden="true">
            <span>🏠</span>
            <small style={{ fontSize: 9, color: "#9c4e36", fontWeight: 800 }}>常驻地</small>
          </div>
          <small style={{ color: "#b6684c", fontWeight: 800, letterSpacing: "0.08em" }}>
            HOME BASE · {homeBase.city}
          </small>
          <h3 style={{ margin: "4px 66px 6px 0", fontSize: 18, color: "#4c2d24" }}>
            {homeBase.label}
          </h3>
          <p style={{ margin: "6px 0 12px", fontSize: 13, color: "#6c483d", lineHeight: 1.6 }}>
            已为你把地图中心锁定在常驻地周边！当前「{homeBase.city}」还没有标点记录，快记下周边第一家好吃的店，或切去全球足迹看看其他城市~
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="sg-cta-btn" onClick={onAdd}>
              + 记一家{homeBase.city}餐厅
            </button>
            <button
              type="button"
              className="sg-mini-btn"
              style={{ background: "#fff", color: "#5c3930" }}
              onClick={() => setScope("global")}
            >
              🌍 切换全球足迹
            </button>
          </div>
        </div>
      ) : null}

      {/* 设置常驻地弹窗（可随时切换城市与具体中心点，如以后换城市生活/旅游） */}
      {homeModalOpen ? (
        <div
          className="sg-pavilion-backdrop"
          style={{ zIndex: 700 }}
          onClick={() => setHomeModalOpen(false)}
        >
          <div className="wish-scroll-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <small style={{ color: "#b66b52", fontWeight: 700, letterSpacing: "0.1em" }}>
                  HOME BASE SETTINGS
                </small>
                <h3 style={{ margin: "4px 0 0", fontSize: 21, color: "#4e2f28" }}>
                  🏠 设置当前常驻地
                </h3>
              </div>
              <button
                type="button"
                className="sg-mini-btn"
                style={{ color: "#5c3930" }}
                onClick={() => setHomeModalOpen(false)}
              >
                ✕ 关闭
              </button>
            </div>

            <p style={{ margin: 0, fontSize: 13, color: "#6c4a3f", lineHeight: 1.55 }}>
              设置后，每次打开「美食足迹」或记新店打开地图选点，都会自动以这里为默认中心（以后去上海生活或去外地旅游随时可改）。
            </p>

            <div className="sg-chip-row">
              <button
                type="button"
                className="sg-chip"
                style={{ fontSize: 12, padding: "4px 10px" }}
                onClick={() => {
                  setDraftCity("合肥");
                  setDraftLabel("合肥工业大学翡翠湖校区");
                }}
              >
                🎓 合工大翡翠湖校区
              </button>
              {QUICK_CITIES.slice(0, 7).map((c) => (
                <button
                  key={c.name}
                  type="button"
                  className={`sg-chip${draftCity === c.name ? " is-active" : ""}`}
                  style={{ fontSize: 12, padding: "4px 10px" }}
                  onClick={() => {
                    setDraftCity(c.name);
                    if (c.name === "合肥") setDraftLabel("合肥工业大学翡翠湖校区");
                    else setDraftLabel(`${c.name}市中心`);
                  }}
                >
                  {c.name}
                </button>
              ))}
            </div>

            <label className="sg-field" style={{ color: "#54352e" }}>
              <span>常驻城市</span>
              <input
                className="sg-input"
                style={{ background: "#fff", color: "#4d312c" }}
                value={draftCity}
                onChange={(e) => setDraftCity(e.target.value)}
                placeholder="例如：合肥、上海、杭州"
              />
            </label>

            <label className="sg-field" style={{ color: "#54352e" }}>
              <span>常驻中心地名（学校 / 商圈 / 小区 · 支持实时下拉选择）</span>
              <div className="sg-poi-search-wrap">
                <input
                  className="sg-input"
                  style={{ background: "#fff", color: "#4d312c" }}
                  value={draftLabel}
                  onFocus={() => {
                    if (homeSuggestions.length > 0) setHomeDropdownOpen(true);
                  }}
                  onChange={(e) => setDraftLabel(e.target.value)}
                  placeholder="例如：合肥工业大学翡翠湖校区、上海徐家汇"
                />
                {homeDropdownOpen && homeSuggestions.length > 0 ? (
                  <div className="sg-poi-dropdown" style={{ background: "#fffdf9", color: "#4d312c" }}>
                    {homeSuggestions.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="sg-poi-option"
                        onClick={() => {
                          const saved = saveHomeBase({
                            city: item.city || draftCity || homeBase.city,
                            label: item.name,
                            lat: item.lat,
                            lng: item.lng,
                          });
                          setHomeBase(saved);
                          setDraftCity(saved.city);
                          setDraftLabel(saved.label);
                          setScope("city");
                          setHomeDropdownOpen(false);
                          setHomeModalOpen(false);
                        }}
                      >
                        <div className="sg-poi-option-title">
                          <strong>📍 {item.name}</strong>
                          {item.city ? <span className="sg-poi-city-tag">{item.city}</span> : null}
                        </div>
                        <small className="sg-poi-option-addr">
                          {[item.district, item.address].filter(Boolean).join(" · ")}
                        </small>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </label>

            {homeFeedback ? (
              <small style={{ color: "#c24b60", fontWeight: 600 }}>{homeFeedback}</small>
            ) : null}

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
              <button
                type="button"
                className="sg-cta-btn"
                disabled={searchingHome}
                onClick={() => void handleApplyHomeBase()}
              >
                {searchingHome ? "定位中…" : "💾 保存并设为默认中心"}
              </button>
              <button
                type="button"
                className="sg-mini-btn"
                style={{ background: "#fff", color: "#5c3930" }}
                onClick={() => {
                  setHomeModalOpen(false);
                  setPickingHomeOnMap(true);
                }}
              >
                📍 直接在地图上点选常驻地
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
