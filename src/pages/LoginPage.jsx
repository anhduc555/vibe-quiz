// ============================================================
//  LoginPage.jsx  —  Phase 4: Authentication
//  Sign in / Sign up bằng email + password (Supabase Auth).
// ============================================================

import { useState } from 'react';
import { Link, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { ConfigErrorPanel } from '../components/ErrorPanel';
import { toErrorMessage } from '../lib/errors';
import { isSupabaseConfigured, supabaseConfigError } from '../lib/supabaseClient';
import './LoginPage.css';

export default function LoginPage() {
  const [mode, setMode]         = useState('signin'); // 'signin' | 'signup'
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy]         = useState(false);
  const [formError, setFormError] = useState('');

  const { signIn, signUp, isAuthenticated, loading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const redirectTo = location.state?.from || '/';

  if (!loading && isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const validate = () => {
    if (!email.trim()) return 'Vui lòng nhập email.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Email không hợp lệ.';
    if (password.length < 6) return 'Mật khẩu phải có ít nhất 6 ký tự.';
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!isSupabaseConfigured) {
      setFormError(supabaseConfigError?.reason || 'Supabase chưa được cấu hình. Kiểm tra file .env.local.');
      return;
    }

    const msg = validate();
    if (msg) { setFormError(msg); return; }

    setBusy(true);
    try {
      if (mode === 'signin') {
        await signIn(email.trim(), password);
        showToast('Đăng nhập thành công!', 'success');
        navigate(redirectTo, { replace: true });
      } else {
        const result = await signUp(email.trim(), password, fullName.trim());
        if (result?.session) {
          showToast('Tạo tài khoản thành công!', 'success');
          navigate(redirectTo, { replace: true });
        } else {
          showToast('Đã gửi email xác nhận. Hãy kiểm tra hộp thư của bạn.', 'info', 6000);
          setMode('signin');
        }
      }
    } catch (err) {
      const text = toErrorMessage(err);
      setFormError(text);
      showToast(text, 'error', 7000);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login-page" id="login-page">
      <div className="login-stack">
        <ConfigErrorPanel />
        <div className="login-card glass anim-popin">

        {/* ── Brand ── */}
        <div className="login-brand">
          <div className="login-logo" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
              <path d="M12 2L2 7l10 5 10-5-10-5z" stroke="#60a5fa" strokeWidth="1.8" strokeLinejoin="round"/>
              <path d="M2 17l10 5 10-5" stroke="#a78bfa" strokeWidth="1.8" strokeLinejoin="round"/>
              <path d="M2 12l10 5 10-5" stroke="#34d399" strokeWidth="1.8" strokeLinejoin="round"/>
            </svg>
          </div>
          <h1 className="login-title font-display">
            Quiz<span className="text-gradient-blue">Forge</span>
          </h1>
          <p className="login-sub">
            {mode === 'signin'
              ? 'Đăng nhập để làm bài và xem kết quả'
              : 'Tạo tài khoản mới để bắt đầu luyện thi'}
          </p>
        </div>

        {/* ── Tabs ── */}
        <div className="login-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            className={`login-tab ${mode === 'signin' ? 'active' : ''}`}
            onClick={() => { setMode('signin'); setFormError(''); }}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={`login-tab ${mode === 'signup' ? 'active' : ''}`}
            onClick={() => { setMode('signup'); setFormError(''); }}
          >
            Sign Up
          </button>
        </div>

        {/* ── Form ── */}
        <form className="login-form" onSubmit={handleSubmit} noValidate>
          {mode === 'signup' && (
            <div className="form-group">
              <label htmlFor="login-name" className="form-label">Họ tên</label>
              <input
                id="login-name"
                className="form-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nguyễn Văn A"
                autoComplete="name"
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="login-email" className="form-label">Email *</label>
            <input
              id="login-email"
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
            />
          </div>

          <div className="form-group">
            <label htmlFor="login-password" className="form-label">Mật khẩu *</label>
            <input
              id="login-password"
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Tối thiểu 6 ký tự"
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            />
          </div>

          {formError && <div className="login-error" role="alert">{formError}</div>}

          <button type="submit" className="btn btn-primary btn-lg login-submit" disabled={busy}>
            {busy
              ? <><span className="spinner" style={{ width: 16, height: 16 }} /> Đang xử lý…</>
              : mode === 'signin' ? 'Đăng nhập' : 'Tạo tài khoản'}
          </button>
        </form>

        <div className="login-note">
          <strong>Mẹo:</strong> tài khoản <em>đăng ký đầu tiên</em> sẽ tự động có quyền
          <code> admin</code> (theo trigger trong <code>sql/schema.sql</code>).
        </div>

        <Link to="/" className="login-back">← Về trang chủ</Link>
        </div>
      </div>
    </main>
  );
}
