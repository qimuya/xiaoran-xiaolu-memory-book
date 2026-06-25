import type { User } from "@supabase/supabase-js";
import { COUPLE_ID, supabase } from "../lib/supabase";
import type { PeriodRecord, PeriodVisibility } from "../types";

export interface PeriodRow {
  id: string;
  couple_id: string;
  owner_user_id: string;
  start_date: string;
  end_date: string | null;
  pain_level: number | null;
  flow_level: string | null;
  mood: string | null;
  symptoms: string[] | null;
  notes: string | null;
  visibility: PeriodVisibility | null;
  created_at: string;
  updated_at: string;
}

export interface PeriodInput {
  startDate: string;
  endDate: string;
  painLevel: number;
  flowLevel: string;
  mood: string;
  symptoms: string[];
  notes: string;
  visibility: PeriodVisibility;
}

function ensureSupabase() {
  if (!supabase) {
    throw new Error("Supabase 尚未配置。");
  }

  return supabase;
}

export function mapPeriodRow(row: PeriodRow): PeriodRecord {
  return {
    id: row.id,
    coupleId: row.couple_id,
    ownerUserId: row.owner_user_id,
    startDate: row.start_date,
    endDate: row.end_date || "",
    painLevel: row.pain_level ?? 0,
    flowLevel: row.flow_level || "中",
    mood: row.mood || "",
    symptoms: row.symptoms || [],
    notes: row.notes || "",
    visibility: row.visibility || "private",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listPeriodRecords(): Promise<PeriodRecord[]> {
  const client = ensureSupabase();
  const { data, error } = await client
    .from("period_records")
    .select("*")
    .eq("couple_id", COUPLE_ID)
    .order("start_date", { ascending: false });

  if (error) {
    throw error;
  }

  return ((data || []) as PeriodRow[]).map(mapPeriodRow);
}

function toPeriodRow(input: PeriodInput) {
  return {
    couple_id: COUPLE_ID,
    start_date: input.startDate,
    end_date: input.endDate || null,
    pain_level: input.painLevel,
    flow_level: input.flowLevel,
    mood: input.mood.trim(),
    symptoms: input.symptoms,
    notes: input.notes.trim(),
    visibility: input.visibility,
  };
}

export async function createPeriodRecord(
  input: PeriodInput,
  user: User,
): Promise<PeriodRecord> {
  const client = ensureSupabase();
  const { data, error } = await client
    .from("period_records")
    .insert({
      ...toPeriodRow(input),
      owner_user_id: user.id,
    })
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return mapPeriodRow(data as PeriodRow);
}

export async function updatePeriodRecord(
  record: PeriodRecord,
  input: PeriodInput,
): Promise<PeriodRecord> {
  const client = ensureSupabase();
  const { data, error } = await client
    .from("period_records")
    .update(toPeriodRow(input))
    .eq("id", record.id)
    .eq("couple_id", COUPLE_ID)
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return mapPeriodRow(data as PeriodRow);
}

export async function deletePeriodRecord(record: PeriodRecord): Promise<void> {
  const client = ensureSupabase();
  const { error } = await client
    .from("period_records")
    .delete()
    .eq("id", record.id)
    .eq("couple_id", COUPLE_ID);

  if (error) {
    throw error;
  }
}
