// ============================================================
//  ErrorPanel.jsx  —  Hiển thị lỗi kèm hướng dẫn khắc phục
//  Dùng cho lỗi cấu hình Supabase và lỗi truy vấn dữ liệu.
// ============================================================

import { describeSupabaseError } from '../lib/errors';
import { supabaseConfigError } from '../lib/supabaseClient';
import './ErrorPanel.css';

const ICONS = {
  INVALID_KEY:    '🔑',
  KEY_TOO_SHORT:  '🔑',
  BAD_KEY_FORMAT: '🔑',
  SECRET_KEY:     '🚨',
  MISSING_ENV:    '⚙️',
  MISSING_URL:    '⚙️',
  MISSING_KEY:    '⚙️',
  BAD_URL:        '🔗',
  NO_TABLE:       '🗄️',
  RLS_DENIED:     '🔒',
  NETWORK:        '📡',
  BAD_JWT:        '🎫',
};

/**
 * Panel lỗi cấu hình Supabase (thiếu / sai env).
 * Tự ẩn nếu cấu hình hợp lệ.
 */
export function ConfigErrorPanel() {
  if (!supabaseConfigError) return null;

  const { code, reason } = supabaseConfigError;

  return (
    <section className="error-panel glass anim-fadeup" role="alert">
      <div className="ep-icon">{ICONS[code] || '⚙️'}</div>
      <div className="ep-body">
        <h2 className="ep-title font-display">Chưa kết nối được Supabase</h2>
        <p className="ep-reason">{reason}</p>

        <div className="ep-steps">
          <div className="ep-steps-label">Cách sửa</div>
          <ol>
            <li>
              Mở <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer" className="ep-link">Supabase Dashboard</a>
              {' '}→ chọn project → <strong>Project Settings → API Keys</strong>.
            </li>
            <li>Copy <strong>Project URL</strong> và key <strong>anon public</strong> (hoặc <strong>publishable</strong>) — copy <em>toàn bộ</em>, đừng để bị cắt.</li>
            <li>
              Dán vào file <code>.env.local</code> ở gốc project:
              <pre className="ep-code">{`VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<dán key đầy đủ tại đây>`}</pre>
            </li>
            <li>Lưu file, rồi <strong>restart dev server</strong> (<code>Ctrl+C</code> → <code>npm run dev</code>).</li>
            <li>Cuối cùng chạy <code>sql/schema.sql</code> trong <strong>SQL Editor</strong> để tạo bảng.</li>
          </ol>
        </div>

        <div className="ep-code-tag font-mono">Mã lỗi: {code}</div>
      </div>
    </section>
  );
}

/**
 * Panel lỗi truy vấn dữ liệu (đã có env nhưng request thất bại).
 * @param {{ error: unknown, onRetry?: () => void }} props
 */
export default function ErrorPanel({ error, onRetry }) {
  if (!error) return null;

  const d = describeSupabaseError(error);

  return (
    <section className="error-panel glass anim-fadeup" role="alert">
      <div className="ep-icon">{ICONS[d.code] || '⚠️'}</div>
      <div className="ep-body">
        <h2 className="ep-title font-display">{d.title}</h2>
        <p className="ep-reason">{d.message}</p>

        {d.action && (
          <div className="ep-steps">
            <div className="ep-steps-label">Cách sửa</div>
            <p className="ep-action">{d.action}</p>
          </div>
        )}

        <div className="ep-footer">
          <span className="ep-code-tag font-mono">Mã lỗi: {d.code}</span>
          {onRetry && (
            <button className="btn btn-ghost btn-sm" onClick={onRetry}>Thử lại</button>
          )}
        </div>
      </div>
    </section>
  );
}