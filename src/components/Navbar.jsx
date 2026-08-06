// ============================================================
//  Navbar.jsx  —  Top navigation + auth menu (Phase 4)
// ============================================================

import { useState, useRef, useEffect } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { isSupabaseConfigured } from '../lib/supabaseClient';
import './Navbar.css';

export default function Navbar() {
  const { isAuthenticated, isAdmin, profile, user, signOut, loading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  // Đóng dropdown khi click ra ngoài / nhấn Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const handleSignOut = async () => {
    try {
      await signOut();
      setMenuOpen(false);
      showToast('Đã đăng xuất.', 'info');
      navigate('/', { replace: true });
    } catch (err) {
      showToast(err.message || 'Không đăng xuất được.', 'error');
    }
  };

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'User';
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <header className="navbar glass-dark" role="banner">
      <div className="navbar-inner">

        {/* ── Brand ── */}
        <NavLink to="/" className="navbar-brand" aria-label="QuizForge Home">
          <div className="brand-icon" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M12 2L2 7l10 5 10-5-10-5z" stroke="url(#g1)" strokeWidth="1.8" strokeLinejoin="round" />
              <path d="M2 17l10 5 10-5" stroke="url(#g1)" strokeWidth="1.8" strokeLinejoin="round" />
              <path d="M2 12l10 5 10-5" stroke="url(#g2)" strokeWidth="1.8" strokeLinejoin="round" />
              <defs>
                <linearGradient id="g1" x1="2" y1="7" x2="22" y2="17" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#60a5fa" /><stop offset="1" stopColor="#a78bfa" />
                </linearGradient>
                <linearGradient id="g2" x1="2" y1="12" x2="22" y2="12" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#a78bfa" /><stop offset="1" stopColor="#34d399" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <span className="brand-name font-display">Quiz<span className="text-gradient-blue">Forge</span></span>
        </NavLink>

        {/* ── Navigation Links ── */}
        <nav className="navbar-nav" role="navigation" aria-label="Main navigation">
          <NavLink to="/exam" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
            </svg>
            Làm bài
          </NavLink>

          <NavLink to="/review" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
            Đáp án
          </NavLink>

          {isAuthenticated && (
            <NavLink to="/history" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" />
              </svg>
              Lịch sử
            </NavLink>
          )}

          {isAdmin && (
            <NavLink to="/manage" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
                <rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
              </svg>
              Quản lý
            </NavLink>
          )}
        </nav>

        {/* ── Right side ── */}
        <div className="navbar-actions">
          <div
            className={`db-status ${isSupabaseConfigured ? 'db-live' : 'db-off'}`}
            title={isSupabaseConfigured
              ? 'Đã kết nối Supabase Postgres'
              : 'Thiếu biến môi trường Supabase (.env.local)'}
          >
            <span className={`db-dot ${isSupabaseConfigured ? 'live' : 'mock'}`} aria-hidden="true" />
            <span className="db-label">{isSupabaseConfigured ? 'Supabase Live' : 'No DB'}</span>
          </div>

          {loading ? (
            <span className="spinner" style={{ width: 16, height: 16 }} />
          ) : isAuthenticated ? (
            <div className="user-menu" ref={menuRef}>
              <button
                className="user-trigger"
                onClick={() => setMenuOpen(o => !o)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                <span className="user-avatar">{initial}</span>
                <span className="user-name">{displayName}</span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {menuOpen && (
                <div className="user-dropdown glass anim-popin" role="menu">
                  <div className="ud-head">
                    <strong>{displayName}</strong>
                    <span>{user?.email}</span>
                    <span className={`ud-role ${isAdmin ? 'admin' : 'student'}`}>
                      {isAdmin ? '★ Admin' : 'Student'}
                    </span>
                  </div>
                  <div className="ud-links">
                    <Link to="/history" role="menuitem" onClick={() => setMenuOpen(false)}>Lịch sử của tôi</Link>
                    <Link to="/exam" role="menuitem" onClick={() => setMenuOpen(false)}>Làm bài mới</Link>
                    <Link to="/review" role="menuitem" onClick={() => setMenuOpen(false)}>Đáp án &amp; lời giải</Link>
                    {isAdmin && (
                      <Link to="/manage" role="menuitem" onClick={() => setMenuOpen(false)}>Quản lý câu hỏi</Link>
                    )}
                  </div>
                  <button className="ud-signout" onClick={handleSignOut} role="menuitem">
                    Đăng xuất
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link to="/login" className="btn btn-primary btn-sm">Đăng nhập</Link>
          )}
        </div>

      </div>
    </header>
  );
}