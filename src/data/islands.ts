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
    name: "Gift Pavilion",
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
    name: "Sweet Garden",
    englishTag: "SWEET TEA GARDEN",
    subtitle: "草莓蛋糕、暖香花茶与热腾腾的瘦肉丸，收藏所有想一起打卡的美食",
    ctaText: "乘纸飞机出发",
    image: "/images/hub/island-cake-garden.webp",
    accentColor: "#ff88b0",
    glowColor: "rgba(255, 136, 176, 0.58)",
    dayAction: "paper-plane",
    nightAction: "paper-plane",
    actionLabelDay: "牵手乘发光纸飞机奔向美食岛",
    actionLabelNight: "牵手乘星尘纸飞机滑翔去觅食",
    coupleQuote: {
      speaker: "xiaoran",
      text: "我要吃瘦肉丸！",
      reply: "走，这就带你去吃~",
    },
  },
  {
    id: "ferris",
    name: "Wonder Wheel",
    englishTag: "ADVENTURE FAIRGROUND",
    subtitle: "转动的白色摩天轮与风车，把我们的约定一件件变成星光",
    ctaText: "乘热气球起飞",
    image: "/images/hub/island-ferris-park.webp",
    accentColor: "#7bb8ff",
    glowColor: "rgba(123, 184, 255, 0.55)",
    dayAction: "balloon",
    nightAction: "balloon",
    actionLabelDay: "乘马卡龙热气球飘向摩天轮",
    actionLabelNight: "乘暖灯马卡龙热气球掠过星夜摩天轮",
  },
  {
    id: "moon",
    name: "Moon Sanctuary",
    englishTag: "MOONLIT SANCTUARY",
    subtitle: "桃花树下秋千与翡翠锦鲤池，悄悄收藏照顾好你的每一天",
    ctaText: "骑上云鲸前往",
    image: "/images/hub/island-moon-garden.webp",
    accentColor: "#d98ef5",
    glowColor: "rgba(217, 142, 245, 0.55)",
    dayAction: "sky-whale",
    nightAction: "sky-whale",
    actionLabelDay: "骑巨型梦幻云鲸遨游入岛",
    actionLabelNight: "乘星夜云鲸与蝴蝶同行",
  },
  {
    id: "camera",
    name: "Memory Archive",
    englishTag: "MEMORY ARCHIVE",
    subtitle: "旋转胶片与摊开的时光相簿，定格我镜头里最可爱的你与日常悄悄话",
    ctaText: "踏上时光桥",
    image: "/images/hub/island-camera-garden.webp",
    accentColor: "#f2b866",
    glowColor: "rgba(242, 184, 102, 0.56)",
    dayAction: "film-bridge",
    nightAction: "dandelion",
    actionLabelDay: "牵手踏上金色胶片彩虹桥奔跑入岛",
    actionLabelNight: "牵手乘巨型发光蒲公英飘入书海",
  },
];
