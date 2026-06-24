import { useState, type ReactNode } from "react";
import { CountdownCard } from "./CountdownCard";
import type { Anniversary, NextDateInfo, SiteSettings } from "../types";
import { formatDate } from "../utils/date";

interface HeroProps {
  settings: SiteSettings;
  together: {
    days: number;
    hours: number;
    minutes: number;
  };
  nextAnniversary: {
    anniversary: Anniversary;
    info: NextDateInfo;
  } | null;
  musicSlot: ReactNode;
  onToast: (message: string) => void;
  onHeartBurst: () => void;
  onOpenDiary: () => void;
}

const dateIdeas = [
  "今天一起去喝奶茶吧",
  "今天一起散步十分钟",
  "今天一起拍一张合照",
  "今天一起吃一顿热乎乎的饭",
  "今天挑一部电影窝在一起看",
  "今天互相说一句最近最喜欢的话",
];

export function Hero({
  settings,
  together,
  nextAnniversary,
  musicSlot,
  onToast,
  onHeartBurst,
  onOpenDiary,
}: HeroProps) {
  const [dateIdea, setDateIdea] = useState("今天一起拍一张合照");
  const titleParts = settings.title.replace(/\s*&\s*/g, " ♥ ").split("♥");

  const drawDateIdea = () => {
    const nextIdea = dateIdeas[Math.floor(Math.random() * dateIdeas.length)];
    setDateIdea(nextIdea);
    onToast(nextIdea);
    onHeartBurst();
  };

  return (
    <header className="hero" id="home">
      <div className="hero-glow hero-glow-one" aria-hidden="true" />
      <div className="hero-glow hero-glow-two" aria-hidden="true" />
      <div className="hero-inner">
        <div className="hero-copy">
          <p className="hero-kicker">Private Memory Book</p>
          <h1 className="hero-title">
            <span>{titleParts[0]?.trim() || "小冉"}</span>
            <span className="hero-heart">♥</span>
            <span>{titleParts[1]?.trim() || "小芦"}</span>
          </h1>
          <p className="hero-subtitle">把每次心动都收藏起来</p>
          <p className="hero-note">{settings.heroNote}</p>

          <div className="hero-actions">
            <div className="hero-meta" aria-label="恋爱开始日期">
              <span>恋爱开始</span>
              <strong>{formatDate(settings.startDate)}</strong>
            </div>
            {musicSlot}
          </div>
          <div className="hero-quick-actions">
            <button type="button" className="primary-button" onClick={drawDateIdea}>
              🌷 随机今日约会
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenDiary();
                onToast("把今天的小事，也认真收藏起来。");
                onHeartBurst();
              }}
            >
              💌 写一篇日记
            </button>
          </div>
        </div>

        <div className="hero-aside">
          <div className="time-card hero-time-card" aria-live="polite">
            <p>已经在一起</p>
            <div className="time-line">
              <span>
                <strong>{together.days}</strong> 天
              </span>
              <span>
                <strong>{together.hours}</strong> 小时
              </span>
              <span>
                <strong>{together.minutes}</strong> 分钟
              </span>
            </div>
          </div>
          {nextAnniversary ? (
            <CountdownCard
              anniversary={nextAnniversary.anniversary}
              info={nextAnniversary.info}
            />
          ) : (
            <article className="countdown-card">
              <p className="eyebrow">下一个纪念日</p>
              <h2>还没有设置</h2>
              <p className="soft-note">在纪念日模块添加一个新的日子吧。</p>
            </article>
          )}
          <article className="paper-note-card">
            <p className="eyebrow">今日小纸条</p>
            <h2>{settings.subtitle}</h2>
            <p>{dateIdea}</p>
          </article>
          <article className="heart-score-card">
            <p className="eyebrow">Heart Meter</p>
            <h2>今日心动值：100%</h2>
            <p aria-label="五颗心">♡♡♡♡♡</p>
          </article>
        </div>
      </div>
    </header>
  );
}
