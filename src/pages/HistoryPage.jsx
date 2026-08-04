// ============================================================
//  HistoryPage.jsx  —  Phase 3: History & Analytics
//  Route: /history  (yêu cầu đăng nhập)
// ============================================================

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useExamSessions } from '../hooks/useExamSessions';
import { useToast } from '../hooks/useToast';
import { ConfirmModal } from '../components/Modal';
import ErrorPanel from '../components/ErrorPanel';
import { toErrorMessage } from '../lib/errors';
import ScoreRing from '../components/ScoreRing';
import {
  formatDateTime, formatDurationLong, gradeFromScore,
} from '../lib/constants';
import './HistoryPage.css';

export default function HistoryPage() {
  const { sessions, loading, error, analytics, deleteSession, fetchSessions } = useExamSessions();
  const { showToast } = useToast();
  const [deleteTarget, setDeleteTarget] = useState(null);

  const handleDelete = async () => {
    try {
      await deleteSession(deleteTarget.id);
      showToast('Đã xoá lần làm bài này.', 'success');
    } catch (err) {
      showToast(toErrorMessage(err), 'error', 7000);
    }
  };

  if (loading) {
    return (
      <main className="exam-state">
        <div className="spinner" style={{ width: 34, height: 34 }} />
        <p>Đang tải lịch sử…</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="history-page" id="history-page">
        <ErrorPanel error={error} onRetry={fetchSessions} />
        <div style={{ display: 'flex', gap: '0.6rem' }}>
          <Link to="/" className="btn btn-ghost">Về trang chủ</Link>
          <Link to="/exam" className="btn btn-primary">Làm bài</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="history-page" id="history-page">

      {/* ── Header ── */}
      <section className="history-head anim-fadeup">
        <div>
          <h1 className="history-title font-display">
            Lịch sử &amp; <span className="text-gradient">Phân tích</span>
          </h1>
          <p className="history-sub">
            {analytics.attempts} lần làm bài · {analytics.totalQuestions} câu đã trả lời
          </p>
        </div>
        <Link to="/exam" className="btn btn-primary btn-lg">Làm bài mới</Link>
      </section>

      {sessions.length === 0 ? (
        <section className="history-empty glass anim-popin">
          <div className="state-icon">📊</div>
          <h2 className="font-display">Chưa có dữ liệu</h2>
          <p>Bạn chưa hoàn thành bài thi nào. Hãy làm bài đầu tiên để xem phân tích tại đây.</p>
          <Link to="/exam" className="btn btn-primary" style={{ marginTop: '1rem' }}>
            Bắt đầu làm bài
          </Link>
        </section>
      ) : (
        <>
          {/* ── Overview ── */}
          <section className="history-overview glass anim-fadeup" style={{ animationDelay: '0.05s' }}>
            <div className="overview-ring">
              <ScoreRing score={analytics.avgScore} size={160} showGrade={false} label="Điểm TB" />
              <span className="overview-ring-caption">Điểm trung bình</span>
            </div>

            <div className="overview-grid">
              {[
                { label: 'Số lần thi',      value: analytics.attempts,                      color: 'blue'   },
                { label: 'Điểm cao nhất',   value: `${analytics.bestScore}%`,               color: 'green'  },
                { label: 'Độ chính xác',    value: `${analytics.accuracy}%`,                color: 'purple' },
                { label: 'Câu đúng',        value: `${analytics.totalCorrect}/${analytics.totalQuestions}`, color: 'gold' },
                { label: 'Tổng thời gian',  value: formatDurationLong(analytics.totalTime), color: 'blue'   },
                { label: 'Môn đã luyện',    value: analytics.bySubject.length,              color: 'purple' },
              ].map(s => (
                <div key={s.label} className={`overview-cell ov-${s.color}`}>
                  <span className="ov-value font-display">{s.value}</span>
                  <span className="ov-label">{s.label}</span>
                </div>
              ))}
            </div>
          </section>

          {/* ── Trend chart ── */}
          {analytics.trend.length > 1 && (
            <section className="history-trend glass-sm anim-fadeup" style={{ animationDelay: '0.1s' }}>
              <h2 className="analytics-title font-display">Diễn biến điểm ({analytics.trend.length} lần gần nhất)</h2>
              <div className="trend-chart" role="img" aria-label="Biểu đồ điểm theo thời gian">
                {analytics.trend.map((t, i) => {
                  const { color } = gradeFromScore(t.score);
                  return (
                    <div className="trend-col" key={t.id}>
                      <span className="trend-value font-mono">{Math.round(t.score)}</span>
                      <div
                        className="trend-bar"
                        style={{
                          height: `${Math.max(4, t.score)}%`,
                          background: `linear-gradient(180deg, ${color}, ${color}55)`,
                        }}
                        title={`${Math.round(t.score)}% · ${formatDateTime(t.created_at)}`}
                      />
                      <span className="trend-index font-mono">{i + 1}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* ── By subject ── */}
          {analytics.bySubject.length > 0 && (
            <section className="history-subjects glass-sm anim-fadeup" style={{ animationDelay: '0.13s' }}>
              <h2 className="analytics-title font-display">Hiệu suất theo môn</h2>
              {analytics.bySubject.map(s => (
                <div key={s.subject} className="bar-row">
                  <span className="bar-label" title={s.subject}>{s.subject}</span>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${s.accuracy}%`,
                        background: s.accuracy >= 70 ? '#34d399' : s.accuracy >= 40 ? '#fbbf24' : '#f87171',
                      }}
                    />
                  </div>
                  <span className="bar-value font-mono">{s.accuracy}% · {s.attempts} lần</span>
                </div>
              ))}
            </section>
          )}

          {/* ── Session list ── */}
          <section className="history-list-wrap anim-fadeup" style={{ animationDelay: '0.16s' }}>
            <h2 className="analytics-title font-display">Các lần làm bài</h2>
            <div className="history-list">
              {sessions.map(s => {
                const score = Number(s.score) || 0;
                const { grade, color } = gradeFromScore(score);
                return (
                  <article key={s.id} className="history-card glass-sm">
                    <div className="hc-grade" style={{ color, borderColor: `${color}55`, background: `${color}18` }}>
                      {grade}
                    </div>

                    <div className="hc-main">
                      <div className="hc-top">
                        <strong className="hc-score" style={{ color }}>{Math.round(score)}%</strong>
                        <span className="hc-fraction font-mono">
                          {s.correct_count}/{s.total_questions} câu
                        </span>
                        {s.subject && <span className="badge badge-blue">{s.subject}</span>}
                        {s.difficulty && <span className={`badge badge-${s.difficulty}`}>{s.difficulty}</span>}
                      </div>
                      <div className="hc-meta">
                        <span>📅 {formatDateTime(s.created_at)}</span>
                        <span>⏱️ {formatDurationLong(s.duration_seconds)}</span>
                        {s.time_limit_seconds
                          ? <span>⏳ Giới hạn {Math.round(s.time_limit_seconds / 60)}p</span>
                          : <span>⏳ Không giới hạn</span>}
                      </div>
                    </div>

                    <div className="hc-actions">
                      <Link to={`/results/${s.id}`} className="btn btn-ghost btn-sm">Xem lại</Link>
                      <button
                        className="btn-icon btn-icon-delete"
                        onClick={() => setDeleteTarget(s)}
                        aria-label="Xoá lần làm bài này"
                        title="Xoá"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                        </svg>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Xoá lần làm bài"
        message="Lần làm bài này sẽ bị xoá vĩnh viễn khỏi lịch sử của bạn. Tiếp tục?"
        confirmLabel="Xoá"
        danger
      />
    </main>
  );
}