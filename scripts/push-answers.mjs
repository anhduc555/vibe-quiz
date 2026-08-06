#!/usr/bin/env node
// ============================================================
//  push-answers.mjs  —  Nạp đáp án + lời giải lên Supabase
//  Chạy: npm run answers
//
//  Đọc sql/answers-exams.sql (do scripts/build_answers.py sinh),
//  tách ra 120 bộ (exam_code, question_no, answer, explanation)
//  rồi PATCH lên bảng questions qua REST API.
//
//  Cần quyền GHI: RLS chỉ cho admin update questions, nên script
//  ưu tiên SUPABASE_SERVICE_ROLE_KEY. Nếu không có, sẽ đăng nhập
//  bằng ADMIN_EMAIL / ADMIN_PASSWORD để lấy access token.
// ============================================================

import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const C = {
  reset: '\x1b[0m', bold: '\x1b[1m', dim: '\x1b[2m',
  red: '\x1b[31m', green: '\x1b[32m', yellow: '\x1b[33m', cyan: '\x1b[36m',
};
const ok   = (m) => console.log(`${C.green}  ✓${C.reset} ${m}`);
const fail = (m) => console.log(`${C.red}  ✕${C.reset} ${m}`);
const warn = (m) => console.log(`${C.yellow}  !${C.reset} ${m}`);
const head = (m) => console.log(`\n${C.bold}${C.cyan}${m}${C.reset}`);
const hint = (m) => console.log(`${C.dim}    → ${m}${C.reset}`);

// ── 1. Đọc biến môi trường ─────────────────────────────────
head('1. Cấu hình');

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

const env = { ...loadEnv('.env.local'), ...loadEnv('.env'), ...process.env };

const url = (env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const anonKey = env.VITE_SUPABASE_ANON_KEY || '';
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY || '';
const adminEmail = env.ADMIN_EMAIL || '';
const adminPassword = env.ADMIN_PASSWORD || '';

if (!url || !anonKey) {
  fail('Thiếu VITE_SUPABASE_URL hoặc VITE_SUPABASE_ANON_KEY trong .env.local');
  process.exit(1);
}
ok(`Project: ${url}`);

// ── 2. Lấy token có quyền ghi ──────────────────────────────
head('2. Quyền ghi');

let authKey = anonKey;
let bearer = anonKey;

if (serviceKey) {
  authKey = serviceKey;
  bearer = serviceKey;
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
  warn('Không có SUPABASE_SERVICE_ROLE_KEY, cũng không có ADMIN_EMAIL/ADMIN_PASSWORD');
  hint('RLS chỉ cho admin UPDATE questions → script sẽ thất bại 401/403.');
  hint('Cách 1: thêm vào .env.local  SUPABASE_SERVICE_ROLE_KEY=sb_secret_…');
  hint('        (lấy ở Project Settings → API Keys → service_role — TUYỆT ĐỐI không commit)');
  hint('Cách 2: thêm ADMIN_EMAIL=… và ADMIN_PASSWORD=… (tài khoản admin của bạn)');
  hint('Cách 3: bỏ qua script này, dán sql/answers-exams.sql vào Supabase SQL Editor');
  process.exit(1);
}

// ── 3. Parse file SQL ──────────────────────────────────────
head('3. Đọc đáp án từ sql/answers-exams.sql');

const sqlPath = resolve(process.cwd(), 'sql/answers-exams.sql');
if (!existsSync(sqlPath)) {
  fail('Không tìm thấy sql/answers-exams.sql');
  hint('Chạy: python scripts/build_answers.py');
  process.exit(1);
}

const sql = readFileSync(sqlPath, 'utf8');

// ('exam-v1', 12, 'B', 'lời giải…')  — lời giải có thể chứa '' (nháy escape)
const ROW_RE = /\('(exam-v[12])',\s*(\d+),\s*'([A-D])',\s*'((?:[^']|'')*)'\)/g;

const rows = [];
for (const m of sql.matchAll(ROW_RE)) {
  rows.push({
    exam_code: m[1],
    question_no: Number(m[2]),
    answer: m[3],
    explanation: m[4].replace(/''/g, "'"),
  });
}

ok(`Đọc được ${rows.length} câu`);
if (rows.length !== 120) {
  fail('Phải đúng 120 câu — file SQL có vấn đề');
  process.exit(1);
}

const dist = rows.reduce((a, r) => ({ ...a, [r.answer]: (a[r.answer] || 0) + 1 }), {});
hint(`Phân bố đáp án: ${Object.entries(dist).sort().map(([k, v]) => `${k}=${v}`).join(' ')}`);

// ── 4. PATCH từng câu ──────────────────────────────────────
head('4. Cập nhật lên Supabase');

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
      body: JSON.stringify({ answer: r.answer, explanation: r.explanation }),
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

  if (updated % 20 === 0) {
    process.stdout.write(`${C.dim}    …đã cập nhật ${updated}/${rows.length}\r${C.reset}`);
  }
}
process.stdout.write('\n');

if (updated) ok(`Đã cập nhật ${updated} câu`);
if (notFound.length) {
  warn(`${notFound.length} câu không tìm thấy trong DB: ${notFound.slice(0, 6).join(', ')}${notFound.length > 6 ? '…' : ''}`);
  hint('Chưa nạp câu hỏi? Chạy sql/seed-exams.sql trước.');
}
if (errors.length) {
  fail(`${errors.length} lỗi:`);
  errors.slice(0, 6).forEach(e => hint(e));
  if (String(errors[0]).match(/401|403|permission|policy/i)) {
    hint('Lỗi quyền: tài khoản chưa phải admin, hoặc dùng anon key.');
    hint("Sửa: update public.profiles set role='admin' where email='ban@example.com';");
  }
}

// ── 5. Kiểm tra lại từ DB ──────────────────────────────────
head('5. Kiểm tra lại trên DB');

for (const code of ['exam-v1', 'exam-v2']) {
  const res = await fetch(
    `${url}/rest/v1/questions?exam_code=eq.${code}&select=question_no,answer,explanation`,
    { headers: { apikey: authKey, Authorization: `Bearer ${bearer}` } }
  );
  const list = await res.json().catch(() => []);
  if (!Array.isArray(list)) { warn(`${code}: không đọc được`); continue; }

  const total = list.length;
  const withAns = list.filter(x => x.answer).length;
  const withExp = list.filter(x => x.explanation).length;
  const line = `${code}: ${total} câu · ${withAns} có đáp án · ${withExp} có lời giải`;
  if (withAns === 60 && withExp === 60) ok(line);
  else warn(line);
}

head('Xong');
if (errors.length === 0 && notFound.length === 0) {
  ok('Đáp án và lời giải đã sẵn sàng trên web.');
  hint('Mở /exam → chọn bộ đề → làm bài → trang kết quả sẽ hiện lời giải từng câu.');
  hint('Hoặc mở /review để tra đáp án mà không cần làm bài.');
} else {
  warn('Có vấn đề ở trên — xem lại rồi chạy lại: npm run answers');
  process.exit(1);
}
console.log('');