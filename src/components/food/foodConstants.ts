import L from "leaflet";
import type { FoodPlace } from "../../types";

export const FOOD_CUISINES = [
  "烤肉",
  "烧烤",
  "自助",
  "火锅",
  "漂亮饭",
  "小吃",
  "甜品",
  "日料",
  "川湘菜",
  "奶茶咖啡",
  "家常菜",
] as const;

const CUSTOM_CUISINES_STORAGE_KEY = "xiaoran_xiaolu_custom_cuisines_v1";
const CUISINE_PREFS_STORAGE_KEY = "xiaoran_xiaolu_cuisine_prefs_v2";

interface CuisinePrefs {
  order: string[];
  hidden: string[];
}

function readCuisinePrefs(): CuisinePrefs {
  if (typeof window === "undefined") {
    return { order: [...FOOD_CUISINES], hidden: [] };
  }
  try {
    const raw = window.localStorage.getItem(CUISINE_PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CuisinePrefs>;
      const order = Array.isArray(parsed.order)
        ? Array.from(
            new Set(
              parsed.order
                .filter((v): v is string => typeof v === "string")
                .map((v) => v.trim())
                .filter(Boolean),
            ),
          )
        : [...FOOD_CUISINES];
      const hidden = Array.isArray(parsed.hidden)
        ? Array.from(
            new Set(
              parsed.hidden
                .filter((v): v is string => typeof v === "string")
                .map((v) => v.trim())
                .filter(Boolean),
            ),
          )
        : [];
      return { order, hidden };
    }
    // 兼容迁移旧版 v1 自定义类型
    const legacyRaw = window.localStorage.getItem(CUSTOM_CUISINES_STORAGE_KEY);
    const legacy = legacyRaw ? (JSON.parse(legacyRaw) as unknown) : [];
    const extras = Array.isArray(legacy)
      ? legacy
          .filter((v): v is string => typeof v === "string")
          .map((v) => v.trim())
          .filter(Boolean)
      : [];
    return {
      order: Array.from(new Set([...FOOD_CUISINES, ...extras])),
      hidden: [],
    };
  } catch {
    return { order: [...FOOD_CUISINES], hidden: [] };
  }
}

function writeCuisinePrefs(prefs: CuisinePrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CUISINE_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // 忽略本地存储写入限制
  }
}

/** 合并用户自定义顺序、屏蔽名单与云端已有类型，返回最终可展示的标签列表 */
export function resolveCuisineList(existingCuisines: string[] = []): string[] {
  const prefs = readCuisinePrefs();
  const hiddenSet = new Set(prefs.hidden);
  const merged = [...prefs.order];
  const seen = new Set(merged);

  for (const raw of existingCuisines) {
    const clean = raw.trim();
    if (clean && !seen.has(clean) && !hiddenSet.has(clean)) {
      seen.add(clean);
      merged.push(clean);
    }
  }
  return merged.filter((tag) => !hiddenSet.has(tag));
}

export function saveCuisineOrder(nextOrder: string[]): string[] {
  const prefs = readCuisinePrefs();
  const cleanOrder = Array.from(
    new Set(nextOrder.map((v) => v.trim()).filter(Boolean)),
  );
  const hidden = prefs.hidden.filter((h) => !cleanOrder.includes(h));
  writeCuisinePrefs({ order: cleanOrder, hidden });
  return cleanOrder;
}

export function addCuisineTag(name: string, existingCuisines: string[] = []): string[] {
  const clean = name.trim().slice(0, 24);
  const currentList = resolveCuisineList(existingCuisines);
  if (!clean) return currentList;
  const prefs = readCuisinePrefs();
  const nextOrder = Array.from(new Set([...currentList, clean]));
  const nextHidden = prefs.hidden.filter((h) => h !== clean);
  writeCuisinePrefs({ order: nextOrder, hidden: nextHidden });
  return nextOrder;
}

export function deleteCuisineTag(name: string, existingCuisines: string[] = []): string[] {
  const clean = name.trim();
  const currentList = resolveCuisineList(existingCuisines);
  if (!clean) return currentList;
  const prefs = readCuisinePrefs();
  const nextOrder = currentList.filter((t) => t !== clean);
  const nextHidden = Array.from(new Set([...prefs.hidden, clean]));
  writeCuisinePrefs({ order: nextOrder, hidden: nextHidden });
  return nextOrder;
}

export function resetCuisinePrefs(): string[] {
  const defaults = [...FOOD_CUISINES];
  writeCuisinePrefs({ order: defaults, hidden: [] });
  return defaults;
}

/** 细腻跟手的 Leaflet 丝滑缩放与惯性拖拽配置（全屏美食足迹与表单选点小地图共用） */
export const SMOOTH_MAP_OPTIONS: L.MapOptions = {
  zoomControl: true,
  zoomSnap: 0.25,
  zoomDelta: 0.5,
  wheelDebounceTime: 24,
  wheelPxPerZoomLevel: 110,
  zoomAnimation: true,
  fadeAnimation: true,
  markerZoomAnimation: true,
  inertia: true,
  inertiaDeceleration: 2400,
  inertiaMaxSpeed: 1800,
  preferCanvas: true,
};

export interface HomeBase {
  city: string;
  label: string;
  lat: number;
  lng: number;
}

export interface PlaceSuggestion {
  id: string;
  name: string;
  city: string;
  district: string;
  address: string;
  lat: number;
  lng: number;
  isSameCity?: boolean;
}

const HOME_BASE_STORAGE_KEY = "xiaoran_xiaolu_food_home_base_v1";

export const DEFAULT_HOME_BASE: HomeBase = {
  city: "合肥",
  label: "合肥工业大学翡翠湖校区",
  lat: 31.7712,
  lng: 117.2022,
};

export const QUICK_CITIES: Array<{ name: string; center: [number, number] }> = [
  { name: "合肥", center: [31.7712, 117.2022] },
  { name: "上海", center: [31.2304, 121.4737] },
  { name: "杭州", center: [30.252, 120.165] },
  { name: "北京", center: [39.9042, 116.4074] },
  { name: "南京", center: [32.0603, 118.7969] },
  { name: "苏州", center: [31.2989, 120.5853] },
  { name: "成都", center: [30.6586, 104.0648] },
  { name: "重庆", center: [29.563, 106.5516] },
  { name: "广州", center: [23.1291, 113.2644] },
  { name: "深圳", center: [22.5431, 114.0579] },
  { name: "武汉", center: [30.5928, 114.3055] },
  { name: "西安", center: [34.3416, 108.9398] },
  { name: "厦门", center: [24.4798, 118.0894] },
  { name: "长沙", center: [28.2282, 112.9388] },
  { name: "青岛", center: [36.0671, 120.3826] },
];

function getAmapWebKey(): string {
  return (import.meta.env.VITE_AMAP_WEB_KEY as string | undefined)?.trim() || "";
}

export function hasAmapWebKey(): boolean {
  return Boolean(getAmapWebKey());
}

function asStr(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function parseAmapLocation(loc: unknown): [number, number] | null {
  if (typeof loc !== "string" || !loc.includes(",")) return null;
  const [lngStr, latStr] = loc.split(",");
  const lng = Number(lngStr);
  const lat = Number(latStr);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return [lat, lng];
}

function extractCityFromDistrict(district: string, fallbackCity = ""): string {
  const clean = district.trim();
  if (!clean) return fallbackCity.replace(/市$/, "");
  // 匹配直辖市或地级市名（如 北京市朝阳区 -> 北京，安徽省合肥市蜀山区 -> 合肥）
  const direct = clean.match(/^(北京|上海|天津|重庆)/);
  if (direct) return direct[1];
  const cityMatch = clean.match(/(?:省|自治区)?([^省市区县]+?)市/);
  if (cityMatch) return cityMatch[1];
  return fallbackCity.replace(/市$/, "");
}

export function getHomeBase(): HomeBase {
  if (typeof window === "undefined") return DEFAULT_HOME_BASE;
  try {
    const raw = window.localStorage.getItem(HOME_BASE_STORAGE_KEY);
    if (!raw) return DEFAULT_HOME_BASE;
    const parsed = JSON.parse(raw) as Partial<HomeBase>;
    if (
      typeof parsed.city === "string" &&
      parsed.city.trim() &&
      typeof parsed.lat === "number" &&
      Number.isFinite(parsed.lat) &&
      typeof parsed.lng === "number" &&
      Number.isFinite(parsed.lng)
    ) {
      return {
        city: parsed.city.trim(),
        label: (parsed.label || parsed.city).trim(),
        lat: parsed.lat,
        lng: parsed.lng,
      };
    }
  } catch {
    // 忽略损坏的本地存储
  }
  return DEFAULT_HOME_BASE;
}

export function saveHomeBase(base: HomeBase): HomeBase {
  const clean: HomeBase = {
    city: base.city.trim() || DEFAULT_HOME_BASE.city,
    label: base.label.trim() || base.city.trim() || DEFAULT_HOME_BASE.label,
    lat: Number.isFinite(base.lat) ? base.lat : DEFAULT_HOME_BASE.lat,
    lng: Number.isFinite(base.lng) ? base.lng : DEFAULT_HOME_BASE.lng,
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(HOME_BASE_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // 忽略隐私模式写入失败
    }
  }
  return clean;
}

export function getAmapUrl(place: Pick<FoodPlace, "name" | "city" | "address">): string {
  const keyword = [place.city, place.address, place.name].filter(Boolean).join(" ");
  return `https://uri.amap.com/search?view=map&keyword=${encodeURIComponent(keyword)}`;
}

export function getCuisineEmoji(cuisine: string): string {
  if (cuisine.includes("烧烤") || cuisine.includes("撸串") || cuisine.includes("串")) return "🍢";
  if (cuisine.includes("烤肉")) return "🥩";
  if (cuisine.includes("火锅")) return "🍲";
  if (cuisine.includes("自助")) return "🦀";
  if (cuisine.includes("漂亮饭") || cuisine.includes("西餐")) return "🥂";
  if (cuisine.includes("小吃") || cuisine.includes("瘦肉丸")) return "🥟";
  if (cuisine.includes("甜品") || cuisine.includes("蛋糕")) return "🍰";
  if (cuisine.includes("日料") || cuisine.includes("寿司")) return "🍣";
  if (cuisine.includes("奶茶") || cuisine.includes("咖啡")) return "🧋";
  if (cuisine.includes("川") || cuisine.includes("湘")) return "🌶️";
  return "🍽️";
}

export function renderStarsText(score: number | null): string {
  if (!score) return "未打分";
  return "★".repeat(score) + "☆".repeat(Math.max(0, 5 - score));
}

/**
 * 挂载国内直连秒开的高德矢量中文瓦片，若加载出错自动无感回退 OSM 瓦片
 */
export function attachSmartTiles(
  map: L.Map,
  onStatusChange?: (status: "ok" | "fallback" | "error") => void,
) {
  let switchedToFallback = false;
  let errorCount = 0;

  const amapTiles = L.tileLayer(
    "https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}",
    {
      subdomains: ["1", "2", "3", "4"],
      maxZoom: 18,
      maxNativeZoom: 18,
      keepBuffer: 4,
      updateWhenZooming: false,
      updateWhenIdle: false,
      attribution: "&copy; 高德地图",
    },
  );

  const osmTiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    maxNativeZoom: 19,
    keepBuffer: 4,
    updateWhenZooming: false,
    updateWhenIdle: false,
    attribution: "&copy; OpenStreetMap",
  });

  amapTiles.on("tileload", () => {
    onStatusChange?.("ok");
  });

  amapTiles.on("tileerror", () => {
    errorCount += 1;
    if (!switchedToFallback && errorCount >= 3) {
      switchedToFallback = true;
      map.removeLayer(amapTiles);
      osmTiles.addTo(map);
      onStatusChange?.("fallback");
    }
  });

  osmTiles.on("tileerror", () => {
    onStatusChange?.("error");
  });

  amapTiles.addTo(map);
  return () => {
    map.removeLayer(amapTiles);
    map.removeLayer(osmTiles);
  };
}

const POI_CACHE_TTL_MS = 5 * 60 * 1000;
const poiSuggestionCache = new Map<string, { ts: number; items: PlaceSuggestion[] }>();

async function fetchJsonWithTimeout(
  url: string,
  timeoutMs: number,
): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * 地图 App 同款实时下拉联想搜店（极速 inputtips 优先秒出 + 按需补查 place/text + 各自独立超时 + 5 分钟缓存 + 严格按 POI ID 去重）
 */
export async function searchPlaceSuggestions(
  keyword: string,
  preferredCity?: string,
): Promise<PlaceSuggestion[]> {
  const q = keyword.trim();
  if (!q) return [];

  const homeCity = (preferredCity || getHomeBase().city || "").trim().replace(/市$/, "");
  const cacheKey = `${homeCity}::${q.toLowerCase()}`;
  const cached = poiSuggestionCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < POI_CACHE_TTL_MS) {
    return cached.items;
  }

  const amapKey = getAmapWebKey();

  if (amapKey) {
    try {
      const merged: PlaceSuggestion[] = [];
      const seenIds = new Set<string>();
      const seenNames = new Set<string>();

      const pushItem = (item: PlaceSuggestion) => {
        const cleanId = item.id.trim();
        const nameKey = `${item.name.trim()}|${item.city.trim()}`;
        if ((cleanId && seenIds.has(cleanId)) || seenNames.has(nameKey)) return;
        if (cleanId) seenIds.add(cleanId);
        seenNames.add(nameKey);
        merged.push(item);
      };

      // 第 1 步：优先调用极速高德 inputtips（通常 200ms 秒回，独立 6 秒超时）
      const tipsParams = new URLSearchParams({
        key: amapKey,
        keywords: q,
        datatype: "poi",
        ...(homeCity ? { city: homeCity } : {}),
      });
      const tipsRes = await fetchJsonWithTimeout(
        `https://restapi.amap.com/v3/assistant/inputtips?${tipsParams.toString()}`,
        6000,
      );

      if (tipsRes && tipsRes.status === "1" && Array.isArray(tipsRes.tips)) {
        for (const t of tipsRes.tips as Array<Record<string, unknown>>) {
          const coord = parseAmapLocation(t.location);
          const name = asStr(t.name);
          if (!coord || !name) continue;
          const district = asStr(t.district);
          const addr = asStr(t.address);
          const city = extractCityFromDistrict(district, homeCity);
          pushItem({
            id: asStr(t.id) || `tip-${name}-${coord[0]}-${coord[1]}`,
            name,
            city,
            district: district || city,
            address: addr || district || name,
            lat: coord[0],
            lng: coord[1],
            isSameCity: Boolean(homeCity && (city === homeCity || district.includes(homeCity))),
          });
        }
      }

      // 第 2 步：若 inputtips 结果少于 3 条或未命中，再独立补查 place/text（独立 9 秒超时，绝不拖垮已回结果）
      if (merged.length < 3) {
        const poiParams = new URLSearchParams({
          key: amapKey,
          keywords: q,
          offset: "8",
          page: "1",
          extensions: "base",
          ...(homeCity ? { city: homeCity, citylimit: "false" } : {}),
        });
        const poiRes = await fetchJsonWithTimeout(
          `https://restapi.amap.com/v3/place/text?${poiParams.toString()}`,
          9000,
        );

        if (poiRes && poiRes.status === "1" && Array.isArray(poiRes.pois)) {
          for (const p of poiRes.pois as Array<Record<string, unknown>>) {
            const coord = parseAmapLocation(p.location);
            const name = asStr(p.name);
            if (!coord || !name) continue;
            const cityname = asStr(p.cityname).replace(/市$/, "");
            const adname = asStr(p.adname);
            const addr = asStr(p.address);
            const fullAddr = [adname, addr].filter(Boolean).join(" ");
            pushItem({
              id: asStr(p.id) || `poi-${name}-${coord[0]}-${coord[1]}`,
              name,
              city: cityname || extractCityFromDistrict(adname, homeCity),
              district: [cityname, adname].filter(Boolean).join(" · "),
              address: fullAddr || addr || adname || name,
              lat: coord[0],
              lng: coord[1],
              isSameCity: Boolean(homeCity && cityname === homeCity),
            });
          }
        }
      }

      if (merged.length > 0) {
        // 将当前常驻城市（如合肥）的店铺智能置顶，其他城市紧随其后
        merged.sort((a, b) => Number(Boolean(b.isSameCity)) - Number(Boolean(a.isSameCity)));
        const top = merged.slice(0, 8);
        poiSuggestionCache.set(cacheKey, { ts: Date.now(), items: top });
        return top;
      }
    } catch {
      // 网络波动时继续走兜底
    }
  }

  // 兜底：快捷城市匹配
  const quick = QUICK_CITIES.filter((c) => c.name.includes(q) || q.includes(c.name));
  if (quick.length) {
    return quick.slice(0, 5).map((c) => ({
      id: `city-${c.name}`,
      name: `${c.name}市中心`,
      city: c.name,
      district: c.name,
      address: `${c.name}市`,
      lat: c.center[0],
      lng: c.center[1],
      isSameCity: c.name === homeCity,
    }));
  }
  return [];
}

/** 单点快速定位（优先复用高德精准搜索第 1 条） */
export async function searchPlaceLocation(
  query: string,
  preferredCity?: string,
): Promise<{ lat: number; lng: number; city: string; address: string; name?: string } | null> {
  const list = await searchPlaceSuggestions(query, preferredCity);
  if (list.length > 0) {
    const top = list[0];
    return {
      lat: top.lat,
      lng: top.lng,
      city: top.city,
      address: top.address,
      name: top.name,
    };
  }
  return null;
}

/**
 * 地图点击落点逆地理编码（优先高德 regeo，精准返回真实简体中文街道/商圈，彻底告别乱填跨城繁体地名）
 */
export async function reverseGeocodeLocation(
  lat: number,
  lng: number,
): Promise<{ city: string; address: string; poiName?: string } | null> {
  const amapKey = getAmapWebKey();
  if (amapKey) {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 4500);
      const params = new URLSearchParams({
        key: amapKey,
        location: `${lng.toFixed(6)},${lat.toFixed(6)}`,
        extensions: "all",
        radius: "120",
      });
      const res = await fetch(`https://restapi.amap.com/v3/geocode/regeo?${params.toString()}`, {
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      if (!res.ok) return null;
      const data = (await res.json()) as {
        status?: string;
        regeocode?: {
          formatted_address?: string;
          addressComponent?: {
            province?: unknown;
            city?: unknown;
            district?: unknown;
            township?: unknown;
          };
          pois?: Array<{ name?: unknown; address?: unknown }>;
        };
      };
      if (data.status !== "1" || !data.regeocode) return null;
      const comp = data.regeocode.addressComponent || {};
      const province = asStr(comp.province);
      const rawCity = asStr(comp.city) || province;
      const city = rawCity.replace(/市$/, "");
      const district = asStr(comp.district);
      const formatted = asStr(data.regeocode.formatted_address);
      const nearestPoi = asStr(data.regeocode.pois?.[0]?.name);
      const cleanAddr = formatted.replace(province, "").replace(`${city}市`, "").trim();
      return {
        city,
        address: nearestPoi ? `${district}${cleanAddr ? ` ${cleanAddr}` : ""}（近${nearestPoi}）`.trim() : cleanAddr || formatted,
        poiName: nearestPoi || undefined,
      };
    } catch {
      return null;
    }
  }
  return null;
}
