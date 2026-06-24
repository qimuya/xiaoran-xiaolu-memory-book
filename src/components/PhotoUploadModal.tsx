import { useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { uploadPhoto } from "../services/photoService";
import type { PhotoMemory } from "../types";

interface PhotoUploadModalProps {
  user: User;
  onClose: () => void;
  onUploaded: (photo: PhotoMemory) => void;
  onToast: (message: string) => void;
}

export function PhotoUploadModal({
  user,
  onClose,
  onUploaded,
  onToast,
}: PhotoUploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [takenDate, setTakenDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [tags, setTags] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!file) {
      onToast("先选一张照片，再贴进相册。");
      return;
    }

    setSubmitting(true);

    try {
      const photo = await uploadPhoto({
        file,
        title,
        description,
        takenDate,
        tags,
        user,
      });
      onUploaded(photo);
      onToast("这张回忆已经贴到照片墙啦 ♡");
      onClose();
    } catch (error) {
      onToast(error instanceof Error ? error.message : "上传照片失败。");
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
        aria-label="上传我们的照片"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="close-button"
          onClick={onClose}
          aria-label="关闭上传照片"
        >
          ×
        </button>
        <p className="eyebrow">Cloud Album</p>
        <h3>贴一张新的回忆</h3>
        <label>
          照片
          <input
            type="file"
            accept="image/*"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            required
          />
        </label>
        <label>
          标题
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="例如 周末一起看海"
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
            placeholder="写一句这张照片背后的故事"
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
          {submitting ? "正在压缩并上传..." : "📷 上传我们的照片"}
        </button>
      </form>
    </div>
  );
}
