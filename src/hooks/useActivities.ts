import { useCallback, useEffect, useState } from "react";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { COUPLE_ID, isSupabaseConfigured, supabase } from "../lib/supabase";
import {
  listActivities,
  mapActivityRow,
  type ActivityRow,
} from "../services/activityService";
import type { ActivityRecord } from "../types";

interface UseActivitiesOptions {
  enabled: boolean;
  onToast?: (message: string) => void;
}

export function useActivities({ enabled, onToast }: UseActivitiesOptions) {
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured || !enabled) {
      setActivities([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      setActivities(await listActivities());
    } catch (activityError) {
      setError(
        activityError instanceof Error
          ? activityError.message
          : "读取一起做过的事失败。",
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
      .channel(`activities:${COUPLE_ID}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "activities",
          filter: `couple_id=eq.${COUPLE_ID}`,
        },
        (payload: RealtimePostgresChangesPayload<ActivityRow>) => {
          if (payload.eventType === "INSERT") {
            void mapActivityRow(payload.new).then((nextActivity) => {
              setActivities((current) => [
                nextActivity,
                ...current.filter((activity) => activity.id !== nextActivity.id),
              ]);
              onToast?.("有人刚刚记下了一件一起做的事 ♡");
            });
            return;
          }

          if (payload.eventType === "UPDATE") {
            void mapActivityRow(payload.new).then((nextActivity) => {
              setActivities((current) =>
                current.map((activity) =>
                  activity.id === nextActivity.id ? nextActivity : activity,
                ),
              );
              onToast?.("一起做过的事已经更新啦 ♡");
            });
            return;
          }

          if (payload.eventType === "DELETE") {
            setActivities((current) =>
              current.filter((activity) => activity.id !== payload.old.id),
            );
            onToast?.("一件小事已经从清单里移除。");
          }
        },
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [enabled, onToast]);

  return {
    activities,
    loading,
    error,
    refresh,
  };
}
