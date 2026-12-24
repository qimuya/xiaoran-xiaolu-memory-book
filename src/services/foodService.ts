import type { User } from "@supabase/supabase-js";
import { COUPLE_ID, PHOTO_BUCKET, supabase } from "../lib/supabase";
import type { FoodInput, FoodPlace, FoodStatus, FoodTier } from "../types";
import { compressImage } from "./photoService";

export const MAX_FOOD_PHOTOS = 12;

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

function createFoodCoverPath(user: User, index = 0): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `food/${COUPLE_ID}/${user.id}/${Date.now()}-${index}-${random}.jpg`;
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

  const client = ensureSupabase();
  const { data, error } = await client.storage
    .from(PHOTO_BUCKET)
    .createSignedUrls(unique, 60 * 60);

  if (error || !data) {
    console.warn("[Supabase] Batch signed URL failed, falling back", error);
    await Promise.all(
      unique.map(async (p) => {
        const res = await client.storage.from(PHOTO_BUCKET).createSignedUrl(p, 60 * 60);
        if (!res.error && res.data?.signedUrl) {
          map.set(p, res.data.signedUrl);
        }
      }),
    );
    return map;
  }

  for (const item of data) {
    if (item.path && item.signedUrl) {
      map.set(item.path, item.signedUrl);
    }
  }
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
  const storagePath = createFoodCoverPath(user, index);
  const compressed = await compressImage(file);

  const { error } = await client.storage
    .from(PHOTO_BUCKET)
    .upload(storagePath, compressed, {
      cacheControl: "31536000",
      contentType: "image/jpeg",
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
