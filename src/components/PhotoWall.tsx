import { useMemo, useState, type ReactNode } from "react";
import type { PhotoMemory } from "../types";
import { formatDate, getYear } from "../utils/date";

interface PhotoWallProps {
  photos: PhotoMemory[];
  onChange: (photos: PhotoMemory[]) => void;
  authSlot?: ReactNode;
  canUpload?: boolean;
  canDelete?: boolean;
  cloudEnabled?: boolean;
  cloudLoading?: boolean;
  cloudError?: string | null;
  onUploadClick?: () => void;
  onLoginRequired?: () => void;
  onEditPhoto?: (photo: PhotoMemory) => void;
  onDeletePhoto?: (photo: PhotoMemory) => void;
}

function PhotoImage({ photo }: { photo: PhotoMemory }) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !photo.image) {
    return (
      <div className="photo-placeholder" aria-label={`${photo.title} 占位图`}>
        <span>♡</span>
        <strong>
          {photo.isCloud
            ? "这张回忆暂时没有加载出来 ♡"
            : "这里等一张属于我们的照片 ♡"}
        </strong>
        <small>{photo.title}</small>
      </div>
    );
  }

  return (
    <img
      src={photo.image}
      alt={photo.title}
      onError={() => setHasError(true)}
    />
  );
}

export function PhotoWall({
  photos,
  authSlot,
  canUpload = false,
  canDelete = false,
  cloudEnabled = false,
  cloudLoading = false,
  cloudError = null,
  onUploadClick,
  onLoginRequired,
  onEditPhoto,
  onDeletePhoto,
}: PhotoWallProps) {
  const [activeTag, setActiveTag] = useState("全部");
  const [activeYear, setActiveYear] = useState("全部");
  const [activePhoto, setActivePhoto] = useState<PhotoMemory | null>(null);
  const [menuPhotoId, setMenuPhotoId] = useState<string | null>(null);

  const tags = useMemo(
    () => ["全部", ...Array.from(new Set(photos.flatMap((photo) => photo.tags)))],
    [photos],
  );
  const years = useMemo(
    () => ["全部", ...Array.from(new Set(photos.map((photo) => getYear(photo.date))))],
    [photos],
  );

  const filteredPhotos = photos.filter((photo) => {
    const tagMatched = activeTag === "全部" || photo.tags.includes(activeTag);
    const yearMatched = activeYear === "全部" || getYear(photo.date) === activeYear;
    return tagMatched && yearMatched;
  });

  const requestDelete = (photo: PhotoMemory) => {
    const shouldDelete = window.confirm("确定要删除这张回忆吗？");
    if (shouldDelete) {
      onDeletePhoto?.(photo);
    }

    return shouldDelete;
  };

  return (
    <section className="section-band section-soft" id="photos">
      <div className="section-heading">
        <p className="eyebrow">Photo Wall</p>
        <h2>把瞬间贴在这一页</h2>
        <p className="section-lead">
          每一张照片，都是我们认真生活的证据。
        </p>
      </div>

      <div className="photo-cloud-bar">
        {authSlot}
        <button
          type="button"
          className="primary-button"
          onClick={canUpload ? onUploadClick : onLoginRequired}
        >
          📷 上传我们的照片
        </button>
      </div>

      {cloudEnabled ? (
        <div className="cloud-status" aria-live="polite">
          {cloudLoading ? "正在同步云端照片..." : "云端照片墙已准备好"}
          {cloudError ? <span>{cloudError}</span> : null}
        </div>
      ) : (
        <div className="cloud-status">
          配置 Supabase 后，小冉和小芦就能实时同步照片。
        </div>
      )}

      <div className="filter-row" aria-label="照片筛选">
        <label>
          标签
          <select value={activeTag} onChange={(event) => setActiveTag(event.target.value)}>
            {tags.map((tag) => (
              <option value={tag} key={tag}>
                {tag}
              </option>
            ))}
          </select>
        </label>
        <label>
          年份
          <select
            value={activeYear}
            onChange={(event) => setActiveYear(event.target.value)}
          >
            {years.map((year) => (
              <option value={year} key={year}>
                {year}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="photo-grid">
        {filteredPhotos.map((photo, index) => (
          <article
            className={`photo-card ${index === 0 ? "is-featured" : ""}`}
            key={photo.id}
          >
            <button
              type="button"
              className="photo-card-click"
              onClick={() => setActivePhoto(photo)}
            >
              <span className="film-strip" aria-hidden="true" />
              <PhotoImage photo={photo} />
              <span className="photo-date-badge">{formatDate(photo.date)}</span>
              <span className="photo-caption">
                <strong>{photo.title}</strong>
                <small>{photo.memory}</small>
                {photo.uploaderEmail ? (
                  <em>由 {photo.uploaderEmail} 上传</em>
                ) : null}
              </span>
            </button>
            {(canDelete || onEditPhoto) && photo.isCloud ? (
              <div className="card-actions photo-actions">
                <button
                  type="button"
                  className="card-menu-trigger"
                  aria-label="照片操作"
                  aria-expanded={menuPhotoId === photo.id}
                  onClick={(event) => {
                    event.stopPropagation();
                    setMenuPhotoId((current) =>
                      current === photo.id ? null : photo.id,
                    );
                  }}
                >
                  ⋯
                </button>
                {menuPhotoId === photo.id ? (
                  <div className="card-action-menu">
                    {onEditPhoto ? (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuPhotoId(null);
                          onEditPhoto(photo);
                        }}
                      >
                        编辑
                      </button>
                    ) : null}
                    {canDelete ? (
                      <button
                        type="button"
                        className="danger-text"
                        onClick={() => {
                          setMenuPhotoId(null);
                          requestDelete(photo);
                        }}
                      >
                        删除
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </article>
        ))}
      </div>

      {filteredPhotos.length === 0 ? (
        <p className="empty-state">这一组筛选下还没有照片。</p>
      ) : null}

      {activePhoto ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setActivePhoto(null)}
        >
          <article
            className="photo-modal"
            role="dialog"
            aria-modal="true"
            aria-label={activePhoto.title}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="close-button"
              onClick={() => setActivePhoto(null)}
              aria-label="关闭大图"
            >
              ×
            </button>
            <PhotoImage photo={activePhoto} />
            <div className="modal-copy">
              <p className="card-date">{formatDate(activePhoto.date)}</p>
              <h3>{activePhoto.title}</h3>
              <p>{activePhoto.memory}</p>
              {activePhoto.uploaderEmail ? (
                <p className="uploader-line">上传者：{activePhoto.uploaderEmail}</p>
              ) : null}
              <div className="tag-row">
                {activePhoto.tags.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
              {canDelete && activePhoto.isCloud ? (
                <div className="button-row modal-action-row">
                  {onEditPhoto ? (
                    <button
                      type="button"
                      onClick={() => {
                        const target = activePhoto;
                        setActivePhoto(null);
                        onEditPhoto(target);
                      }}
                    >
                      编辑这张回忆
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="text-button danger-text"
                    onClick={() => {
                      if (requestDelete(activePhoto)) {
                        setActivePhoto(null);
                      }
                    }}
                  >
                    删除这张回忆
                  </button>
                </div>
              ) : null}
            </div>
          </article>
        </div>
      ) : null}
    </section>
  );
}
