import type { User } from "@supabase/supabase-js";
import { COUPLE_ID, PHOTO_BUCKET, supabase } from "../lib/supabase";
import type {
  ActivityCategory,
  ActivityProgressType,
  ActivityRecord,
  ActivityStatus,
} from "../types";
import { compressImage } from "./photoService";

export interface ActivityRow {
  id: string;
  couple_id: string;
  title: string;
  category: ActivityCategory | null;
  status: ActivityStatus | null;
  progress_type: ActivityProgressType | null;
  progress_value: number | null;
  progress_total: number | null;
  progress_unit: string | null;
  started_at: string | null;
  completed_at: string | null;
  description: string | null;
  cover_storage_path: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActivityInput {
  title: string;
  category: ActivityCategory;
  status: ActivityStatus;
  progressType: ActivityProgressType;
  progressValue: number | null;
  progressTotal: number | null;
  progressUnit: string;
  startedAt: string;
  completedAt: string;
  description: string;
  coverFile?: File | null;
  removeCover?: boolean;
}

function ensureSupabase() {
  if (!supabase) {
    throw new Error("Supabase 尚未配置。");
  }

  return supabase;
}

function normalizeNumber(value: number | null): number | null {
  return Number.isFinite(value) ? value : null;
}

function createActivityCoverPath(user: User): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `activities/${COUPLE_ID}/${user.id}/${Date.now()}-${random}.jpg`;
}

async function createSignedUrl(storagePath?: string | null): Promise<string> {
  if (!storagePath) {
    return "";
  }

  const client = ensureSupabase();
  const { data, error } = await client.storage
    .from(PHOTO_BUCKET)
    .createSignedUrl(storagePath, 60 * 60);

  if (error) {
    console.warn("[Supabase] Failed to create activity cover signed URL", error);
    return "";
  }

  return data.signedUrl;
}

export async function mapActivityRow(row: ActivityRow): Promise<ActivityRecord> {
  return {
    id: row.id,
    coupleId: row.couple_id,
    title: row.title,
    category: row.category || "其他",
    status: row.status || "计划中",
    progressType: row.progress_type || "百分比",
    progressValue: row.progress_value,
    progressTotal: row.progress_total,
    progressUnit: row.progress_unit || "",
    startedAt: row.started_at || "",
    completedAt: row.completed_at || "",
    description: row.description || "",
    coverStoragePath: row.cover_storage_path || undefined,
    coverImage: await createSignedUrl(row.cover_storage_path),
    createdBy: row.created_by || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listActivities(): Promise<ActivityRecord[]> {
  const client = ensureSupabase();
  const { data, error } = await client
    .from("activities")
    .select("*")
    .eq("couple_id", COUPLE_ID)
    .order("updated_at", { ascending: false });

  if (error) {
    throw error;
  }

  return Promise.all(((data || []) as ActivityRow[]).map(mapActivityRow));
}

async function uploadActivityCover(file: File, user: User): Promise<string> {
  const client = ensureSupabase();
  const storagePath = createActivityCoverPath(user);
  const compressed = await compressImage(file);

  const { error } = await client.storage
    .from(PHOTO_BUCKET)
    .upload(storagePath, compressed, {
      cacheControl: "31536000",
      contentType: "image/jpeg",
      upsert: false,
    });

  if (error) {
    throw error;
  }

  return storagePath;
}

function toActivityRow(input: ActivityInput, coverStoragePath?: string | null) {
  return {
    couple_id: COUPLE_ID,
    title: input.title.trim(),
    category: input.category,
    status: input.status,
    progress_type: input.progressType,
    progress_value: normalizeNumber(input.progressValue),
    progress_total: normalizeNumber(input.progressTotal),
    progress_unit: input.progressUnit.trim(),
    started_at: input.startedAt || null,
    completed_at: input.completedAt || null,
    description: input.description.trim(),
    cover_storage_path: coverStoragePath || null,
  };
}

export async function createActivity(
  input: ActivityInput,
  user: User,
): Promise<ActivityRecord> {
  const client = ensureSupabase();
  let coverStoragePath = "";

  if (input.coverFile) {
    coverStoragePath = await uploadActivityCover(input.coverFile, user);
  }

  const { data, error } = await client
    .from("activities")
    .insert({
      ...toActivityRow(input, coverStoragePath),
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

  return mapActivityRow(data as ActivityRow);
}

export async function updateActivity(
  activity: ActivityRecord,
  input: ActivityInput,
  user: User,
): Promise<ActivityRecord> {
  const client = ensureSupabase();
  let nextCoverPath = activity.coverStoragePath || "";
  let uploadedCoverPath = "";

  if (input.coverFile) {
    uploadedCoverPath = await uploadActivityCover(input.coverFile, user);
    nextCoverPath = uploadedCoverPath;
  } else if (input.removeCover) {
    nextCoverPath = "";
  }

  const { data, error } = await client
    .from("activities")
    .update(toActivityRow(input, nextCoverPath))
    .eq("id", activity.id)
    .eq("couple_id", COUPLE_ID)
    .select("*")
    .single();

  if (error) {
    if (uploadedCoverPath) {
      await client.storage.from(PHOTO_BUCKET).remove([uploadedCoverPath]);
    }
    throw error;
  }

  const oldCoverPath = activity.coverStoragePath;
  const shouldRemoveOldCover =
    oldCoverPath &&
    (input.removeCover || uploadedCoverPath) &&
    oldCoverPath !== nextCoverPath;

  if (shouldRemoveOldCover) {
    await client.storage.from(PHOTO_BUCKET).remove([oldCoverPath]);
  }

  return mapActivityRow(data as ActivityRow);
}

export async function deleteActivity(activity: ActivityRecord): Promise<void> {
  const client = ensureSupabase();
  const { error } = await client
    .from("activities")
    .delete()
    .eq("id", activity.id)
    .eq("couple_id", COUPLE_ID);

  if (error) {
    throw error;
  }

  if (activity.coverStoragePath) {
    await client.storage.from(PHOTO_BUCKET).remove([activity.coverStoragePath]);
  }
}
