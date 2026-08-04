#!/usr/bin/env node
// ============================================================
//  push-github.mjs  —  Đẩy code lên GitHub để tự deploy Pages
//
//  Chạy:
//    npm run push -- https://github.com/<user>/<repo>.git
//    npm run push                 (nếu remote 'origin' đã có)
//
//  Script tự: kiểm tra repo → commit thay đổi → set remote → push,
//  rồi in ra URL web và các bước bật GitHub Pages.
// ============================================================

import { spawnSync } from 'node:child_process';

const C = {
  reset: '\x1b[0m', bold: '\x1b[1m', dim: '\x1b[2m',
  red: '\x1b[31m', green: '\x1b[32m', yellow: '\x1b[33m', cyan: '\x1b[36m',
};
const head = (m) => console.log(`\n${C.bold}${C.cyan}${m}${C.reset}`);
const ok   = (m) => console.log(`${C.green}  ✓${C.reset} ${m}`);
const fail = (m) => console.log(`${C.red}  ✕${C.reset} ${m}`);
const warn = (m) => console.log(`${C.yellow}  !${C.reset} ${m}`);
const hint = (m) => console.log(`${C.dim}    → ${m}${C.reset}`);

const git = (args, opts = {}) =>
  spawnSync('git', args, { encoding: 'utf8', shell: false, ...opts });
const gitLoud = (args) =>
  spawnSync('git', args, { stdio: 'inherit', shell: false });

// ── 1. Repo hợp lệ? ─────────────────────────────────────────
head('1. Kiểm tra repo');

const top = git(['rev-parse', '--show-toplevel']);
if (top.status !== 0) {
  fail('Thư mục này chưa là git repo.');
  hint('Chạy: git init -b main');
  process.exit(1);
}
ok(`Repo: ${top.stdout.trim()}`);

// ── 2. Commit thay đổi còn sót ──────────────────────────────
head('2. Commit thay đổi');

const dirty = git(['status', '--porcelain']).stdout.trim();
if (dirty) {
  gitLoud(['add', '-A']);
  const res = spawnSync('git', [
    '-c', 'user.email=deploy@local', '-c', 'user.name=QuizForge',
    'commit', '-q', '-m', 'chore: cap nhat truoc khi deploy',
  ], { stdio: 'inherit', shell: false });
  if (res.status !== 0) {
    fail('Commit thất bại.');
    process.exit(1);
  }
  ok('Đã commit thay đổi mới');
} else {
  ok('Không có thay đổi nào chưa commit');
}

const commits = git(['rev-list', '--count', 'HEAD']).stdout.trim();
ok(`Tổng số commit: ${commits}`);

// ── 3. Remote ───────────────────────────────────────────────
head('3. Remote GitHub');

const argUrl = process.argv.slice(2).find((a) => a.includes('github.com'));
let remote = git(['remote', 'get-url', 'origin']).stdout.trim();

if (argUrl) {
  if (remote) {
    git(['remote', 'set-url', 'origin', argUrl]);
    ok(`Đã đổi origin → ${argUrl}`);
  } else {
    git(['remote', 'add', 'origin', argUrl]);
    ok(`Đã thêm origin → ${argUrl}`);
  }
  remote = argUrl;
} else if (!remote) {
  fail('Chưa có remote và bạn cũng chưa truyền URL repo.');
  console.log(`
${C.bold}Làm thế này:${C.reset}

  1. Tạo repo trống trên GitHub: ${C.bold}https://github.com/new${C.reset}
     • Repository name: ${C.bold}quizforge${C.reset} (hoặc tên bạn muốn)
     • Chọn ${C.bold}Public${C.reset} (Pages miễn phí cần repo public)
     • ${C.bold}KHÔNG${C.reset} tick "Add a README file"
     • Bấm ${C.bold}Create repository${C.reset}

  2. Copy URL rồi chạy:
     ${C.bold}npm run push -- https://github.com/<user>/quizforge.git${C.reset}
`);
  process.exit(1);
} else {
  ok(`Dùng origin hiện có: ${remote}`);
}

// ── 4. Push ─────────────────────────────────────────────────
head('4. Push lên GitHub');
console.log(`${C.dim}    (nếu được hỏi mật khẩu, dán Personal Access Token — không phải mật khẩu GitHub)${C.reset}\n`);

const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']).stdout.trim() || 'main';
const push = gitLoud(['push', '-u', 'origin', `${branch}:main`]);

if (push.status !== 0) {
  fail('Push thất bại.');
  console.log(`
${C.bold}Nguyên nhân thường gặp:${C.reset}

  • ${C.bold}Sai xác thực${C.reset} — GitHub không nhận mật khẩu nữa, cần Personal Access Token:
      1. https://github.com/settings/tokens  → Generate new token (classic)
      2. Tick scope ${C.bold}repo${C.reset} → Generate → copy token
      3. Chạy lại ${C.bold}npm run push${C.reset}, khi hỏi Password thì dán token

  • ${C.bold}Repo chưa tồn tại${C.reset} — tạo tại https://github.com/new (Public, không README)

  • ${C.bold}Repo đã có commit khác${C.reset} — ép ghi đè:
      ${C.bold}git push -u origin ${branch}:main --force${C.reset}
`);
  process.exit(1);
}

// ── 5. Kết quả ──────────────────────────────────────────────
const m = remote.match(/github\.com[:/]([^/]+)\/(.+?)(?:\.git)?$/);
const user = m?.[1];
const repo = m?.[2];
const isUserSite = repo?.toLowerCase() === `${user?.toLowerCase()}.github.io`;
const siteUrl = user && repo
  ? (isUserSite ? `https://${repo}` : `https://${user}.github.io/${repo}`)
  : null;

head('Hoàn tất push');
ok('Code đã lên GitHub');

console.log(`
${C.bold}${C.yellow}CÒN 2 BƯỚC CUỐI (mỗi bước ~20 giây):${C.reset}

${C.cyan}① Bật GitHub Pages${C.reset}
   Mở: ${C.bold}https://github.com/${user}/${repo}/settings/pages${C.reset}
   • Source → chọn ${C.bold}GitHub Actions${C.reset}
   • Không cần bấm Save, chọn là xong.

${C.cyan}② Xem tiến trình build${C.reset}
   Mở: ${C.bold}https://github.com/${user}/${repo}/actions${C.reset}
   • Workflow "Deploy to GitHub Pages" chạy ~1–2 phút.
   • Xong (dấu ✓ xanh) → web đã công khai tại:

     ${C.bold}${C.green}${siteUrl || '(xem URL trong tab Actions)'}${C.reset}

${C.cyan}③ Rồi vào Supabase 1 lần${C.reset}
   ${C.bold}Authentication → URL Configuration${C.reset}
   • Site URL:      ${siteUrl || '<url web>'}
   • Redirect URLs: ${siteUrl || '<url web>'}/**
   (Thiếu bước này thì đăng nhập/đăng ký trên web sẽ bị chặn.)

${C.dim}Lần sau chỉ cần: npm run push${C.reset}
`);