import { useEffect, useRef, useState } from "react";
import type { SiteSettings } from "../types";

interface MusicPlayerProps {
  settings: SiteSettings;
  onToast?: (message: string) => void;
}

export function MusicPlayer({ settings, onToast }: MusicPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const hasMusic = Boolean(settings.musicUrl.trim());

  useEffect(() => {
    setIsPlaying(false);
    audioRef.current?.pause();
  }, [settings.musicUrl]);

  const togglePlay = async () => {
    if (!hasMusic) {
      onToast?.("还没有设置音乐，先去管理设置里放一首吧。");
      return;
    }

    if (!audioRef.current) {
      return;
    }

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
      return;
    }

    try {
      await audioRef.current.play();
      setIsPlaying(true);
      onToast?.("歌单已经准备好，慢慢听。");
    } catch {
      setIsPlaying(false);
      onToast?.("还没有设置音乐，先去管理设置里放一首吧。");
    }
  };

  return (
    <aside className="music-player" aria-label="背景音乐播放器">
      {hasMusic ? <audio ref={audioRef} src={settings.musicUrl} loop /> : null}
      <button
        type="button"
        onClick={togglePlay}
        aria-pressed={isPlaying}
      >
        {isPlaying ? "暂停我们的歌" : "播放我们的歌"}
      </button>
      <span>{hasMusic ? settings.musicTitle : "未设置音乐"}</span>
    </aside>
  );
}
