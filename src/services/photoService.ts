import type { User } from "@supabase/supabase-js";
import { COUPLE_ID, PHOTO_BUCKET, supabase } from "../lib/supabase";
import type { PhotoMemory } from "../types";
import { splitTags } from "../utils/date";

export interface PhotoRow {
  id: string;
  couple_id: string;
  uploader_id: string | null;
  uploader_email: string | null;
  title: string;
  description: string | null;
  taken_date: string | null;
  tag: string | null;
  storage_path: string;
  image_url: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface UploadPhotoInput {
  file: File;
  title: string;
  description: string;
  takenDate: string;
  tags: string;
  user: User;
}

export interface UpdatePhotoInput {
  title: string;
  description: string;
  takenDate: string;
  tags: string;
}

function ensureSupabase() {
  if (!supabase) {
    throw new Error("Supabase 尚未配置。");
  }

  return supabase;
}

export async function getPhotoSignedUrl(storagePath: string): Promise<string> {
  const client = ensureSupabase();
  const { data, error } = await client.storage
    .from(PHOTO_BUCKET)
    .createSignedUrl(storagePath, 60 * 60);

  if (error) {
    console.warn("[Supabase] Failed to create photo signed URL", error);
    return "";
  }

  return data.signedUrl;
}

export async function mapPhotoRow(row: PhotoRow): Promise<PhotoMemory> {
  return {
    id: row.id,
    title: row.title,
    date: row.taken_date || row.created_at.slice(0, 10),
    image: await getPhotoSignedUrl(row.storage_path),
    memory: row.description || "",
    tags: row.tag ? splitTags(row.tag) : [],
    uploaderEmail: row.uploader_email || undefined,
    uploaderId: row.uploader_id || undefined,
    storagePath: row.storage_path,
    coupleId: row.couple_id,
    isCloud: true,
  };
}

export async function listPhotos(): Promise<PhotoMemory[]> {
  const client = ensureSupabase();
  const { data, error } = await client
    .from("photos")
    .select("*")
    .eq("couple_id", COUPLE_ID)
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return Promise.all(((data || []) as PhotoRow[]).map(mapPhotoRow));
}

async function readImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);

  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function compressImage(file: File): Promise<Blob> {
  const image = await readImage(file);
  const maxWidth = 1600;
  const scale = Math.min(1, maxWidth / image.naturalWidth);
  const width = Math.round(image.naturalWidth * scale);
  const height = Math.round(image.naturalHeight * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("当前浏览器不支持图片压缩。");
  }

  context.drawImage(image, 0, 0, width, height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("图片压缩失败。"));
          return;
        }

        resolve(blob);
      },
      "image/jpeg",
      0.82,
    );
  });
}

function createStoragePath(user: User): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `${COUPLE_ID}/${user.id}/${Date.now()}-${random}.jpg`;
}

export async function uploadPhoto(input: UploadPhotoInput): Promise<PhotoMemory> {
  const client = ensureSupabase();
  const storagePath = createStoragePath(input.user);
  const compressed = await compressImage(input.file);

  const { error: uploadError } = await client.storage
    .from(PHOTO_BUCKET)
    .upload(storagePath, compressed, {
      cacheControl: "31536000",
      contentType: "image/jpeg",
      upsert: false,
    });

  if (uploadError) {
    throw uploadError;
  }

  const row = {
    couple_id: COUPLE_ID,
    uploader_id: input.user.id,
    uploader_email: input.user.email || "",
    title: input.title.trim(),
    description: input.description.trim(),
    taken_date: input.takenDate || null,
    tag: input.tags.trim(),
    storage_path: storagePath,
    image_url: null,
  };

  const { data, error: insertError } = await client
    .from("photos")
    .insert(row)
    .select("*")
    .single();

  if (insertError) {
    await client.storage.from(PHOTO_BUCKET).remove([storagePath]);
    throw insertError;
  }

  return mapPhotoRow(data as PhotoRow);
}

export async function deletePhoto(photo: PhotoMemory): Promise<void> {
  const client = ensureSupabase();

  if (!photo.storagePath) {
    throw new Error("这张照片没有云端 Storage 路径。");
  }

  const { error: deleteRowError } = await client
    .from("photos")
    .delete()
    .eq("id", photo.id)
    .eq("couple_id", COUPLE_ID);

  if (deleteRowError) {
    throw deleteRowError;
  }

  const { error: storageError } = await client.storage
    .from(PHOTO_BUCKET)
    .remove([photo.storagePath]);

  if (storageError) {
    throw storageError;
  }
}

export async function updatePhoto(
  photo: PhotoMemory,
  input: UpdatePhotoInput,
): Promise<PhotoMemory> {
  const client = ensureSupabase();
  const { data, error } = await client
    .from("photos")
    .update({
      title: input.title.trim(),
      description: input.description.trim(),
      taken_date: input.takenDate || null,
      tag: input.tags.trim(),
    })
    .eq("id", photo.id)
    .eq("couple_id", COUPLE_ID)
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return mapPhotoRow(data as PhotoRow);
}
