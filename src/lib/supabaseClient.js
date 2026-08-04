// ============================================================
//  supabaseClient.js
//  ⚠️  Cần file .env.local ở gốc project:
//
//    VITE_SUPABASE_URL=https://xxxx.supabase.co
//    VITE_SUPABASE_ANON_KEY=your-anon-key-here
//
//  Lấy tại: supabase.com → Project Settings → API Keys
// ============================================================

import { createClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const rawKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

// Bỏ dấu nháy nếu người dùng vô tình bọc giá trị trong "..." hoặc '...'
const unquote = (s) => s.replace(/^["']|["']$/g, '');

const supabaseUrl = unquote(rawUrl).replace(/\/+$/, '');
const supabaseKey = unquote(rawKey);

/**
 * Kiểm tra sơ bộ cấu hình để UI báo lỗi cụ thể trước khi gọi API.
 * - legacy anon key: JWT 3 phần, dài ~200+ ký tự
 * - key mới:         sb_publishable_<random> (khoảng 40–60 ký tự)
 */
function validateConfig() {
  if (!supabaseUrl && !supabaseKey) {
    return { ok: false, code: 'MISSING_ENV', reason: 'Thiếu cả VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY.' };
  }
  if (!supabaseUrl) {
    return { ok: false, code: 'MISSING_URL', reason: 'Thiếu VITE_SUPABASE_URL.' };
  }
  if (!supabaseKey) {
    return { ok: false, code: 'MISSING_KEY', reason: 'Thiếu VITE_SUPABASE_ANON_KEY.' };
  }
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in|net)$/i.test(supabaseUrl)) {
    return {
      ok: false,
      code: 'BAD_URL',
      reason: `VITE_SUPABASE_URL không đúng dạng: "${supabaseUrl}". Phải là https://<project-ref>.supabase.co`,
    };
  }

  const isJwt      = supabaseKey.split('.').length === 3 && supabaseKey.startsWith('ey');
  const isNewStyle = /^sb_(publishable|secret)_/.test(supabaseKey);

  if (!isJwt && !isNewStyle) {
    return {
      ok: false,
      code: 'BAD_KEY_FORMAT',
      reason: 'VITE_SUPABASE_ANON_KEY không đúng định dạng (phải là JWT bắt đầu bằng "ey…" hoặc key mới bắt đầu bằng "sb_publishable_…").',
    };
  }
  if (isNewStyle && supabaseKey.length < 30) {
    return {
      ok: false,
      code: 'KEY_TOO_SHORT',
      reason: `VITE_SUPABASE_ANON_KEY có vẻ bị cắt ngắn (chỉ ${supabaseKey.length} ký tự). Hãy dùng nút Copy trên Supabase Dashboard để copy lại toàn bộ key.`,
    };
  }
  if (isJwt && supabaseKey.length < 100) {
    return {
      ok: false,
      code: 'KEY_TOO_SHORT',
      reason: `VITE_SUPABASE_ANON_KEY dạng JWT bị cắt ngắn (chỉ ${supabaseKey.length} ký tự). Hãy copy lại toàn bộ key.`,
    };
  }
  if (/^sb_secret_/.test(supabaseKey)) {
    return {
      ok: false,
      code: 'SECRET_KEY',
      reason: 'Bạn đang dùng SECRET key ở frontend. Hãy thay bằng key "anon public" / "publishable".',
    };
  }

  return { ok: true, code: 'OK', reason: '' };
}

const config = validateConfig();

/** App đã cấu hình Supabase hợp lệ (ở mức format) hay chưa */
export const isSupabaseConfigured = config.ok;

/** Chi tiết lý do cấu hình chưa hợp lệ — dùng để hiển thị cho người dùng */
export const supabaseConfigError = config.ok ? null : { code: config.code, reason: config.reason };

if (!config.ok) {
  console.warn(`[Supabase] Cấu hình chưa hợp lệ (${config.code}): ${config.reason}`);
}

// Dùng placeholder hợp lệ khi cấu hình lỗi để createClient không throw,
// nhờ đó app vẫn render được và hiện thông báo lỗi thân thiện.
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseKey || 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);