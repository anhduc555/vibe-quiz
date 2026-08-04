// ============================================================
//  ResultsPage.jsx  —  Phase 3: Results & Answer Review
//  Route: /results/:sessionId  (id 'local' = kết quả chưa lưu DB)
// ============================================================

import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import { fetchExamSession } from '../hooks/useExamSessions';
import ScoreRing from '../components/ScoreRing';
import ErrorPanel from '../components/ErrorPanel';
import QuestionImages from '../components/QuestionImages';
import {
  LETTERS, DIFFICULTY_META,
  formatDurationLong, formatDateTime, stripOptionPrefix, normalizeOptions,
} from '../lib/constants';
import './ResultsPage.css';

export default function ResultsPage() {
  const { sessionId } = useParams();
  const location = useLocation();

  // Kết quả tạm (chưa đăng nhập) được truyền qua router state
  const localSession = location.state?.session || null;

  const [session, setSession] = useState(localSession);
  const [loading, setLoading] = useState(!localSession);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all'); // all | correct | wrong | skipped

  useEffect(() => {
    if (localSession || sessionId === 'local') {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    fetchExamSession(sessionId)
      .then(data => {
        if (!active) return;
        if (!data) setError('Không tìm thấy kết quả này (hoặc bạn không có quyền xem).');
        else setSession(data);
      })
      .catch(err => { if (active) setError(err); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [sessionId, localSession]);

  const answers = useMemo(() => {
    const raw = session?.answers;
    if (Array.isArray(raw)) return raw;
    if (typeof raw === 'string') {
      try { return JSON.parse(raw) || []; } catch { return []; }
    }
    return [];
  }, [session]);

  const breakdown = useMemo(() => {
    const correct = answers.filter(a => a.is_correct).length;
    const skipped = answers.filter(a => !a.selected).length;
    const wrong = answers.length - correct - skipped;

    // Theo độ khó
    const byDiff = ['easy', 'medium', 'hard'].map(d => {
      const list = answers.filter(a => a.difficulty === d);
      return {
        key: d,
        total: list.length,
        correct: list.filter(a => a.is_correct).length,
      };
    }).filter(x => x.total > 0);

    // Theo chương
    const chapMap = new Map();
    for (const a of answers) {
      const key = a.chapter || a.subject || 'Khác';
      const cur = chapMap.get(key) || { key, total: 0, correct: 0 };
      cur.total += 1;
      if (a.is_correct) cur.correct += 1;
      chapMap.set(key, cur);
    }
    const byChapter = [...chapMap.values()].sort((a, b) => b.total - a.total);

    return { correct, wrong, skipped, byDiff, byChapter };
  }, [answers]);

  const visibleAnswers = useMemo(() => {
    if (filter === 'correct') return answers.filter(a => a.is_correct);
    if (filter === 'wrong') return answers.filter(a => a.selected && !a.is_correct);
    if (filter === 'skipped') return answers.filter(a => !a.selected);
    return answers;
  }, [answers, filter]);

  // ── States ─────────────────────────────────────────────────
  if (loading) {
    return (
      <main className="exam-state">
        <div className="spinner" style={{ width: 34, height: 34 }} />
        <p>Đang tải kết quả…</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="results-page" id="results-page">
        <ErrorPanel error={error} />
        <div style={{ display: 'flex', gap: '0.6rem' }}>
          <Link to="/exam" className="btn btn-primary">Làm bài mới</Link>
          <Link to="/history" className="btn btn-ghost">Lịch sử</Link>
        </div>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="exam-state">
        <div className="state-card glass anim-popin">
          <div className="state-icon">🔍</div>
          <h1 className="font-display">Không có kết quả</h1>
          <p>Kết quả không tồn tại hoặc đã bị xoá.</p>
          <div style={{ display: 'flex', gap: '0.6rem', marginTop: '1rem' }}>
            <Link to="/exam" className="btn btn-primary">Làm bài mới</Link>
            <Link to="/history" className="btn btn-ghost">Lịch sử</Link>
          </div>
        </div>
      </main>
    );
  }

  const score = Number(session.score) || 0;
  const isLocal = sessionId === 'local' || session.id === 'local';

  return (
    <main className="results-page" id="results-page">

      {/* ── Hero ── */}
      <section className="results-hero glass anim-fadeup">
        <ScoreRing score={score} size={190} />

        <div className="results-hero-info">
          <span className="badge badge-purple">Phase 3 · Kết quả</span>
          <h1 className="results-title font-display">
            Bạn đúng <span className="text-gradient">{session.correct_count}/{session.total_questions}</span> câu
          </h1>
          <div className="results-meta">
            <span>🗂️ {session.subject || 'Tất cả môn'}</span>
            <span>⏱️ {formatDurationLong(session.duration_seconds)}</span>
            <span>📅 {formatDateTime(session.created_at)}</span>
            {session.difficulty && (
              <span>{DIFFICULTY_META[session.difficulty]?.icon} {session.difficulty}</span>
            )}
          </div>

          {isLocal && (
            <div className="results-local-warn">
              ⚠️ Kết quả này <strong>chưa được lưu</strong> vào lịch sử (bạn chưa đăng nhập).{' '}
              <Link to="/login" className="inline-link">Đăng nhập</Link> để lưu các lần sau.
            </div>
          )}

          <div className="results-actions">
            <Link to="/exam" className="btn btn-primary">Làm bài mới</Link>
            <Link to="/history" className="btn btn-ghost">Xem lịch sử</Link>
          </div>
        </div>
      </section>

      {/* ── Breakdown cards ── */}
      <section className="results-stats anim-fadeup" style={{ animationDelay: '0.06s' }}>
        {[
          { label: 'Đúng', value: breakdown.correct, color: 'green', icon: '✓' },
          { label: 'Sai', value: breakdown.wrong, color: 'red', icon: '✕' },
          { label: 'Chưa trả lời', value: breakdown.skipped, color: 'gold', icon: '−' },
          { label: 'Tổng câu', value: answers.length, color: 'blue', icon: 'Σ' },
        ].map(s => (
          <div key={s.label} className={`result-stat glass-sm rs-${s.color}`}>
            <span className="rs-icon">{s.icon}</span>
            <span className="rs-value font-display">{s.value}</span>
            <span className="rs-label">{s.label}</span>
          </div>
        ))}
      </section>

      {/* ── Analytics: difficulty & chapter ── */}
      <section className="results-analytics anim-fadeup" style={{ animationDelay: '0.1s' }}>
        {breakdown.byDiff.length > 0 && (
          <div className="analytics-card glass-sm">
            <h2 className="analytics-title font-display">Theo độ khó</h2>
            {breakdown.byDiff.map(d => {
              const pct = Math.round((d.correct / d.total) * 100);
              return (
                <div key={d.key} className="bar-row">
                  <span className="bar-label">
                    {DIFFICULTY_META[d.key].icon} {DIFFICULTY_META[d.key].label}
                  </span>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{ width: `${pct}%`, background: DIFFICULTY_META[d.key].color }}
                    />
                  </div>
                  <span className="bar-value font-mono">{d.correct}/{d.total}</span>
                </div>
              );
            })}
          </div>
        )}

        {breakdown.byChapter.length > 0 && (
          <div className="analytics-card glass-sm">
            <h2 className="analytics-title font-display">Theo chương / chủ đề</h2>
            {breakdown.byChapter.map(c => {
              const pct = Math.round((c.correct / c.total) * 100);
              return (
                <div key={c.key} className="bar-row">
                  <span className="bar-label" title={c.key}>{c.key}</span>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${pct}%`,
                        background: pct >= 70 ? '#34d399' : pct >= 40 ? '#fbbf24' : '#f87171',
                      }}
                    />
                  </div>
                  <span className="bar-value font-mono">{c.correct}/{c.total}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Answer review ── */}
      <section className="results-review anim-fadeup" style={{ animationDelay: '0.14s' }}>
        <header className="review-head">
          <h2 className="review-title font-display">Xem lại đáp án</h2>
          <div className="review-filters" role="group" aria-label="Lọc câu hỏi">
            {[
              { key: 'all', label: `Tất cả (${answers.length})` },
              { key: 'wrong', label: `Sai (${breakdown.wrong})` },
              { key: 'skipped', label: `Bỏ trống (${breakdown.skipped})` },
              { key: 'correct', label: `Đúng (${breakdown.correct})` },
            ].map(f => (
              <button
                key={f.key}
                className={`review-filter ${filter === f.key ? 'active' : ''}`}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </header>

        {visibleAnswers.length === 0 ? (
          <div className="review-empty glass-sm">Không có câu nào trong nhóm này 🎉</div>
        ) : (
          <div className="review-list">
            {visibleAnswers.map((a, idx) => {
              const opts = normalizeOptions(a.options);
              const status = !a.selected ? 'skipped' : a.is_correct ? 'correct' : 'wrong';
              return (
                <article key={`${a.question_id}-${idx}`} className={`review-card glass-sm rc-${status}`}>
                  <header className="rc-head">
                    <span className="rc-index font-mono">
                      #{answers.indexOf(a) + 1}
                    </span>
                    <span className={`rc-status rc-status-${status}`}>
                      {status === 'correct' ? '✓ Đúng' : status === 'wrong' ? '✕ Sai' : '− Bỏ trống'}
                    </span>
                    {a.difficulty && (
                      <span className={`badge badge-${a.difficulty}`}>{a.difficulty}</span>
                    )}
                    {a.chapter && <span className="rc-chapter">{a.chapter}</span>}
                  </header>

                  <h3 className="rc-question">{a.question}</h3>

                  {a.images?.length > 0 && (
                    <QuestionImages images={a.images} refs={a.refs} compact />
                  )}

                  <ul className="rc-options">
                    {opts.map((opt, i) => {
                      const letter = LETTERS[i];
                      const isCorrect = a.correct === letter;
                      const isSelected = a.selected === letter;
                      return (
                        <li
                          key={letter}
                          className={[
                            'rc-option',
                            isCorrect ? 'is-correct' : '',
                            isSelected && !isCorrect ? 'is-wrong' : '',
                          ].filter(Boolean).join(' ')}
                        >
                          <span className="rc-option-badge">{letter}</span>
                          <span className="rc-option-text">{stripOptionPrefix(opt, letter) || opt}</span>
                          {isCorrect && <span className="rc-tag rc-tag-correct">Đáp án đúng</span>}
                          {isSelected && !isCorrect && <span className="rc-tag rc-tag-wrong">Bạn chọn</span>}
                        </li>
                      );
                    })}
                  </ul>

                  {a.explanation && (
                    <div className="rc-explain">
                      <strong>Giải thích:</strong> {a.explanation}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}