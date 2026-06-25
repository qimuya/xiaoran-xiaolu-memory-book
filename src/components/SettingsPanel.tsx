import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import type { CoupleRecordData, SiteSettings } from "../types";
import { normalizeData } from "../utils/storage";

interface SettingsPanelProps {
  data: CoupleRecordData;
  settings: SiteSettings;
  onSettingsChange: (settings: SiteSettings) => void;
  onImport: (data: CoupleRecordData) => void;
}

export function SettingsPanel({
  data,
  settings,
  onSettingsChange,
  onImport,
}: SettingsPanelProps) {
  const [form, setForm] = useState(settings);
  const [message, setMessage] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const saveSettings = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSettingsChange(form);
    setMessage("已经替你们保存好啦。");
  };

  const exportJson = () => {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `xiaoran-xiaolu-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setMessage("备份文件已经准备好。");
  };

  const importJson = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        onImport(normalizeData(parsed));
        setMessage("备份已经导入。");
      } catch {
        setMessage("导入失败，请检查 JSON 文件格式。");
      } finally {
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      }
    };
    reader.readAsText(file);
  };

  return (
    <section className="section-band settings-section" id="settings">
      <article className="settings-entry">
        <div>
          <p className="eyebrow">Settings</p>
          <h2>留给以后慢慢补充</h2>
          <p>
            页面文字、音乐和备份都放在这里，平时收起来，不打扰回忆本身。
          </p>
        </div>
        <button type="button" className="primary-button" onClick={() => setIsOpen(true)}>
          ✨ 管理设置
        </button>
      </article>

      {isOpen ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setIsOpen(false)}
        >
          <article
            className="settings-modal"
            role="dialog"
            aria-modal="true"
            aria-label="管理设置"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="close-button"
              onClick={() => setIsOpen(false)}
              aria-label="关闭设置"
            >
              ×
            </button>
            <div className="settings-layout">
              <form className="tool-panel" onSubmit={saveSettings}>
                <h3>首页设置</h3>
                <label>
                  网站标题
                  <input
                    value={form.title}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, title: event.target.value }))
                    }
                  />
                </label>
                <label>
                  副标题
                  <input
                    value={form.subtitle}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        subtitle: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  恋爱开始日期
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        startDate: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  首页文案
                  <textarea
                    rows={4}
                    value={form.heroNote}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        heroNote: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  音乐标题
                  <input
                    value={form.musicTitle}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        musicTitle: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  音乐文件或链接
                  <input
                    value={form.musicUrl}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        musicUrl: event.target.value,
                      }))
                    }
                    placeholder="/music/your-song.mp3"
                  />
                </label>
                <label>
                  小冉账号邮箱
                  <input
                    type="email"
                    value={form.periodOwnerEmail || ""}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        periodOwnerEmail: event.target.value,
                      }))
                    }
                    placeholder="用于控制身体小日历的编辑入口"
                  />
                </label>
                <button type="submit" className="primary-button">
                  🎀 保存设置
                </button>
              </form>

              <div className="tool-panel backup-panel">
                <h3>数据备份</h3>
                <p>所有记录都先安静地保存在当前浏览器里。</p>
                <div className="button-row">
                  <button type="button" className="primary-button" onClick={exportJson}>
                    💾 导出 JSON
                  </button>
                  <button type="button" onClick={() => fileInputRef.current?.click()}>
                    📮 导入 JSON
                  </button>
                </div>
                <input
                  ref={fileInputRef}
                  className="visually-hidden"
                  type="file"
                  accept="application/json,.json"
                  onChange={importJson}
                />
                {message ? <p className="status-text">{message}</p> : null}
              </div>
            </div>
          </article>
        </div>
      ) : null}
    </section>
  );
}
