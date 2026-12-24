import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FoodInput, FoodPlace, FoodStatus, FoodTier } from "../../types";
import { MAX_FOOD_PHOTOS } from "../../services/foodService";
import {
  addCuisineTag,
  attachSmartTiles,
  deleteCuisineTag,
  getHomeBase,
  hasAmapWebKey,
  QUICK_CITIES,
  resetCuisinePrefs,
  resolveCuisineList,
  reverseGeocodeLocation,
  saveCuisineOrder,
  searchPlaceSuggestions,
  SMOOTH_MAP_OPTIONS,
  type PlaceSuggestion,
} from "./foodConstants";

interface FoodPlaceModalProps {
  initialPlace?: FoodPlace | null;
  defaultStatus?: FoodStatus;
  /** 从种草小亭点击「拔草吃到了！」传入 true，默认切换到已吃状态方便补全评分 */
  checkinMode?: boolean;
  /** 云端已有餐厅使用过的美食类型，自动合并到自定义标签栏里方便复用 */
  existingCuisines?: string[];
  onSave: (input: FoodInput) => Promise<void>;
  onDelete?: () => Promise<void>;
  onClose: () => void;
}

/** 表单内嵌互动地图选点器（高德地图 App 同款实时下拉联想搜店 + 精准到店门口落针） */
function InlineMapPicker({
  point,
  preferredCity,
  onPick,
}: {
  point: [number, number] | null;
  preferredCity: string;
  onPick: (lat: number, lng: number, meta?: { city?: string; address?: string; name?: string }) => void;
}) {
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const [searchText, setSearchText] = useState("");
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [hint, setHint] = useState(
    hasAmapWebKey()
      ? "直接输入店名（如：李宝顺烤肉自助），会实时弹出下拉分店列表供精准选点！"
      : "输入地名或点击下方城市，再点击地图即可标出餐厅位置。",
  );

  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const searchReqIdRef = useRef(0);
  const skipNextAutoSearchRef = useRef(false);

  useEffect(() => {
    const el = mapElRef.current;
    if (!el) return;
    const map = L.map(el, SMOOTH_MAP_OPTIONS);
    mapRef.current = map;

    if (point) {
      map.setView(point, 16);
    } else {
      const home = getHomeBase();
      map.setView([home.lat, home.lng], 14);
    }

    const detachTiles = attachSmartTiles(map);

    map.on("click", async (e) => {
      const { lat, lng } = e.latlng.wrap();
      setDropdownOpen(false);
      setHint("已落针！正在识别准确街道地址…");
      onPickRef.current(lat, lng);
      const geo = await reverseGeocodeLocation(lat, lng);
      if (geo && (geo.city || geo.address)) {
        onPickRef.current(lat, lng, { city: geo.city, address: geo.address });
        setHint(`已定位：${geo.city} · ${geo.address}`);
      } else {
        setHint("已在地图上标好位置！保存后将出现在「美食足迹」地图上。");
      }
    });

    map.on("locationfound", (e) => {
      map.setView(e.latlng, 16);
      setHint("已定位到你附近，点地图即可标出餐厅位置。");
    });

    map.on("locationerror", () => {
      setHint("浏览器暂未开放定位，可直接输入店名搜索，或在下方点城市快速定位。");
    });

    const resizeObs = new ResizeObserver(() => map.invalidateSize());
    resizeObs.observe(el);

    return () => {
      resizeObs.disconnect();
      detachTiles();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
    if (point) {
      markerRef.current = L.marker(point, {
        icon: L.divIcon({
          className: "",
          html: `<div class="sg-map-pin pin-visited is-active"><span>📍</span></div>`,
          iconSize: [34, 34],
          iconAnchor: [17, 34],
        }),
      }).addTo(map);
    }
  }, [point]);

  // 实时输入联想下拉（320ms 防抖，极速 inputtips 秒出候选分店）
  useEffect(() => {
    if (skipNextAutoSearchRef.current) {
      skipNextAutoSearchRef.current = false;
      return;
    }
    const trimmed = searchText.trim();
    if (!trimmed) {
      setSuggestions([]);
      setDropdownOpen(false);
      return;
    }
    const reqId = ++searchReqIdRef.current;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      const list = await searchPlaceSuggestions(trimmed, preferredCity);
      if (reqId !== searchReqIdRef.current) return;
      setSearching(false);
      setSuggestions(list);
      setDropdownOpen(list.length > 0);
      if (list.length > 0) {
        setHint(`找到 ${list.length} 个相关店铺，请在下拉列表里点选具体分店！`);
      } else {
        setHint(`暂未搜到「${trimmed}」，可点「🔍 搜店」重试或精简店名关键词。`);
      }
    }, 320);
    return () => window.clearTimeout(timer);
  }, [searchText, preferredCity]);

  const selectSuggestion = (item: PlaceSuggestion) => {
    skipNextAutoSearchRef.current = true;
    searchReqIdRef.current += 1;
    setDropdownOpen(false);
    setSuggestions([]);
    setSearchText(item.name);
    mapRef.current?.flyTo([item.lat, item.lng], 17, { duration: 0.7 });
    onPick(item.lat, item.lng, {
      city: item.city,
      address: item.address,
      name: item.name,
    });
    setHint(`✅ 已精准定位到「${item.name}」（${item.city} · ${item.address}）`);
  };

  const handleManualSearch = async () => {
    const trimmed = searchText.trim();
    if (!trimmed) return;
    const reqId = ++searchReqIdRef.current;
    setSearching(true);
    const list = await searchPlaceSuggestions(trimmed, preferredCity);
    if (reqId !== searchReqIdRef.current) return;
    setSearching(false);
    setSuggestions(list);
    if (list.length === 1) {
      selectSuggestion(list[0]);
    } else if (list.length > 1) {
      setDropdownOpen(true);
      setHint(`找到 ${list.length} 个相关店铺，请在下拉列表里点选具体分店！`);
    } else {
      setDropdownOpen(false);
      setHint("未找到精确匹配，可精简店名重试或放大地图手动点击标点。");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div className="sg-poi-search-wrap">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            type="text"
            className="sg-input"
            style={{ flex: 1, minWidth: 200 }}
            value={searchText}
            onFocus={() => {
              if (suggestions.length > 0) setDropdownOpen(true);
            }}
            onChange={(e) => setSearchText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleManualSearch();
              } else if (e.key === "Escape") {
                setDropdownOpen(false);
              }
            }}
            placeholder={`搜店名或商圈（优先查 ${preferredCity || "当前城市"}，如：李宝顺烤肉自助）`}
          />
          <button
            type="button"
            className="sg-cta-btn"
            disabled={searching}
            onClick={() => void handleManualSearch()}
          >
            {searching ? "搜索中…" : "🔍 搜店"}
          </button>
          <button
            type="button"
            className="sg-mini-btn"
            onClick={() => {
              setHint("正在尝试定位到附近…");
              mapRef.current?.locate({ timeout: 7000 });
            }}
          >
            📍 定位附近
          </button>
        </div>

        {/* 实时下拉分店候选列表 */}
        {dropdownOpen && suggestions.length > 0 ? (
          <div className="sg-poi-dropdown" role="listbox" aria-label="店铺位置候选列表">
            {suggestions.map((item, idx) => (
              <button
                key={`${item.id}-${idx}`}
                type="button"
                className="sg-poi-option"
                onClick={() => selectSuggestion(item)}
              >
                <div className="sg-poi-option-title">
                  <strong>📍 {item.name}</strong>
                  {item.isSameCity ? (
                    <span className="sg-poi-city-tag is-local">本城 · {item.city}</span>
                  ) : item.city ? (
                    <span className="sg-poi-city-tag">{item.city}</span>
                  ) : null}
                </div>
                <small className="sg-poi-option-addr">
                  {[item.district, item.address].filter(Boolean).join(" · ")}
                </small>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="sg-chip-row">
        {QUICK_CITIES.slice(0, 10).map((c) => (
          <button
            key={c.name}
            type="button"
            className="sg-chip"
            style={{ padding: "4px 10px", fontSize: 12 }}
            onClick={() => {
              mapRef.current?.flyTo(c.center, 12, { duration: 0.6 });
              setHint(`已飞往 ${c.name}，放大后点击地图即可标出餐厅。`);
            }}
          >
            {c.name}
          </button>
        ))}
      </div>

      <div className="sg-picker-map-box">
        <div ref={mapElRef} className="sg-leaflet-box" aria-label="地图选点" />
      </div>
      <small style={{ opacity: 0.78 }}>{hint}</small>
    </div>
  );
}

export function FoodPlaceModal({
  initialPlace,
  defaultStatus = "visited",
  checkinMode = false,
  existingCuisines = [],
  onSave,
  onDelete,
  onClose,
}: FoodPlaceModalProps) {
  const initialStatus: FoodStatus = checkinMode
    ? "visited"
    : initialPlace?.status ?? defaultStatus;

  const [name, setName] = useState(initialPlace?.name ?? "");
  const [cuisine, setCuisine] = useState(initialPlace?.cuisine ?? "烤肉");
  const [cuisineTags, setCuisineTags] = useState<string[]>(() => {
    const base = resolveCuisineList(existingCuisines);
    const initTag = initialPlace?.cuisine?.trim();
    if (initTag && !base.includes(initTag)) {
      return [...base, initTag];
    }
    return base;
  });
  const [managingCuisines, setManagingCuisines] = useState(false);
  const [addingCuisine, setAddingCuisine] = useState(false);
  const [customCuisineDraft, setCustomCuisineDraft] = useState("");
  const [draggingTag, setDraggingTag] = useState<string | null>(null);
  const [dragOverTag, setDragOverTag] = useState<string | null>(null);

  const handleConfirmCustomCuisine = () => {
    const clean = customCuisineDraft.trim().slice(0, 24);
    if (!clean) {
      setAddingCuisine(false);
      return;
    }
    const next = addCuisineTag(clean, existingCuisines);
    setCuisineTags(next);
    setCuisine(clean);
    setCustomCuisineDraft("");
    setAddingCuisine(false);
  };

  const handleDeleteCuisineTag = (tag: string) => {
    const next = deleteCuisineTag(tag, existingCuisines);
    setCuisineTags(next);
    if (cuisine === tag) {
      setCuisine(next[0] ?? "");
    }
  };

  const reorderCuisineTags = (fromTag: string, toTag: string) => {
    if (!fromTag || !toTag || fromTag === toTag) return;
    setCuisineTags((prev) => {
      const fromIdx = prev.indexOf(fromTag);
      const toIdx = prev.indexOf(toTag);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      saveCuisineOrder(next);
      return next;
    });
  };

  const moveCuisineTagByStep = (tag: string, delta: -1 | 1) => {
    setCuisineTags((prev) => {
      const idx = prev.indexOf(tag);
      const targetIdx = idx + delta;
      if (idx === -1 || targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      saveCuisineOrder(next);
      return next;
    });
  };
  const [status, setStatus] = useState<FoodStatus>(initialStatus);
  const [tier, setTier] = useState<FoodTier>(initialPlace?.tier ?? "normal");
  const [city, setCity] = useState(() => initialPlace?.city ?? getHomeBase().city);
  const [address, setAddress] = useState(initialPlace?.address ?? "");
  const [point, setPoint] = useState<[number, number] | null>(
    initialPlace && initialPlace.lat !== null && initialPlace.lng !== null
      ? [initialPlace.lat, initialPlace.lng]
      : null,
  );
  const [showMapPicker, setShowMapPicker] = useState(false);

  // 保留既有评分（打分入口已外置到双人打分板与各馆卡片，编辑餐厅时绝不覆盖清空原有打分）
  const preservedLuRating = initialPlace?.luRating ?? null;
  const preservedRanRating = initialPlace?.ranRating ?? null;
  const [avgCostText, setAvgCostText] = useState(
    initialPlace?.avgCost !== null && initialPlace?.avgCost !== undefined
      ? String(initialPlace.avgCost)
      : "",
  );
  const [visitDate, setVisitDate] = useState(
    initialPlace?.visitDate || (initialStatus === "visited" ? new Date().toISOString().slice(0, 10) : ""),
  );
  const [visitCount, setVisitCount] = useState(
    initialPlace?.visitCount && initialPlace.visitCount > 0 ? initialPlace.visitCount : 1,
  );
  const [avoidReason, setAvoidReason] = useState(initialPlace?.avoidReason ?? "");
  const [note, setNote] = useState(initialPlace?.note ?? "");

  type PhotoDraft =
    | { kind: "existing"; id: string; storagePath?: string; url: string }
    | { kind: "new"; id: string; file: File; url: string };

  const [photoDrafts, setPhotoDrafts] = useState<PhotoDraft[]>(() => {
    const urls = initialPlace?.photos?.length
      ? initialPlace.photos
      : initialPlace?.coverImage
        ? [initialPlace.coverImage]
        : [];
    const paths = initialPlace?.photoStoragePaths?.length
      ? initialPlace.photoStoragePaths
      : initialPlace?.coverStoragePath
        ? [initialPlace.coverStoragePath]
        : [];
    return urls.map((url, idx) => ({
      kind: "existing" as const,
      id: `exist-${idx}-${paths[idx] || url.slice(-12)}`,
      storagePath: paths[idx],
      url,
    }));
  });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const dragDepthRef = useRef(0);
  const createdObjectUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    return () => {
      createdObjectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      createdObjectUrlsRef.current = [];
    };
  }, []);

  const appendIncomingFiles = useCallback((rawFiles: File[]) => {
    const imageFiles = rawFiles.filter(
      (f) =>
        f.type.startsWith("image/") ||
        /\.(jpe?g|png|webp|gif|bmp|avif|heic)$/i.test(f.name),
    );
    if (!imageFiles.length) {
      if (rawFiles.length > 0) {
        setSubmitError("请拖入图片文件（支持 JPG / PNG / WebP 等常见图片格式）~");
      }
      return;
    }

    setPhotoDrafts((prev) => {
      const remain = Math.max(0, MAX_FOOD_PHOTOS - prev.length);
      if (remain === 0) {
        setSubmitError(`每家店最多可上传 ${MAX_FOOD_PHOTOS} 张美食照片哦~`);
        return prev;
      }
      const picked = imageFiles.slice(0, remain);
      const additions: PhotoDraft[] = picked.map((file, idx) => {
        const objUrl = URL.createObjectURL(file);
        createdObjectUrlsRef.current.push(objUrl);
        return {
          kind: "new",
          id: `new-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          file,
          url: objUrl,
        };
      });
      if (imageFiles.length > remain) {
        setSubmitError(`已自动添加前 ${remain} 张（单店上限 ${MAX_FOOD_PHOTOS} 张）。`);
      } else {
        setSubmitError(null);
      }
      return [...prev, ...additions];
    });
  }, []);

  // 支持 Ctrl + V 直接粘贴剪贴板图片进相册（不影响正常文本粘贴）
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = Array.from(e.clipboardData?.items || []);
      const files = items
        .filter((it) => it.kind === "file" && it.type.startsWith("image/"))
        .map((it) => it.getAsFile())
        .filter((f): f is File => Boolean(f));
      if (files.length > 0) {
        e.preventDefault();
        appendIncomingFiles(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [appendIncomingFiles]);

  const handleFilesChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    appendIncomingFiles(files);
  };

  const hasDraggedFiles = (e: DragEvent<HTMLDivElement>) =>
    Array.from(e.dataTransfer?.types || []).includes("Files");

  const handleDropZoneDragEnter = (e: DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDraggingFiles(true);
  };

  const handleDropZoneDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
  };

  const handleDropZoneDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingFiles(false);
    }
  };

  const handleDropZoneDrop = (e: DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDraggingFiles(false);
    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length > 0) {
      appendIncomingFiles(files);
    }
  };

  const handleRemoveDraft = (id: string) => {
    setPhotoDrafts((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSetDraftCover = (id: string) => {
    setPhotoDrafts((prev) => {
      const target = prev.find((item) => item.id === id);
      if (!target) return prev;
      return [target, ...prev.filter((item) => item.id !== id)];
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    setSubmitError(null);
    try {
      const parsedCost = avgCostText.trim() ? Number(avgCostText.trim()) : null;
      const keepPhotoPaths = photoDrafts
        .filter((d): d is Extract<PhotoDraft, { kind: "existing" }> => d.kind === "existing")
        .map((d) => d.storagePath)
        .filter((p): p is string => Boolean(p));
      const keepPreviewUrls = photoDrafts
        .filter((d): d is Extract<PhotoDraft, { kind: "existing" }> => d.kind === "existing")
        .map((d) => d.url);
      const newPhotoFiles = photoDrafts
        .filter((d): d is Extract<PhotoDraft, { kind: "new" }> => d.kind === "new")
        .map((d) => d.file);

      if (cuisine.trim() && !cuisineTags.includes(cuisine.trim())) {
        setCuisineTags(addCuisineTag(cuisine.trim(), existingCuisines));
      }

      await onSave({
        name: name.trim(),
        cuisine: cuisine.trim() || "其他",
        status,
        tier: status === "visited" ? tier : "normal",
        city: city.trim(),
        address: address.trim(),
        lat: point ? point[0] : null,
        lng: point ? point[1] : null,
        luRating: status === "visited" ? preservedLuRating : null,
        ranRating: status === "visited" ? preservedRanRating : null,
        avgCost: parsedCost !== null && Number.isFinite(parsedCost) && parsedCost >= 0 ? Math.round(parsedCost) : null,
        visitDate: status === "visited" ? visitDate : "",
        visitCount: status === "visited" ? Math.max(1, visitCount) : 0,
        avoidReason: status === "visited" && tier === "avoid" ? avoidReason.trim() : "",
        note: note.trim(),
        keepPhotoPaths,
        keepPreviewUrls,
        newPhotoFiles,
        removeCover: photoDrafts.length === 0,
      });
      onClose();
    } catch (err) {
      console.error("[FoodPlaceModal] save failed", err);
      const raw = err instanceof Error ? err.message : String(err || "保存失败");
      setSubmitError(`保存失败：${raw}（如刚上传了图片，请确认图片格式正常或重试一次）`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="sg-pavilion-backdrop" style={{ zIndex: 65 }} onClick={onClose}>
      <form
        className="sg-form-modal"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => void handleSubmit(e)}
      >
        <div className="sg-sheet-header">
          <div className="sg-sheet-title">
            <span className="sg-sheet-icon">{checkinMode ? "🎉" : initialPlace ? "✏️" : "🍽️"}</span>
            <div>
              <h2>
                {checkinMode
                  ? "拔草成功！记下这次美味回忆"
                  : initialPlace
                    ? "编辑美食记录"
                    : "记一家宝藏好店"}
              </h2>
              <p>同步保存在小芦 ♥ 小冉的云端美食村落中</p>
            </div>
          </div>
          <div className="sg-sheet-header-right">
            <button type="button" className="sg-mini-btn" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="sg-cta-btn" disabled={!name.trim() || saving}>
              {saving ? "保存中…" : "保存记录"}
            </button>
          </div>
        </div>

        <div className="sg-form-body">
          {submitError ? (
            <div className="sg-form-error" role="alert">
              ⚠️ {submitError}
            </div>
          ) : null}

          {/* 状态切换：一起吃过 / 想去吃 */}
          <div className="sg-chip-row">
            <button
              type="button"
              className={`sg-chip${status === "visited" ? " is-active" : ""}`}
              onClick={() => {
                setStatus("visited");
                if (!visitDate) setVisitDate(new Date().toISOString().slice(0, 10));
              }}
            >
              🍽️ 一起吃过（收入记忆小馆）
            </button>
            <button
              type="button"
              className={`sg-chip${status === "wishlist" ? " is-active" : ""}`}
              onClick={() => setStatus("wishlist")}
            >
              🌸 想去拔草（收入种草小亭）
            </button>
          </div>

          <div className="sg-form-grid">
            <label className="sg-field">
              <span>店名 *</span>
              <input
                className="sg-input"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如：阿婆手作瘦肉丸、星光炭火烤肉"
              />
            </label>

            <label className="sg-field">
              <span>人均消费（元，选填）</span>
              <input
                className="sg-input"
                type="number"
                min={0}
                max={99999}
                value={avgCostText}
                onChange={(e) => setAvgCostText(e.target.value)}
                placeholder="例如：88"
              />
            </label>

            <div className="sg-field full">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <span>
                  美食类型
                  <small style={{ opacity: 0.7, fontWeight: 500, marginLeft: 6 }}>
                    （可直接拖动标签调位置）
                  </small>
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  {managingCuisines ? (
                    <button
                      type="button"
                      className="sg-mini-btn"
                      onClick={() => {
                        const restored = resetCuisinePrefs();
                        setCuisineTags(restored);
                        if (!cuisine) setCuisine(restored[0] ?? "烤肉");
                      }}
                    >
                      ↺ 恢复默认
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={`sg-mini-btn${managingCuisines ? " accent" : ""}`}
                    onClick={() => setManagingCuisines((v) => !v)}
                  >
                    {managingCuisines ? "✅ 完成整理" : "✏️ 整理 / 删除标签"}
                  </button>
                </div>
              </div>

              <div className="sg-chip-row" style={{ marginBottom: 4 }}>
                {cuisineTags.map((tag, idx) => {
                  const isActive = cuisine === tag;
                  const isDragging = draggingTag === tag;
                  const isDropTarget = dragOverTag === tag && draggingTag !== tag;
                  return (
                    <div
                      key={tag}
                      draggable
                      className={`sg-cuisine-item${isActive ? " is-active" : ""}${managingCuisines ? " is-managing" : ""}${isDragging ? " is-dragging" : ""}${isDropTarget ? " is-drop-target" : ""}`}
                      onDragStart={(e) => {
                        setDraggingTag(tag);
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/x-sg-cuisine", tag);
                      }}
                      onDragOver={(e) => {
                        if (!draggingTag || draggingTag === tag) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "move";
                        if (dragOverTag !== tag) setDragOverTag(tag);
                      }}
                      onDragLeave={() => {
                        if (dragOverTag === tag) setDragOverTag(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const from = draggingTag || e.dataTransfer.getData("text/x-sg-cuisine");
                        reorderCuisineTags(from, tag);
                        setDraggingTag(null);
                        setDragOverTag(null);
                      }}
                      onDragEnd={() => {
                        setDraggingTag(null);
                        setDragOverTag(null);
                      }}
                    >
                      {managingCuisines ? (
                        <span className="sg-cuisine-grip" title="按住拖动排序" aria-hidden="true">
                          ⋮⋮
                        </span>
                      ) : null}

                      <button
                        type="button"
                        className="sg-cuisine-label-btn"
                        onClick={() => setCuisine(tag)}
                      >
                        {tag}
                      </button>

                      {managingCuisines ? (
                        <span className="sg-cuisine-actions">
                          <button
                            type="button"
                            className="sg-cuisine-step-btn"
                            disabled={idx === 0}
                            title="左移一位"
                            aria-label={`将 ${tag} 左移`}
                            onClick={() => moveCuisineTagByStep(tag, -1)}
                          >
                            ‹
                          </button>
                          <button
                            type="button"
                            className="sg-cuisine-step-btn"
                            disabled={idx === cuisineTags.length - 1}
                            title="右移一位"
                            aria-label={`将 ${tag} 右移`}
                            onClick={() => moveCuisineTagByStep(tag, 1)}
                          >
                            ›
                          </button>
                          <button
                            type="button"
                            className="sg-cuisine-del-btn"
                            title={`删除「${tag}」`}
                            aria-label={`删除 ${tag}`}
                            onClick={() => handleDeleteCuisineTag(tag)}
                          >
                            ✕
                          </button>
                        </span>
                      ) : null}
                    </div>
                  );
                })}

                <button
                  type="button"
                  className="sg-chip sg-chip-add-custom"
                  onClick={() => setAddingCuisine((v) => !v)}
                >
                  {addingCuisine ? "收起" : "+ 自定义类型"}
                </button>
              </div>

              {addingCuisine ? (
                <div className="sg-custom-cuisine-row">
                  <input
                    className="sg-input"
                    style={{ flex: 1 }}
                    autoFocus
                    maxLength={24}
                    value={customCuisineDraft}
                    onChange={(e) => setCustomCuisineDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleConfirmCustomCuisine();
                      } else if (e.key === "Escape") {
                        setAddingCuisine(false);
                      }
                    }}
                    placeholder="输入自定义类型（如：江西小炒、徽菜、韩料、夜宵）"
                  />
                  <button
                    type="button"
                    className="sg-mini-btn accent"
                    onClick={handleConfirmCustomCuisine}
                  >
                    添加并选用
                  </button>
                </div>
              ) : null}
            </div>

            <label className="sg-field">
              <span>城市</span>
              <input
                className="sg-input"
                maxLength={30}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="例如：杭州、上海、成都"
              />
            </label>

            <label className="sg-field">
              <span>详细地点 / 商圈</span>
              <input
                className="sg-input"
                maxLength={140}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="商圈、街道或门牌号"
              />
            </label>

            {/* 直接调用地图选位置，绝不展示经纬度输入框 */}
            <div className="sg-field full">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <span>
                  美食足迹地图标点{" "}
                  <small style={{ opacity: 0.72, fontWeight: 500 }}>
                    {point ? "（✅ 已在地图上标好位置）" : "（未标点，可选点亮美食足迹）"}
                  </small>
                </span>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="sg-mini-btn accent"
                    onClick={() => setShowMapPicker((v) => !v)}
                  >
                    {showMapPicker ? "收起地图" : point ? "🗺️ 重新在地图上选位置" : "🗺️ 打开地图选择位置"}
                  </button>
                  {point ? (
                    <button
                      type="button"
                      className="sg-mini-btn"
                      onClick={() => setPoint(null)}
                    >
                      清除标点
                    </button>
                  ) : null}
                </div>
              </div>
              {showMapPicker ? (
                <InlineMapPicker
                  point={point}
                  preferredCity={city || getHomeBase().city}
                  onPick={(lat, lng, meta) => {
                    setPoint([lat, lng]);
                    if (meta?.city) setCity(meta.city);
                    if (meta?.address) setAddress(meta.address);
                    if (meta?.name && !name.trim()) setName(meta.name);
                  }}
                />
              ) : null}
            </div>

            {status === "visited" ? (
              <>
                <div className="sg-field full">
                  <div className="sg-rating-redirect-tip">
                    <span>⭐ <strong>双人打分已独立外显</strong>：保存后可直接在「⭐ 双人打分板」、记忆小馆手账本或地图明信片上，由小芦和小冉各自点星打分，谁还没评一目了然~</span>
                  </div>
                </div>

                <div className="sg-field full">
                  <span>赏味榜标记</span>
                  <div className="sg-chip-row">
                    <button
                      type="button"
                      className={`sg-chip${tier === "top" ? " is-active" : ""}`}
                      onClick={() => setTier("top")}
                    >
                      👑 加入好吃榜（无限回购）
                    </button>
                    <button
                      type="button"
                      className={`sg-chip${tier === "normal" ? " is-active" : ""}`}
                      onClick={() => setTier("normal")}
                    >
                      🍽️ 普通记录
                    </button>
                    <button
                      type="button"
                      className={`sg-chip${tier === "avoid" ? " is-active" : ""}`}
                      onClick={() => setTier("avoid")}
                    >
                      ⚡ 加入避雷榜（劝退警告）
                    </button>
                  </div>
                </div>

                <label className="sg-field">
                  <span>打卡日期</span>
                  <input
                    className="sg-input"
                    type="date"
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                  />
                </label>

                <label className="sg-field">
                  <span>一起去过次数</span>
                  <input
                    className="sg-input"
                    type="number"
                    min={1}
                    max={999}
                    value={visitCount}
                    onChange={(e) => setVisitCount(Math.max(1, Number(e.target.value) || 1))}
                  />
                </label>

                {tier === "avoid" ? (
                  <label className="sg-field full">
                    <span>⚡ 避雷原因（提醒自己千万别再踩坑）</span>
                    <textarea
                      className="sg-textarea"
                      rows={2}
                      value={avoidReason}
                      onChange={(e) => setAvoidReason(e.target.value)}
                      placeholder="比如：排队太久、口味偏咸、性价比不高…"
                    />
                  </label>
                ) : null}
              </>
            ) : null}

            <label className="sg-field full">
              <span>{status === "visited" ? "美味回忆 / 备注" : "种草理由 / 想吃什么"}</span>
              <textarea
                className="sg-textarea"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  status === "visited"
                    ? "记下这顿饭的小故事，或者小冉最爱吃的那口味道…"
                    : "在哪刷到的？准备什么时候一起去拔草？"
                }
              />
            </label>

            <div className="sg-field full">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <span>
                  美食相册（选填，可一次多选多张 · {photoDrafts.length} / {MAX_FOOD_PHOTOS}）
                </span>
                {photoDrafts.length < MAX_FOOD_PHOTOS ? (
                  <label className="sg-mini-btn accent" style={{ cursor: "pointer" }}>
                    📷 + 添加多张照片
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      style={{ display: "none" }}
                      onChange={handleFilesChange}
                    />
                  </label>
                ) : null}
              </div>

              <div
                className={`sg-photo-dropzone${isDraggingFiles ? " is-dragover" : ""}`}
                onDragEnter={handleDropZoneDragEnter}
                onDragOver={handleDropZoneDragOver}
                onDragLeave={handleDropZoneDragLeave}
                onDrop={handleDropZoneDrop}
              >
                {photoDrafts.length > 0 ? (
                  <div className="sg-photo-draft-grid">
                    {photoDrafts.map((item, idx) => (
                      <div key={item.id} className={`sg-photo-draft-card${idx === 0 ? " is-cover" : ""}`}>
                        <img src={item.url} alt={`美食照片 ${idx + 1}`} />
                        {idx === 0 ? (
                          <span className="sg-photo-cover-badge">封面</span>
                        ) : item.kind === "existing" ? (
                          <button
                            type="button"
                            className="sg-photo-set-cover-btn"
                            onClick={() => handleSetDraftCover(item.id)}
                          >
                            设封面
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="sg-photo-remove-btn"
                          aria-label="删除这张照片"
                          onClick={() => handleRemoveDraft(item.id)}
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}

                <div className="sg-dropzone-hint">
                  {isDraggingFiles
                    ? "✨ 松开鼠标，即可把照片放进美食相册！"
                    : photoDrafts.length > 0
                      ? "📂 还可以直接从文件夹把更多图片拖到这里，或 Ctrl+V 粘贴图片~"
                      : "📂 直接把文件夹里的 1 张或多张图片拖进来（也支持点右上角选择或 Ctrl+V 粘贴）"}
                </div>
              </div>
            </div>
          </div>

          {initialPlace && onDelete ? (
            <div style={{ display: "flex", justifyContent: "flex-start", paddingTop: 6 }}>
              <button
                type="button"
                className="sg-mini-btn"
                style={{ color: "#d44d69", borderColor: "rgba(212, 77, 105, 0.4)" }}
                disabled={deleting}
                onClick={async () => {
                  if (!window.confirm(`确定要删除「${initialPlace.name}」这条美食记录吗？`)) return;
                  setDeleting(true);
                  try {
                    await onDelete();
                    onClose();
                  } catch (err) {
                    const raw = err instanceof Error ? err.message : "删除失败";
                    setSubmitError(`删除失败：${raw}`);
                  } finally {
                    setDeleting(false);
                  }
                }}
              >
                {deleting ? "删除中…" : "🗑️ 删除这家店"}
              </button>
            </div>
          ) : null}
        </div>
      </form>
    </div>
  );
}
