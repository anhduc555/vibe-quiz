#!/usr/bin/env node
// ============================================================
//  push-images.mjs  —  Nạp ảnh đề bài lên Supabase
//  Chạy: npm run images:push
//
//  Đọc scripts/out/crops.json (do scripts/crop_questions.py sinh)
//  rồi PATCH image_urls + refs cho từng câu qua REST API.
//
//  Web đã hiển thị đúng ảnh nhờ src/data/exam-crops.js, nên script
//  này chỉ để DB khớp ảnh thật. Không có quyền ghi thì dán
//  sql/images-exams.sql vào Supabase → SQL Editor → Run.
// ============================================================

import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const C = {
  reset: '\x1b[0m', bold: '\x1b[1m', dim: '\x1b[2m',
  red: '\x1b[31m', green: '\x1b[32m', yellow: '\x1b[33m', cyan: '\x1b[36m',
};
const ok = (m) => console.log(`${C.green}  ✓${C.reset} ${m}`);
const fail = (m) => console.log(`${C.red}  ✕${C.reset} ${m}`);
const warn = (m) => console.log(`${C.yellow}  !${C.reset} ${m}`);
const head = (m) => console.log(`\n${C.bold}${C.cyan}${m}${C.reset}`);
const hint = (m) => console.log(`${C.dim}    → ${m}${C.reset}`);

function loadEnv(file) {
  const out = {};
  const p = resolve(process.cwd(), file);
  if (!existsSync(p)) return out;
  for (const line of readFileSync(p, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i === -1) continue;
    out[t.slice(0, i).trim()] = t.slice(i + 1).trim().replace(/^["']|["']$/g, '');
  }
  return out;
}

// ── 1. Đọc danh sách ảnh (làm trước: không cần mạng) ───────
head('1. Đọc scripts/out/crops.json');

const cropsPath = resolve(process.cwd(), 'scripts/out/crops.json');
if (!existsSync(cropsPath)) {
  fail('Không tìm thấy scripts/out/crops.json');
  hint('Chạy: npm run crops:build');
  process.exit(1);
}

const rows = JSON.parse(readFileSync(cropsPath, 'utf8'));
if (!Array.isArray(rows) || rows.length === 0) {
  fail('crops.json rỗng');
  process.exit(1);
}
ok(`${rows.length} câu có ảnh đề bài`);

const byExam = {};
for (const r of rows) byExam[r.exam_code] = (byExam[r.exam_code] || 0) + 1;
hint(Object.entries(byExam).sort().map(([k, v]) => `${k}: ${v} câu`).join(' · '));

const missing = rows.filter(r => !existsSync(resolve(process.cwd(), 'public' + r.image)));
if (missing.length) {
  fail(`${missing.length} ảnh không có trên đĩa, ví dụ: ${missing[0].image}`);
  hint('Chạy lại: npm run crops:build');
  process.exit(1);
}
ok('Tất cả file ảnh đều tồn tại trong public/exams');

// ── 2. Cấu hình + quyền ghi ────────────────────────────────
head('2. Kết nối Supabase');

const env = { ...loadEnv('.env.local'), ...loadEnv('.env'), ...process.env };
const url = (env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const anonKey = env.VITE_SUPABASE_ANON_KEY || '';
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY || '';
const adminEmail = env.ADMIN_EMAIL || '';
const adminPassword = env.ADMIN_PASSWORD || '';

function bailNoDb(reason) {
  warn(reason);
  hint('Web vẫn hiện đúng ảnh nhờ src/data/exam-crops.js — bước này chỉ đồng bộ DB.');
  hint('Cách thủ công: mở sql/images-exams.sql, dán vào Supabase → SQL Editor → Run.');
  process.exit(1);
}

if (!url || !anonKey) bailNoDb('Thiếu VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (.env.local).');
ok(`Project: ${url}`);

let authKey = anonKey;
let bearer = anonKey;

if (serviceKey) {
  authKey = bearer = serviceKey;
  ok('Dùng SERVICE ROLE key (bỏ qua RLS)');
} else if (adminEmail && adminPassword) {
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: adminEmail, password: adminPassword }),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.access_token) {
    fail(`Đăng nhập admin thất bại: ${body?.error_description || body?.msg || res.status}`);
    process.exit(1);
  }
  bearer = body.access_token;
  ok(`Đã đăng nhập: ${adminEmail}`);
} else {
  bailNoDb('Không có SUPABASE_SERVICE_ROLE_KEY, cũng không có ADMIN_EMAIL/ADMIN_PASSWORD.');
}

// ── 3. PATCH từng câu ──────────────────────────────────────
head('3. Cập nhật image_urls');

const headers = {
  apikey: authKey,
  Authorization: `Bearer ${bearer}`,
  'Content-Type': 'application/json',
  Prefer: 'return=representation',
};

let updated = 0;
const notFound = [];
const errors = [];

for (const r of rows) {
  const q = `exam_code=eq.${encodeURIComponent(r.exam_code)}&question_no=eq.${r.question_no}`;
  let res, body;
  try {
    res = await fetch(`${url}/rest/v1/questions?${q}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ image_urls: [r.image], refs: r.references }),
    });
    body = await res.json().catch(() => null);
  } catch (err) {
    errors.push(`${r.exam_code} Q${r.question_no}: ${err.message}`);
    continue;
  }
  if (!res.ok) {
    errors.push(`${r.exam_code} Q${r.question_no}: HTTP ${res.status} ${body?.message || ''}`);
    continue;
  }
  if (!Array.isArray(body) || body.length === 0) {
    notFound.push(`${r.exam_code} Q${r.question_no}`);
    continue;
  }
  updated += body.length;
}

if (updated) ok(`Đã cập nhật ${updated}/${rows.length} câu`);
if (notFound.length) {
  warn(`${notFound.length} câu không có trong DB: ${notFound.slice(0, 6).join(', ')}`);
  hint('Chưa nạp câu hỏi? Chạy sql/seed-exams.sql trước.');
}
if (errors.length) {
  fail(`${errors.length} lỗi:`);
  errors.slice(0, 6).forEach(hint);
  if (/401|403|permission|policy/i.test(String(errors[0]))) {
    hint('Lỗi quyền: tài khoản chưa phải admin, hoặc đang dùng anon key.');
  }
}

// ── 4. Đọc lại từ DB để xác nhận ───────────────────────────
head('4. Kiểm tra lại trên DB');

for (const code of Object.keys(byExam).sort()) {
  const res = await fetch(
    `${url}/rest/v1/questions?exam_code=eq.${code}&select=question_no,image_urls`,
    { headers: { apikey: authKey, Authorization: `Bearer ${bearer}` } }
  );
  const list = await res.json().catch(() => []);
  if (!Array.isArray(list)) { warn(`${code}: không đọc được`); continue; }
  const withNew = list.filter(x => JSON.stringify(x.image_urls || []).includes('-prompt.png')).length;
  const line = `${code}: ${list.length} câu · ${withNew} câu dùng ảnh đề bài mới`;
  if (withNew === byExam[code]) ok(line); else warn(line);
}

head('Xong');
if (!errors.length && !notFound.length) {
  ok('DB và web đã dùng cùng một bộ ảnh đề bài.');
} else {
  warn('Có vấn đề ở trên — xem lại rồi chạy lại: npm run images:push');
  process.exit(1);
}
console.log('');