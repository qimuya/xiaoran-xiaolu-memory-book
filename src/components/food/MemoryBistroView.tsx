import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import type { FoodPlace } from "../../types";
import { getCombinedRating } from "../../hooks/useFoodPlaces";
import {
  isFoodImageDecoded,
  markFoodImageDecoded,
  MAX_FOOD_PHOTOS,
  preloadFoodImages,
} from "../../services/foodService";
import { getAmapUrl, getCuisineEmoji } from "./foodConstants";
import {
  getRatingPendingInfo,
  InlineStarRater,
  type FoodRatingPatch,
} from "./FoodRatingBoardModal";

interface MemoryBistroViewProps {
  places: FoodPlace[];
  onAdd: () => void;
  onEdit: (place: FoodPlace) => void;
  onVisitAgain: (place: FoodPlace) => Promise<void>;
  onRate: (place: FoodPlace, patch: FoodRatingPatch) => Promise<void>;
  onUploadPhotos: (place: FoodPlace, files: File[]) => Promise<void>;
  onOpenRatingBoard: () => void;
}

function getPlacePhotos(place: FoodPlace): string[] {
  if (place.photos && place.photos.length > 0) return place.photos;
  return place.coverImage ? [place.coverImage] : [];
}

/** 拍立得温柔显影图片：缓存已就绪时 0 延迟秒显；首次加载时显示暖粉流光骨架，解码完成后柔和显影淡入 */
function PolaroidDevelopingImg({
  src,
  alt,
  compact = false,
  lazy = false,
}: {
  src: string;
  alt: string;
  compact?: boolean;
  lazy?: boolean;
}) {
  const [ready, setReady] = useState(() => isFoodImageDecoded(src));
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (isFoodImageDecoded(src)) {
      setReady(true);
      return;
    }
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      markFoodImageDecoded(src);
      setReady(true);
      return;
    }
    setReady(false);
  }, [src]);

  return (
    <span className={`bistro-dev-wrap${ready ? " is-ready" : ""}${compact ? " is-compact" : ""}`}>
      {!ready ? (
        <span className="bistro-dev-shimmer" aria-hidden="true">
          {!compact ? <small>✨ 拍立得显影中…</small> : null}
        </span>
      ) : null}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={lazy ? "lazy" : "eager"}
        decoding="async"
        className={`bistro-dev-img${ready ? " is-ready" : ""}`}
        onLoad={() => {
          markFoodImageDecoded(src);
          setReady(true);
        }}
        onError={() => setReady(true)}
      />
    </span>
  );
}

const BOOKMARK_COLORS = [
  "#ffb3c6",
  "#ffd68a",
  "#a8e6cf",
  "#b5d8ff",
  "#d8b8ff",
  "#ffc19e",
  "#f9c6e0",
];

const FLIP_DURATION_MS = 580;

let sharedAudioCtx: AudioContext | null = null;
let sharedTurnBuffer: AudioBuffer | null = null;

/** 单例复用 AudioContext 与纸张沙沙声缓冲，点击翻页零阻塞、零第 1 帧卡顿 */
function playPageTurnSound() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AudioCtx();
      sharedTurnBuffer = null;
    }
    const ctx = sharedAudioCtx;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }

    if (!sharedTurnBuffer) {
      const duration = 0.22;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const t = i / data.length;
        const env = Math.sin(Math.PI * t) * Math.pow(1 - t, 0.75);
        data[i] = (Math.random() * 2 - 1) * env * 0.2;
      }
      sharedTurnBuffer = buf;
    }

    const src = ctx.createBufferSource();
    src.buffer = sharedTurnBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1450, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(2600, ctx.currentTime + 0.11);
    filter.frequency.exponentialRampToValueAtTime(980, ctx.currentTime + 0.22);
    filter.Q.value = 1.1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  } catch {
    // 浏览器未解锁音频上下文时静默忽略
  }
}

interface FlipAnimState {
  dir: "next" | "prev";
  fromPlace: FoodPlace;
  toPlace: FoodPlace;
  fromNo: number;
  toNo: number;
  fromTotal: number;
  toTotal: number;
  key: number;
}

const FLIP_SPARKS = [
  { x: "-24px", y: "-46px", delay: "0.08s", glyph: "🌸" },
  { x: "18px", y: "-58px", delay: "0.14s", glyph: "✨" },
  { x: "-8px", y: "-32px", delay: "0.20s", glyph: "⭐" },
  { x: "30px", y: "-34px", delay: "0.18s", glyph: "🌸" },
  { x: "-32px", y: "-18px", delay: "0.24s", glyph: "✨" },
  { x: "12px", y: "-72px", delay: "0.12s", glyph: "💮" },
];

interface DeskStickerItem {
  id: string;
  src: string;
  alt: string;
  kind: "diecut" | "card";
  slotClass: string;
  tilt: string;
  tapeColor?: string;
  quote: string;
}

const DESK_STICKERS: DeskStickerItem[] = [
  {
    id: "usagi",
    src: "/images/food/stickers/usagi-cute.webp",
    alt: "乌萨奇贴纸",
    kind: "diecut",
    slotClass: "slot-tl",
    tilt: "-8deg",
    quote: "呀哈！！好吃的呢！",
  },
  {
    id: "lulu-picnic",
    src: "/images/food/stickers/lulu-lumi-picnic.webp",
    alt: "噜噜与噜妹草地野餐",
    kind: "card",
    slotClass: "slot-ml",
    tilt: "-5deg",
    tapeColor: "rgba(255, 178, 198, 0.8)",
    quote: "野餐小橘子分你一半~",
  },
  {
    id: "lulu-hug",
    src: "/images/food/stickers/lulu-lumi-hug.webp",
    alt: "噜噜与噜妹贴贴合照",
    kind: "card",
    slotClass: "slot-bl",
    tilt: "4deg",
    tapeColor: "rgba(255, 222, 146, 0.84)",
    quote: "贴贴！今天也要一起炫饭~",
  },
  {
    id: "chiikawa-pajama",
    src: "/images/food/stickers/chiikawa-pajama.webp?v=2",
    alt: "穿彩色小睡衣的吉伊三小只合照",
    kind: "card",
    slotClass: "slot-tr",
    tilt: "6deg",
    tapeColor: "rgba(214, 186, 255, 0.86)",
    quote: "哇——穿着小睡衣等干饭！",
  },
  {
    id: "lulu-selfie",
    src: "/images/food/stickers/lulu-lumi-selfie.webp",
    alt: "噜妹自拍与噜噜比耶",
    kind: "card",
    slotClass: "slot-mr",
    tilt: "5deg",
    tapeColor: "rgba(176, 218, 255, 0.82)",
    quote: "咔嚓！纪念这顿超美味~",
  },
  {
    id: "lulu-peach",
    src: "/images/food/stickers/lulu-lumi-peach.webp",
    alt: "桃花墙下牵手大笑的噜噜和噜妹",
    kind: "card",
    slotClass: "slot-br-top",
    tilt: "-4deg",
    tapeColor: "rgba(255, 192, 214, 0.82)",
    quote: "噜妹也想吃瘦肉丸~",
  },
  {
    id: "chiikawa-omurice",
    src: "/images/food/stickers/chiikawa-omurice.webp",
    alt: "三小只炫大蛋包饭",
    kind: "card",
    slotClass: "slot-br",
    tilt: "3deg",
    tapeColor: "rgba(182, 234, 198, 0.84)",
    quote: "大蛋包饭好好吃！呜啦！",
  },
];

export function MemoryBistroView({
  places,
  onAdd,
  onEdit,
  onVisitAgain,
  onRate,
  onUploadPhotos,
  onOpenRatingBoard,
}: MemoryBistroViewProps) {
  const [cuisine, setCuisine] = useState("全部");
  const [query, setQuery] = useState("");
  const [onlyPending, setOnlyPending] = useState(false);
  const [viewMode, setViewMode] = useState<"book" | "wall">("book");
  const [pageIdx, setPageIdx] = useState(0);
  const [flipAnim, setFlipAnim] = useState<FlipAnimState | null>(null);
  const flipTimerRef = useRef<number | null>(null);
  const flipFinishRef = useRef<(() => void) | null>(null);
  const flipSeqRef = useRef(0);
  const [stampSlam, setStampSlam] = useState(false);
  const [bumping, setBumping] = useState(false);
  const [ratingBusyKey, setRatingBusyKey] = useState<string | null>(null);
  const [uploadingCoverId, setUploadingCoverId] = useState<string | null>(null);
  const [dragOverPlaceId, setDragOverPlaceId] = useState<string | null>(null);
  const polaroidDragDepthRef = useRef(0);
  const [photoIdxMap, setPhotoIdxMap] = useState<Record<string, number>>({});
  const [lightboxState, setLightboxState] = useState<{ place: FoodPlace; index: number } | null>(null);
  const [activeStickerId, setActiveStickerId] = useState<string | null>(null);
  const stickerTimerRef = useRef<number | null>(null);

  const getActivePhotoIdx = (place: FoodPlace) => {
    const photos = getPlacePhotos(place);
    if (!photos.length) return 0;
    const saved = photoIdxMap[place.id] ?? 0;
    return ((saved % photos.length) + photos.length) % photos.length;
  };

  const setActivePhotoIdx = (placeId: string, nextIdx: number) => {
    setPhotoIdxMap((prev) => ({ ...prev, [placeId]: nextIdx }));
  };

  const handlePokeSticker = (id: string) => {
    if (stickerTimerRef.current !== null) {
      window.clearTimeout(stickerTimerRef.current);
    }
    setActiveStickerId(null);
    window.requestAnimationFrame(() => setActiveStickerId(id));
    stickerTimerRef.current = window.setTimeout(() => {
      setActiveStickerId(null);
      stickerTimerRef.current = null;
    }, 2800);
  };

  useEffect(() => {
    if (!lightboxState) return;
    const photos = getPlacePhotos(lightboxState.place);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxState(null);
      } else if (e.key === "ArrowRight" && photos.length > 1) {
        e.preventDefault();
        setLightboxState((cur) =>
          cur ? { ...cur, index: (cur.index + 1) % photos.length } : null,
        );
      } else if (e.key === "ArrowLeft" && photos.length > 1) {
        e.preventDefault();
        setLightboxState((cur) =>
          cur ? { ...cur, index: (cur.index - 1 + photos.length) % photos.length } : null,
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxState]);

  const visited = useMemo(() => places.filter((p) => p.status === "visited"), [places]);

  const pendingCount = useMemo(
    () => visited.filter((p) => p.luRating === null || p.ranRating === null).length,
    [visited],
  );

  const cuisines = useMemo(() => {
    const set = new Set<string>();
    visited.forEach((p) => {
      if (p.cuisine) set.add(p.cuisine);
    });
    return ["全部", ...Array.from(set)];
  }, [visited]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visited.filter((p) => {
      if (onlyPending && p.luRating !== null && p.ranRating !== null) return false;
      if (cuisine !== "全部" && p.cuisine !== cuisine) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.cuisine.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q) ||
        p.note.toLowerCase().includes(q)
      );
    });
  }, [visited, onlyPending, cuisine, query]);

  const handleQuickRate = async (place: FoodPlace, who: "lu" | "ran", next: number | null) => {
    const key = `${place.id}:${who}`;
    if (ratingBusyKey === key) return;
    setRatingBusyKey(key);
    try {
      await onRate(place, who === "lu" ? { luRating: next } : { ranRating: next });
    } finally {
      setRatingBusyKey((cur) => (cur === key ? null : cur));
    }
  };

  useEffect(() => {
    if (pageIdx >= filtered.length) {
      setPageIdx(Math.max(0, filtered.length - 1));
    }
  }, [filtered.length, pageIdx]);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current !== null) {
        window.clearTimeout(flipTimerRef.current);
      }
      if (stickerTimerRef.current !== null) {
        window.clearTimeout(stickerTimerRef.current);
      }
    };
  }, []);

  const current = filtered[pageIdx] ?? null;

  // 自动后台预热当前页的全部多图 + 上一页与下一页的封面，做到翻页和切图零等待！
  useEffect(() => {
    if (!current || !filtered.length) return;
    const prevPlace = filtered[(pageIdx - 1 + filtered.length) % filtered.length];
    const nextPlace = filtered[(pageIdx + 1) % filtered.length];
    const urls = [
      ...getPlacePhotos(current),
      ...(nextPlace && nextPlace.id !== current.id ? getPlacePhotos(nextPlace).slice(0, 2) : []),
      ...(prevPlace && prevPlace.id !== current.id ? getPlacePhotos(prevPlace).slice(0, 1) : []),
    ];
    preloadFoodImages(urls, 10);
  }, [current, filtered, pageIdx]);

  const finishFlip = useCallback(() => {
    if (flipTimerRef.current !== null) {
      window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = null;
    }
    const done = flipFinishRef.current;
    flipFinishRef.current = null;
    if (done) done();
    setFlipAnim(null);
  }, []);

  const startFlip = useCallback(
    (
      fromPlace: FoodPlace,
      toPlace: FoodPlace,
      dir: "next" | "prev",
      fromNo: number,
      toNo: number,
      fromTotal: number,
      toTotal: number,
      onDone: () => void,
    ) => {
      if (flipTimerRef.current !== null) {
        window.clearTimeout(flipTimerRef.current);
        flipTimerRef.current = null;
      }
      flipFinishRef.current = onDone;
      flipSeqRef.current += 1;
      setFlipAnim({
        dir,
        fromPlace,
        toPlace,
        fromNo,
        toNo,
        fromTotal,
        toTotal,
        key: flipSeqRef.current,
      });
      // 放到下一帧轻播翻书声，避免与第 1 帧渲染竞争主线程
      window.requestAnimationFrame(() => playPageTurnSound());
      // 兜底定时器（正常情况由活页 onAnimationEnd 精准收尾，零尾帧卡顿）
      flipTimerRef.current = window.setTimeout(() => {
        finishFlip();
      }, FLIP_DURATION_MS + 140);
    },
    [finishFlip],
  );

  const flipTo = useCallback(
    (nextIdx: number, dir: "next" | "prev") => {
      if (filtered.length <= 1 || flipAnim || !current) return;
      const wrapped = (nextIdx + filtered.length) % filtered.length;
      if (wrapped === pageIdx) return;
      const target = filtered[wrapped];
      if (!target) return;
      startFlip(
        current,
        target,
        dir,
        pageIdx + 1,
        wrapped + 1,
        filtered.length,
        filtered.length,
        () => setPageIdx(wrapped),
      );
    },
    [filtered, flipAnim, current, pageIdx, startFlip],
  );

  // 键盘左右方向键顺滑翻页（输入框聚焦或查看大图时忽略）
  useEffect(() => {
    if (viewMode !== "book" || lightboxState || filtered.length <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        flipTo(pageIdx + 1, "next");
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        flipTo(pageIdx - 1, "prev");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewMode, lightboxState, filtered.length, pageIdx, flipTo]);

  const handleBookmarkClick = (tag: string, targetBookmarkIdx: number) => {
    if (tag === cuisine) return;
    const curBookmarkIdx = Math.max(0, cuisines.indexOf(cuisine));
    const dir: "next" | "prev" = targetBookmarkIdx >= curBookmarkIdx ? "next" : "prev";
    const q = query.trim().toLowerCase();
    const nextList = visited.filter((p) => {
      if (onlyPending && p.luRating !== null && p.ranRating !== null) return false;
      if (tag !== "全部" && p.cuisine !== tag) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.cuisine.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q) ||
        p.note.toLowerCase().includes(q)
      );
    });
    const nextFirst = nextList[0];
    if (current && nextFirst && nextFirst.id !== current.id && !flipAnim) {
      startFlip(
        current,
        nextFirst,
        dir,
        pageIdx + 1,
        1,
        filtered.length,
        nextList.length,
        () => {
          setCuisine(tag);
          setPageIdx(0);
        },
      );
    } else {
      setCuisine(tag);
      setPageIdx(0);
    }
  };

  const uploadQuickPhotos = async (place: FoodPlace, rawFiles: File[]) => {
    const imageFiles = rawFiles.filter(
      (f) =>
        f.type.startsWith("image/") ||
        /\.(jpe?g|png|webp|gif|bmp|avif|heic)$/i.test(f.name),
    );
    if (!imageFiles.length || uploadingCoverId) return;
    const prevCount = getPlacePhotos(place).length;
    setUploadingCoverId(place.id);
    try {
      await onUploadPhotos(place, imageFiles);
      // 自动跳到刚刚新贴入的第一张照片，立刻看到成果！
      setActivePhotoIdx(place.id, prevCount);
    } catch {
      // 错误提示已由父层 onGlobalToast 展示
    } finally {
      setUploadingCoverId((cur) => (cur === place.id ? null : cur));
    }
  };

  const handleQuickPhotosChange = async (
    place: FoodPlace,
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    await uploadQuickPhotos(place, files);
  };

  const handlePolaroidDragEnter = (place: FoodPlace, e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    polaroidDragDepthRef.current += 1;
    setDragOverPlaceId(place.id);
  };

  const handlePolaroidDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
  };

  const handlePolaroidDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    polaroidDragDepthRef.current = Math.max(0, polaroidDragDepthRef.current - 1);
    if (polaroidDragDepthRef.current === 0) {
      setDragOverPlaceId(null);
    }
  };

  const handlePolaroidDrop = (place: FoodPlace, e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    polaroidDragDepthRef.current = 0;
    setDragOverPlaceId(null);
    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length > 0) {
      void uploadQuickPhotos(place, files);
    }
  };

  const handleStampAgain = async (place: FoodPlace) => {
    if (bumping) return;
    setBumping(true);
    try {
      await onVisitAgain(place);
      setStampSlam(false);
      window.requestAnimationFrame(() => setStampSlam(true));
      window.setTimeout(() => setStampSlam(false), 600);
    } finally {
      setBumping(false);
    }
  };

  if (!visited.length) {
    return (
      <div className="sg-empty-state" style={{ margin: "auto" }}>
        <div style={{ fontSize: 52 }}>📖</div>
        <strong style={{ fontSize: 20 }}>这本美食手账本正等着贴上第一张拍立得~</strong>
        <p style={{ margin: 0, opacity: 0.8 }}>记下小芦和小冉一起吃过的第一家宝藏小馆吧！</p>
        <button type="button" className="sg-cta-btn" onClick={onAdd}>
          + 贴第一张拍立得
        </button>
      </div>
    );
  }

  return (
    <div className={`bistro-stage${flipAnim ? " is-flipping" : ""}`}>
      {/* 手账桌面四周：乌萨奇 / 吉伊三小只 / 正宗水豚噜噜 & 噜妹 可爱互动贴纸 */}
      <div className="bistro-desk-stickers" aria-label="可爱手账桌面贴纸">
        {DESK_STICKERS.map((st, idx) => {
          const isPoked = activeStickerId === st.id;
          return (
            <button
              key={st.id}
              type="button"
              className={`bistro-desk-sticker ${st.slotClass} is-${st.kind}${isPoked ? " is-poked" : ""}`}
              style={{
                ["--st-tilt" as string]: st.tilt,
                ["--st-delay" as string]: `${idx * 0.45}s`,
              }}
              aria-label={`${st.alt}，点击互动`}
              onClick={() => handlePokeSticker(st.id)}
            >
              {st.kind === "card" ? (
                <span
                  className="bistro-sticker-tape"
                  style={{ background: st.tapeColor }}
                  aria-hidden="true"
                />
              ) : null}
              <img src={st.src} alt={st.alt} loading="lazy" draggable={false} />
              {isPoked ? (
                <span className="bistro-sticker-bubble" role="status">
                  {st.quote}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* 顶部轻盈手账切换与搜索栏 */}
      <div className="bistro-bar">
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className={`sg-chip${viewMode === "book" ? " is-active" : ""}`}
            onClick={() => setViewMode("book")}
          >
            📖 翻页手账本
          </button>
          <button
            type="button"
            className={`sg-chip${viewMode === "wall" ? " is-active" : ""}`}
            onClick={() => setViewMode("wall")}
          >
            📸 拍立得相片墙（{filtered.length}）
          </button>
          <button
            type="button"
            className={`sg-chip${onlyPending ? " is-active" : ""}${pendingCount > 0 && !onlyPending ? " is-pending-hint" : ""}`}
            onClick={() => {
              setOnlyPending((v) => !v);
              setPageIdx(0);
            }}
          >
            {pendingCount > 0 ? <i className="sg-pending-dot" aria-hidden="true" /> : null}
            ⏳ 待打分（{pendingCount}）
          </button>
          <button
            type="button"
            className="sg-chip"
            onClick={onOpenRatingBoard}
          >
            ⭐ 双人打分板
          </button>
        </div>

        <input
          className="bistro-search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPageIdx(0);
          }}
          placeholder="🔍 搜店名、城市、类型或回忆…"
        />
      </div>

      {!filtered.length ? (
        <div className="sg-empty-state" style={{ margin: "auto" }}>
          <div style={{ fontSize: 42 }}>🔍</div>
          <strong>没有翻到符合条件的美食手账页</strong>
          <button
            type="button"
            className="sg-mini-btn accent"
            onClick={() => {
              setCuisine("全部");
              setQuery("");
              setOnlyPending(false);
            }}
          >
            查看全部手账
          </button>
        </div>
      ) : viewMode === "wall" ? (
        /* 桌面散落拍立得相片墙模式 */
        <div className="bistro-wall">
          {filtered.map((place, idx) => {
            const tilts = [-2.4, 1.8, -1.2, 2.2, -1.8, 1.4];
            const combined = getCombinedRating(place);
            const placePhotos = getPlacePhotos(place);
            return (
              <article
                key={place.id}
                className={`bistro-wall-card${placePhotos.length > 1 ? " has-stack" : ""}`}
                style={{ ["--tilt" as string]: `${tilts[idx % tilts.length]}deg` }}
                onClick={() => {
                  setPageIdx(idx);
                  setViewMode("book");
                }}
              >
                <div className="bistro-tape" />
                <div className="bistro-polaroid-photo" style={{ height: 175, position: "relative" }}>
                  {placePhotos[0] ? (
                    <>
                      <PolaroidDevelopingImg src={placePhotos[0]} alt={place.name} lazy />
                      {placePhotos.length > 1 ? (
                        <span className="bistro-wall-count-badge">📷 {placePhotos.length}</span>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <span style={{ fontSize: 42 }}>{getCuisineEmoji(place.cuisine)}</span>
                      <small style={{ color: "#9c6c68" }}>{place.cuisine}</small>
                    </>
                  )}
                </div>
                <div style={{ marginTop: 10, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                  <strong style={{ fontSize: 15, color: "#4b302a" }}>{place.name}</strong>
                  <span style={{ fontSize: 12, color: "#c95f4a", fontWeight: 700 }}>
                    {combined ? `⭐ ${combined}` : place.cuisine}
                  </span>
                </div>
                <div style={{ marginTop: 4, fontSize: 12, color: "#7f5a52", display: "flex", justifyContent: "space-between" }}>
                  <span>{place.city || place.cuisine}</span>
                  <span>去过 {Math.max(1, place.visitCount || 1)} 次</span>
                </div>
                <div className="bistro-wall-rating-badges">
                  <span className={`bistro-mini-score${place.luRating === null ? " is-missing" : ""}`}>
                    👦 {place.luRating !== null ? `${place.luRating}★` : "待打分"}
                  </span>
                  <span className={`bistro-mini-score${place.ranRating === null ? " is-missing" : ""}`}>
                    👧 {place.ranRating !== null ? `${place.ranRating}★` : "待打分"}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      ) : current ? (
        /* 实体 3D 双面活页翻书布面美食手账本 */
        (() => {
          const leftPlace =
            flipAnim?.dir === "prev" ? flipAnim.toPlace : flipAnim ? flipAnim.fromPlace : current;
          const leftNo =
            flipAnim?.dir === "prev" ? flipAnim.toNo : flipAnim ? flipAnim.fromNo : pageIdx + 1;
          const rightPlace =
            flipAnim?.dir === "next" ? flipAnim.toPlace : flipAnim ? flipAnim.fromPlace : current;
          const rightNo =
            flipAnim?.dir === "next" ? flipAnim.toNo : flipAnim ? flipAnim.fromNo : pageIdx + 1;
          const rightTotal =
            flipAnim?.dir === "next"
              ? flipAnim.toTotal
              : flipAnim
                ? flipAnim.fromTotal
                : filtered.length;

          const renderLeftPageContent = (place: FoodPlace, pageNo: number, interactive: boolean) => {
            const photos = getPlacePhotos(place);
            const activePhotoIdx = getActivePhotoIdx(place);
            const activePhotoUrl = photos[activePhotoIdx] || "";
            const hasMulti = photos.length > 1;
            const canAddMore = photos.length < MAX_FOOD_PHOTOS;

            return (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, opacity: 0.7 }}>
                  <span>SWEET GARDEN · MEMORY NO.{String(pageNo).padStart(2, "0")}</span>
                  <span>
                    {place.tier === "top"
                      ? "👑 封神好吃榜"
                      : place.tier === "avoid"
                        ? "⚡ 避雷警告"
                        : `🍽️ ${place.cuisine}`}
                  </span>
                </div>

                <div
                  className={`bistro-polaroid${hasMulti ? " has-stack" : ""}${interactive && dragOverPlaceId === place.id ? " is-dragover" : ""}`}
                  onDragEnter={interactive ? (e) => handlePolaroidDragEnter(place, e) : undefined}
                  onDragOver={interactive ? handlePolaroidDragOver : undefined}
                  onDragLeave={interactive ? handlePolaroidDragLeave : undefined}
                  onDrop={interactive ? (e) => handlePolaroidDrop(place, e) : undefined}
                >
                  <div className="bistro-tape" />
                  {interactive && dragOverPlaceId === place.id ? (
                    <div className="bistro-polaroid-drop-mask">
                      <span>📥 松开鼠标，把美照直接贴进手账本！</span>
                    </div>
                  ) : null}
                  {activePhotoUrl ? (
                    <div className="bistro-photo-stage">
                      {interactive ? (
                        <button
                          type="button"
                          className="bistro-polaroid-photo is-clickable is-zoomable"
                          title="点击查看高清大图"
                          aria-label={`查看「${place.name}」第 ${activePhotoIdx + 1} 张高清大图`}
                          onClick={() => setLightboxState({ place, index: activePhotoIdx })}
                        >
                          <PolaroidDevelopingImg
                            src={activePhotoUrl}
                            alt={`${place.name} 实拍 ${activePhotoIdx + 1}`}
                          />
                          <span className="bistro-photo-hover-pill">🔍 点击查看大图</span>
                        </button>
                      ) : (
                        <div className="bistro-polaroid-photo">
                          <img src={activePhotoUrl} alt={place.name} decoding="async" />
                        </div>
                      )}

                      {hasMulti ? (
                        <span className="bistro-photo-count-pill">
                          📷 {activePhotoIdx + 1} / {photos.length}
                        </span>
                      ) : null}

                      {interactive && hasMulti ? (
                        <>
                          <button
                            type="button"
                            className="bistro-photo-nav prev"
                            aria-label="上一张照片"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActivePhotoIdx(
                                place.id,
                                (activePhotoIdx - 1 + photos.length) % photos.length,
                              );
                            }}
                          >
                            ‹
                          </button>
                          <button
                            type="button"
                            className="bistro-photo-nav next"
                            aria-label="下一张照片"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActivePhotoIdx(place.id, (activePhotoIdx + 1) % photos.length);
                            }}
                          >
                            ›
                          </button>
                        </>
                      ) : null}

                      {interactive && uploadingCoverId === place.id ? (
                        <div className="bistro-photo-uploading-mask">
                          <span>📸 正在压缩并贴入新照片…</span>
                        </div>
                      ) : null}
                    </div>
                  ) : interactive ? (
                    <label
                      className={`bistro-polaroid-photo is-clickable${uploadingCoverId === place.id ? " is-uploading" : ""}`}
                      title="点击选择多张照片贴进手账"
                    >
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        style={{ display: "none" }}
                        disabled={uploadingCoverId === place.id}
                        onChange={(e) => void handleQuickPhotosChange(place, e)}
                      />
                      <span style={{ fontSize: 64 }}>{getCuisineEmoji(place.cuisine)}</span>
                      <small style={{ color: "#9c6c68", fontSize: 13 }}>
                        {place.cuisine} · 还没贴实拍美照
                      </small>
                      <span className="bistro-photo-upload-cta">📷 点击这里，可一次贴多张美照</span>
                      {uploadingCoverId === place.id ? (
                        <div className="bistro-photo-uploading-mask">
                          <span>📸 正在压缩并贴入照片…</span>
                        </div>
                      ) : null}
                    </label>
                  ) : (
                    <div className="bistro-polaroid-photo">
                      <span style={{ fontSize: 64 }}>{getCuisineEmoji(place.cuisine)}</span>
                      <small style={{ color: "#9c6c68", fontSize: 13 }}>
                        {place.cuisine} · 还没贴实拍美照
                      </small>
                    </div>
                  )}

                  <div className="bistro-polaroid-caption">
                    <span>{place.visitDate || "美好的一天"}</span>
                    <span>{place.city || "我们的味道"}</span>
                  </div>

                  {/* 实体红色圆印章 */}
                  <div className={`bistro-stamp${interactive && stampSlam ? " is-slamming" : ""}`}>
                    <small>又来炫啦</small>
                    <strong>×{Math.max(1, place.visitCount || 1)}</strong>
                  </div>
                </div>

                {/* 拍立得下方迷你胶片缩略图条 + 随时追加贴新照 */}
                {photos.length > 0 ? (
                  <div className="bistro-thumb-strip" aria-label="本店多张美食照片">
                    {photos.map((url, idx) => (
                      <button
                        key={`${place.id}-th-${idx}`}
                        type="button"
                        disabled={!interactive}
                        className={`bistro-thumb-item${idx === activePhotoIdx ? " is-active" : ""}`}
                        aria-label={`切换到第 ${idx + 1} 张照片`}
                        onClick={() => (interactive ? setActivePhotoIdx(place.id, idx) : undefined)}
                      >
                        <PolaroidDevelopingImg
                          src={url}
                          alt={`${place.name} 缩略图 ${idx + 1}`}
                          compact
                          lazy
                        />
                      </button>
                    ))}
                    {interactive && canAddMore ? (
                      <label
                        className="bistro-thumb-add"
                        title={`再贴新照片（还可贴 ${MAX_FOOD_PHOTOS - photos.length} 张）`}
                      >
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          style={{ display: "none" }}
                          disabled={uploadingCoverId === place.id}
                          onChange={(e) => void handleQuickPhotosChange(place, e)}
                        />
                        <span>{uploadingCoverId === place.id ? "…" : "+ 贴新照"}</span>
                      </label>
                    ) : null}
                  </div>
                ) : null}

                <div style={{ marginTop: "auto", display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="sg-cta-btn"
                    disabled={!interactive || bumping}
                    onClick={() => (interactive ? void handleStampAgain(place) : undefined)}
                  >
                    {interactive && bumping ? "盖章中…" : "🔴 盖章：又去吃了一次 +1"}
                  </button>
                  <button
                    type="button"
                    className="sg-mini-btn"
                    style={{ background: "rgba(255,255,255,0.85)", color: "#5c3932" }}
                    disabled={!interactive}
                    onClick={() => (interactive ? onEdit(place) : undefined)}
                  >
                    ✏️ 编辑这页手账
                  </button>
                </div>
              </>
            );
          };

          const renderRightPageContent = (
            place: FoodPlace,
            pageNo: number,
            totalPages: number,
            interactive: boolean,
          ) => (
            <>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                <div>
                  <small style={{ color: "#b6685e", fontWeight: 700, letterSpacing: "0.08em" }}>
                    {getCuisineEmoji(place.cuisine)} {place.cuisine}
                  </small>
                  <h3 style={{ margin: "4px 0 0", fontSize: 25, color: "#4a2c26" }}>
                    {place.name}
                  </h3>
                </div>
                {place.avgCost !== null ? (
                  <span className="sg-cost-pill" style={{ fontSize: 13, padding: "5px 12px" }}>
                    人均 ¥{place.avgCost}
                  </span>
                ) : null}
              </div>

              <div className="bistro-ticket" style={{ marginTop: 14 }}>
                <span>
                  📍 {[place.city, place.address].filter(Boolean).join(" · ") || "未填写详细地址"}
                </span>
                <a
                  className="sg-mini-btn accent"
                  href={getAmapUrl(place)}
                  target="_blank"
                  rel="noreferrer"
                >
                  🧭 出发
                </a>
              </div>

              <div className="bistro-duo-score" style={{ marginTop: 12 }}>
                <InlineStarRater
                  who="lu"
                  value={place.luRating}
                  busy={!interactive || ratingBusyKey === `${place.id}:lu`}
                  onRate={(next) => (interactive ? handleQuickRate(place, "lu", next) : undefined)}
                />
                <InlineStarRater
                  who="ran"
                  value={place.ranRating}
                  busy={!interactive || ratingBusyKey === `${place.id}:ran`}
                  onRate={(next) => (interactive ? handleQuickRate(place, "ran", next) : undefined)}
                />
              </div>
              {getRatingPendingInfo(place).anyMissing ? (
                <div className="bistro-pending-banner">
                  ✨ <strong>{getRatingPendingInfo(place).label}</strong> — 直接点击上方星星即可打分！
                </div>
              ) : null}

              {place.tier === "avoid" && place.avoidReason ? (
                <div
                  style={{
                    marginTop: 10,
                    padding: "8px 12px",
                    borderRadius: 10,
                    background: "rgba(128, 92, 178, 0.14)",
                    borderLeft: "3px solid #7f5cb2",
                    color: "#4a306b",
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  ⚡ 避雷备忘：{place.avoidReason}
                </div>
              ) : null}

              <div className="bistro-handwriting">
                {place.note || "“这顿饭光顾着开心炫饭啦，点左下角编辑可以补写我们的美食小故事~”"}
              </div>

              <div
                style={{
                  marginTop: 10,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: 12.5,
                  color: "#8a6054",
                }}
              >
                <span>
                  综合评分：{getCombinedRating(place) ? `⭐ ${getCombinedRating(place)} / 5` : "待打分"}
                </span>
                <span>
                  第 {pageNo} / {totalPages} 页
                </span>
              </div>
            </>
          );

          return (
            <>
              <div className="bistro-book-wrap">
                <div className={`bistro-book${flipAnim ? ` is-flipping flipping-${flipAnim.dir}` : ""}`}>
                  {/* 底层左页 */}
                  <div className="bistro-page left">
                    {renderLeftPageContent(leftPlace, leftNo, !flipAnim)}
                    {filtered.length > 1 && !flipAnim ? (
                      <button
                        type="button"
                        className="bistro-corner-curl is-prev"
                        title="点击左下折角翻上一页（或按 ← 键）"
                        aria-label="翻上一页"
                        onClick={() => flipTo(pageIdx - 1, "prev")}
                      />
                    ) : null}
                  </div>

                  {/* 底层右页 */}
                  <div className="bistro-page right">
                    {renderRightPageContent(rightPlace, rightNo, rightTotal, !flipAnim)}
                    {filtered.length > 1 && !flipAnim ? (
                      <button
                        type="button"
                        className="bistro-corner-curl is-next"
                        title="点击右下折角翻下一页（或按 → 键）"
                        aria-label="翻下一页"
                        onClick={() => flipTo(pageIdx + 1, "next")}
                      />
                    ) : null}
                  </div>

                  {/* 3D 真实双面活页（纯 GPU 单段 180° 旋转，onAnimationEnd 精准收尾零顿挫） */}
                  {flipAnim ? (
                    <div
                      key={flipAnim.key}
                      className={`bistro-flip-sheet is-${flipAnim.dir}`}
                      aria-hidden="true"
                      onAnimationEnd={(e) => {
                        if (e.target === e.currentTarget) {
                          finishFlip();
                        }
                      }}
                    >
                      <div
                        className={`bistro-flip-face front bistro-page ${
                          flipAnim.dir === "next" ? "right" : "left"
                        }`}
                      >
                        {flipAnim.dir === "next"
                          ? renderRightPageContent(
                              flipAnim.fromPlace,
                              flipAnim.fromNo,
                              flipAnim.fromTotal,
                              false,
                            )
                          : renderLeftPageContent(flipAnim.fromPlace, flipAnim.fromNo, false)}
                        <div className="bistro-flip-sheen" />
                      </div>
                      <div
                        className={`bistro-flip-face back bistro-page ${
                          flipAnim.dir === "next" ? "left" : "right"
                        }`}
                      >
                        {flipAnim.dir === "next"
                          ? renderLeftPageContent(flipAnim.toPlace, flipAnim.toNo, false)
                          : renderRightPageContent(
                              flipAnim.toPlace,
                              flipAnim.toNo,
                              flipAnim.toTotal,
                              false,
                            )}
                        <div className="bistro-flip-sheen" />
                      </div>
                    </div>
                  ) : null}

                  {/* 翻页瞬间从书脊扬起的柔光花瓣星尘 */}
                  {flipAnim ? (
                    <div key={`sparks-${flipAnim.key}`} className="bistro-flip-sparks" aria-hidden="true">
                      {FLIP_SPARKS.map((sp, i) => (
                        <span
                          key={i}
                          className="bistro-flip-spark"
                          style={{
                            ["--sx" as string]: sp.x,
                            ["--sy" as string]: sp.y,
                            animationDelay: sp.delay,
                          }}
                        >
                          {sp.glyph}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>

                {/* 书本右侧彩色索引书签（按菜系一键 3D 翻页！） */}
                <div className="bistro-bookmarks" role="tablist" aria-label="菜系书签索引">
                  {cuisines.slice(0, 7).map((tag, idx) => (
                    <button
                      key={tag}
                      type="button"
                      className={`bistro-bookmark${cuisine === tag ? " is-active" : ""}`}
                      style={{ ["--bm-bg" as string]: BOOKMARK_COLORS[idx % BOOKMARK_COLORS.length] }}
                      onClick={() => handleBookmarkClick(tag, idx)}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              {/* 底部翻页控制 */}
              {filtered.length > 1 ? (
                <div className="story-nav-row">
                  <button
                    type="button"
                    className="sg-pill-btn"
                    disabled={Boolean(flipAnim)}
                    onClick={() => flipTo(pageIdx - 1, "prev")}
                  >
                    ‹ 翻上一页
                  </button>
                  <span style={{ fontSize: 13, opacity: 0.85, fontWeight: 700 }}>
                    {flipAnim ? flipAnim.toNo : pageIdx + 1} / {filtered.length}
                  </span>
                  <button
                    type="button"
                    className="sg-pill-btn"
                    disabled={Boolean(flipAnim)}
                    onClick={() => flipTo(pageIdx + 1, "next")}
                  >
                    翻下一页 ›
                  </button>
                </div>
              ) : null}
            </>
          );
        })()
      ) : null}

      {/* 高清多图相册灯箱预览 */}
      {lightboxState ? (() => {
        const photos = getPlacePhotos(lightboxState.place);
        const safeIdx = photos.length
          ? ((lightboxState.index % photos.length) + photos.length) % photos.length
          : 0;
        const activeUrl = photos[safeIdx];
        if (!activeUrl) return null;

        return (
          <div
            className="bistro-lightbox-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={`${lightboxState.place.name} 高清相册`}
            onClick={() => setLightboxState(null)}
          >
            <div className="bistro-lightbox-dialog" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="bistro-lightbox-close"
                aria-label="关闭大图预览"
                onClick={() => setLightboxState(null)}
              >
                ✕
              </button>

              <div className="bistro-lightbox-stage">
                {photos.length > 1 ? (
                  <button
                    type="button"
                    className="bistro-lightbox-arrow prev"
                    aria-label="上一张高清图"
                    onClick={() =>
                      setLightboxState((cur) =>
                        cur ? { ...cur, index: (cur.index - 1 + photos.length) % photos.length } : null,
                      )
                    }
                  >
                    ‹
                  </button>
                ) : null}

                <img
                  src={activeUrl}
                  alt={`${lightboxState.place.name} 第 ${safeIdx + 1} 张`}
                  className="bistro-lightbox-img"
                />

                {photos.length > 1 ? (
                  <button
                    type="button"
                    className="bistro-lightbox-arrow next"
                    aria-label="下一张高清图"
                    onClick={() =>
                      setLightboxState((cur) =>
                        cur ? { ...cur, index: (cur.index + 1) % photos.length } : null,
                      )
                    }
                  >
                    ›
                  </button>
                ) : null}
              </div>

              <div className="bistro-lightbox-caption">
                <strong>{lightboxState.place.name}</strong>
                <span>
                  {[
                    photos.length > 1 ? `${safeIdx + 1} / ${photos.length}` : "",
                    lightboxState.place.cuisine,
                    lightboxState.place.city,
                    lightboxState.place.visitDate,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>

              {photos.length > 1 ? (
                <div className="bistro-lightbox-thumbs">
                  {photos.map((url, idx) => (
                    <button
                      key={`lb-th-${idx}`}
                      type="button"
                      className={`bistro-lightbox-thumb${idx === safeIdx ? " is-active" : ""}`}
                      onClick={() => setLightboxState((cur) => (cur ? { ...cur, index: idx } : null))}
                    >
                      <img src={url} alt={`缩略图 ${idx + 1}`} />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        );
      })() : null}
    </div>
  );
}
