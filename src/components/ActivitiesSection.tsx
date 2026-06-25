import { useMemo, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { useActivities } from "../hooks/useActivities";
import {
  createActivity,
  deleteActivity,
  updateActivity,
  type ActivityInput,
} from "../services/activityService";
import type {
  ActivityCategory,
  ActivityProgressType,
  ActivityRecord,
  ActivityStatus,
} from "../types";
import { formatDate } from "../utils/date";

const categories: ActivityCategory[] = [
  "游戏",
  "生活",
  "旅行",
  "学习",
  "运动",
  "纪念",
  "其他",
];

const statuses: ActivityStatus[] = ["计划中", "进行中", "已完成"];
const progressTypes: ActivityProgressType[] = ["百分比", "数量", "文字"];

const categoryEmoji: Record<ActivityCategory, string> = {
  游戏: "🎮",
  生活: "🍳",
  旅行: "🌊",
  学习: "📚",
  运动: "🌙",
  纪念: "📷",
  其他: "✨",
};

interface ActivitiesSectionProps {
  user: User;
  enabled: boolean;
  onToast: (message: string) => void;
  onHeartBurst?: () => void;
}

interface ActivityFormState {
  title: string;
  category: ActivityCategory;
  status: ActivityStatus;
  progressType: ActivityProgressType;
  progressValue: string;
  progressTotal: string;
  progressUnit: string;
  startedAt: string;
  completedAt: string;
  description: string;
  coverFile: File | null;
  removeCover: boolean;
}

const emptyForm: ActivityFormState = {
  title: "",
  category: "生活",
  status: "计划中",
  progressType: "百分比",
  progressValue: "",
  progressTotal: "",
  progressUnit: "%",
  startedAt: new Date().toISOString().slice(0, 10),
  completedAt: "",
  description: "",
  coverFile: null,
  removeCover: false,
};

function toNumber(value: string): number | null {
  const parsed = Number(value);
  return value.trim() && Number.isFinite(parsed) ? parsed : null;
}

function getProgressPercent(activity: ActivityRecord): number {
  if (activity.status === "已完成") {
    return 100;
  }

  if (activity.progressType === "百分比") {
    return Math.min(Math.max(activity.progressValue ?? 0, 0), 100);
  }

  if (
    activity.progressType === "数量" &&
    activity.progressValue !== null &&
    activity.progressTotal
  ) {
    return Math.min(
      Math.max((activity.progressValue / activity.progressTotal) * 100, 0),
      100,
    );
  }

  return 0;
}

function getProgressText(activity: ActivityRecord): string {
  if (activity.status === "已完成") {
    return "完成啦 ✓";
  }

  if (activity.progressType === "文字") {
    return activity.progressUnit || "正在慢慢推进";
  }

  if (activity.progressType === "百分比") {
    return `${activity.progressValue ?? 0}%`;
  }

  return `${activity.progressValue ?? 0}/${activity.progressTotal ?? "?"}${
    activity.progressUnit
  }`;
}

function createInput(form: ActivityFormState): ActivityInput {
  return {
    title: form.title,
    category: form.category,
    status: form.status,
    progressType: form.progressType,
    progressValue: toNumber(form.progressValue),
    progressTotal: toNumber(form.progressTotal),
    progressUnit: form.progressUnit,
    startedAt: form.startedAt,
    completedAt: form.completedAt,
    description: form.description,
    coverFile: form.coverFile,
    removeCover: form.removeCover,
  };
}

export function ActivitiesSection({
  user,
  enabled,
  onToast,
  onHeartBurst,
}: ActivitiesSectionProps) {
  const { activities, loading, error, refresh } = useActivities({
    enabled,
    onToast,
  });
  const [categoryFilter, setCategoryFilter] = useState("全部");
  const [statusFilter, setStatusFilter] = useState("全部");
  const [isEditing, setIsEditing] = useState(false);
  const [editingActivity, setEditingActivity] = useState<ActivityRecord | null>(
    null,
  );
  const [form, setForm] = useState<ActivityFormState>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);

  const visibleActivities = useMemo(
    () =>
      activities.filter((activity) => {
        const categoryMatched =
          categoryFilter === "全部" || activity.category === categoryFilter;
        const statusMatched =
          statusFilter === "全部" || activity.status === statusFilter;
        return categoryMatched && statusMatched;
      }),
    [activities, categoryFilter, statusFilter],
  );

  const openCreate = () => {
    setEditingActivity(null);
    setForm(emptyForm);
    setIsEditing(true);
  };

  const openEdit = (activity: ActivityRecord) => {
    setEditingActivity(activity);
    setForm({
      title: activity.title,
      category: activity.category,
      status: activity.status,
      progressType: activity.progressType,
      progressValue:
        activity.progressValue === null ? "" : String(activity.progressValue),
      progressTotal:
        activity.progressTotal === null ? "" : String(activity.progressTotal),
      progressUnit: activity.progressUnit,
      startedAt: activity.startedAt,
      completedAt: activity.completedAt,
      description: activity.description,
      coverFile: null,
      removeCover: false,
    });
    setIsEditing(true);
  };

  const closeForm = () => {
    setIsEditing(false);
    setEditingActivity(null);
    setForm(emptyForm);
  };

  const saveActivity = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form.title.trim()) {
      onToast("标题不能为空。");
      return;
    }

    setSubmitting(true);
    try {
      if (editingActivity) {
        await updateActivity(editingActivity, createInput(form), user);
        onToast("已经改好啦 ♡");
      } else {
        await createActivity(createInput(form), user);
        onToast("新的小事已经记下来啦 ♡");
      }
      onHeartBurst?.();
      closeForm();
      refresh();
    } catch (activityError) {
      onToast(
        activityError instanceof Error
          ? activityError.message
          : "保存一起做过的事失败。",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const requestDelete = async (activity: ActivityRecord) => {
    if (!window.confirm("确定要删除这件一起做过的事吗？")) {
      return;
    }

    try {
      await deleteActivity(activity);
      onToast("已经从这一页取下啦。");
      refresh();
    } catch (activityError) {
      onToast(
        activityError instanceof Error
          ? activityError.message
          : "删除一起做过的事失败。",
      );
    }
  };

  return (
    <section className="section-band section-soft" id="activities">
      <div className="section-heading split-heading">
        <div>
          <p className="eyebrow">Activities</p>
          <h2>我们一起做过的事</h2>
          <p className="section-lead">
            那些一起完成、一起推进的小事，都值得被认真记下来。
          </p>
        </div>
        <button type="button" className="primary-button" onClick={openCreate}>
          ✨ 记一件小事
        </button>
      </div>

      <div className="filter-row">
        <label>
          分类
          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            <option value="全部">全部</option>
            {categories.map((category) => (
              <option value={category} key={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
        <label>
          状态
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="全部">全部</option>
            {statuses.map((status) => (
              <option value={status} key={status}>
                {status}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="cloud-status" aria-live="polite">
        {loading ? "正在同步一起做过的事..." : "云端小事清单已准备好"}
        {error ? <span>{error}</span> : null}
      </div>

      <div className="activity-grid">
        {visibleActivities.map((activity) => {
          const progress = getProgressPercent(activity);
          return (
            <article
              className={`activity-card ${
                activity.status === "已完成" ? "is-done" : ""
              }`}
              key={activity.id}
            >
              <div className="activity-cover">
                {activity.coverImage ? (
                  <img src={activity.coverImage} alt={activity.title} />
                ) : (
                  <div className="activity-cover-placeholder">
                    <span>{categoryEmoji[activity.category]}</span>
                    <small>给这件事留一张封面</small>
                  </div>
                )}
              </div>
              <div className="card-actions">
                <button
                  type="button"
                  className="card-menu-trigger"
                  aria-label="活动操作"
                  aria-expanded={menuId === activity.id}
                  onClick={() =>
                    setMenuId((current) =>
                      current === activity.id ? null : activity.id,
                    )
                  }
                >
                  ⋯
                </button>
                {menuId === activity.id ? (
                  <div className="card-action-menu">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuId(null);
                        openEdit(activity);
                      }}
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      className="danger-text"
                      onClick={() => {
                        setMenuId(null);
                        requestDelete(activity);
                      }}
                    >
                      删除
                    </button>
                  </div>
                ) : null}
              </div>
              <div className="activity-copy">
                <span className="activity-emoji">
                  {categoryEmoji[activity.category]}
                </span>
                <span className="wish-category">{activity.category}</span>
                <h3>{activity.title}</h3>
                {activity.description ? <p>{activity.description}</p> : null}
                <div className="activity-meta">
                  {activity.startedAt ? (
                    <span>开始：{formatDate(activity.startedAt)}</span>
                  ) : null}
                  {activity.completedAt ? (
                    <span>完成：{formatDate(activity.completedAt)}</span>
                  ) : null}
                </div>
                <div className="progress-shell" aria-label={getProgressText(activity)}>
                  <span style={{ width: `${progress}%` }} />
                </div>
                <div className="activity-footer">
                  <span className="wish-status">{getProgressText(activity)}</span>
                  <span>{activity.status}</span>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {visibleActivities.length === 0 ? (
        <p className="empty-state">这一组筛选下还没有记录。</p>
      ) : null}

      {isEditing ? (
        <div className="modal-backdrop" role="presentation" onClick={closeForm}>
          <form
            className="tool-panel form-modal activity-form"
            onSubmit={saveActivity}
            role="dialog"
            aria-modal="true"
            aria-label={editingActivity ? "编辑一起做过的事" : "新增一起做过的事"}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="close-button"
              onClick={closeForm}
              aria-label="关闭活动编辑"
            >
              ×
            </button>
            <p className="eyebrow">Shared Things</p>
            <h3>{editingActivity ? "编辑这件小事" : "记一件一起做的事"}</h3>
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
                placeholder="例如 一起通关双人成行"
                required
              />
            </label>
            <div className="form-grid">
              <label>
                分类
                <select
                  value={form.category}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      category: event.target.value as ActivityCategory,
                    }))
                  }
                >
                  {categories.map((category) => (
                    <option value={category} key={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                状态
                <select
                  value={form.status}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      status: event.target.value as ActivityStatus,
                    }))
                  }
                >
                  {statuses.map((status) => (
                    <option value={status} key={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="form-grid">
              <label>
                进度类型
                <select
                  value={form.progressType}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      progressType: event.target.value as ActivityProgressType,
                      progressUnit:
                        event.target.value === "百分比" ? "%" : current.progressUnit,
                    }))
                  }
                >
                  {progressTypes.map((type) => (
                    <option value={type} key={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                进度单位 / 文字进度
                <input
                  value={form.progressUnit}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      progressUnit: event.target.value,
                    }))
                  }
                  placeholder="关、集、次、% 或正在准备"
                />
              </label>
            </div>
            <div className="form-grid">
              <label>
                当前进度
                <input
                  type="number"
                  value={form.progressValue}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      progressValue: event.target.value,
                    }))
                  }
                />
              </label>
              <label>
                总进度
                <input
                  type="number"
                  value={form.progressTotal}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      progressTotal: event.target.value,
                    }))
                  }
                />
              </label>
            </div>
            <div className="form-grid">
              <label>
                开始日期
                <input
                  type="date"
                  value={form.startedAt}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      startedAt: event.target.value,
                    }))
                  }
                />
              </label>
              <label>
                完成日期
                <input
                  type="date"
                  value={form.completedAt}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      completedAt: event.target.value,
                    }))
                  }
                />
              </label>
            </div>
            <label>
              描述
              <textarea
                rows={4}
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
                placeholder="写一点这件事的进展、约定或小插曲"
              />
            </label>
            <label>
              封面图
              <input
                type="file"
                accept="image/*"
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    coverFile: event.target.files?.[0] ?? null,
                  }))
                }
              />
            </label>
            {editingActivity?.coverStoragePath ? (
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={form.removeCover}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      removeCover: event.target.checked,
                    }))
                  }
                />
                移除当前封面
              </label>
            ) : null}
            <button type="submit" className="primary-button" disabled={submitting}>
              {submitting ? "正在保存..." : "🎀 保存"}
            </button>
          </form>
        </div>
      ) : null}
    </section>
  );
}
