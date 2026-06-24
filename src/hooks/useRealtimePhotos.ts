import { useCallback, useEffect, useState } from "react";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { COUPLE_ID, isSupabaseConfigured, supabase } from "../lib/supabase";
import {
  listPhotos,
  mapPhotoRow,
  type PhotoRow,
} from "../services/photoService";
import type { PhotoMemory } from "../types";

interface UseRealtimePhotosOptions {
  enabled: boolean;
  onToast?: (message: string) => void;
}

function getUploaderLabel(row: PhotoRow) {
  const email = row.uploader_email || "";
  if (email.toLowerCase().includes("xiaoran")) {
    return "小冉";
  }

  if (email.toLowerCase().includes("xiaolu")) {
    return "小芦";
  }

  return "有人";
}

export function useRealtimePhotos({
  enabled,
  onToast,
}: UseRealtimePhotosOptions) {
  const [photos, setPhotos] = useState<PhotoMemory[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured || !enabled) {
      setPhotos([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      setPhotos(await listPhotos());
    } catch (photoError) {
      setError(
        photoError instanceof Error ? photoError.message : "读取云端照片失败。",
      );
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!supabase || !enabled) {
      return;
    }

    const client = supabase;
    const channel = client
      .channel(`photos:${COUPLE_ID}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "photos",
          filter: `couple_id=eq.${COUPLE_ID}`,
        },
        (payload: RealtimePostgresChangesPayload<PhotoRow>) => {
          const eventType = payload.eventType;

          if (eventType === "INSERT") {
            void mapPhotoRow(payload.new).then((nextPhoto) => {
              setPhotos((current) => [
                nextPhoto,
                ...current.filter((photo) => photo.id !== nextPhoto.id),
              ]);
              onToast?.(`${getUploaderLabel(payload.new)}刚刚贴上了一张新照片 ♡`);
            });
            return;
          }

          if (eventType === "UPDATE") {
            void mapPhotoRow(payload.new).then((nextPhoto) => {
              setPhotos((current) =>
                current.map((photo) =>
                  photo.id === nextPhoto.id ? nextPhoto : photo,
                ),
              );
              onToast?.(`${getUploaderLabel(payload.new)}更新了一张回忆 ♡`);
            });
            return;
          }

          if (eventType === "DELETE") {
            const deletedPhoto = payload.old;
            setPhotos((current) =>
              current.filter((photo) => photo.id !== deletedPhoto.id),
            );
            onToast?.("一张回忆已经从云端照片墙移除。");
          }
        },
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [enabled, onToast]);

  return {
    photos,
    loading,
    error,
    refresh,
  };
}
