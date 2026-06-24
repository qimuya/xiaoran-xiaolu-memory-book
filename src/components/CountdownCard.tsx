import type { Anniversary, NextDateInfo } from "../types";
import { formatDate } from "../utils/date";

interface CountdownCardProps {
  anniversary: Anniversary;
  info: NextDateInfo;
}

export function CountdownCard({ anniversary, info }: CountdownCardProps) {
  const isToday = info.daysLeft === 0;

  return (
    <article className="countdown-card" aria-label="下一个纪念日倒计时">
      <p className="eyebrow">下一个纪念日</p>
      <h2>{anniversary.title}</h2>
      <p className="countdown-date">{formatDate(info.nextDate)}</p>
      <div className="countdown-grid" aria-live="polite">
        <span>
          <strong>{Math.max(info.daysLeft, 0)}</strong>
          天
        </span>
        <span>
          <strong>{info.hoursLeft}</strong>
          小时
        </span>
        <span>
          <strong>{info.minutesLeft}</strong>
          分钟
        </span>
      </div>
      <p className="soft-note">
        {isToday ? "就是今天，记得好好庆祝。" : anniversary.note}
      </p>
    </article>
  );
}
