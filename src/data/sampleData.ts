import type { CoupleRecordData } from "../types";

export const sampleData: CoupleRecordData = {
  settings: {
    title: "小芦 & 小冉",
    subtitle: "把喜欢过成日常",
    startDate: "2026-06-13",
    heroNote:
      "这里收着我们一起走过的普通日子，也收着某些忽然发光的瞬间。",
    musicTitle: "我们的小背景乐",
    musicUrl: "",
    periodOwnerEmail: "",
  },
  anniversaries: [
    {
      id: "ann-start",
      title: "在一起纪念日",
      date: "2026-06-13",
      repeat: "yearly",
      important: true,
      note: "从这一天开始，很多平凡的日子变得有了注脚。",
    },
    {
      id: "ann-first-trip",
      title: "第一次短途旅行",
      date: "2024-10-03",
      repeat: "yearly",
      important: false,
      note: "车窗外的天慢慢亮起来，我们把早餐分成两半。",
    },
    {
      id: "ann-birthday-plan",
      title: "小冉生日计划",
      date: "2026-09-12",
      repeat: "yearly",
      important: true,
      note: "提前一点准备惊喜，会让当天从早晨就开始可爱。",
    },
  ],
  photos: [
    {
      id: "photo-cafe",
      title: "午后的两杯热饮",
      date: "2025-01-18",
      image: "/photos/cafe-afternoon.png",
      memory: "那天没有安排，只是在窗边坐了很久，像把时间放慢了一格。",
      tags: ["咖啡", "日常", "冬天"],
    },
    {
      id: "photo-riverside",
      title: "河边慢慢走",
      date: "2025-04-05",
      image: "/photos/riverside-evening.png",
      memory: "路灯亮起来以后，水面有一点点金色，我们都没急着回家。",
      tags: ["散步", "春天", "夜晚"],
    },
    {
      id: "photo-journal",
      title: "留给周末的早晨",
      date: "2025-08-24",
      image: "/photos/home-journals.png",
      memory: "一起写下想做的小事，后来发现很多都真的慢慢实现了。",
      tags: ["居家", "手帐", "周末"],
    },
    {
      id: "photo-trip",
      title: "出发前的票根",
      date: "2026-02-14",
      image: "/photos/weekend-trip.png",
      memory: "行李不多，但心情很满。那趟车好像把我们带进了新的章节。",
      tags: ["旅行", "票根", "纪念日"],
    },
  ],
  diaries: [
    {
      id: "diary-1",
      date: "2026-06-01",
      title: "六月第一天",
      body:
        "今天一起散步的时候，小芦忽然说云看起来像被揉过的棉花。小冉笑了很久。普通的一天，因为这句话变得很轻。",
      mood: "柔软",
      tags: ["散步", "日常"],
    },
    {
      id: "diary-2",
      date: "2026-05-20",
      title: "又一起过了一年",
      body:
        "没有很盛大的安排，但晚饭很好吃，回家的路也很好走。我们好像越来越知道，纪念日真正珍贵的地方，是还能一起认真地说：明年也这样吧。",
      mood: "安心",
      tags: ["纪念日", "晚餐"],
    },
  ],
  wishes: [
    {
      id: "wish-food-1",
      category: "food",
      title: "去吃一次热乎乎的寿喜锅",
      note: "最好是下雨天，坐靠窗的位置。",
      completed: false,
    },
    {
      id: "wish-food-2",
      category: "food",
      title: "找一家好吃的栗子蛋糕",
      note: "买小块的，带回家配热茶。",
      completed: true,
    },
    {
      id: "wish-activity-1",
      category: "activity",
      title: "一起看一场清晨电影",
      note: "看完再去吃早午餐。",
      completed: false,
    },
    {
      id: "wish-activity-2",
      category: "activity",
      title: "做一本实体照片小册子",
      note: "每页只放一张照片和一句话。",
      completed: false,
    },
  ],
  updatedAt: new Date().toISOString(),
};
