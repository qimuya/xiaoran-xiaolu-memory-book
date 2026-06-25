import { useCallback, useEffect, useState } from "react";
import { isSupabaseConfigured } from "../lib/supabase";
import { listPeriodRecords } from "../services/periodService";
import type { PeriodRecord } from "../types";

interface UsePeriodRecordsOptions {
  enabled: boolean;
}

export function usePeriodRecords({ enabled }: UsePeriodRecordsOptions) {
  const [records, setRecords] = useState<PeriodRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured || !enabled) {
      setRecords([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      setRecords(await listPeriodRecords());
    } catch (periodError) {
      setError(
        periodError instanceof Error
          ? periodError.message
          : "读取身体小日历失败。",
      );
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return {
    records,
    loading,
    error,
    refresh,
  };
}
