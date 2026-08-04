// ============================================================
//  QuestionImages.jsx  —  Hiển thị ảnh Figure/Table của câu hỏi
//  Click để xem phóng to (lightbox), Escape để đóng.
// ============================================================

import { useState, useEffect } from 'react';
import { normalizeOptions } from '../lib/constants';
import './QuestionImages.css';

// Ảnh lưu trong DB dạng '/exams/...'; khi deploy dưới subpath cần thêm base.
const BASE = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
const withBase = (src) =>
  typeof src === 'string' && src.startsWith('/') ? `${BASE}${src}` : src;

export default function QuestionImages({ images, refs = [], compact = false }) {
  const list = normalizeOptions(images).map(withBase);
  const labels = normalizeOptions(refs);
  const [zoom, setZoom] = useState(null);

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e) => { if (e.key === 'Escape') setZoom(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [zoom]);

  if (list.length === 0) return null;

  /** 'figure-34-9' → 'Figure 34-9' */
  const pretty = (key) => {
    if (typeof key !== 'string') return '';
    const m = key.match(/^(figure|table)-(\d+)-(\d+)$/);
    if (!m) return key;
    return `${m[1] === 'figure' ? 'Figure' : 'Table'} ${m[2]}-${m[3]}`;
  };

  return (
    <>
      <div className={`q-images ${compact ? 'q-images-compact' : ''}`}>
        {list.map((src, i) => (
          <figure className="q-image" key={src}>
            <button
              type="button"
              className="q-image-btn"
              onClick={() => setZoom(src)}
              aria-label={`Xem phóng to ${pretty(labels[i]) || 'hình'}`}
            >
              <img src={src} alt={pretty(labels[i]) || `Hình minh hoạ ${i + 1}`} loading="lazy" />
              <span className="q-image-zoom" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M11 8v6M8 11h6"/>
                </svg>
              </span>
            </button>
            {labels[i] && <figcaption className="q-image-cap font-mono">{pretty(labels[i])}</figcaption>}
          </figure>
        ))}
      </div>

      {zoom && (
        <div
          className="q-lightbox anim-fadein"
          onClick={() => setZoom(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Ảnh phóng to"
        >
          <img src={zoom} alt="Ảnh phóng to" onClick={(e) => e.stopPropagation()} />
          <button className="q-lightbox-close" onClick={() => setZoom(null)} aria-label="Đóng">×</button>
          <span className="q-lightbox-hint">Bấm ra ngoài hoặc nhấn Esc để đóng</span>
        </div>
      )}
    </>
  );
}