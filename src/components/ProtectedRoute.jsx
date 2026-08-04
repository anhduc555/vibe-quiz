// ============================================================
//  ProtectedRoute.jsx  —  Phase 4
//  Bọc route cần đăng nhập; requireAdmin=true thì chỉ admin vào được.
// ============================================================

import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export default function ProtectedRoute({ children, requireAdmin = false }) {
  const { isAuthenticated, isAdmin, loading, profile } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="route-guard">
        <div className="spinner" style={{ width: 32, height: 32 }} />
        <span>Checking your session…</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  // Đã đăng nhập nhưng profile chưa load xong (trigger tạo profile)
  if (requireAdmin && !profile) {
    return (
      <div className="route-guard">
        <div className="spinner" style={{ width: 32, height: 32 }} />
        <span>Loading your permissions…</span>
      </div>
    );
  }

  if (requireAdmin && !isAdmin) {
    return (
      <div className="route-guard">
        <div className="guard-card glass anim-popin">
          <div className="guard-icon">🔒</div>
          <h2 className="font-display">Admin only</h2>
          <p>
            Trang quản lý câu hỏi chỉ dành cho tài khoản <strong>admin</strong>.
            Tài khoản của bạn đang có quyền <code>{profile?.role || 'student'}</code>.
          </p>
          <p className="guard-hint">
            Muốn tự nâng quyền? Chạy trong Supabase SQL Editor:
            <br />
            <code>
              update public.profiles set role = &apos;admin&apos; where email = &apos;{profile?.email || 'you@example.com'}&apos;;
            </code>
          </p>
        </div>
      </div>
    );
  }

  return children;
}