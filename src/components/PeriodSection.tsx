import { useMemo, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { usePeriodRecords } from "../hooks/usePeriodRecords";
import {
  createPeriodRecord,
  deletePeriodRecord,
  updatePeriodRecord,
  type PeriodInput,
} from "../services/periodService";
import type { PeriodRecord, PeriodVisibility } from "../types";
import { formatDate, parseDate, startOfToday } from "../utils/date";

const symptomOptions = [
  "腹痛",
  "腰酸",
  "乏力",
  "头痛",
  "情绪低落",
  "犯困",
  "食欲变化",
  "怕冷",
];

const flowOptions = ["少", "中", "多"];

interface PeriodSectionProps {
  user: User;
  enabled: boolean;
  periodOwnerEmail?: string;
  onToast: (message: string) => void;
}

interface PeriodFormState {
  startDate: string;
  endDate: string;
  painLevel: string;
  flowLevel: string;
  mood: string;
  symptoms: string[];
  notes: string;
  visibility: PeriodVisibility;
}

const emptyForm: PeriodFormState = {
  startDate: new Date().toISOString().slice(0, 10),
  endDate: "",
  painLevel: "0",
  flowLevel: "中",
  mood: "",
  symptoms: [],
  notes: "",
  visibility: "private",
};

function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000));
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function average(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }

  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function analyzeRecords(records: PeriodRecord[]) {
  const sorted = [...records].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const cycles: number[] = [];
  const durations: number[] = [];

  sorted.forEach((record, index) => {
    if (index > 0) {
      cycles.push(
        daysBetween(parseDate(sorted[index - 1].startDate), parseDate(record.startDate)),
      );
    }

    if (record.endDate) {
      durations.push(
        Math.max(1, daysBetween(parseDate(record.startDate), parseDate(record.endDate)) + 1),
      );
    }
  });

  const averageCycle = average(cycles.slice(-5));
  const averageDuration = average(durations.slice(-5));
  const latest = sorted[sorted.length - 1];
  const predictedDate =
    latest && averageCycle ? addDays(parseDate(latest.startDate), averageCycle) : null;
  const daysLeft = predictedDate
    ? daysBetween(startOfToday(new Date()), startOfToday(predictedDate))
    : null;

  return {
    averageCycle,
    averageDuration,
    predictedDate,
    daysLeft,
  };
}

function createInput(form: PeriodFormState): PeriodInput {
  return {
    startDate: form.startDate,
    endDate: form.endDate,
    painLevel: Number(form.painLevel) || 0,
    flowLevel: form.flowLevel,
    mood: form.mood,
    symptoms: form.symptoms,
    notes: form.notes,
    visibility: form.visibility,
  };
}

function getAdvice(records: PeriodRecord[]): string[] {
  const latest = records[0];
  const advice = [
    "这几天可以少安排奔波，把节奏放慢一点。",
    "可以提前准备热水、暖宝宝和容易消化的食物。",
    "睡眠和情绪也值得被照顾，别把不舒服硬扛过去。",
  ];

  if (latest?.painLevel >= 7) {
    advice.unshift("这次疼痛程度偏高，可以减少高强度安排，多留一点休息时间。");
  }

  if (latest?.flowLevel === "多") {
    advice.unshift("如果流量明显偏多，外出时可以多准备替换用品和热饮。");
  }

  return advice;
}

export function PeriodSection({
  user,
  enabled,
  periodOwnerEmail,
  onToast,
}: PeriodSectionProps) {
  const { records, loading, error, refresh } = usePeriodRecords({ enabled });
  const [isEditing, setIsEditing] = useState(false);
  const [editingRecord, setEditingRecord] = useState<PeriodRecord | null>(null);
  const [form, setForm] = useState<PeriodFormState>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);

  const configuredOwnerEmail = periodOwnerEmail?.trim().toLowerCase();
  const userEmail = user.email?.toLowerCase() || "";
  const canManage =
    !configuredOwnerEmail || configuredOwnerEmail === userEmail;
  const analysis = useMemo(() => analyzeRecords(records), [records]);
  const advice = useMemo(() => getAdvice(records), [records]);

  const openCreate = () => {
    setEditingRecord(null);
    setForm(emptyForm);
    setIsEditing(true);
  };

  const openEdit = (record: PeriodRecord) => {
    setEditingRecord(record);
    setForm({
      startDate: record.startDate,
      endDate: record.endDate,
      painLevel: String(record.painLevel),
      flowLevel: record.flowLevel,
      mood: record.mood,
      symptoms: record.symptoms,
      notes: record.notes,
      visibility: record.visibility,
    });
    setIsEditing(true);
  };

  const closeForm = () => {
    setIsEditing(false);
    setEditingRecord(null);
    setForm(emptyForm);
  };

  const toggleSymptom = (symptom: string) => {
    setForm((current) => ({
      ...current,
      symptoms: current.symptoms.includes(symptom)
        ? current.symptoms.filter((item) => item !== symptom)
        : [...current.symptoms, symptom],
    }));
  };

  const saveRecord = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canManage) {
      onToast("只有小冉账号可以编辑身体小日历。");
      return;
    }

    setSubmitting(true);
    try {
      if (editingRecord) {
        await updatePeriodRecord(editingRecord, createInput(form));
        onToast("已经改好啦 ♡");
      } else {
        await createPeriodRecord(createInput(form), user);
        onToast("身体小日历已经轻轻记下啦 ♡");
      }
      closeForm();
      refresh();
    } catch (periodError) {
      onToast(
        periodError instanceof Error
          ? periodError.message
          : "保存身体小日历失败。",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const requestDelete = async (record: PeriodRecord) => {
    if (!window.confirm("确定要删除这条身体小日历记录吗？")) {
      return;
    }

    try {
      await deletePeriodRecord(record);
      onToast("这条记录已经删除。");
      refresh();
    } catch (periodError) {
      onToast(
        periodError instanceof Error
          ? periodError.message
          : "删除身体小日历失败。",
      );
    }
  };

  return (
    <section className="section-band" id="period">
      <div className="section-heading split-heading">
        <div>
          <p className="eyebrow">Care Calendar</p>
          <h2>小冉的身体小日历</h2>
          <p className="section-lead">
            不是诊断，只是为了更温柔地照顾你。
          </p>
        </div>
        {canManage ? (
          <button type="button" className="primary-button" onClick={openCreate}>
            🌷 记一条身体状态
          </button>
        ) : null}
      </div>

      <div className="period-layout">
        <article className="period-summary-card">
          <span>🌙</span>
          <h3>温柔提醒</h3>
          <div className="period-stats">
            <strong>
              {analysis.averageCycle ? `${analysis.averageCycle} 天` : "记录中"}
              <small>平均周期</small>
            </strong>
            <strong>
              {analysis.averageDuration ? `${analysis.averageDuration} 天` : "记录中"}
              <small>平均持续</small>
            </strong>
            <strong>
              {analysis.daysLeft === null
                ? "记录中"
                : analysis.daysLeft >= 0
                  ? `${analysis.daysLeft} 天`
                  : `已过 ${Math.abs(analysis.daysLeft)} 天`}
              <small>距预计下次</small>
            </strong>
          </div>
          {analysis.predictedDate ? (
            <p>预计下次开始：{formatDate(analysis.predictedDate)}</p>
          ) : (
            <p>多记几次后，这里会开始估算下一次的大概日期。</p>
          )}
          <ul className="care-advice-list">
            {advice.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {!configuredOwnerEmail ? (
            <p className="status-text">
              建议在设置里填写小冉账号邮箱，前端会只给该账号显示管理入口。
            </p>
          ) : null}
        </article>

        <div className="period-records">
          <div className="cloud-status" aria-live="polite">
            {loading ? "正在读取身体小日历..." : "身体小日历已同步"}
            {error ? <span>{error}</span> : null}
          </div>
          {records.map((record) => {
            const ownRecord = record.ownerUserId === user.id;
            return (
              <article className="period-record-card" key={record.id}>
                {ownRecord && canManage ? (
                  <div className="card-actions">
                    <button
                      type="button"
                      className="card-menu-trigger"
                      aria-label="身体小日历操作"
                      aria-expanded={menuId === record.id}
                      onClick={() =>
                        setMenuId((current) =>
                          current === record.id ? null : record.id,
                        )
                      }
                    >
                      ⋯
                    </button>
                    {menuId === record.id ? (
                      <div className="card-action-menu">
                        <button
                          type="button"
                          onClick={() => {
                            setMenuId(null);
                            openEdit(record);
                          }}
                        >
                          编辑
                        </button>
                        <button
                          type="button"
                          className="danger-text"
                          onClick={() => {
                            setMenuId(null);
                            requestDelete(record);
                          }}
                        >
                          删除
                        </button>
                      </div>
                    ) : null}
                  </div>
                ) : null}
                <div>
                  <p className="card-date">
                    {formatDate(record.startDate)}
                    {record.endDate ? ` - ${formatDate(record.endDate)}` : ""}
                  </p>
                  <h3>{record.mood || "身体状态记录"}</h3>
                </div>
                <div className="period-chip-row">
                  <span>疼痛 {record.painLevel}/10</span>
                  <span>流量 {record.flowLevel}</span>
                  <span>{record.visibility === "shared" ? "已共享" : "仅自己可见"}</span>
                </div>
                {record.symptoms.length > 0 ? (
                  <div className="tag-row">
                    {record.symptoms.map((symptom) => (
                      <span key={symptom}>{symptom}</span>
                    ))}
                  </div>
                ) : null}
                {record.notes ? <p>{record.notes}</p> : null}
              </article>
            );
          })}
          {records.length === 0 ? (
            <p className="empty-state">
              还没有可见记录。private 记录只有小冉自己能看到。
            </p>
          ) : null}
        </div>
      </div>

      <p className="period-disclaimer">
        这里只做日常记录和温馨提醒，不作为医学诊断。若出现明显异常疼痛、持续大量出血或长期不规律，请及时咨询医生。
      </p>

      {isEditing ? (
        <div className="modal-backdrop" role="presentation" onClick={closeForm}>
          <form
            className="tool-panel form-modal period-form"
            onSubmit={saveRecord}
            role="dialog"
            aria-modal="true"
            aria-label={editingRecord ? "编辑身体小日历" : "新增身体小日历"}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="close-button"
              onClick={closeForm}
              aria-label="关闭身体小日历编辑"
            >
              ×
            </button>
            <p className="eyebrow">Care Note</p>
            <h3>{editingRecord ? "编辑身体状态" : "记一条身体状态"}</h3>
            <div className="form-grid">
              <label>
                开始日期
                <input
                  type="date"
                  value={form.startDate}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      startDate: event.target.value,
                    }))
                  }
                  required
                />
              </label>
              <label>
                结束日期
                <input
                  type="date"
                  value={form.endDate}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      endDate: event.target.value,
                    }))
                  }
                />
              </label>
            </div>
            <div className="form-grid">
              <label>
                疼痛程度：{form.painLevel}/10
                <input
                  type="range"
                  min="0"
                  max="10"
                  value={form.painLevel}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      painLevel: event.target.value,
                    }))
                  }
                />
              </label>
              <label>
                流量
                <select
                  value={form.flowLevel}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      flowLevel: event.target.value,
                    }))
                  }
                >
                  {flowOptions.map((flow) => (
                    <option value={flow} key={flow}>
                      {flow}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              心情
              <input
                value={form.mood}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    mood: event.target.value,
                  }))
                }
                placeholder="例如 想被照顾、还可以、很累"
              />
            </label>
            <fieldset className="symptom-fieldset">
              <legend>症状</legend>
              <div className="symptom-grid">
                {symptomOptions.map((symptom) => (
                  <label className="check-row" key={symptom}>
                    <input
                      type="checkbox"
                      checked={form.symptoms.includes(symptom)}
                      onChange={() => toggleSymptom(symptom)}
                    />
                    {symptom}
                  </label>
                ))}
              </div>
            </fieldset>
            <label>
              备注
              <textarea
                rows={4}
                value={form.notes}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
                placeholder="只写你愿意留下的内容"
              />
            </label>
            <label>
              可见性
              <select
                value={form.visibility}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    visibility: event.target.value as PeriodVisibility,
                  }))
                }
              >
                <option value="private">private：仅小冉自己可见</option>
                <option value="shared">shared：小冉和小芦都可见</option>
              </select>
            </label>
            <button type="submit" className="primary-button" disabled={submitting}>
              {submitting ? "正在保存..." : "💌 保存"}
            </button>
          </form>
        </div>
      ) : null}
    </section>
  );
}
