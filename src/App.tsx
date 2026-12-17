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
import { DiarySection } from "./components/DiarySection";
import { FloatingHearts } from "./components/FloatingHearts";
import { HeartBurst } from "./components/HeartBurst";
import { Hero } from "./components/Hero";
import { MusicPlayer } from "./components/MusicPlayer";
import { OpeningScene } from "./components/OpeningScene";
import { PhotoWall } from "./components/PhotoWall";
import { PhotoEditModal } from "./components/PhotoEditModal";
import { AuthPanel } from "./components/AuthPanel";
import { PhotoUploadModal } from "./components/PhotoUploadModal";
import { PeriodSection } from "./components/PeriodSection";
import { SettingsPanel } from "./components/SettingsPanel";
import { TopNav } from "./components/TopNav";
import { Toast } from "./components/Toast";
import { WishlistSection } from "./components/WishlistSection";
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

function isDevOpeningPreview(): boolean {
  if (!import.meta.env.DEV || typeof window === "undefined") {
    return false;
  }

  return new URLSearchParams(window.location.search).get("preview") === "opening";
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
  const [data, setData] = useState<CoupleRecordData>(() => loadData());
  const [now, setNow] = useState(() => new Date());
  const [toast, setToast] = useState("");
  const [heartBurstKey, setHeartBurstKey] = useState(0);
  const [diaryOpenSignal, setDiaryOpenSignal] = useState(0);
  const [isPhotoUploadOpen, setIsPhotoUploadOpen] = useState(false);
  const [editingPhoto, setEditingPhoto] = useState<PhotoMemory | null>(null);
  const [hasEnteredMain, setHasEnteredMain] = useState(false);
  const [devPreviewEntered, setDevPreviewEntered] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const devOpeningPreview = useMemo(() => isDevOpeningPreview(), []);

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
    setHasEnteredMain(false);
  }, [auth.user?.id]);

  // 在登录/成员校验空窗期提前将开场图解码进内存，进入开场页时 0ms 秒出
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

  const displayedPhotos = hasPrivateAccess ? cloudPhotos.photos : [];

  const signOut = async () => {
    if (!supabase) {
      return;
    }

    await supabase.auth.signOut();
    showToast("已经退出登录。");
  };

  const handleUploadClick = () => {
    if (devOpeningPreview && !devPreviewEntered) {
    return (
      <>
        <OpeningScene
          daysTogether={together.days}
          startDateLabel={effectiveStartDate.replace(/-/g, ".")}
          musicUrl={data.settings.musicUrl}
          onEnter={() => setDevPreviewEntered(true)}
        />
        <Toast message={toast} />
      </>
    );
  }

  if (devOpeningPreview && devPreviewEntered) {
    return (
      <div className="app-shell app-shell-reveal">
        <FloatingHearts />
        <HeartBurst trigger={heartBurstKey} />
        <Hero
          settings={data.settings}
          together={together}
          nextAnniversary={nextAnniversary}
          musicSlot={<MusicPlayer settings={data.settings} onToast={showToast} />}
          onToast={showToast}
          onHeartBurst={popHearts}
          onOpenDiary={() => {
            setDiaryOpenSignal((current) => current + 1);
            window.setTimeout(() => {
              document.getElementById("diaries")?.scrollIntoView({ behavior: "smooth" });
            }, 40);
          }}
        />
        <div style={{ display: "flex", justifyContent: "center", padding: "24px 0 64px" }}>
          <button
            type="button"
            className="primary-button"
            onClick={() => setDevPreviewEntered(false)}
          >
            ♥ 重新观看开场动画
          </button>
        </div>
        <Toast message={toast} />
      </div>
    );
  }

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

  if (devOpeningPreview && !devPreviewEntered) {
    return (
      <>
        <OpeningScene
          daysTogether={together.days}
          startDateLabel={effectiveStartDate.replace(/-/g, ".")}
          musicUrl={data.settings.musicUrl}
          onEnter={() => setDevPreviewEntered(true)}
        />
        <Toast message={toast} />
      </>
    );
  }

  if (devOpeningPreview && devPreviewEntered) {
    return (
      <div className="app-shell app-shell-reveal">
        <FloatingHearts />
        <HeartBurst trigger={heartBurstKey} />
        <Hero
          settings={data.settings}
          together={together}
          nextAnniversary={nextAnniversary}
          musicSlot={<MusicPlayer settings={data.settings} onToast={showToast} />}
          onToast={showToast}
          onHeartBurst={popHearts}
          onOpenDiary={() => {
            setDiaryOpenSignal((current) => current + 1);
            window.setTimeout(() => {
              document.getElementById("diaries")?.scrollIntoView({ behavior: "smooth" });
            }, 40);
          }}
        />
        <div style={{ display: "flex", justifyContent: "center", padding: "24px 0 64px" }}>
          <button
            type="button"
            className="primary-button"
            onClick={() => setDevPreviewEntered(false)}
          >
            ♥ 重新观看开场动画
          </button>
        </div>
        <Toast message={toast} />
      </div>
    );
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

  if (!hasEnteredMain) {
    return (
      <>
        <OpeningScene
          daysTogether={together.days}
          startDateLabel={effectiveStartDate.replace(/-/g, ".")}
          musicUrl={data.settings.musicUrl}
          onEnter={() => setHasEnteredMain(true)}
          onSignOut={signOut}
        />
        <Toast message={toast} />
      </>
    );
  }

  return (
    <div className="app-shell app-shell-reveal">
      <FloatingHearts />
      <HeartBurst trigger={heartBurstKey} />
      <TopNav
        title={data.settings.title}
        user={auth.user}
        displayName={coupleMember.displayName}
        onSignOut={signOut}
        onReplayOpening={() => setHasEnteredMain(false)}
      />
      <Hero
        settings={data.settings}
        together={together}
        nextAnniversary={nextAnniversary}
        musicSlot={<MusicPlayer settings={data.settings} onToast={showToast} />}
        onToast={showToast}
        onHeartBurst={popHearts}
        onOpenDiary={() => {
          setDiaryOpenSignal((current) => current + 1);
          window.setTimeout(() => {
            document.getElementById("diaries")?.scrollIntoView({ behavior: "smooth" });
          }, 40);
        }}
      />

      <main className="content-stack" aria-label="情侣记录内容">
        <AnniversariesSection
          anniversaries={data.anniversaries}
          now={now}
          onChange={updateAnniversaries}
          onToast={showToast}
        />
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
        <DiarySection
          diaries={data.diaries}
          onChange={updateDiaries}
          openSignal={diaryOpenSignal}
        />
        <WishlistSection
          wishes={data.wishes}
          onChange={updateWishes}
          onGlobalToast={showToast}
          onHeartBurst={popHearts}
        />
        <ActivitiesSection
          user={auth.user}
          enabled={hasPrivateAccess}
          onToast={showToast}
          onHeartBurst={popHearts}
        />
        <PeriodSection
          user={auth.user}
          enabled={hasPrivateAccess}
          periodOwnerEmail={data.settings.periodOwnerEmail}
          onToast={showToast}
        />
        <SettingsPanel
          data={data}
          settings={data.settings}
          onSettingsChange={updateSettings}
          onImport={(nextData) => setData(withTimestamp(nextData))}
        />
      </main>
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
    </div>
  );
}

export default App;
