import { useMemo, useState, type FormEvent } from "react";
import type { Anniversary, AnniversaryRepeat } from "../types";
import {
  createId,
  formatDate,
  getCountdownInfo,
} from "../utils/date";

interface AnniversariesSectionProps {
  anniversaries: Anniversary[];
  now: Date;
  onChange: (anniversaries: Anniversary[]) => void;
}

interface AnniversaryFormState {
  title: string;
  date: string;
  repeat: AnniversaryRepeat;
  important: boolean;
  note: string;
}

const initialForm: AnniversaryFormState = {
  title: "",
  date: new Date().toISOString().slice(0, 10),
  repeat: "yearly",
  important: false,
  note: "",
};

function renderDaysLabel(daysLeft: number): string {
  if (daysLeft === 0) {
    return "今天";
  }

  if (daysLeft > 0) {
    return `${daysLeft} 天后`;
  }

  return `已过去 ${Math.abs(daysLeft)} 天`;
}

export function AnniversariesSection({
  anniversaries,
  now,
  onChange,
}: AnniversariesSectionProps) {
  const [form, setForm] = useState<AnniversaryFormState>(initialForm);
  const [isAdding, setIsAdding] = useState(false);
  const [activeAnniversary, setActiveAnniversary] =
    useState<Anniversary | null>(null);

  const sortedAnniversaries = useMemo(
    () =>
      anniversaries
        .map((anniversary) => ({
          anniversary,
          info: getCountdownInfo(anniversary.date, anniversary.repeat, now),
        }))
        .sort((a, b) => a.info.nextDate.getTime() - b.info.nextDate.getTime()),
    [anniversaries, now],
  );

  const addAnniversary = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form.title.trim() || !form.date) {
      return;
    }

    onChange([
      ...anniversaries,
      {
        id: createId("ann"),
        title: form.title.trim(),
        date: form.date,
        repeat: form.repeat,
        important: form.important,
        note: form.note.trim(),
      },
    ]);
    setForm(initialForm);
    setIsAdding(false);
  };

  const toggleImportant = (id: string) => {
    onChange(
      anniversaries.map((anniversary) =>
        anniversary.id === id
          ? { ...anniversary, important: !anniversary.important }
          : anniversary,
      ),
    );
    setActiveAnniversary((current) =>
      current?.id === id ? { ...current, important: !current.important } : current,
    );
  };

  const removeAnniversary = (id: string) => {
    onChange(anniversaries.filter((anniversary) => anniversary.id !== id));
    setActiveAnniversary(null);
  };

  const activeInfo = activeAnniversary
    ? getCountdownInfo(activeAnniversary.date, activeAnniversary.repeat, now)
    : null;

  return (
    <section className="section-band" id="anniversaries">
      <div className="section-heading split-heading">
        <div>
          <p className="eyebrow">Anniversaries</p>
          <h2>值得提前想起的日子</h2>
          <p className="section-lead">
            把重要日期收进一只小抽屉，在靠近之前就先温柔地想起。
          </p>
        </div>
        <button
          type="button"
          className="primary-button"
          onClick={() => setIsAdding(true)}
        >
          🎀 添加纪念日
        </button>
      </div>

      <div className="anniversary-list">
        {sortedAnniversaries.map(({ anniversary, info }) => (
          <article
            className={`anniversary-card ${
              anniversary.important ? "is-important" : ""
            }`}
            key={anniversary.id}
          >
            {anniversary.important ? <span className="ribbon">Important</span> : null}
            <div className="anniversary-date-block">
              <strong>{Math.max(info.daysLeft, 0)}</strong>
              <span>{info.daysLeft === 0 ? "今天" : "天"}</span>
            </div>
            <div className="anniversary-copy">
              <p className="card-date">
                {formatDate(anniversary.date)}
                {anniversary.repeat === "yearly" ? " · 每年" : ""}
              </p>
              <h3>{anniversary.title}</h3>
              <p>
                {anniversary.note ||
                  "这一页还空着一点位置，等你们以后慢慢补一句。"}
              </p>
            </div>
            <button
              type="button"
              className="ghost-button"
              onClick={() => setActiveAnniversary(anniversary)}
            >
              ✨ 查看详情
            </button>
          </article>
        ))}
      </div>

      {isAdding ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setIsAdding(false)}
        >
          <form
            className="tool-panel form-modal"
            onSubmit={addAnniversary}
            role="dialog"
            aria-modal="true"
            aria-label="添加纪念日"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="close-button"
              onClick={() => setIsAdding(false)}
              aria-label="关闭添加纪念日"
            >
              ×
            </button>
            <h3>添加纪念日</h3>
          <label>
            标题
            <input
              value={form.title}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  title: event.target.value,
                }))
              }
              placeholder="例如 第一次一起旅行"
            />
          </label>
          <label>
            日期
            <input
              type="date"
              value={form.date}
              onChange={(event) =>
                setForm((current) => ({ ...current, date: event.target.value }))
              }
            />
          </label>
          <label>
            重复
            <select
              value={form.repeat}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  repeat: event.target.value as AnniversaryRepeat,
                }))
              }
            >
              <option value="yearly">每年提醒</option>
              <option value="once">只提醒一次</option>
            </select>
          </label>
          <label>
            备注
            <textarea
              rows={3}
              value={form.note}
              onChange={(event) =>
                setForm((current) => ({ ...current, note: event.target.value }))
              }
              placeholder="写一点这天为什么特别"
            />
          </label>
          <label className="check-row">
            <input
              type="checkbox"
              checked={form.important}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  important: event.target.checked,
                }))
              }
            />
            标记为重要纪念日
          </label>
          <button type="submit" className="primary-button">
            保存纪念日
          </button>
          </form>
        </div>
      ) : null}

      {activeAnniversary && activeInfo ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setActiveAnniversary(null)}
        >
          <article
            className="detail-modal"
            role="dialog"
            aria-modal="true"
            aria-label={activeAnniversary.title}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="close-button"
              onClick={() => setActiveAnniversary(null)}
              aria-label="关闭纪念日详情"
            >
              ×
            </button>
            <p className="eyebrow">Anniversary Detail</p>
            <h3>{activeAnniversary.title}</h3>
            <p className="card-date">
              {formatDate(activeAnniversary.date)}
              {activeAnniversary.repeat === "yearly" ? " · 每年都会想起" : ""}
            </p>
            <div className="detail-days">{renderDaysLabel(activeInfo.daysLeft)}</div>
            <p className="soft-note">
              {activeAnniversary.note ||
                "这一天的细节还没有写完，适合留给下一次一起补上。"}
            </p>
            <div className="button-row">
              <button
                type="button"
                onClick={() => toggleImportant(activeAnniversary.id)}
              >
                {activeAnniversary.important ? "取消重要" : "设为重要"}
              </button>
              <button
                type="button"
                onClick={() => removeAnniversary(activeAnniversary.id)}
              >
                删除
              </button>
            </div>
          </article>
        </div>
      ) : null}
    </section>
  );
}
