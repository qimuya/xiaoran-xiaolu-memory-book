export type AnniversaryRepeat = "once" | "yearly";

export type WishCategory = "food" | "activity";

export interface SiteSettings {
  title: string;
  subtitle: string;
  startDate: string;
  heroNote: string;
  musicTitle: string;
  musicUrl: string;
  periodOwnerEmail?: string;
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

export type ActivityCategory =
  | "游戏"
  | "生活"
  | "旅行"
  | "学习"
  | "运动"
  | "纪念"
  | "其他";

export type ActivityStatus = "计划中" | "进行中" | "已完成";

export type ActivityProgressType = "百分比" | "数量" | "文字";

export interface ActivityRecord {
  id: string;
  coupleId: string;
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
  coverStoragePath?: string;
  coverImage?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export type PeriodVisibility = "private" | "shared";

export interface PeriodRecord {
  id: string;
  coupleId: string;
  ownerUserId: string;
  startDate: string;
  endDate: string;
  painLevel: number;
  flowLevel: string;
  mood: string;
  symptoms: string[];
  notes: string;
  visibility: PeriodVisibility;
  createdAt: string;
  updatedAt: string;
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
