#!/usr/bin/env node
// ============================================================
//  deploy.mjs  —  Đưa web lên internet (Vercel)
//
//  Chạy:  npm run deploy
//
//  Script tự: kiểm tra env → build → deploy production,
//  và nhúng sẵn biến môi trường Supabase vào bundle nên
//  không cần cấu hình gì thêm trên dashboard Vercel.
// ============================================================

import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const C = {
  reset: '\x1b[0m', bold: '\x1b[1m', dim: '\x1b[2m',
  red: '\x1b[31m', green: '\x1b[32m', yellow: '\x1b[33m', cyan: '\x1b[36m',
};
const head = (m) => console.log(`\n${C.bold}${C.cyan}${m}${C.reset}`);
const ok   = (m) => console.log(`${C.green}  ✓${C.reset} ${m}`);
const fail = (m) => console.log(`${C.red}  ✕${C.reset} ${m}`);
const warn = (m) => console.log(`${C.yellow}  !${C.reset} ${m}`);
const hint = (m) => console.log(`${C.dim}    → ${m}${C.reset}`);

const run = (cmd, args, opts = {}) =>
  spawnSync(cmd, args, { stdio: 'inherit', shell: true, ...opts });

// ── 1. Kiểm tra biến môi trường ─────────────────────────────
head('1. Kiểm tra cấu hình');

const envPath = resolve(process.cwd(), '.env.local');
if (!existsSync(envPath)) {
  fail('Thiếu .env.local — không build được bản chạy được.');
  hint('Copy .env.example thành .env.local rồi điền URL + anon key của Supabase.');
  process.exit(1);
}

const env = {};
for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
  const t = line.trim();
  if (!t || t.startsWith('#')) continue;
  const i = t.indexOf('=');
  if (i > 0) env[t.slice(0, i).trim()] = t.slice(i + 1).trim().replace(/^["']|["']$/g, '');
}

const url = env.VITE_SUPABASE_URL || '';
const key = env.VITE_SUPABASE_ANON_KEY || '';

if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in|net)$/i.test(url)) {
  fail(`VITE_SUPABASE_URL không hợp lệ: ${url || '(trống)'}`);
  process.exit(1);
}
if (/^sb_secret_/.test(key)) {
  fail('Đang dùng SECRET key — KHÔNG được deploy key này lên web.');
  hint('Thay bằng key "anon public" / "publishable" trong .env.local.');
  process.exit(1);
}
if (!key) {
  fail('Thiếu VITE_SUPABASE_ANON_KEY.');
  process.exit(1);
}
ok(`Supabase: ${url}`);
ok(`Key: ${key.slice(0, 22)}… (${key.length} ký tự)`);

// ── 2. Lint + build ─────────────────────────────────────────
head('2. Build production');

if (run('npm', ['run', 'lint']).status !== 0) {
  fail('Lint thất bại — sửa lỗi rồi chạy lại.');
  process.exit(1);
}
if (run('npm', ['run', 'build']).status !== 0) {
  fail('Build thất bại.');
  process.exit(1);
}
ok('dist/ đã sẵn sàng');

// ── 3. Deploy ───────────────────────────────────────────────
head('3. Deploy lên Vercel');

const token = process.env.VERCEL_TOKEN;
const whoami = spawnSync('npx', ['--yes', 'vercel', 'whoami', ...(token ? ['--token', token] : [])],
  { shell: true, encoding: 'utf8' });

if (whoami.status !== 0) {
  warn('Chưa đăng nhập Vercel.');
  console.log(`
${C.bold}Chọn 1 trong 2 cách:${C.reset}

${C.cyan}Cách A — đăng nhập tương tác (dễ nhất)${C.reset}
  1. Chạy:  ${C.bold}npx vercel login${C.reset}
  2. Chọn ${C.bold}Continue with GitHub${C.reset} (hoặc Email) → xác nhận trên trình duyệt
  3. Chạy lại:  ${C.bold}npm run deploy${C.reset}

${C.cyan}Cách B — dùng token (không cần trình duyệt mỗi lần)${C.reset}
  1. Vào  ${C.bold}https://vercel.com/account/tokens${C.reset}  → Create Token
  2. PowerShell:
       ${C.bold}$env:VERCEL_TOKEN = "<token vừa tạo>"${C.reset}
       ${C.bold}npm run deploy${C.reset}
`);
  process.exit(1);
}

ok(`Đăng nhập với: ${whoami.stdout.trim().split('\n').pop()}`);

const args = [
  '--yes', 'vercel',
  'deploy', '--prod', '--yes',
  '--env', `VITE_SUPABASE_URL=${url}`,
  '--env', `VITE_SUPABASE_ANON_KEY=${key}`,
  '--build-env', `VITE_SUPABASE_URL=${url}`,
  '--build-env', `VITE_SUPABASE_ANON_KEY=${key}`,
];
if (token) args.push('--token', token);

const res = spawnSync('npx', args, { shell: true, encoding: 'utf8' });
process.stdout.write(res.stdout || '');
process.stderr.write(res.stderr || '');

if (res.status !== 0) {
  fail('Deploy thất bại — xem log phía trên.');
  process.exit(1);
}

const domain = (res.stdout || '').match(/https:\/\/[^\s]+\.vercel\.app/g)?.pop();

head('Hoàn tất');
if (domain) {
  ok(`Web đã lên: ${C.bold}${domain}${C.reset}`);
  console.log(`
${C.yellow}Việc cuối (1 lần):${C.reset} vào Supabase → ${C.bold}Authentication → URL Configuration${C.reset}
  • Site URL:       ${domain}
  • Redirect URLs:  ${domain}/**
Không làm bước này thì đăng nhập/đăng ký trên domain mới có thể bị chặn.
`);
} else {
  ok('Deploy xong — xem URL trong log phía trên.');
}