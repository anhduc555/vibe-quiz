#!/usr/bin/env node
// ============================================================
//  deploy-ghpages.mjs  —  Publish trực tiếp lên nhánh gh-pages
//
//  Chạy:  npm run deploy:pages
//
//  Vì sao dùng cách này: đẩy thẳng nhánh `gh-pages` thường khiến
//  GitHub TỰ bật Pages (không phải vào Settings chọn Source).
//
//  Cách hoạt động: build → tạo commit chỉ chứa nội dung dist/
//  trên nhánh gh-pages (dùng worktree tạm, không ảnh hưởng main).
// ============================================================

import { spawnSync } from 'node:child_process';
import { existsSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { resolve } from 'node:path';

const C = {
  reset: '\x1b[0m', bold: '\x1b[1m', dim: '\x1b[2m',
  red: '\x1b[31m', green: '\x1b[32m', yellow: '\x1b[33m', cyan: '\x1b[36m',
};
const head = (m) => console.log(`\n${C.bold}${C.cyan}${m}${C.reset}`);
const ok   = (m) => console.log(`${C.green}  ✓${C.reset} ${m}`);
const fail = (m) => console.log(`${C.red}  ✕${C.reset} ${m}`);
const hint = (m) => console.log(`${C.dim}    → ${m}${C.reset}`);

const git  = (a, o = {}) => spawnSync('git', a, { encoding: 'utf8', shell: false, ...o });
const loud = (c, a, e) => spawnSync(c, a, { stdio: 'inherit', shell: true, env: { ...process.env, ...e } });

const ROOT = process.cwd();
const WORKTREE = resolve(ROOT, '.gh-pages-tmp');

// ── 1. Xác định repo đích ───────────────────────────────────
head('1. Repo đích');

const remote = git(['remote', 'get-url', 'origin']).stdout.trim();
if (!remote) {
  fail('Chưa có remote origin.');
  hint('npm run push -- https://github.com/<user>/<repo>.git');
  process.exit(1);
}
const m = remote.match(/github\.com[:/]([^/]+)\/(.+?)(?:\.git)?$/);
if (!m) {
  fail(`Remote không phải GitHub: ${remote}`);
  process.exit(1);
}
const [, user, repo] = m;
const isUserSite = repo.toLowerCase() === `${user.toLowerCase()}.github.io`;
const base = isUserSite ? '/' : `/${repo}/`;
const siteUrl = isUserSite ? `https://${repo}` : `https://${user}.github.io/${repo}`;

ok(`${user}/${repo}`);
ok(`base path: ${base}`);

// ── 2. Build ────────────────────────────────────────────────
head('2. Build');

if (loud('npm', ['run', 'build'], { VITE_BASE: base }).status !== 0) {
  fail('Build thất bại.');
  process.exit(1);
}

// SPA fallback + tắt Jekyll (Jekyll bỏ qua thư mục _*)
copyFileSync(resolve(ROOT, 'dist/index.html'), resolve(ROOT, 'dist/404.html'));
writeFileSync(resolve(ROOT, 'dist/.nojekyll'), '');
ok('dist/ sẵn sàng (kèm 404.html + .nojekyll)');

// ── 3. Đưa dist/ lên nhánh gh-pages ─────────────────────────
head('3. Publish nhánh gh-pages');

if (existsSync(WORKTREE)) {
  git(['worktree', 'remove', '--force', WORKTREE]);
  rmSync(WORKTREE, { recursive: true, force: true });
}

// Tạo nhánh gh-pages rỗng (orphan) nếu chưa có
const hasBranch = git(['rev-parse', '--verify', 'refs/heads/gh-pages']).status === 0;
if (hasBranch) {
  git(['worktree', 'add', WORKTREE, 'gh-pages']);
} else {
  git(['worktree', 'add', '--detach', WORKTREE]);
  spawnSync('git', ['checkout', '--orphan', 'gh-pages'], { cwd: WORKTREE, shell: false });
}

// Xoá nội dung cũ (giữ .git), copy dist/ vào
spawnSync('git', ['rm', '-rq', '--ignore-unmatch', '.'], { cwd: WORKTREE, shell: false });
const copy = spawnSync('powershell', [
  '-NoProfile', '-Command',
  `Copy-Item -Path '${resolve(ROOT, 'dist')}\\*' -Destination '${WORKTREE}' -Recurse -Force`,
], { stdio: 'inherit', shell: false });
if (copy.status !== 0) {
  // Fallback cho macOS / Linux
  spawnSync('sh', ['-c', `cp -R "${resolve(ROOT, 'dist')}/." "${WORKTREE}/"`], { stdio: 'inherit' });
}

spawnSync('git', ['add', '-A'], { cwd: WORKTREE, stdio: 'inherit', shell: false });
const commit = spawnSync('git', [
  '-c', 'user.email=deploy@local', '-c', 'user.name=QuizForge',
  'commit', '-q', '-m', `deploy: ${new Date().toISOString()}`,
], { cwd: WORKTREE, encoding: 'utf8', shell: false });

if (commit.status !== 0 && !/nothing to commit/i.test(commit.stdout + commit.stderr)) {
  fail('Commit gh-pages thất bại.');
  console.log(commit.stdout, commit.stderr);
  process.exit(1);
}
ok('Đã commit nội dung web');

head('4. Push lên GitHub');
const push = spawnSync('git', ['push', '-f', 'origin', 'gh-pages'],
  { cwd: WORKTREE, stdio: 'inherit', shell: false });

// Dọn worktree tạm
git(['worktree', 'remove', '--force', WORKTREE]);
rmSync(WORKTREE, { recursive: true, force: true });

if (push.status !== 0) {
  fail('Push thất bại — xem log phía trên.');
  process.exit(1);
}

// ── 5. Kết quả ──────────────────────────────────────────────
head('Hoàn tất');
ok('Đã publish nhánh gh-pages');

console.log(`
${C.bold}${C.green}Web sẽ lên tại:  ${siteUrl}/${C.reset}
${C.dim}(GitHub cần ~1–2 phút để phát hành lần đầu)${C.reset}

${C.yellow}Nếu sau 3 phút vẫn 404:${C.reset} vào
  ${C.bold}https://github.com/${user}/${repo}/settings/pages${C.reset}
kéo xuống mục ${C.bold}"Build and deployment"${C.reset} → ${C.bold}Branch${C.reset} → chọn
${C.bold}gh-pages${C.reset} + ${C.bold}/ (root)${C.reset} → ${C.bold}Save${C.reset}.

${C.cyan}Việc cuối trên Supabase (1 lần):${C.reset}
  Authentication → URL Configuration
  • Site URL:      ${siteUrl}/
  • Redirect URLs: ${siteUrl}/**
`);