import { useCallback, useEffect, useState } from "react";
import type { RealtimePostgresChangesPayload, User } from "@supabase/supabase-js";
import { COUPLE_ID, supabase } from "../lib/supabase";
import {
  appendFoodPlacePhotos,
  createFoodPlace,
  deleteFoodPlace,
  incrementFoodVisitCount,
  listFoodPlaces,
  mapFoodPlaceRow,
  MAX_FOOD_PHOTOS,
  preloadFoodImages,
  updateFoodPlace,
  updateFoodPlaceRatings,
  type FoodPlaceRow,
} from "../services/foodService";
import type { FoodInput, FoodPlace, WishItem } from "../types";
import { createId } from "../utils/date";

/** 本地 DEV 预览模式下的示例餐厅（仅在未登录预览时生效，不写入云端） */
const PREVIEW_SAMPLE_PLACES: FoodPlace[] = [
  {
    id: "sample-food-1",
    coupleId: COUPLE_ID,
    name: "阿婆手作瘦肉丸老铺",
    cuisine: "小吃",
    status: "visited",
    tier: "top",
    city: "杭州",
    address: "杭州市上城区河坊街口巷子 18 号",
    lat: 30.2406,
    lng: 120.1711,
    luRating: 5,
    ranRating: 5,
    avgCost: 26,
    visitDate: "2026-10-14",
    visitCount: 4,
    avoidReason: "",
    note: "小冉每次来都要点双份醋辣瘦肉丸，汤头超鲜超暖胃！",
    createdAt: "2026-10-14T11:30:00Z",
    updatedAt: "2026-11-20T12:00:00Z",
  },
  {
    id: "sample-food-2",
    coupleId: COUPLE_ID,
    name: "星光炭火和牛烤肉馆",
    cuisine: "烤肉",
    status: "visited",
    tier: "top",
    city: "杭州",
    address: "杭州市西湖区湖滨银泰 in77 C 区 3 楼",
    lat: 30.2562,
    lng: 120.1636,
    luRating: 5,
    ranRating: 5,
    avgCost: 168,
    visitDate: "2026-11-08",
    visitCount: 2,
    avoidReason: "",
    note: "帮烤小哥火候拿捏得超好，牛小排配菠萝绝了，下次纪念日还来。",
    createdAt: "2026-11-08T18:20:00Z",
    updatedAt: "2026-11-08T19:40:00Z",
  },
  {
    id: "sample-food-3",
    coupleId: COUPLE_ID,
    name: "山野红油老火锅",
    cuisine: "火锅",
    status: "visited",
    tier: "normal",
    city: "成都",
    address: "成都市锦江区春熙路太古里东巷 9 号",
    lat: 30.6537,
    lng: 104.0815,
    luRating: 4,
    ranRating: null,
    avgCost: 118,
    visitDate: "2026-09-21",
    visitCount: 1,
    avoidReason: "",
    note: "牛油锅底越煮越香，冰汤圆解辣一级棒。",
    createdAt: "2026-09-21T19:00:00Z",
    updatedAt: "2026-09-21T20:10:00Z",
  },
  {
    id: "sample-food-4",
    coupleId: COUPLE_ID,
    name: "某网红排队长龙奶油意面",
    cuisine: "漂亮饭",
    status: "visited",
    tier: "avoid",
    city: "上海",
    address: "上海市静安区安福路某弄堂",
    lat: 31.2137,
    lng: 121.4418,
    luRating: 2,
    ranRating: 2,
    avgCost: 155,
    visitDate: "2026-08-19",
    visitCount: 1,
    avoidReason: "排队一小时结果酱汁偏腻且份量极小，性价比低，下次不再踩雷。",
    note: "拍照是好看，但味道实在对不起排队时长。",
    createdAt: "2026-08-19T13:10:00Z",
    updatedAt: "2026-08-19T14:20:00Z",
  },
  {
    id: "sample-food-5",
    coupleId: COUPLE_ID,
    name: "云朵法式落日 Bistro",
    cuisine: "漂亮饭",
    status: "wishlist",
    tier: "normal",
    city: "上海",
    address: "上海市黄浦区外滩圆明园路露台",
    lat: 31.2422,
    lng: 121.4875,
    luRating: null,
    ranRating: null,
    avgCost: 220,
    visitDate: "",
    visitCount: 0,
    avoidReason: "",
    note: "落日时候去露台吃惠灵顿牛排，超适合小冉拍美照！",
    createdAt: "2026-12-01T10:00:00Z",
    updatedAt: "2026-12-01T10:00:00Z",
  },
  {
    id: "sample-food-6",
    coupleId: COUPLE_ID,
    name: "海鲜放题·雪蟹和牛自助",
    cuisine: "自助",
    status: "wishlist",
    tier: "normal",
    city: "杭州",
    address: "杭州市滨江区龙湖天街 5 楼",
    lat: 30.2098,
    lng: 120.2121,
    luRating: null,
    ranRating: null,
    avgCost: 249,
    visitDate: "",
    visitCount: 0,
    avoidReason: "",
    note: "周末饿一整天一起去扶墙进扶墙出！",
    createdAt: "2026-12-05T15:00:00Z",
    updatedAt: "2026-12-05T15:00:00Z",
  },
];

export function getCombinedRating(place: FoodPlace): number | null {
  const scores = [place.luRating, place.ranRating].filter(
    (s): s is number => typeof s === "number" && Number.isFinite(s),
  );
  if (!scores.length) return null;
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  return Math.round(avg * 10) / 10;
}

export function useFoodPlaces(user: User | null, enabled: boolean) {
  const isCloudMode = Boolean(enabled && user);
  const [places, setPlaces] = useState<FoodPlace[]>(() =>
    isCloudMode ? [] : PREVIEW_SAMPLE_PLACES,
  );
  const [loading, setLoading] = useState<boolean>(isCloudMode);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!isCloudMode) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const list = await listFoodPlaces();
      setPlaces(list);
      // 拿到云端餐厅列表后，在浏览器空闲时静默预加载各店封面，进记忆小馆直接秒出图
      const coverUrls = list.map((item) => item.coverImage).filter(Boolean);
      if (coverUrls.length > 0) {
        const runPreload = () => preloadFoodImages(coverUrls, 10);
        const ric = (
          window as Window & {
            requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
          }
        ).requestIdleCallback;
        if (typeof ric === "function") {
          ric(runPreload, { timeout: 1200 });
        } else {
          window.setTimeout(runPreload, 220);
        }
      }
    } catch (err) {
      console.error("[FoodPlaces] load failed", err);
      setError(err instanceof Error ? err.message : "加载美食记录失败");
    } finally {
      setLoading(false);
    }
  }, [isCloudMode]);

  useEffect(() => {
    if (isCloudMode) {
      void refresh();
    } else {
      setPlaces(PREVIEW_SAMPLE_PLACES);
      setLoading(false);
    }
  }, [isCloudMode, refresh]);

  // 订阅 Supabase Realtime：小芦和小冉同时在线打分/加店/贴图/盖章时，无需刷新双方屏幕实时同步！
  useEffect(() => {
    if (!isCloudMode || !supabase) return;
    const client = supabase;
    const channel = client
      .channel(`food_places:${COUPLE_ID}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "food_places",
          filter: `couple_id=eq.${COUPLE_ID}`,
        },
        (payload: RealtimePostgresChangesPayload<FoodPlaceRow>) => {
          if (payload.eventType === "INSERT") {
            void mapFoodPlaceRow(payload.new).then((nextPlace) => {
              setPlaces((prev) => [
                nextPlace,
                ...prev.filter((item) => item.id !== nextPlace.id),
              ]);
            });
            return;
          }

          if (payload.eventType === "UPDATE") {
            void mapFoodPlaceRow(payload.new).then((nextPlace) => {
              setPlaces((prev) => {
                const exists = prev.some((item) => item.id === nextPlace.id);
                if (!exists) return [nextPlace, ...prev];
                return prev.map((item) => (item.id === nextPlace.id ? nextPlace : item));
              });
            });
            return;
          }

          if (payload.eventType === "DELETE") {
            const removedId = (payload.old as Partial<FoodPlaceRow> | null)?.id;
            if (removedId) {
              setPlaces((prev) => prev.filter((item) => item.id !== removedId));
            }
          }
        },
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [isCloudMode]);

  const addPlace = useCallback(
    async (input: FoodInput): Promise<FoodPlace> => {
      if (isCloudMode && user) {
        const created = await createFoodPlace(input, user);
        setPlaces((prev) => [created, ...prev]);
        return created;
      }

      // 本地预览模式模拟新增（不写云端）
      const nowIso = new Date().toISOString();
      const files = [
        ...(input.newPhotoFiles || []),
        ...(input.coverFile ? [input.coverFile] : []),
      ].slice(0, MAX_FOOD_PHOTOS);
      const previewPhotos = files.map((f) => URL.createObjectURL(f));
      const localRecord: FoodPlace = {
        id: createId("food"),
        coupleId: COUPLE_ID,
        name: input.name.trim(),
        cuisine: input.cuisine.trim() || "其他",
        status: input.status,
        tier: input.status === "visited" ? input.tier : "normal",
        city: input.city.trim(),
        address: input.address.trim(),
        lat: input.lat,
        lng: input.lng,
        luRating: input.status === "visited" ? input.luRating : null,
        ranRating: input.status === "visited" ? input.ranRating : null,
        avgCost: input.avgCost,
        visitDate: input.status === "visited" ? input.visitDate : "",
        visitCount: input.status === "visited" ? Math.max(1, input.visitCount || 1) : 0,
        avoidReason: input.status === "visited" && input.tier === "avoid" ? input.avoidReason.trim() : "",
        note: input.note.trim(),
        coverImage: previewPhotos[0] || undefined,
        photos: previewPhotos,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setPlaces((prev) => [localRecord, ...prev]);
      return localRecord;
    },
    [isCloudMode, user],
  );

  const editPlace = useCallback(
    async (place: FoodPlace, input: FoodInput): Promise<FoodPlace> => {
      if (isCloudMode && user) {
        const updated = await updateFoodPlace(place, input, user);
        setPlaces((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        return updated;
      }

      const nowIso = new Date().toISOString();
      const existingUrls = place.photos?.length
        ? place.photos
        : place.coverImage
          ? [place.coverImage]
          : [];
      const keptUrls =
        input.keepPreviewUrls !== undefined
          ? input.keepPreviewUrls
          : input.removeCover
            ? []
            : existingUrls;
      const newFiles = [
        ...(input.newPhotoFiles || []),
        ...(input.coverFile ? [input.coverFile] : []),
      ];
      const nextPhotos = [
        ...keptUrls,
        ...newFiles.map((f) => URL.createObjectURL(f)),
      ].slice(0, MAX_FOOD_PHOTOS);
      const updated: FoodPlace = {
        ...place,
        name: input.name.trim(),
        cuisine: input.cuisine.trim() || "其他",
        status: input.status,
        tier: input.status === "visited" ? input.tier : "normal",
        city: input.city.trim(),
        address: input.address.trim(),
        lat: input.lat,
        lng: input.lng,
        luRating: input.status === "visited" ? input.luRating : null,
        ranRating: input.status === "visited" ? input.ranRating : null,
        avgCost: input.avgCost,
        visitDate: input.status === "visited" ? input.visitDate : "",
        visitCount: input.status === "visited" ? Math.max(1, input.visitCount || 1) : 0,
        avoidReason: input.status === "visited" && input.tier === "avoid" ? input.avoidReason.trim() : "",
        note: input.note.trim(),
        coverImage: nextPhotos[0] || undefined,
        photos: nextPhotos,
        updatedAt: nowIso,
      };
      setPlaces((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      return updated;
    },
    [isCloudMode, user],
  );

  const addPhotos = useCallback(
    async (place: FoodPlace, files: File[]): Promise<FoodPlace> => {
      if (!files.length) return place;
      if (isCloudMode && user) {
        const updated = await appendFoodPlacePhotos(place, files, user);
        setPlaces((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        return updated;
      }

      const existing = place.photos?.length
        ? place.photos
        : place.coverImage
          ? [place.coverImage]
          : [];
      const remain = Math.max(0, MAX_FOOD_PHOTOS - existing.length);
      if (remain === 0) {
        throw new Error(`每家店最多可贴 ${MAX_FOOD_PHOTOS} 张美照哦~`);
      }
      const nextPhotos = [
        ...existing,
        ...files.slice(0, remain).map((f) => URL.createObjectURL(f)),
      ];
      const updated: FoodPlace = {
        ...place,
        coverImage: nextPhotos[0] || undefined,
        photos: nextPhotos,
        updatedAt: new Date().toISOString(),
      };
      setPlaces((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      return updated;
    },
    [isCloudMode, user],
  );

  const ratePlace = useCallback(
    async (
      place: FoodPlace,
      patch: { luRating?: number | null; ranRating?: number | null },
    ): Promise<FoodPlace> => {
      if (isCloudMode && user) {
        const updated = await updateFoodPlaceRatings(place, patch);
        setPlaces((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        return updated;
      }

      const updated: FoodPlace = {
        ...place,
        luRating: "luRating" in patch ? (patch.luRating ?? null) : place.luRating,
        ranRating: "ranRating" in patch ? (patch.ranRating ?? null) : place.ranRating,
        updatedAt: new Date().toISOString(),
      };
      setPlaces((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      return updated;
    },
    [isCloudMode, user],
  );

  const visitAgain = useCallback(
    async (place: FoodPlace): Promise<FoodPlace> => {
      if (isCloudMode && user) {
        const updated = await incrementFoodVisitCount(place);
        setPlaces((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        return updated;
      }

      const today = new Date().toISOString().slice(0, 10);
      const updated: FoodPlace = {
        ...place,
        visitCount: Math.max(1, place.visitCount || 1) + 1,
        visitDate: today,
        updatedAt: new Date().toISOString(),
      };
      setPlaces((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      return updated;
    },
    [isCloudMode, user],
  );

  const removePlace = useCallback(
    async (place: FoodPlace): Promise<void> => {
      if (isCloudMode && user) {
        await deleteFoodPlace(place);
      }
      setPlaces((prev) => prev.filter((item) => item.id !== place.id));
    },
    [isCloudMode, user],
  );

  const importLegacyWishes = useCallback(
    async (legacyFoodWishes: WishItem[]): Promise<number> => {
      if (!legacyFoodWishes.length) return 0;
      const existingNames = new Set(places.map((p) => p.name.trim()));
      const candidates = legacyFoodWishes.filter(
        (w) => w.category === "food" && w.title.trim() && !existingNames.has(w.title.trim()),
      );
      let imported = 0;
      for (const item of candidates) {
        const score = typeof item.rating === "number" && item.rating >= 1 && item.rating <= 5 ? item.rating : null;
        await addPlace({
          name: item.title.trim(),
          cuisine: item.cuisine?.trim() || "其他",
          status: item.completed ? "visited" : "wishlist",
          tier: item.completed && score !== null ? (score >= 4 ? "top" : score <= 2 ? "avoid" : "normal") : "normal",
          city: "",
          address: item.address?.trim() || "",
          lat: item.point ? item.point[0] : null,
          lng: item.point ? item.point[1] : null,
          luRating: score,
          ranRating: score,
          avgCost: null,
          visitDate: item.visitDate || "",
          visitCount: item.completed ? 1 : 0,
          avoidReason: item.completed && score !== null && score <= 2 ? item.note : "",
          note: item.note || "",
        });
        imported += 1;
      }
      return imported;
    },
    [addPlace, places],
  );

  return {
    places,
    loading,
    error,
    isCloudMode,
    refresh,
    addPlace,
    editPlace,
    addPhotos,
    ratePlace,
    visitAgain,
    removePlace,
    importLegacyWishes,
  };
}
