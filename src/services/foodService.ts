import type { User } from "@supabase/supabase-js";
import { COUPLE_ID, PHOTO_BUCKET, supabase } from "../lib/supabase";
import type { FoodInput, FoodPlace, FoodStatus, FoodTier } from "../types";
import { compressImage } from "./photoService";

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

function createFoodCoverPath(user: User): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `food/${COUPLE_ID}/${user.id}/${Date.now()}-${random}.jpg`;
}

async function createSignedUrl(storagePath?: string | null): Promise<string> {
  if (!storagePath) return "";
  const client = ensureSupabase();
  const { data, error } = await client.storage
    .from(PHOTO_BUCKET)
    .createSignedUrl(storagePath, 60 * 60);
  if (error) {
    console.warn("[Supabase] Failed to create food cover signed URL", error);
    return "";
  }
  return data.signedUrl;
}

export async function mapFoodPlaceRow(row: FoodPlaceRow): Promise<FoodPlace> {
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
    coverStoragePath: row.cover_storage_path || undefined,
    coverImage: await createSignedUrl(row.cover_storage_path),
    createdBy: row.created_by || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listFoodPlaces(): Promise<FoodPlace[]> {
  const client = ensureSupabase();
  const { data, error } = await client
    .from("food_places")
    .select("*")
    .eq("couple_id", COUPLE_ID)
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return Promise.all(((data || []) as FoodPlaceRow[]).map(mapFoodPlaceRow));
}

async function uploadFoodCover(file: File, user: User): Promise<string> {
  const client = ensureSupabase();
  const storagePath = createFoodCoverPath(user);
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

function toFoodPlaceRow(input: FoodInput, coverStoragePath?: string | null) {
  const isVisited = input.status === "visited";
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
    cover_storage_path: coverStoragePath || null,
  };
}

export async function createFoodPlace(
  input: FoodInput,
  user: User,
): Promise<FoodPlace> {
  const client = ensureSupabase();
  let coverStoragePath = "";

  if (input.coverFile) {
    coverStoragePath = await uploadFoodCover(input.coverFile, user);
  }

  const { data, error } = await client
    .from("food_places")
    .insert({
      ...toFoodPlaceRow(input, coverStoragePath),
      created_by: user.id,
    })
    .select("*")
    .single();

  if (error) {
    if (coverStoragePath) {
      await client.storage.from(PHOTO_BUCKET).remove([coverStoragePath]);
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
  let nextCoverPath = place.coverStoragePath || "";
  let uploadedCoverPath = "";

  if (input.coverFile) {
    uploadedCoverPath = await uploadFoodCover(input.coverFile, user);
    nextCoverPath = uploadedCoverPath;
  } else if (input.removeCover) {
    nextCoverPath = "";
  }

  const { data, error } = await client
    .from("food_places")
    .update(toFoodPlaceRow(input, nextCoverPath))
    .eq("id", place.id)
    .eq("couple_id", COUPLE_ID)
    .select("*")
    .single();

  if (error) {
    if (uploadedCoverPath) {
      await client.storage.from(PHOTO_BUCKET).remove([uploadedCoverPath]);
    }
    throw error;
  }

  const oldCoverPath = place.coverStoragePath;
  if (
    oldCoverPath &&
    (input.removeCover || uploadedCoverPath) &&
    oldCoverPath !== nextCoverPath
  ) {
    await client.storage.from(PHOTO_BUCKET).remove([oldCoverPath]);
  }

  return mapFoodPlaceRow(data as FoodPlaceRow);
}

export async function updateFoodPlaceCover(
  place: FoodPlace,
  file: File,
  user: User,
): Promise<FoodPlace> {
  const client = ensureSupabase();
  const uploadedPath = await uploadFoodCover(file, user);

  const { data, error } = await client
    .from("food_places")
    .update({ cover_storage_path: uploadedPath })
    .eq("id", place.id)
    .eq("couple_id", COUPLE_ID)
    .select("*")
    .single();

  if (error) {
    await client.storage.from(PHOTO_BUCKET).remove([uploadedPath]);
    throw error;
  }

  if (place.coverStoragePath && place.coverStoragePath !== uploadedPath) {
    await client.storage.from(PHOTO_BUCKET).remove([place.coverStoragePath]);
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

  if (place.coverStoragePath) {
    await client.storage.from(PHOTO_BUCKET).remove([place.coverStoragePath]);
  }
}
