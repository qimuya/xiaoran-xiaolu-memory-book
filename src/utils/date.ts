import type { Anniversary, AnniversaryRepeat, NextDateInfo } from "../types";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function parseDate(date: string): Date {
  const value = new Date(`${date}T00:00:00`);
  return Number.isNaN(value.getTime()) ? new Date() : value;
}

export function formatDate(date: string | Date): string {
  const value = typeof date === "string" ? parseDate(date) : date;
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(value);
}

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

export function splitTags(input: string): string[] {
  return input
    .split(/[,，、\s]+/)
    .map((tag) => tag.trim())
    .filter(Boolean);
}

export function joinTags(tags: string[]): string {
  return tags.join("，");
}

export function getYear(date: string): string {
  return String(parseDate(date).getFullYear());
}

function getNextYearlyDate(date: string, now: Date): Date {
  const source = parseDate(date);
  let next = new Date(
    now.getFullYear(),
    source.getMonth(),
    source.getDate(),
    0,
    0,
    0,
    0,
  );

  if (next.getTime() < startOfToday(now).getTime()) {
    next = new Date(
      now.getFullYear() + 1,
      source.getMonth(),
      source.getDate(),
      0,
      0,
      0,
      0,
    );
  }

  return next;
}

export function startOfToday(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function getNextOccurrence(
  date: string,
  repeat: AnniversaryRepeat,
  now: Date,
): Date {
  return repeat === "yearly" ? getNextYearlyDate(date, now) : parseDate(date);
}

export function getCountdownInfo(
  date: string,
  repeat: AnniversaryRepeat,
  now: Date,
): NextDateInfo {
  const nextDate = getNextOccurrence(date, repeat, now);
  const diff = nextDate.getTime() - now.getTime();
  const safeDiff = Math.max(diff, 0);

  return {
    baseDate: date,
    nextDate,
    daysLeft: Math.ceil((nextDate.getTime() - startOfToday(now).getTime()) / MS_PER_DAY),
    hoursLeft: Math.floor((safeDiff / (1000 * 60 * 60)) % 24),
    minutesLeft: Math.floor((safeDiff / (1000 * 60)) % 60),
  };
}

export function getTogetherDuration(startDate: string, now: Date) {
  const start = parseDate(startDate);
  const diff = Math.max(now.getTime() - start.getTime(), 0);

  return {
    days: Math.floor(diff / MS_PER_DAY),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
  };
}

export function findNextAnniversary(
  anniversaries: Anniversary[],
  now: Date,
): { anniversary: Anniversary; info: NextDateInfo } | null {
  const upcoming = anniversaries
    .map((anniversary) => ({
      anniversary,
      info: getCountdownInfo(anniversary.date, anniversary.repeat, now),
    }))
    .filter(({ info }) => info.nextDate.getTime() >= startOfToday(now).getTime())
    .sort((a, b) => a.info.nextDate.getTime() - b.info.nextDate.getTime());

  return upcoming[0] ?? null;
}
