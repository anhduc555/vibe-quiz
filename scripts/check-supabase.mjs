#!/usr/bin/env node
// ============================================================
//  check-supabase.mjs  —  Kiểm tra kết nối & setup Supabase
//  Chạy: npm run check
//
//  Đọc .env.local, kiểm tra URL/key và 3 bảng bắt buộc,
//  rồi in ra việc còn phải làm.
// ============================================================

import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const C = {
  reset: '\x1b[0m', bold: '\x1b[1m', dim: '\x1b[2m',
  red: '\x1b[31m', green: '\x1b[32m', yellow: '\x1b[33m', cyan: '\x1b[36m',
};
const ok    = (m) => console.log(`${C.green}  ✓${C.reset} ${m}`);
const fail  = (m) => console.log(`${C.red}  ✕${C.reset} ${m}`);
const warn  = (m) => console.log(`${C.yellow}  !${C.reset} ${m}`);
const head  = (m) => console.log(`\n${C.bold}${C.cyan}${m}${C.reset}`);
const hint  = (m) => console.log(`${C.dim}    → ${m}${C.reset}`);

// ── 1. Đọc .env.local ──────────────────────────────────────
head('1. Biến môi trường (.env.local)');

const envPath = resolve(process.cwd(), '.env.local');
if (!existsSync(envPath)) {
  fail('Không tìm thấy .env.local');
  hint('Copy-Item .env.example .env.local  rồi điền giá trị thật');
  process.exit(1);
}

const env = {};
for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
  const t = line.trim();
  if (!t || t.startsWith('#')) continue;
  const i = t.indexOf('=');
  if (i === -1) continue;
  env[t.slice(0, i).trim()] = t.slice(i + 1).trim().replace(/^["']|["']$/g, '');
}

const url = (env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const key = env.VITE_SUPABASE_ANON_KEY || '';

let bad = false;

if (!url) { fail('Thiếu VITE_SUPABASE_URL'); bad = true; }
else if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in|net)$/i.test(url)) {
  fail(`VITE_SUPABASE_URL sai định dạng: ${url}`);
  hint('Phải là https://<project-ref>.supabase.co');
  bad = true;
} else ok(`URL: ${url}`);

if (!key) { fail('Thiếu VITE_SUPABASE_ANON_KEY'); bad = true; }
else if (/^sb_secret_/.test(key)) {
  fail('Đang dùng SECRET key ở frontend — rất nguy hiểm');
  hint('Thay bằng key "anon public" / "publishable"');
  bad = true;
} else if (!/^sb_publishable_/.test(key) && !(key.startsWith('ey') && key.split('.').length === 3)) {
  fail('VITE_SUPABASE_ANON_KEY sai định dạng');
  hint('Phải bắt đầu bằng "sb_publishable_" hoặc là JWT "ey…"');
  bad = true;
} else ok(`Key: ${key.slice(0, 22)}… (${key.length} ký tự)`);

if (bad) {
  console.log(`\n${C.red}Sửa .env.local rồi chạy lại: npm run check${C.reset}\n`);
  process.exit(1);
}

// ── 2. Kiểm tra các bảng ───────────────────────────────────
head('2. Bảng dữ liệu');

const TABLES = ['questions', 'profiles', 'exam_sessions'];
const missing = [];
let keyInvalid = false;

for (const table of TABLES) {
  let res, body;
  try {
    res = await fetch(`${url}/rest/v1/${table}?select=*&limit=1`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    body = await res.json().catch(() => null);
  } catch (err) {
    fail(`${table}: không kết nối được (${err.message})`);
    missing.push(table);
    continue;
  }

  if (res.status === 200) {
    ok(`${table}: OK (${Array.isArray(body) ? body.length : 0} dòng mẫu đọc được)`);
  } else if (res.status === 401) {
    fail(`${table}: 401 ${body?.message || 'Unauthorized'}`);
    keyInvalid = true;
  } else if (res.status === 404) {
    fail(`${table}: chưa tồn tại (404 ${body?.code || ''})`);
    missing.push(table);
  } else {
    fail(`${table}: HTTP ${res.status} ${body?.message || ''}`);
    missing.push(table);
  }
}

// ── 3. Kiểm tra endpoint Auth ──────────────────────────────
head('3. Authentication');
try {
  const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
  if (res.ok) {
    const s = await res.json();
    ok(`Email provider: ${s.external?.email ? 'đã bật' : 'CHƯA bật'}`);
    if (!s.external?.email) hint('Authentication → Providers → Email → Enable');
    if (s.disable_signup) {
      warn('Đăng ký mới đang bị TẮT');
      hint('Authentication → Sign In / Providers → bật "Allow new users to sign up"');
    } else {
      ok('Cho phép đăng ký tài khoản mới');
    }
    if (s.mailer_autoconfirm === false) {
      warn('Đang bắt xác nhận email — khi dev nên tắt để đăng nhập ngay');
      hint('Authentication → Providers → Email → tắt "Confirm email"');
    } else {
      ok('Không bắt xác nhận email (đăng ký xong vào được ngay)');
    }
  } else {
    warn(`Không đọc được cấu hình auth (HTTP ${res.status})`);
  }
} catch (err) {
  warn(`Không đọc được cấu hình auth: ${err.message}`);
}

// ── 4. Tổng kết ────────────────────────────────────────────
head('Tổng kết');

if (keyInvalid) {
  fail('API key bị Supabase từ chối');
  hint('Project Settings → API Keys → copy lại key "anon public" → dán vào .env.local → restart dev server');
  console.log('');
  process.exit(1);
}

if (missing.length > 0) {
  fail(`Còn thiếu bảng: ${missing.join(', ')}`);
  hint('Supabase Dashboard → SQL Editor → New query → dán toàn bộ sql/schema.sql → Run');
  hint('Sau đó chạy sql/verify.sql để kiểm tra chi tiết, rồi: npm run check');
  console.log('');
  process.exit(1);
}

ok('Supabase đã sẵn sàng.');
hint('Bước cuối: vào /login → tab Sign Up → tài khoản đầu tiên tự động là admin');
console.log('');