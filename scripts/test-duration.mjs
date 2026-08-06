#!/usr/bin/env node
// ============================================================
//  test-duration.mjs — Kiểm tra định dạng thời gian
//
//  Chạy: node scripts/test-duration.mjs
//
//  Sau khi thêm mốc 90/120/150 phút, formatDuration phải tự
//  chuyển sang h:mm:ss (nếu không, 150 phút hiện "150:00").
//  File này copy đúng logic trong src/lib/constants.js để test
//  mà không cần bundler.
// ============================================================

function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(r).padStart(2, '0');
  if (h > 0) return `${h}:${mm}:${ss}`;
  return `${mm}:${ss}`;
}

function formatDurationLong(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m === 0) return `${r}s`;
  return `${m}m ${r}s`;
}

const CASES = [
  // [giây, formatDuration, formatDurationLong]
  [0,      '00:00', '0s'],
  [45,     '00:45', '45s'],
  [60,     '01:00', '1m 0s'],
  [599,    '09:59', '9m 59s'],
  [1800,   '30:00', '30m 0s'],
  [3599,   '59:59', '59m 59s'],
  [3600,   '1:00:00', '1h 0m'],      // 60 phút
  [5400,   '1:30:00', '1h 30m'],     // 90 phút
  [7200,   '2:00:00', '2h 0m'],      // 120 phút
  [9000,   '2:30:00', '2h 30m'],     // 150 phút
  [8999,   '2:29:59', '2h 29m'],
  [-5,     '00:00', '0s'],           // giá trị âm không được vỡ
];

let ok = true;
console.log('Giây      formatDuration   formatDurationLong');
for (const [secs, wantShort, wantLong] of CASES) {
  const gotShort = formatDuration(secs);
  const gotLong = formatDurationLong(secs);
  const pass = gotShort === wantShort && gotLong === wantLong;
  if (!pass) ok = false;
  const mark = pass ? ' ' : '✕';
  console.log(
    `${mark} ${String(secs).padStart(6)}   ${gotShort.padEnd(14)} ${gotLong}` +
    (pass ? '' : `   ← mong đợi "${wantShort}" / "${wantLong}"`)
  );
}

// Các mốc trong TIME_LIMIT_OPTIONS phải khớp ngưỡng cảnh báo
console.log('\nNgưỡng nhắc "sắp hết giờ" (>=30 phút → 5 phút, còn lại → 1 phút):');
for (const mins of [5, 10, 15, 30, 60, 90, 120, 150]) {
  const limit = mins * 60;
  const warnAt = limit >= 30 * 60 ? 5 * 60 : 60;
  console.log(`  ${String(mins).padStart(3)} phút → nhắc khi còn ${warnAt / 60} phút`);
  if (warnAt >= limit) {
    console.log('    ✕ ngưỡng nhắc >= tổng thời gian, sẽ nhắc ngay lúc bắt đầu');
    ok = false;
  }
}

console.log('\nKẾT QUẢ:', ok ? 'HỢP LỆ' : 'CÓ LỖI');
process.exit(ok ? 0 : 1);