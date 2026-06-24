import { sampleData } from "../data/sampleData";
import type { CoupleRecordData } from "../types";

export const STORAGE_KEY = "xiaoran-xiaolu-couple-record-v1";

function cloneSampleData(): CoupleRecordData {
  return JSON.parse(JSON.stringify(sampleData)) as CoupleRecordData;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function normalizeData(value: unknown): CoupleRecordData {
  const fallback = cloneSampleData();

  if (!isRecord(value)) {
    return fallback;
  }

  return {
    settings: {
      ...fallback.settings,
      ...(isRecord(value.settings) ? value.settings : {}),
    },
    anniversaries: Array.isArray(value.anniversaries)
      ? value.anniversaries
      : fallback.anniversaries,
    photos: Array.isArray(value.photos) ? value.photos : fallback.photos,
    diaries: Array.isArray(value.diaries) ? value.diaries : fallback.diaries,
    wishes: Array.isArray(value.wishes) ? value.wishes : fallback.wishes,
    updatedAt:
      typeof value.updatedAt === "string"
        ? value.updatedAt
        : new Date().toISOString(),
  } as CoupleRecordData;
}

export function loadData(): CoupleRecordData {
  if (typeof window === "undefined") {
    return cloneSampleData();
  }

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved ? normalizeData(JSON.parse(saved)) : cloneSampleData();
  } catch (error) {
    console.warn("读取本地记录失败，已使用示例数据。", error);
    return cloneSampleData();
  }
}

export function saveData(data: CoupleRecordData): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(
      {
        ...data,
        updatedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
  );
}
