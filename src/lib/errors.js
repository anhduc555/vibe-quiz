// ============================================================
//  errors.js  —  Diễn giải lỗi Supabase thành thông báo hữu ích
//  Giúp phân biệt: sai API key / thiếu bảng / bị RLS chặn / mạng…
// ============================================================

/**
 * @param {unknown} err  Lỗi từ supabase-js (PostgrestError, AuthError, TypeError…)
 * @returns {{ code: string, title: string, message: string, action: string }}
 */
export function describeSupabaseError(err) {
  const raw  = err?.message || String(err || 'Unknown error');
  const text = raw.toLowerCase();
  const code = err?.code || '';

  // ── Sai / thiếu API key ──────────────────────────────────
  if (text.includes('invalid api key') || text.includes('no api key')) {
    return {
      code: 'INVALID_KEY',
      title: 'API key Supabase không hợp lệ',
      message: 'Supabase từ chối request (401 Invalid API key). Giá trị VITE_SUPABASE_ANON_KEY sai, bị cắt ngắn, hoặc đã bị thu hồi.',
      action: 'Vào Supabase → Project Settings → API Keys, copy lại đầy đủ key "anon public" (hoặc "publishable"), dán vào .env.local rồi restart dev server.',
    };
  }

  // ── JWT hỏng / hết hạn ───────────────────────────────────
  if (text.includes('jwt') || text.includes('malformed') || code === 'PGRST301') {
    return {
      code: 'BAD_JWT',
      title: 'Token không hợp lệ',
      message: raw,
      action: 'Thử đăng xuất rồi đăng nhập lại. Nếu vẫn lỗi, kiểm tra lại VITE_SUPABASE_ANON_KEY trong .env.local.',
    };
  }

  // ── Bảng chưa tồn tại ────────────────────────────────────
  if (code === '42P01' || text.includes('does not exist') || text.includes('could not find the table')) {
    return {
      code: 'NO_TABLE',
      title: 'Bảng dữ liệu chưa được tạo',
      message: raw,
      action: 'Mở Supabase → SQL Editor → New query, dán toàn bộ nội dung sql/schema.sql rồi Run.',
    };
  }

  // ── RLS chặn ─────────────────────────────────────────────
  if (code === '42501' || text.includes('row-level security') || text.includes('violates row-level')) {
    return {
      code: 'RLS_DENIED',
      title: 'Không có quyền thực hiện',
      message: 'Row Level Security của database đã chặn thao tác này.',
      action: 'Chỉ tài khoản admin được thêm/sửa/xoá câu hỏi. Chạy: update public.profiles set role = \'admin\' where email = \'<email của bạn>\';',
    };
  }

  // ── Trùng dữ liệu ────────────────────────────────────────
  if (code === '23505' || code === '2305' || text.includes('duplicate key')) {
    return {
      code: 'DUPLICATE',
      title: 'Dữ liệu bị trùng',
      message: raw,
      action: 'Kiểm tra lại, bản ghi này có thể đã tồn tại.',
    };
  }

  // ── Vi phạm CHECK constraint ─────────────────────────────
  if (code === '23514' || text.includes('violates check constraint')) {
    return {
      code: 'INVALID_VALUE',
      title: 'Giá trị không hợp lệ',
      message: raw,
      action: 'answer phải là A/B/C/D và difficulty phải là easy/medium/hard.',
    };
  }

  // ── Mất mạng / không tới được server ─────────────────────
  if (text.includes('failed to fetch') || text.includes('networkerror') || text.includes('load failed')) {
    return {
      code: 'NETWORK',
      title: 'Không kết nối được Supabase',
      message: 'Request không tới được server.',
      action: 'Kiểm tra kết nối mạng và VITE_SUPABASE_URL trong .env.local.',
    };
  }

  // ── Mặc định ─────────────────────────────────────────────
  return {
    code: code || 'UNKNOWN',
    title: 'Đã xảy ra lỗi',
    message: raw,
    action: '',
  };
}

/** Chuỗi 1 dòng dùng cho toast */
export function toErrorMessage(err) {
  const d = describeSupabaseError(err);
  return d.action ? `${d.title}: ${d.message} ${d.action}` : `${d.title}: ${d.message}`;
}