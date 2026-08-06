// ============================================================
//  constants.js  —  Shared constants & pure helpers
// ============================================================

export const DIFFICULTIES = ['easy', 'medium', 'hard'];

export const DIFFICULTY_META = {
  easy:   { label: 'Easy',   icon: '🟢', color: '#34d399' },
  medium: { label: 'Medium', icon: '🟡', color: '#fbbf24' },
  hard:   { label: 'Hard',   icon: '🔴', color: '#f87171' },
};

export const LETTERS = ['A', 'B', 'C', 'D'];

/** Số câu hỏi cho phép chọn khi setup đề thi */
export const QUESTION_COUNT_OPTIONS = [5, 10, 20, 30, 50];

/** Giới hạn thời gian (phút). 0 = không giới hạn */
export const TIME_LIMIT_OPTIONS = [
  { value: 0,   label: 'Không giới hạn' },
  { value: 5,   label: '5 phút' },
  { value: 10,  label: '10 phút' },
  { value: 15,  label: '15 phút' },
  { value: 30,  label: '30 phút' },
  { value: 60,  label: '60 phút (1 giờ)' },
  { value: 90,  label: '90 phút (1,5 giờ)' },
  { value: 120, label: '120 phút (2 giờ)' },
  { value: 150, label: '150 phút (2,5 giờ)' },
];

/**
 * Đồng hồ đếm: mm:ss, tự chuyển sang h:mm:ss khi vượt 1 giờ.
 * Cần cho các mốc 90/120/150 phút — nếu không thì 150 phút sẽ
 * hiện thành "150:00" rất khó đọc.
 */
export function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(r).padStart(2, '0');
  if (h > 0) return `${h}:${mm}:${ss}`;
  return `${mm}:${ss}`;
}

/** "2m 35s" / "1h 45m" — dùng cho danh sách history */
export function formatDurationLong(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m === 0) return `${r}s`;
  return `${m}m ${r}s`;
}

/** Ngày giờ ngắn gọn theo locale máy */
export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

/** Fisher–Yates shuffle (không mutate mảng gốc) */
export function shuffle(arr) {
  const out = [...(arr || [])];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Chuẩn hoá `options` từ DB về mảng 4 string.
 * Hỗ trợ cả jsonb array và trường hợp bị lưu thành string JSON.
 */
export function normalizeOptions(options) {
  if (Array.isArray(options)) return options;
  if (typeof options === 'string') {
    try {
      const parsed = JSON.parse(options);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

/** Bỏ prefix "A. " khỏi nội dung đáp án để render badge riêng */
export function stripOptionPrefix(text, letter) {
  if (typeof text !== 'string') return '';
  return text.replace(new RegExp(`^${letter}[.)]\\s*`, 'i'), '').trim();
}

/** Xếp hạng theo điểm phần trăm */
export function gradeFromScore(score) {
  if (score >= 90) return { grade: 'A', label: 'Excellent',   color: '#34d399' };
  if (score >= 80) return { grade: 'B', label: 'Very Good',   color: '#60a5fa' };
  if (score >= 70) return { grade: 'C', label: 'Good',        color: '#a78bfa' };
  if (score >= 50) return { grade: 'D', label: 'Pass',        color: '#fbbf24' };
  return { grade: 'F', label: 'Needs Work', color: '#f87171' };
}