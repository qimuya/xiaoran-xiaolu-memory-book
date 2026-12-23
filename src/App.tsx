import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AnniversariesSection } from "./components/AnniversariesSection";
import { ActivitiesSection } from "./components/ActivitiesSection";
import { AuthPanel } from "./components/AuthPanel";
import { DiarySection } from "./components/DiarySection";
import { FloatingHearts } from "./components/FloatingHearts";
import { HeartBurst } from "./components/HeartBurst";
import { IslandSpaceView } from "./components/IslandSpaceView";
import { OpeningScene } from "./components/OpeningScene";
import { PeriodSection } from "./components/PeriodSection";
import { PhotoEditModal } from "./components/PhotoEditModal";
import { PhotoUploadModal } from "./components/PhotoUploadModal";
import { PhotoWall } from "./components/PhotoWall";
import { SettingsPanel } from "./components/SettingsPanel";
import { Toast } from "./components/Toast";
import { SweetGardenWorld } from "./components/food/SweetGardenWorld";
import { WorldHub } from "./components/WorldHub";
import { WORLD_ISLANDS, type IslandId } from "./data/islands";
import { useAuth } from "./hooks/useAuth";
import { useCoupleMember } from "./hooks/useCoupleMember";
import { useRealtimePhotos } from "./hooks/useRealtimePhotos";
import { isSupabaseConfigured, supabase } from "./lib/supabase";
import { deletePhoto, updatePhoto } from "./services/photoService";
import { findNextAnniversary, getTogetherDuration } from "./utils/date";
import { loadData, saveData } from "./utils/storage";
import type {
  Anniversary,
  CoupleRecordData,
  DiaryEntry,
  PhotoMemory,
  SiteSettings,
  WishItem,
} from "./types";

const LOVE_START_DATE = "2026-06-13";

type AppStage = "opening" | "hub" | "space";
type DevPreviewMode = "opening" | "hub" | "food" | null;

const HUB_PRELOAD_IMAGES = [
  "/images/hub/sky-day.webp",
  "/images/hub/sky-night.webp",
  "/images/hub/night-spirit-kun.webp?v=2",
  "/images/hub/spirit-kun-pink.webp",
  "/images/hub/ferris-balloon.webp",
  "/images/hub/moon-day-sunring.webp",
  "/images/hub/moon-night-crescent.webp",
  "/images/hub/sky-whale.webp",
  "/images/hub/cake-teapot.webp",
  "/images/food/sweet-garden-day.webp?v=4k4",
  "/images/food/sweet-garden-starlight.webp?v=4k4",
  "/images/food/chimney-heart-smoke.webp?v=4k4",
  "/images/food/cat-sleep.webp?v=4k4",
  "/images/food/cat-head.webp?v=4k4",
  "/images/food/cat-body.webp?v=4k4",
  ...WORLD_ISLANDS.map((island) => island.image),
];

function getDevPreviewMode(): DevPreviewMode {
  if (!import.meta.env.DEV || typeof window === "undefined") {
    return null;
  }

  const mode = new URLSearchParams(window.location.search).get("preview");
  if (mode === "opening" || mode === "hub" || mode === "food") {
    return mode;
  }
  return null;
}

function getInitialNightMode(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const hour = new Date().getHours();
  return hour >= 19 || hour < 6;
}

function withTimestamp(data: CoupleRecordData): CoupleRecordData {
  return { ...data, updatedAt: new Date().toISOString() };
}

function PrivateAccessPage({
  children,
  note,
  title,
}: {
  children: ReactNode;
  note: string;
  title: string;
}) {
  return (
    <div className="app-shell private-shell">
      <FloatingHearts />
      <main className="private-access" aria-label="私密访问">
        <section className="private-card">
          <p className="eyebrow">Private Memory Book</p>
          <h1>{title}</h1>
          <p>{note}</p>
          {children}
        </section>
      </main>
    </div>
  );
}

function App() {
  const devPreviewMode = useMemo(() => getDevPreviewMode(), []);

  const [data, setData] = useState<CoupleRecordData>(() => loadData());
  const [now, setNow] = useState(() => new Date());
  const [toast, setToast] = useState("");
  const [heartBurstKey, setHeartBurstKey] = useState(0);
  const [diaryOpenSignal] = useState(0);
  const [isPhotoUploadOpen, setIsPhotoUploadOpen] = useState(false);
  const [editingPhoto, setEditingPhoto] = useState<PhotoMemory | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // 三幕流转状态：opening（第一幕花门）-> hub（第二幕云端群岛）-> space（第三幕独立子空间）
  const [stage, setStage] = useState<AppStage>(() =>
    devPreviewMode === "hub"
      ? "hub"
      : devPreviewMode === "food"
        ? "space"
        : "opening",
  );
  const [activeIslandId, setActiveIslandId] = useState<IslandId>(() =>
    devPreviewMode === "food" ? "cake" : WORLD_ISLANDS[0].id,
  );
  const [isNight, setIsNight] = useState<boolean>(() => {
    if (import.meta.env.DEV && typeof window !== "undefined") {
      const themeParam = new URLSearchParams(window.location.search).get("theme");
      if (themeParam === "night") return true;
      if (themeParam === "day") return false;
    }
    return getInitialNightMode();
  });

  const toastTimerRef = useRef<number | null>(null);
  const hubPreloadedRef = useRef(false);

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(message);
    toastTimerRef.current = window.setTimeout(() => setToast(""), 2400);
  }, []);

  const auth = useAuth();
  const coupleMember = useCoupleMember(auth.user);
  const hasPrivateAccess = Boolean(
    isSupabaseConfigured && auth.user && coupleMember.isMember,
  );
  const cloudPhotos = useRealtimePhotos({
    enabled: hasPrivateAccess,
    onToast: showToast,
  });

  const popHearts = () => {
    setHeartBurstKey((current) => current + 1);
  };

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    saveData(data);
  }, [data]);

  useEffect(() => {
    if (!devPreviewMode) {
      setStage("opening");
    }
  }, [auth.user?.id, devPreviewMode]);

  // 1) 在登录/成员校验空窗期提前将开场图解码进内存，进入开场页时 0ms 秒出
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const preloadImg = new Image();
    preloadImg.decoding = "async";
    preloadImg.src =
      window.innerWidth <= 768
        ? "/images/opening-couple-1280.webp"
        : "/images/opening-couple-4k.webp";
    void preloadImg.decode?.().catch(() => {});
  }, []);

  // 2) 当进入第一幕或开发预览时，后台静默预热第二幕云端群岛的 8 张高清素材，穿门零卡顿
  useEffect(() => {
    if (typeof window === "undefined" || hubPreloadedRef.current) {
      return;
    }
    if (!hasPrivateAccess && !devPreviewMode) {
      return;
    }

    hubPreloadedRef.current = true;
    const timer = window.setTimeout(() => {
      HUB_PRELOAD_IMAGES.forEach((src) => {
        const img = new Image();
        img.decoding = "async";
        img.src = src;
        void img.decode?.().catch(() => {});
      });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [hasPrivateAccess, devPreviewMode]);

  useEffect(() => {
    document.title = data.settings.title;
  }, [data.settings.title]);

  const effectiveStartDate =
    !data.settings.startDate || data.settings.startDate === "2024-05-20"
      ? LOVE_START_DATE
      : data.settings.startDate;

  const together = useMemo(
    () => getTogetherDuration(effectiveStartDate, now),
    [effectiveStartDate, now],
  );

  const nextAnniversary = useMemo(
    () => findNextAnniversary(data.anniversaries, now),
    [data.anniversaries, now],
  );

  const activeIsland = useMemo(
    () =>
      WORLD_ISLANDS.find((item) => item.id === activeIslandId) ??
      WORLD_ISLANDS[0],
    [activeIslandId],
  );

  const updateSettings = (settings: SiteSettings) => {
    setData((current) => withTimestamp({ ...current, settings }));
  };

  const updateAnniversaries = (anniversaries: Anniversary[]) => {
    setData((current) => withTimestamp({ ...current, anniversaries }));
  };

  const updatePhotos = (photos: PhotoMemory[]) => {
    setData((current) => withTimestamp({ ...current, photos }));
  };

  const updateDiaries = (diaries: DiaryEntry[]) => {
    setData((current) => withTimestamp({ ...current, diaries }));
  };

  const updateWishes = (wishes: WishItem[]) => {
    setData((current) => withTimestamp({ ...current, wishes }));
  };

  const displayedPhotos = hasPrivateAccess ? cloudPhotos.photos : data.photos;

  const signOut = async () => {
    if (!supabase) {
      return;
    }

    await supabase.auth.signOut();
    setStage("opening");
    showToast("已经退出登录。");
  };

  const handleUploadClick = () => {
    if (!isSupabaseConfigured) {
      showToast("先配置 Supabase，才能上传我们的照片。");
      return;
    }

    if (!auth.user || !coupleMember.isMember) {
      showToast("登录后才能上传我们的照片。");
      return;
    }

    setIsPhotoUploadOpen(true);
  };

  const handleDeletePhoto = async (photo: PhotoMemory) => {
    if (!auth.user || !coupleMember.isMember) {
      showToast("登录后才能删除云端照片。");
      return;
    }

    try {
      await deletePhoto(photo);
      showToast("这张回忆已经从照片墙取下啦");
      popHearts();
      cloudPhotos.refresh();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "删除照片失败。");
    }
  };

  const handleUpdatePhoto = async (
    photo: PhotoMemory,
    input: {
      title: string;
      description: string;
      takenDate: string;
      tags: string;
    },
  ) => {
    await updatePhoto(photo, input);
    cloudPhotos.refresh();
    popHearts();
  };

  const handleEnterIsland = useCallback((islandId: IslandId) => {
    setActiveIslandId(islandId);
    setStage("space");
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  // 渲染第三幕：按选中的浮空岛呈现独立专注的子空间
  const renderIslandSpace = () => {
    const commonProps = {
      island: activeIsland,
      isNight,
      onToggleAtmosphere: () => setIsNight((prev) => !prev),
      onBackToHub: () => setStage("hub"),
      user: auth.user,
      displayName: coupleMember.displayName,
      onSignOut: hasPrivateAccess ? signOut : undefined,
    };

    if (activeIsland.id === "camera") {
      return (
        <IslandSpaceView
          {...commonProps}
          tabs={[
            {
              id: "photos",
              label: "📸 光影相册",
              content: (
                <PhotoWall
                  photos={displayedPhotos}
                  onChange={updatePhotos}
                  authSlot={
                    <AuthPanel
                      user={auth.user}
                      loading={auth.loading}
                      onToast={showToast}
                    />
                  }
                  canUpload={hasPrivateAccess}
                  canDelete={hasPrivateAccess}
                  cloudEnabled={isSupabaseConfigured}
                  cloudLoading={cloudPhotos.loading}
                  cloudError={cloudPhotos.error}
                  onUploadClick={handleUploadClick}
                  onEditPhoto={(photo) => setEditingPhoto(photo)}
                  onLoginRequired={() =>
                    showToast(
                      hasPrivateAccess
                        ? "登录后才能上传我们的照片。"
                        : "这个账号还没有进入情侣空间，暂时不能上传照片。",
                    )
                  }
                  onDeletePhoto={handleDeletePhoto}
                />
              ),
            },
            {
              id: "diaries",
              label: "💌 日常悄悄话",
              content: (
                <DiarySection
                  diaries={data.diaries}
                  onChange={updateDiaries}
                  openSignal={diaryOpenSignal}
                />
              ),
            },
          ]}
        />
      );
    }

    if (activeIsland.id === "cake") {
      return (
        <SweetGardenWorld
          isNight={isNight}
          onToggleAtmosphere={() => setIsNight((prev) => !prev)}
          onBackToHub={() => setStage("hub")}
          user={auth.user}
          hasPrivateAccess={hasPrivateAccess}
          displayName={coupleMember.displayName}
          onSignOut={hasPrivateAccess ? signOut : undefined}
          legacyWishes={data.wishes}
          onGlobalToast={showToast}
          onHeartBurst={popHearts}
        />
      );
    }

    let content: ReactNode = null;
    if (activeIsland.id === "ferris") {
      content = auth.user ? (
        <ActivitiesSection
          user={auth.user}
          enabled={hasPrivateAccess}
          onToast={showToast}
          onHeartBurst={popHearts}
        />
      ) : (
        <section className="section-band">
          <article className="private-card" style={{ margin: "24px auto", maxWidth: 640 }}>
            <p className="eyebrow">CLOUD ACTIVITIES</p>
            <h2>一起做过的事（云端实时同步）</h2>
            <p>
              当前处于本地预览模式，尚未登录情侣账号。在线上使用专属账号登录后，这里会直接展示你们在
              Supabase 云端实时同步的游戏、旅行与生活进度记录。
            </p>
          </article>
        </section>
      );
    } else if (activeIsland.id === "gift") {
      content = (
        <AnniversariesSection
          anniversaries={data.anniversaries}
          now={now}
          onChange={updateAnniversaries}
          onToast={showToast}
        />
      );
    } else if (activeIsland.id === "moon") {
      content = auth.user ? (
        <PeriodSection
          user={auth.user}
          enabled={hasPrivateAccess}
          periodOwnerEmail={data.settings.periodOwnerEmail}
          onToast={showToast}
        />
      ) : (
        <section className="section-band">
          <article className="private-card" style={{ margin: "24px auto", maxWidth: 640 }}>
            <p className="eyebrow">MOONLIT SANCTUARY</p>
            <h2>小冉宝的空间（私密云端守护）</h2>
            <p>
              当前处于本地预览模式，尚未登录情侣账号。登录后这里将完整加载小冉的身体小日历与专属可见性权限（仅自己可见
              / 分享给小芦）。
            </p>
          </article>
        </section>
      );
    }

    return <IslandSpaceView {...commonProps}>{content}</IslandSpaceView>;
  };

  // 渲染完整的三幕体验（生产环境在通过 Supabase + 白名单鉴权后进入；本地 DEV 可通过 ?preview=opening|hub 预览）
  const renderMainExperience = () => {
    const hubStats = {
      photoCount: displayedPhotos.length,
      activityCount: data.wishes.filter((w) => w.completed).length,
      wishCount: data.wishes.length,
      anniversaryCount: data.anniversaries.length,
      diaryCount: data.diaries.length,
      nextAnniversaryLabel: nextAnniversary
        ? `距离${nextAnniversary.anniversary.title}还有 ${nextAnniversary.info.daysLeft} 天`
        : undefined,
    };

    return (
      <>
        <HeartBurst trigger={heartBurstKey} />

        {stage === "opening" ? (
          <OpeningScene
            daysTogether={together.days}
            startDateLabel={effectiveStartDate.replace(/-/g, ".")}
            musicUrl={data.settings.musicUrl}
            onEnter={() => {
              setActiveIslandId(WORLD_ISLANDS[0].id);
              setStage("hub");
            }}
            onSignOut={hasPrivateAccess ? signOut : undefined}
          />
        ) : stage === "hub" ? (
          <WorldHub
            daysTogether={together.days}
            isNight={isNight}
            onToggleAtmosphere={() => setIsNight((prev) => !prev)}
            activeIslandId={activeIslandId}
            onActiveIslandChange={setActiveIslandId}
            onEnterIsland={handleEnterIsland}
            onReplayOpening={() => setStage("opening")}
            onOpenSettings={() => setIsSettingsOpen(true)}
            musicUrl={data.settings.musicUrl}
            onSignOut={hasPrivateAccess ? signOut : undefined}
            stats={hubStats}
          />
        ) : (
          renderIslandSpace()
        )}

        <SettingsPanel
          data={data}
          settings={data.settings}
          onSettingsChange={updateSettings}
          onImport={(nextData) => setData(withTimestamp(nextData))}
          externalOpen={isSettingsOpen}
          onExternalClose={() => setIsSettingsOpen(false)}
          hideTrigger
        />

        {isPhotoUploadOpen && auth.user && coupleMember.isMember ? (
          <PhotoUploadModal
            user={auth.user}
            onClose={() => setIsPhotoUploadOpen(false)}
            onUploaded={() => {
              cloudPhotos.refresh();
              popHearts();
            }}
            onToast={showToast}
          />
        ) : null}

        {editingPhoto ? (
          <PhotoEditModal
            photo={editingPhoto}
            onClose={() => setEditingPhoto(null)}
            onSave={(input) => handleUpdatePhoto(editingPhoto, input)}
            onToast={showToast}
          />
        ) : null}

        <Toast message={toast} />
      </>
    );
  };

  // 本地开发专用预览模式（生产构建时 import.meta.env.DEV 为 false，此分支不会生效）
  if (devPreviewMode) {
    return renderMainExperience();
  }

  if (!isSupabaseConfigured) {
    return (
      <>
        <PrivateAccessPage
          title="小冉和小芦的专属小世界"
          note="这本纪念册需要先配置 Supabase，配置完成后才能登录访问。"
        >
          <AuthPanel
            user={auth.user}
            loading={auth.loading}
            onToast={showToast}
          />
        </PrivateAccessPage>
        <Toast message={toast} />
      </>
    );
  }

  if (auth.loading) {
    return (
      <>
        <PrivateAccessPage
          title="正在打开这本私密纪念册"
          note="等一小会儿，正在确认登录状态。"
        >
          <div className="private-status">正在确认账号...</div>
        </PrivateAccessPage>
        <Toast message={toast} />
      </>
    );
  }

  if (!auth.user) {
    return (
      <>
        <PrivateAccessPage
          title="小冉和小芦的专属小世界"
          note="这里收藏着只属于两个人的日常。登录后，纪念册才会悄悄打开。"
        >
          <AuthPanel
            user={auth.user}
            loading={auth.loading}
            onToast={showToast}
          />
        </PrivateAccessPage>
        <Toast message={toast} />
      </>
    );
  }

  if (coupleMember.loading) {
    return (
      <>
        <PrivateAccessPage
          title="正在确认情侣空间成员"
          note="账号已经登录，正在确认你是不是这本纪念册的主人。"
        >
          <div className="private-status">正在检查小冉和小芦的成员名单...</div>
        </PrivateAccessPage>
        <Toast message={toast} />
      </>
    );
  }

  if (!coupleMember.isMember) {
    return (
      <>
        <PrivateAccessPage
          title="还不能进入这本纪念册"
          note="这里是小冉和小芦的专属小世界，当前账号没有访问权限。"
        >
          <div className="private-denied">
            <span>当前账号：{auth.user.email}</span>
            {coupleMember.error ? <small>{coupleMember.error}</small> : null}
            <button type="button" className="primary-button" onClick={signOut}>
              退出登录
            </button>
          </div>
        </PrivateAccessPage>
        <Toast message={toast} />
      </>
    );
  }

  return renderMainExperience();
}

export default App;
