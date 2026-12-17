export type IslandId = "cake" | "ferris" | "gift" | "moon" | "camera";

export type EntryActionType =
  | "balloon"
  | "paper-plane"
  | "vortex"
  | "sky-whale"
  | "film-bridge"
  | "dandelion";

export interface IslandConfig {
  id: IslandId;
  name: string;
  englishTag: string;
  subtitle: string;
  ctaText: string;
  image: string;
  accentColor: string;
  glowColor: string;
  dayAction: EntryActionType;
  nightAction: EntryActionType;
  actionLabelDay: string;
  actionLabelNight: string;
  /** 选中或出发时前景人物头顶弹出的专属台词气泡（后续可随时自由增改） */
  coupleQuote?: {
    speaker: "xiaolu" | "xiaoran";
    text: string;
    reply?: string;
  };
}

export const WORLD_ISLANDS: IslandConfig[] = [
  {
    id: "gift",
    name: "节日惊喜",
    englishTag: "CELEBRATION BOX",
    subtitle: "系着丝带蝴蝶结的云端礼盒，倒数每个值得认真庆祝的日子",
    ctaText: "开启惊喜光漩",
    image: "/images/hub/island-gift-house.webp",
    accentColor: "#ff7a9e",
    glowColor: "rgba(255, 122, 158, 0.6)",
    dayAction: "vortex",
    nightAction: "vortex",
    actionLabelDay: "开启礼盒烟花星漩被温柔吸入",
    actionLabelNight: "在璀璨烟花与星漩中跃入礼盒",
  },
  {
    id: "cake",
    name: "一起吃",
    englishTag: "SWEET TEA GARDEN",
    subtitle: "草莓蛋糕、暖香花茶与所有想一起打卡的烟火美食清单",
    ctaText: "乘热气球出发",
    image: "/images/hub/island-cake.webp",
    accentColor: "#ff88b0",
    glowColor: "rgba(255, 136, 176, 0.58)",
    dayAction: "balloon",
    nightAction: "balloon",
    actionLabelDay: "乘马卡龙热气球飘向美食岛",
    actionLabelNight: "乘暖灯马卡龙热气球去觅食",
    coupleQuote: {
      speaker: "xiaoran",
      text: "我要吃瘦肉丸！",
      reply: "走，这就带你去吃~",
    },
  },
  {
    id: "ferris",
    name: "一起做过的事",
    englishTag: "ADVENTURE FAIRGROUND",
    subtitle: "转动的白色摩天轮与风车，把我们的约定一件件变成星光",
    ctaText: "乘纸飞机起飞",
    image: "/images/hub/island-ferris.webp",
    accentColor: "#7bb8ff",
    glowColor: "rgba(123, 184, 255, 0.55)",
    dayAction: "paper-plane",
    nightAction: "paper-plane",
    actionLabelDay: "折一架发光纸飞机滑翔登岛",
    actionLabelNight: "乘星尘纸飞机掠过摩天轮",
  },
  {
    id: "moon",
    name: "小冉宝的空间",
    englishTag: "MOONLIT SANCTUARY",
    subtitle: "弯月樱花秋千与睡莲温泉，悄悄收藏照顾好你的每一天",
    ctaText: "骑上云鲸前往",
    image: "/images/hub/island-moon.webp",
    accentColor: "#d98ef5",
    glowColor: "rgba(217, 142, 245, 0.55)",
    dayAction: "sky-whale",
    nightAction: "sky-whale",
    actionLabelDay: "骑发光云鲸遨游入岛",
    actionLabelNight: "乘星夜云鲸与蝴蝶同行",
  },
  {
    id: "camera",
    name: "光影与故事",
    englishTag: "MEMORY ARCHIVE",
    subtitle: "鎏金复古相机与发光立体书，珍藏每一张合照与日常悄悄话",
    ctaText: "踏上时光桥",
    image: "/images/hub/island-camera.webp",
    accentColor: "#f2b866",
    glowColor: "rgba(242, 184, 102, 0.56)",
    dayAction: "film-bridge",
    nightAction: "dandelion",
    actionLabelDay: "踏上金色胶片彩虹桥奔跑入岛",
    actionLabelNight: "牵巨型发光蒲公英随风飘入书海",
  },
];
