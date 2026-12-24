import type { User } from "@supabase/supabase-js";
import { COUPLE_ID, PHOTO_BUCKET, supabase } from "../lib/supabase";
import type { FoodInput, FoodPlace, FoodStatus, FoodTier } from "../types";

export const MAX_FOOD_PHOTOS = 12;

const SIGNED_URL_TTL_SECONDS = 60 * 60 * 24; // 24 小时稳定签名，极大提高浏览器磁盘缓存命中率
const SIGNED_CACHE_KEY = "sg_food_signed_urls_v1";
const SIGNED_REFRESH_BUFFER_MS = 60 * 60 * 1000; // 距过期不足 1 小时才刷新签名

interface CachedSignedEntry {
  url: string;
  expiresAt: number;
}

/** 内存级已解码图片记录（命中后跳过显影占位直接零闪烁秒显） */
const decodedImageUrlSet = new Set<string>();
const inflightPreloadSet = new Set<string>();

export function isFoodImageDecoded(url?: string | null): boolean {
  return Boolean(url && decodedImageUrlSet.has(url));
}

export function markFoodImageDecoded(url?: string | null): void {
  if (url) decodedImageUrlSet.add(url);
}

/** 后台静默预加载美食照片到浏览器磁盘与解码缓存（自动去重、限流不抢主线程） */
export function preloadFoodImages(urls: Array<string | undefined | null>, maxCount = 8): void {
  if (typeof window === "undefined") return;
  const targets = urls
    .filter((u): u is string => Boolean(u && !decodedImageUrlSet.has(u) && !inflightPreloadSet.has(u)))
    .slice(0, maxCount);

  for (const url of targets) {
    inflightPreloadSet.add(url);
    const img = new Image();
    img.decoding = "async";
    const done = (ok: boolean) => {
      inflightPreloadSet.delete(url);
      if (ok) decodedImageUrlSet.add(url);
    };
    img.onload = () => {
      if (typeof img.decode === "function") {
        img.decode().then(() => done(true)).catch(() => done(true));
      } else {
        done(true);
      }
    };
    img.onerror = () => done(false);
    img.src = url;
  }
}

function readSignedUrlCache(): Record<string, CachedSignedEntry> {
  try {
    const raw = window.localStorage.getItem(SIGNED_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, CachedSignedEntry>;
    const now = Date.now();
    const clean: Record<string, CachedSignedEntry> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v.url === "string" && typeof v.expiresAt === "number" && v.expiresAt > now) {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function writeSignedUrlCache(cache: Record<string, CachedSignedEntry>): void {
  try {
    // 最多缓存 240 条，防止 localStorage 膨胀
    const entries = Object.entries(cache)
      .sort((a, b) => b[1].expiresAt - a[1].expiresAt)
      .slice(0, 240);
    window.localStorage.setItem(SIGNED_CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // 忽略隐私模式或配额限制
  }
}

async function compressFoodImage(file: File): Promise<{ blob: Blob; ext: "webp" | "jpg"; contentType: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = objectUrl;
    await image.decode();

    const maxEdge = 1440;
    const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("当前浏览器不支持图片压缩。");
    ctx.drawImage(image, 0, 0, width, height);

    const toBlob = (mime: string, quality: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, quality));

    // 优先输出高画质 WebP（同等清晰度下体积仅为 JPEG 的 45% 左右，加载快一倍）
    const webpBlob = await toBlob("image/webp", 0.84);
    if (webpBlob && webpBlob.type === "image/webp" && webpBlob.size > 0) {
      return { blob: webpBlob, ext: "webp", contentType: "image/webp" };
    }

    const jpgBlob = await toBlob("image/jpeg", 0.82);
    if (!jpgBlob) throw new Error("图片压缩失败。");
    return { blob: jpgBlob, ext: "jpg", contentType: "image/jpeg" };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export interface FoodPlaceRow {
  id: string;
  couple_id: string;
  name: string;
  cuisine: string | null;
  status: FoodStatus | null;
  tier: FoodTier | null;
  city: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  lu_rating: number | null;
  ran_rating: number | null;
  avg_cost: number | null;
  visit_date: string | null;
  visit_count: number | null;
  avoid_reason: string | null;
  note: string | null;
  cover_storage_path: string | null;
  photo_storage_paths?: string[] | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

function ensureSupabase() {
  if (!supabase) {
    throw new Error("Supabase 尚未配置。");
  }
  return supabase;
}

function normalizeRating(value: number | null): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  return rounded >= 1 && rounded <= 5 ? rounded : null;
}

function normalizeAvgCost(value: number | null): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  return rounded >= 0 ? rounded : null;
}

function createFoodCoverPath(user: User, index = 0, ext: "webp" | "jpg" = "webp"): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `food/${COUPLE_ID}/${user.id}/${Date.now()}-${index}-${random}.${ext}`;
}

function extractRowPhotoPaths(row: FoodPlaceRow): string[] {
  const arr = Array.isArray(row.photo_storage_paths)
    ? row.photo_storage_paths.filter((p): p is string => typeof p === "string" && p.trim().length > 0)
    : [];
  const deduped = Array.from(new Set(arr));
  if (deduped.length > 0) return deduped;
  if (row.cover_storage_path && row.cover_storage_path.trim()) {
    return [row.cover_storage_path.trim()];
  }
  return [];
}

async function createSignedUrlMap(paths: string[]): Promise<Map<string, string>> {
  const unique = Array.from(new Set(paths.filter(Boolean)));
  const map = new Map<string, string>();
  if (!unique.length) return map;

  const now = Date.now();
  const cache = readSignedUrlCache();
  const missing: string[] = [];

  for (const p of unique) {
    const hit = cache[p];
    if (hit && hit.expiresAt > now + SIGNED_REFRESH_BUFFER_MS) {
      map.set(p, hit.url);
    } else {
      missing.push(p);
    }
  }

  if (!missing.length) {
    return map;
  }

  const client = ensureSupabase();
  const expiresAt = now + SIGNED_URL_TTL_SECONDS * 1000;
  const { data, error } = await client.storage
    .from(PHOTO_BUCKET)
    .createSignedUrls(missing, SIGNED_URL_TTL_SECONDS);

  if (error || !data) {
    console.warn("[Supabase] Batch signed URL failed, falling back", error);
    await Promise.all(
      missing.map(async (p) => {
        const res = await client.storage.from(PHOTO_BUCKET).createSignedUrl(p, SIGNED_URL_TTL_SECONDS);
        if (!res.error && res.data?.signedUrl) {
          map.set(p, res.data.signedUrl);
          cache[p] = { url: res.data.signedUrl, expiresAt };
        }
      }),
    );
    writeSignedUrlCache(cache);
    return map;
  }

  for (const item of data) {
    if (item.path && item.signedUrl) {
      map.set(item.path, item.signedUrl);
      cache[item.path] = { url: item.signedUrl, expiresAt };
    }
  }
  writeSignedUrlCache(cache);
  return map;
}

function hydrateFoodRow(row: FoodPlaceRow, signedMap: Map<string, string>): FoodPlace {
  const storagePaths = extractRowPhotoPaths(row);
  const photoUrls = storagePaths
    .map((p) => signedMap.get(p) || "")
    .filter((u) => u.length > 0);
  const firstPath = storagePaths[0] || undefined;

  return {
    id: row.id,
    coupleId: row.couple_id,
    name: row.name,
    cuisine: row.cuisine || "其他",
    status: row.status === "wishlist" ? "wishlist" : "visited",
    tier: row.tier === "top" || row.tier === "avoid" ? row.tier : "normal",
    city: row.city || "",
    address: row.address || "",
    lat: typeof row.lat === "number" && Number.isFinite(row.lat) ? row.lat : null,
    lng: typeof row.lng === "number" && Number.isFinite(row.lng) ? row.lng : null,
    luRating: row.lu_rating,
    ranRating: row.ran_rating,
    avgCost: row.avg_cost,
    visitDate: row.visit_date || "",
    visitCount: typeof row.visit_count === "number" && row.visit_count >= 0 ? row.visit_count : 1,
    avoidReason: row.avoid_reason || "",
    note: row.note || "",
    coverStoragePath: firstPath,
    coverImage: photoUrls[0] || "",
    photoStoragePaths: storagePaths,
    photos: photoUrls,
    createdBy: row.created_by || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function mapFoodPlaceRow(row: FoodPlaceRow): Promise<FoodPlace> {
  const signedMap = await createSignedUrlMap(extractRowPhotoPaths(row));
  return hydrateFoodRow(row, signedMap);
}

export async function listFoodPlaces(): Promise<FoodPlace[]> {
  const client = ensureSupabase();
  const { data, error } = await client
    .from("food_places")
    .select("*")
    .eq("couple_id", COUPLE_ID)
    .order("updated_at", { ascending: false });

  if (error) throw error;
  const rows = (data || []) as FoodPlaceRow[];
  const allPaths = rows.flatMap(extractRowPhotoPaths);
  const signedMap = await createSignedUrlMap(allPaths);
  return rows.map((row) => hydrateFoodRow(row, signedMap));
}

async function uploadFoodPhotoFile(file: File, user: User, index = 0): Promise<string> {
  const client = ensureSupabase();
  const { blob, ext, contentType } = await compressFoodImage(file);
  const storagePath = createFoodCoverPath(user, index, ext);

  const { error } = await client.storage
    .from(PHOTO_BUCKET)
    .upload(storagePath, blob, {
      cacheControl: "31536000",
      contentType,
      upsert: false,
    });

  if (error) throw error;
  return storagePath;
}

async function uploadFoodPhotoBatch(files: File[], user: User): Promise<string[]> {
  const uploaded: string[] = [];
  try {
    for (let i = 0; i < files.length; i++) {
      const path = await uploadFoodPhotoFile(files[i], user, i);
      uploaded.push(path);
    }
    return uploaded;
  } catch (err) {
    if (uploaded.length > 0 && supabase) {
      await supabase.storage.from(PHOTO_BUCKET).remove(uploaded);
    }
    throw err;
  }
}

function toFoodPlaceRow(input: FoodInput, photoPaths: string[]) {
  const isVisited = input.status === "visited";
  const cleaned = Array.from(new Set(photoPaths.filter(Boolean))).slice(0, MAX_FOOD_PHOTOS);
  return {
    couple_id: COUPLE_ID,
    name: input.name.trim(),
    cuisine: input.cuisine.trim() || "其他",
    status: input.status,
    tier: isVisited ? input.tier : "normal",
    city: input.city.trim(),
    address: input.address.trim(),
    lat: input.lat !== null && Number.isFinite(input.lat) ? input.lat : null,
    lng: input.lng !== null && Number.isFinite(input.lng) ? input.lng : null,
    lu_rating: isVisited ? normalizeRating(input.luRating) : null,
    ran_rating: isVisited ? normalizeRating(input.ranRating) : null,
    avg_cost: normalizeAvgCost(input.avgCost),
    visit_date: isVisited && input.visitDate ? input.visitDate : null,
    visit_count: isVisited ? Math.max(1, Math.round(input.visitCount || 1)) : 0,
    avoid_reason: isVisited && input.tier === "avoid" ? input.avoidReason.trim() : "",
    note: input.note.trim(),
    cover_storage_path: cleaned[0] || null,
    photo_storage_paths: cleaned,
  };
}

export async function createFoodPlace(
  input: FoodInput,
  user: User,
): Promise<FoodPlace> {
  const client = ensureSupabase();
  const filesToUpload = [
    ...(input.newPhotoFiles || []),
    ...(input.coverFile ? [input.coverFile] : []),
  ].slice(0, MAX_FOOD_PHOTOS);

  const uploadedPaths = filesToUpload.length > 0
    ? await uploadFoodPhotoBatch(filesToUpload, user)
    : [];

  const { data, error } = await client
    .from("food_places")
    .insert({
      ...toFoodPlaceRow(input, uploadedPaths),
      created_by: user.id,
    })
    .select("*")
    .single();

  if (error) {
    if (uploadedPaths.length > 0) {
      await client.storage.from(PHOTO_BUCKET).remove(uploadedPaths);
    }
    throw error;
  }

  return mapFoodPlaceRow(data as FoodPlaceRow);
}

export async function updateFoodPlace(
  place: FoodPlace,
  input: FoodInput,
  user: User,
): Promise<FoodPlace> {
  const client = ensureSupabase();
  const existingPaths = place.photoStoragePaths?.length
    ? place.photoStoragePaths
    : place.coverStoragePath
      ? [place.coverStoragePath]
      : [];

  const keptPaths =
    input.keepPhotoPaths !== undefined
      ? input.keepPhotoPaths.filter((p) => existingPaths.includes(p))
      : input.removeCover
        ? []
        : existingPaths;

  const filesToUpload = [
    ...(input.newPhotoFiles || []),
    ...(input.coverFile ? [input.coverFile] : []),
  ].slice(0, Math.max(0, MAX_FOOD_PHOTOS - keptPaths.length));

  const uploadedPaths = filesToUpload.length > 0
    ? await uploadFoodPhotoBatch(filesToUpload, user)
    : [];

  const nextPaths = [...keptPaths, ...uploadedPaths].slice(0, MAX_FOOD_PHOTOS);

  const { data, error } = await client
    .from("food_places")
    .update(toFoodPlaceRow(input, nextPaths))
    .eq("id", place.id)
    .eq("couple_id", COUPLE_ID)
    .select("*")
    .single();

  if (error) {
    if (uploadedPaths.length > 0) {
      await client.storage.from(PHOTO_BUCKET).remove(uploadedPaths);
    }
    throw error;
  }

  // 清理用户本次主动删除的旧图
  const removedPaths = existingPaths.filter((p) => !nextPaths.includes(p));
  if (removedPaths.length > 0) {
    await client.storage.from(PHOTO_BUCKET).remove(removedPaths);
  }

  return mapFoodPlaceRow(data as FoodPlaceRow);
}

export async function appendFoodPlacePhotos(
  place: FoodPlace,
  files: File[],
  user: User,
): Promise<FoodPlace> {
  const client = ensureSupabase();
  const existingPaths = place.photoStoragePaths?.length
    ? place.photoStoragePaths
    : place.coverStoragePath
      ? [place.coverStoragePath]
      : [];

  const remain = Math.max(0, MAX_FOOD_PHOTOS - existingPaths.length);
  if (remain === 0) {
    throw new Error(`每家店最多可贴 ${MAX_FOOD_PHOTOS} 张美照哦~`);
  }

  const batch = files.slice(0, remain);
  const uploadedPaths = await uploadFoodPhotoBatch(batch, user);
  const nextPaths = [...existingPaths, ...uploadedPaths];

  const { data, error } = await client
    .from("food_places")
    .update({
      cover_storage_path: nextPaths[0] || null,
      photo_storage_paths: nextPaths,
    })
    .eq("id", place.id)
    .eq("couple_id", COUPLE_ID)
    .select("*")
    .single();

  if (error) {
    await client.storage.from(PHOTO_BUCKET).remove(uploadedPaths);
    throw error;
  }

  return mapFoodPlaceRow(data as FoodPlaceRow);
}

export async function updateFoodPlaceRatings(
  place: FoodPlace,
  patch: { luRating?: number | null; ranRating?: number | null },
): Promise<FoodPlace> {
  const client = ensureSupabase();
  const payload: Record<string, number | null> = {};
  if ("luRating" in patch) {
    payload.lu_rating = normalizeRating(patch.luRating ?? null);
  }
  if ("ranRating" in patch) {
    payload.ran_rating = normalizeRating(patch.ranRating ?? null);
  }

  const { data, error } = await client
    .from("food_places")
    .update(payload)
    .eq("id", place.id)
    .eq("couple_id", COUPLE_ID)
    .select("*")
    .single();

  if (error) throw error;
  return mapFoodPlaceRow(data as FoodPlaceRow);
}

export async function incrementFoodVisitCount(place: FoodPlace): Promise<FoodPlace> {
  const client = ensureSupabase();
  const nextCount = Math.max(1, place.visitCount || 1) + 1;
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await client
    .from("food_places")
    .update({
      visit_count: nextCount,
      visit_date: today,
    })
    .eq("id", place.id)
    .eq("couple_id", COUPLE_ID)
    .select("*")
    .single();

  if (error) throw error;
  return mapFoodPlaceRow(data as FoodPlaceRow);
}

export async function deleteFoodPlace(place: FoodPlace): Promise<void> {
  const client = ensureSupabase();
  const { error } = await client
    .from("food_places")
    .delete()
    .eq("id", place.id)
    .eq("couple_id", COUPLE_ID);

  if (error) throw error;

  const toRemove = Array.from(
    new Set([
      ...(place.photoStoragePaths || []),
      ...(place.coverStoragePath ? [place.coverStoragePath] : []),
    ]),
  );
  if (toRemove.length > 0) {
    await client.storage.from(PHOTO_BUCKET).remove(toRemove);
  }
}
