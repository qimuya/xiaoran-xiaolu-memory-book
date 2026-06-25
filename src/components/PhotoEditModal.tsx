import { useState, type FormEvent } from "react";
import type { PhotoMemory } from "../types";
import { joinTags } from "../utils/date";

interface PhotoEditModalProps {
  photo: PhotoMemory;
  onClose: () => void;
  onSave: (input: {
    title: string;
    description: string;
    takenDate: string;
    tags: string;
  }) => Promise<void>;
  onToast: (message: string) => void;
}

export function PhotoEditModal({
  photo,
  onClose,
  onSave,
  onToast,
}: PhotoEditModalProps) {
  const [title, setTitle] = useState(photo.title);
  const [description, setDescription] = useState(photo.memory);
  const [takenDate, setTakenDate] = useState(photo.date);
  const [tags, setTags] = useState(joinTags(photo.tags));
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!title.trim()) {
      onToast("照片标题不能为空。");
      return;
    }

    setSubmitting(true);
    try {
      await onSave({ title, description, takenDate, tags });
      onToast("已经改好啦 ♡");
      onClose();
    } catch (error) {
      onToast(error instanceof Error ? error.message : "更新照片失败。");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <form
        className="tool-panel form-modal upload-modal"
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-label="编辑照片回忆"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="close-button"
          onClick={onClose}
          aria-label="关闭编辑照片"
        >
          ×
        </button>
        <p className="eyebrow">Edit Memory</p>
        <h3>整理这张回忆</h3>
        <label>
          标题
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
          />
        </label>
        <label>
          日期
          <input
            type="date"
            value={takenDate}
            onChange={(event) => setTakenDate(event.target.value)}
          />
        </label>
        <label>
          描述
          <textarea
            rows={4}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>
        <label>
          标签
          <input
            value={tags}
            onChange={(event) => setTags(event.target.value)}
            placeholder="旅行，晚餐，纪念日"
          />
        </label>
        <button type="submit" className="primary-button" disabled={submitting}>
          {submitting ? "正在保存..." : "💌 保存修改"}
        </button>
      </form>
    </div>
  );
}
