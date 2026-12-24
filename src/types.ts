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
  cuisine?: string;
  address?: string;
  point?: [number, number];
  rating?: number;
  visitDate?: string;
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


export type FoodStatus = "visited" | "wishlist";

export type FoodTier = "normal" | "top" | "avoid";

export interface FoodPlace {
  id: string;
  coupleId: string;
  name: string;
  cuisine: string;
  status: FoodStatus;
  tier: FoodTier;
  city: string;
  address: string;
  lat: number | null;
  lng: number | null;
  luRating: number | null;
  ranRating: number | null;
  avgCost: number | null;
  visitDate: string;
  visitCount: number;
  avoidReason: string;
  note: string;
  coverStoragePath?: string;
  coverImage?: string;
  photoStoragePaths?: string[];
  photos?: string[];
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FoodInput {
  name: string;
  cuisine: string;
  status: FoodStatus;
  tier: FoodTier;
  city: string;
  address: string;
  lat: number | null;
  lng: number | null;
  luRating: number | null;
  ranRating: number | null;
  avgCost: number | null;
  visitDate: string;
  visitCount: number;
  avoidReason: string;
  note: string;
  /** 编辑时保留的已有云端图片路径（顺序即展示顺序，第 1 张为封面） */
  keepPhotoPaths?: string[];
  /** 本地预览模式编辑时保留的已有预览 URL */
  keepPreviewUrls?: string[];
  /** 本次新选择待上传的多张图片 */
  newPhotoFiles?: File[];
  /** 兼容旧单图字段 */
  coverFile?: File | null;
  removeCover?: boolean;
}
