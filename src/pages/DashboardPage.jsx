// ============================================================
//  DashboardPage.jsx  —  Landing page
//  Hero, thống kê ngân hàng câu hỏi, môn học, tính năng.
// ============================================================

import { Link } from 'react-router-dom';
import { useQuestions } from '../hooks/useQuestions';
import { useAuth } from '../hooks/useAuth';
import ErrorPanel, { ConfigErrorPanel } from '../components/ErrorPanel';
import { isSupabaseConfigured } from '../lib/supabaseClient';
import './DashboardPage.css';

export default function DashboardPage() {
  const { questions, loading, error, stats, fetchQuestions } = useQuestions();
  const { isAuthenticated, isAdmin, profile } = useAuth();

  return (
    <main className="dashboard" id="dashboard-page">

      {/* ── Hero ── */}
      <section className="hero anim-fadeup">
        <div className="hero-eyebrow">
          <span className="badge badge-blue">React + Supabase</span>
          <span className="badge badge-purple">Full-Stack CRUD</span>
          {isAuthenticated && (
            <span className="badge badge-easy">
              {isAdmin ? '★ Admin' : 'Student'} · {profile?.full_name || 'bạn'}
            </span>
          )}
        </div>

        <h1 className="hero-title font-display">
          Luyện thi cùng <span className="text-gradient">QuizForge</span>
        </h1>

        <p className="hero-subtitle">
          Ngân hàng câu hỏi trắc nghiệm với chế độ thi có bấm giờ, chấm điểm tự động,
          xem lại đáp án chi tiết và phân tích tiến độ học tập theo thời gian.
        </p>

        <div className="hero-cta">
          <Link to="/exam" className="btn btn-primary btn-lg" id="btn-go-exam">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Bắt đầu làm bài
          </Link>

          <Link to="/review" className="btn btn-ghost btn-lg">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
            Đáp án &amp; lời giải
          </Link>

          {isAuthenticated ? (
            <Link to="/history" className="btn btn-ghost btn-lg">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" />
              </svg>
              Lịch sử &amp; phân tích
            </Link>
          ) : (
            <Link to="/login" className="btn btn-ghost btn-lg">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /><polyline points="10 17 15 12 10 7" /><line x1="15" y1="12" x2="3" y2="12" />
              </svg>
              Đăng nhập
            </Link>
          )}

          {isAdmin && (
            <Link to="/manage" className="btn btn-ghost btn-lg">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
                <rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
              </svg>
              Quản lý câu hỏi
            </Link>
          )}
        </div>
      </section>

      {/* ── Lỗi cấu hình env (thiếu / sai format) ── */}
      <ConfigErrorPanel />

      {/* ── Lỗi khi gọi API (sai key, thiếu bảng, RLS, mạng…) ── */}
      {isSupabaseConfigured && error && (
        <ErrorPanel error={error} onRetry={() => fetchQuestions()} />
      )}

      {/* ── Stats Grid ── */}
      <section className="dash-stats anim-fadeup" style={{ animationDelay: '0.08s' }} aria-label="Thống kê câu hỏi">
        {[
          { label: 'Tổng câu hỏi', value: loading ? '…' : questions.length, icon: '📚', color: 'blue', id: 'stat-total' },
          { label: 'Môn học', value: loading ? '…' : stats.subjects.length, icon: '🗂️', color: 'purple', id: 'stat-subjects' },
          { label: 'Dễ', value: loading ? '…' : stats.easy, icon: '🟢', color: 'green', id: 'stat-easy' },
          { label: 'Trung bình', value: loading ? '…' : stats.medium, icon: '🟡', color: 'gold', id: 'stat-medium' },
          { label: 'Khó', value: loading ? '…' : stats.hard, icon: '🔴', color: 'red', id: 'stat-hard' },
        ].map(s => (
          <div key={s.label} className={`dash-stat glass dash-stat-${s.color}`} id={s.id}>
            <div className="dash-stat-icon">{s.icon}</div>
            <div className="dash-stat-value font-display">{s.value}</div>
            <div className="dash-stat-label">{s.label}</div>
          </div>
        ))}
      </section>

      {/* ── Subjects ── */}
      {stats.subjects.length > 0 && (
        <section className="dash-subjects anim-fadeup" style={{ animationDelay: '0.12s' }}>
          <h2 className="section-title font-display">Môn học có sẵn</h2>
          <div className="subject-cards">
            {stats.subjects.map(subject => {
              const list = questions.filter(q => q.subject === subject);
              const chapters = [...new Set(list.map(q => q.chapter).filter(Boolean))];
              return (
                <Link to="/exam" key={subject} className="subject-card glass-sm">
                  <div className="sc-head">
                    <span className="sc-name font-display">{subject}</span>
                    <span className="sc-count font-mono">{list.length} câu</span>
                  </div>
                  <div className="sc-chapters">
                    {chapters.slice(0, 3).map(c => (
                      <span key={c} className="sc-chapter">{c}</span>
                    ))}
                    {chapters.length > 3 && (
                      <span className="sc-chapter sc-more">+{chapters.length - 3} chương khác</span>
                    )}
                  </div>
                  <div className="sc-diff">
                    <span className="badge badge-easy">{list.filter(q => q.difficulty === 'easy').length} dễ</span>
                    <span className="badge badge-medium">{list.filter(q => q.difficulty === 'medium').length} TB</span>
                    <span className="badge badge-hard">{list.filter(q => q.difficulty === 'hard').length} khó</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Features ── */}
      <section className="dash-features anim-fadeup" style={{ animationDelay: '0.16s' }}>
        <h2 className="section-title font-display">Tính năng</h2>
        <div className="feature-grid">
          {FEATURES.map(f => (
            <div key={f.title} className="feature-card glass-sm">
              <div className="feature-icon">{f.icon}</div>
              <div className="feature-title">{f.title}</div>
              <div className="feature-desc">{f.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Empty DB CTA ── */}
      {isSupabaseConfigured && !loading && !error && questions.length === 0 && (
        <section className="dash-alert glass-sm anim-fadeup">
          <div className="alert-icon">📭</div>
          <div>
            <strong>Ngân hàng câu hỏi đang trống</strong>
            <p>
              {isAdmin
                ? <>Vào <Link to="/manage" className="inline-link">trang Quản lý</Link> để thêm câu hỏi đầu tiên, hoặc chạy phần SEED trong <code>sql/schema.sql</code>.</>
                : <>Hãy nhờ tài khoản admin thêm câu hỏi, hoặc chạy phần SEED trong <code>sql/schema.sql</code>.</>}
            </p>
          </div>
        </section>
      )}
    </main>
  );
}

const FEATURES = [
  { icon: '⏱️', title: 'Thi có bấm giờ', desc: 'Chọn giới hạn thời gian, tự động nộp bài khi hết giờ.' },
  { icon: '🎯', title: 'Chấm điểm tức thì', desc: 'Biết ngay điểm số, số câu đúng/sai và xếp hạng A–F.' },
  { icon: '📖', title: 'Xem lại chi tiết', desc: 'So sánh đáp án đã chọn với đáp án đúng kèm giải thích.' },
  { icon: '📊', title: 'Phân tích tiến độ', desc: 'Theo dõi điểm trung bình, độ chính xác theo môn & độ khó.' },
  { icon: '⌨️', title: 'Phím tắt nhanh', desc: 'Dùng A–D, 1–4, mũi tên và F để làm bài không cần chuột.' },
  { icon: '🔐', title: 'Phân quyền', desc: 'Admin quản lý câu hỏi, học viên chỉ làm bài và xem kết quả.' },
];