import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { DiaryEntry } from "../types";
import { createId, formatDate, joinTags, splitTags } from "../utils/date";

interface DiarySectionProps {
  diaries: DiaryEntry[];
  onChange: (diaries: DiaryEntry[]) => void;
  openSignal?: number;
}

interface DiaryFormState {
  date: string;
  title: string;
  body: string;
  mood: string;
  tags: string;
}

const emptyDiaryForm: DiaryFormState = {
  date: new Date().toISOString().slice(0, 10),
  title: "",
  body: "",
  mood: "柔软",
  tags: "",
};

export function DiarySection({
  diaries,
  onChange,
  openSignal = 0,
}: DiarySectionProps) {
  const [query, setQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [isWriting, setIsWriting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [form, setForm] = useState<DiaryFormState>(emptyDiaryForm);
  const [menuDiaryId, setMenuDiaryId] = useState<string | null>(null);

  const visibleDiaries = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return diaries
      .filter((entry) => {
        if (!normalizedQuery) {
          return true;
        }

        return `${entry.title} ${entry.body}`
          .toLowerCase()
          .includes(normalizedQuery);
      })
      .sort((a, b) => {
        const diff = a.date.localeCompare(b.date);
        return sortOrder === "desc" ? -diff : diff;
      });
  }, [diaries, query, sortOrder]);

  const openCreateForm = () => {
    setEditingId(null);
    setForm(emptyDiaryForm);
    setIsWriting(true);
  };

  useEffect(() => {
    if (openSignal > 0) {
      openCreateForm();
    }
  }, [openSignal]);

  const openEditForm = (entry: DiaryEntry) => {
    setEditingId(entry.id);
    setForm({
      date: entry.date,
      title: entry.title,
      body: entry.body,
      mood: entry.mood,
      tags: joinTags(entry.tags),
    });
    setIsWriting(true);
  };

  const closeForm = () => {
    setIsWriting(false);
    setEditingId(null);
    setForm(emptyDiaryForm);
  };

  const saveDiary = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form.title.trim() || !form.body.trim()) {
      return;
    }

    const nextEntry: DiaryEntry = {
      id: editingId ?? createId("diary"),
      date: form.date,
      title: form.title.trim(),
      body: form.body.trim(),
      mood: form.mood.trim() || "平静",
      tags: splitTags(form.tags),
    };

    if (editingId) {
      onChange(
        diaries.map((entry) => (entry.id === editingId ? nextEntry : entry)),
      );
    } else {
      onChange([nextEntry, ...diaries]);
    }

    closeForm();
  };

  const removeDiary = (id: string) => {
    const shouldRemove = window.confirm("确定删除这篇日记吗？");
    if (shouldRemove) {
      onChange(diaries.filter((entry) => entry.id !== id));
    }
  };

  return (
    <section className="section-band" id="diaries">
      <div className="section-heading split-heading">
        <div>
          <p className="eyebrow">Diary</p>
          <h2>写给日常的一点旁白</h2>
          <p className="section-lead">
            很小的事，也想和你一起记下来。把今天的小事，也认真收藏起来。
          </p>
        </div>
        <button type="button" className="primary-button" onClick={openCreateForm}>
          💌 写一篇
        </button>
      </div>

      <div className="filter-row diary-tools">
        <label>
          搜索
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="标题或正文关键词"
          />
        </label>
        <label>
          排序
          <select
            value={sortOrder}
            onChange={(event) => setSortOrder(event.target.value as "desc" | "asc")}
          >
            <option value="desc">日期从新到旧</option>
            <option value="asc">日期从旧到新</option>
          </select>
        </label>
      </div>

      {isWriting ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={closeForm}
        >
          <form
            className="diary-form tool-panel form-modal"
            onSubmit={saveDiary}
            role="dialog"
            aria-modal="true"
            aria-label={editingId ? "编辑日记" : "新的日记"}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="close-button"
              onClick={closeForm}
              aria-label="关闭日记编辑"
            >
              ×
            </button>
            <h3>{editingId ? "编辑日记" : "新的日记"}</h3>
            <div className="form-grid">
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
                心情
                <input
                  value={form.mood}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, mood: event.target.value }))
                  }
                  placeholder="例如 安心"
                />
              </label>
            </div>
            <label>
              标题
              <input
                value={form.title}
                onChange={(event) =>
                  setForm((current) => ({ ...current, title: event.target.value }))
                }
                placeholder="给今天起个名字"
              />
            </label>
            <label>
              正文
              <textarea
                rows={7}
                value={form.body}
                onChange={(event) =>
                  setForm((current) => ({ ...current, body: event.target.value }))
                }
                placeholder="写下今天想被记住的细节"
              />
            </label>
            <label>
              标签
              <input
                value={form.tags}
                onChange={(event) =>
                  setForm((current) => ({ ...current, tags: event.target.value }))
                }
                placeholder="散步，晚餐，纪念日"
              />
            </label>
            <div className="button-row">
              <button type="submit" className="primary-button">
                保存
              </button>
              <button type="button" onClick={closeForm}>
                取消
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <div className="diary-list">
        {visibleDiaries.map((entry) => {
          const isExpanded = expandedId === entry.id;
          const summary =
            entry.body.length > 82 ? `${entry.body.slice(0, 82)}...` : entry.body;

          return (
          <article
            className={`diary-note ${isExpanded ? "is-open" : ""}`}
            key={entry.id}
            onClick={() => setExpandedId(isExpanded ? null : entry.id)}
          >
            <div className="diary-note-top">
              <span>{formatDate(entry.date)}</span>
              <span className="mood-chip">{entry.mood}</span>
            </div>
            <div className="card-actions">
              <button
                type="button"
                className="card-menu-trigger"
                aria-label="日记操作"
                aria-expanded={menuDiaryId === entry.id}
                onClick={(event) => {
                  event.stopPropagation();
                  setMenuDiaryId((current) =>
                    current === entry.id ? null : entry.id,
                  );
                }}
              >
                ⋯
              </button>
              {menuDiaryId === entry.id ? (
                <div className="card-action-menu">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setMenuDiaryId(null);
                      openEditForm(entry);
                    }}
                  >
                    编辑
                  </button>
                  <button
                    type="button"
                    className="danger-text"
                    onClick={(event) => {
                      event.stopPropagation();
                      setMenuDiaryId(null);
                      removeDiary(entry.id);
                    }}
                  >
                    删除
                  </button>
                </div>
              ) : null}
            </div>
            <h3>{entry.title}</h3>
            <p>{isExpanded ? entry.body : summary}</p>
            <div className="tag-row">
              {entry.tags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
            <div className="button-row">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setExpandedId(isExpanded ? null : entry.id);
                }}
              >
                {isExpanded ? "轻轻收起" : "阅读全文"}
              </button>
            </div>
          </article>
          );
        })}
      </div>

      {visibleDiaries.length === 0 ? (
        <p className="empty-state">还没有匹配的日记。</p>
      ) : null}
    </section>
  );
}
