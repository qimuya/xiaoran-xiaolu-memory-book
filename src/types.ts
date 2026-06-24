export type AnniversaryRepeat = "once" | "yearly";

export type WishCategory = "food" | "activity";

export interface SiteSettings {
  title: string;
  subtitle: string;
  startDate: string;
  heroNote: string;
  musicTitle: string;
  musicUrl: string;
}

export interface Anniversary {
  id: string;
  title: string;
  date: string;
  repeat: AnniversaryRepeat;
  important: boolean;
  note?: string;
}

export interface PhotoMemory {
  id: string;
  title: string;
  date: string;
  image: string;
  memory: string;
  tags: string[];
  uploaderEmail?: string;
  uploaderId?: string;
  storagePath?: string;
  coupleId?: string;
  isCloud?: boolean;
}

export interface DiaryEntry {
  id: string;
  date: string;
  title: string;
  body: string;
  mood: string;
  tags: string[];
}

export interface WishItem {
  id: string;
  category: WishCategory;
  title: string;
  note: string;
  completed: boolean;
}

export interface CoupleRecordData {
  settings: SiteSettings;
  anniversaries: Anniversary[];
  photos: PhotoMemory[];
  diaries: DiaryEntry[];
  wishes: WishItem[];
  updatedAt: string;
}

export interface NextDateInfo {
  baseDate: string;
  nextDate: Date;
  daysLeft: number;
  hoursLeft: number;
  minutesLeft: number;
}
