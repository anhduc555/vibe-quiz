// ============================================================
//  ExamPage.jsx  —  Phase 2: Exam-taking UI
//  3 màn hình: setup → taking → (redirect /results/:id)
//  Tính năng: bộ đếm thời gian, palette điều hướng, flag câu hỏi,
//             keyboard shortcuts, cảnh báo khi rời trang.
// ============================================================

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuestions } from '../hooks/useQuestions';
import { saveExamSession } from '../hooks/useExamSessions';
import { useToast } from '../hooks/useToast';
import { useAuth } from '../hooks/useAuth';
import { ConfirmModal } from '../components/Modal';
import ErrorPanel from '../components/ErrorPanel';
import QuestionImages from '../components/QuestionImages';
import { toErrorMessage } from '../lib/errors';
import {
  DIFFICULTIES, DIFFICULTY_META, LETTERS,
  QUESTION_COUNT_OPTIONS, TIME_LIMIT_OPTIONS,
  formatDuration, shuffle, stripOptionPrefix,
} from '../lib/constants';
import './ExamPage.css';

export default function ExamPage() {
  const { questions, loading, error, stats } = useQuestions();
  const { showToast } = useToast();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  // ── Phase: 'setup' | 'taking' ──────────────────────────────
  const [phase, setPhase] = useState('setup');

  // Setup config
  const [cfgExam,    setCfgExam]    = useState('');
  const [cfgSubject, setCfgSubject] = useState('');
  const [cfgDiff,    setCfgDiff]    = useState('');
  const [cfgCount,   setCfgCount]   = useState(10);
  const [cfgMinutes, setCfgMinutes] = useState(10);
  const [cfgShuffle, setCfgShuffle] = useState(true);
  const [cfgOnlyAnswered, setCfgOnlyAnswered] = useState(true);

  // Exam runtime
  const [examQuestions, setExamQuestions] = useState([]);
  const [answers, setAnswers]   = useState({});   // { [questionId]: 'A' }
  const [flagged, setFlagged]   = useState({});   // { [questionId]: true }
  const [current, setCurrent]   = useState(0);
  const [elapsed, setElapsed]   = useState(0);
  const [limitSeconds, setLimitSeconds] = useState(0);
  const [submitting, setSubmitting]     = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [confirmQuit, setConfirmQuit]     = useState(false);

  const startRef = useRef(null);
  const submittedRef = useRef(false);
  const warnedRef = useRef(false);

  // ── Số câu khả dụng theo filter đang chọn ──────────────────
  const pool = useMemo(() => {
    const list = questions.filter(q => {
      const okExam = !cfgExam    || q.exam_code === cfgExam;
      const okSubj = !cfgSubject || q.subject === cfgSubject;
      const okDiff = !cfgDiff    || q.difficulty === cfgDiff;
      const okAns  = !cfgOnlyAnswered || Boolean(q.answer);
      return okExam && okSubj && okDiff && okAns
        && Array.isArray(q.options) && q.options.length >= 2;
    });
    // Khi chọn 1 bộ đề, giữ đúng thứ tự câu trong đề
    if (cfgExam) {
      return [...list].sort((a, b) => (a.question_no || 0) - (b.question_no || 0));
    }
    return list;
  }, [questions, cfgExam, cfgSubject, cfgDiff, cfgOnlyAnswered]);

  // Số câu chưa có đáp án trong phạm vi đang chọn
  const missingAnswers = useMemo(() => questions.filter(q => {
    const okExam = !cfgExam    || q.exam_code === cfgExam;
    const okSubj = !cfgSubject || q.subject === cfgSubject;
    const okDiff = !cfgDiff    || q.difficulty === cfgDiff;
    return okExam && okSubj && okDiff && !q.answer;
  }).length, [questions, cfgExam, cfgSubject, cfgDiff]);

  const answeredCount = Object.keys(answers).length;
  const activeQuestion = examQuestions[current];
  const remaining = limitSeconds > 0 ? Math.max(0, limitSeconds - elapsed) : null;

  // Đề dài (90–150 phút) cần báo trước sớm hơn, không chỉ 60 giây cuối.
  // Mốc nhắc: còn 5 phút với đề từ 30 phút trở lên, còn 1 phút với đề ngắn.
  const warnAtSeconds = limitSeconds >= 30 * 60 ? 5 * 60 : 60;

  // ── Timer ──────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== 'taking') return;
    const timer = setInterval(() => {
      setElapsed(Math.round((Date.now() - startRef.current) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [phase]);

  // ── Cảnh báo rời trang khi đang thi ────────────────────────
  useEffect(() => {
    if (phase !== 'taking') return;
    const handler = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [phase]);

  // ── Bắt đầu thi ────────────────────────────────────────────
  const startExam = () => {
    if (pool.length === 0) {
      showToast('Không có câu hỏi nào khớp với lựa chọn của bạn.', 'warning');
      return;
    }
    const picked = (cfgShuffle ? shuffle(pool) : pool).slice(0, Math.min(cfgCount, pool.length));

    setExamQuestions(picked);
    setAnswers({});
    setFlagged({});
    setCurrent(0);
    setElapsed(0);
    setLimitSeconds(cfgMinutes * 60);
    submittedRef.current = false;
    warnedRef.current = false;
    startRef.current = Date.now();
    setPhase('taking');
  };

  // ── Chọn đáp án ────────────────────────────────────────────
  const selectAnswer = useCallback((questionId, letter) => {
    setAnswers(prev => ({ ...prev, [questionId]: letter }));
  }, []);

  const toggleFlag = useCallback(() => {
    const q = examQuestions[current];
    if (!q) return;
    setFlagged(prev => {
      const next = { ...prev };
      if (next[q.id]) delete next[q.id]; else next[q.id] = true;
      return next;
    });
  }, [examQuestions, current]);

  const goPrev = useCallback(() => setCurrent(i => Math.max(0, i - 1)), []);
  const goNext = useCallback(() => setCurrent(i => Math.min(examQuestions.length - 1, i + 1)), [examQuestions.length]);

  // ── Nộp bài ────────────────────────────────────────────────
  const submitExam = useCallback(async (auto = false) => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);

    const duration = Math.round((Date.now() - startRef.current) / 1000);

    const answerSnapshot = examQuestions.map(q => {
      const selected = answers[q.id] || null;
      return {
        question_id: q.id,
        question:    q.question,
        options:     q.options,
        subject:     q.subject,
        chapter:     q.chapter,
        difficulty:  q.difficulty,
        correct:     q.answer,
        selected,
        is_correct:  Boolean(q.answer) && selected === q.answer,
        explanation: q.explanation || '',
        images:      q.image_urls || [],
        refs:        q.refs || [],
        exam_code:   q.exam_code || null,
        question_no: q.question_no || null,
      };
    });

    const correctCount = answerSnapshot.filter(a => a.is_correct).length;
    const total = answerSnapshot.length;
    const score = total ? Math.round((correctCount / total) * 10000) / 100 : 0;

    const payload = {
      subject:            cfgSubject || (cfgExam ? (examQuestions[0]?.exam_title || cfgExam) : null),
      difficulty:         cfgDiff || null,
      total_questions:    total,
      correct_count:      correctCount,
      score,
      duration_seconds:   duration,
      time_limit_seconds: limitSeconds || null,
      answers:            answerSnapshot,
    };

    try {
      const saved = await saveExamSession(payload);
      showToast(
        auto ? 'Hết thời gian — bài đã được nộp tự động.' : 'Đã nộp bài thành công!',
        auto ? 'warning' : 'success'
      );
      setPhase('setup');
      navigate(`/results/${saved.id}`, { replace: true });
    } catch (err) {
      // Không lưu được (chưa đăng nhập / lỗi mạng) → vẫn xem kết quả tạm
      console.error('[ExamPage] submit error:', err);
      showToast(
        err?.message?.includes('đăng nhập')
          ? 'Chưa đăng nhập nên kết quả không được lưu — vẫn xem được kết quả tạm.'
          : `Không lưu được kết quả. ${toErrorMessage(err)}`,
        'warning', 7000
      );
      setPhase('setup');
      navigate('/results/local', {
        replace: true,
        state: { session: { ...payload, id: 'local', created_at: new Date().toISOString() } },
      });
    } finally {
      setSubmitting(false);
    }
  }, [answers, examQuestions, cfgSubject, cfgDiff, cfgExam, limitSeconds, navigate, showToast]);

  // ── Auto-submit khi hết giờ ────────────────────────────────
  useEffect(() => {
    if (phase !== 'taking') return;
    if (limitSeconds > 0 && elapsed >= limitSeconds && !submittedRef.current) {
      submitExam(true);
    }
  }, [phase, elapsed, limitSeconds, submitExam]);

  // ── Nhắc một lần khi gần hết giờ ───────────────────────────
  useEffect(() => {
    if (phase !== 'taking' || limitSeconds <= 0) return;
    if (warnedRef.current) return;
    const left = limitSeconds - elapsed;
    if (left > 0 && left <= warnAtSeconds) {
      warnedRef.current = true;
      const mins = Math.ceil(left / 60);
      showToast(`Còn khoảng ${mins} phút — hãy kiểm tra các câu chưa làm.`, 'warning', 6000);
    }
  }, [phase, elapsed, limitSeconds, warnAtSeconds, showToast]);

  // ── Keyboard shortcuts ─────────────────────────────────────
  useEffect(() => {
    if (phase !== 'taking') return;

    const onKey = (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const q = examQuestions[current];
      if (!q) return;

      const key = e.key.toUpperCase();
      if (['A', 'B', 'C', 'D'].includes(key)) {
        const idx = LETTERS.indexOf(key);
        if (idx < q.options.length) { e.preventDefault(); selectAnswer(q.id, key); }
        return;
      }
      if (['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx < q.options.length) { e.preventDefault(); selectAnswer(q.id, LETTERS[idx]); }
        return;
      }
      if (e.key === 'ArrowLeft')  { e.preventDefault(); goPrev(); }
      if (e.key === 'ArrowRight') { e.preventDefault(); goNext(); }
      if (e.key.toLowerCase() === 'f') { e.preventDefault(); toggleFlag(); }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setConfirmSubmit(true); }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, examQuestions, current, selectAnswer, goPrev, goNext, toggleFlag]);

  // ============================================================
  //  RENDER: loading / error
  // ============================================================
  if (loading) {
    return (
      <main className="exam-state">
        <div className="spinner" style={{ width: 34, height: 34 }} />
        <p>Đang tải câu hỏi…</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="exam-setup" id="exam-page">
        <ErrorPanel error={error} />
        <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center' }}>
          <Link to="/" className="btn btn-ghost">Về trang chủ</Link>
        </div>
      </main>
    );
  }

  // ============================================================
  //  RENDER: SETUP
  // ============================================================
  if (phase === 'setup') {
    const maxCount = pool.length;

    return (
      <main className="exam-setup" id="exam-page">
        <section className="setup-head anim-fadeup">
          <span className="badge badge-purple">Phase 2 · Exam Mode</span>
          <h1 className="setup-title font-display">
            Cấu hình <span className="text-gradient">bài thi</span>
          </h1>
          <p className="setup-sub">
            Có <strong>{questions.length}</strong> câu hỏi trong hệ thống ·
            {' '}<strong>{maxCount}</strong> câu khớp lựa chọn hiện tại
          </p>
        </section>

        {!isAuthenticated && (
          <div className="setup-warn glass-sm anim-fadeup">
            <span>🔓</span>
            <div>
              Bạn chưa đăng nhập — kết quả sẽ <strong>không được lưu</strong> vào lịch sử.{' '}
              <Link to="/login" className="inline-link">Đăng nhập ngay</Link>
            </div>
          </div>
        )}

        {missingAnswers > 0 && (
          <div className="setup-warn glass-sm anim-fadeup">
            <span>📝</span>
            <div>
              Có <strong>{missingAnswers}</strong> câu chưa nhập đáp án đúng nên không thể chấm điểm.
              {' '}Bỏ tick <em>&ldquo;Chỉ lấy câu đã có đáp án&rdquo;</em> nếu muốn xem đề, hoặc vào{' '}
              <Link to="/manage" className="inline-link">trang Quản lý</Link> để nhập đáp án.
            </div>
          </div>
        )}

        <section className="setup-card glass anim-fadeup" style={{ animationDelay: '0.06s' }}>
          {/* Bộ đề */}
          {stats.exams.length > 0 && (
            <div className="form-group">
              <label className="form-label">Bộ đề</label>
              <div className="count-chips" role="group" aria-label="Chọn bộ đề">
                <button
                  type="button"
                  className={`count-chip ${cfgExam === '' ? 'active' : ''}`}
                  onClick={() => setCfgExam('')}
                >
                  Tất cả câu hỏi
                </button>
                {stats.exams.map(ex => (
                  <button
                    key={ex.code}
                    type="button"
                    className={`count-chip chip-wide ${cfgExam === ex.code ? 'active' : ''}`}
                    onClick={() => { setCfgExam(ex.code); setCfgCount(999); setCfgShuffle(false); }}
                    title={ex.title}
                  >
                    {ex.title} · {ex.count} câu
                  </button>
                ))}
              </div>
              {cfgExam && (
                <span className="count-hint">
                  Làm nguyên đề: giữ thứ tự câu 1 → {pool.length}, nên tắt trộn câu.
                </span>
              )}
            </div>
          )}

          <div className="setup-grid">
            {/* Subject */}
            <div className="form-group">
              <label htmlFor="cfg-subject" className="form-label">Môn học</label>
              <select
                id="cfg-subject"
                className="form-select"
                value={cfgSubject}
                onChange={(e) => setCfgSubject(e.target.value)}
              >
                <option value="">Tất cả môn</option>
                {stats.subjects.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            {/* Difficulty */}
            <div className="form-group">
              <label htmlFor="cfg-diff" className="form-label">Độ khó</label>
              <select
                id="cfg-diff"
                className="form-select"
                value={cfgDiff}
                onChange={(e) => setCfgDiff(e.target.value)}
              >
                <option value="">Tất cả mức độ</option>
                {DIFFICULTIES.map(d => (
                  <option key={d} value={d}>{DIFFICULTY_META[d].icon} {DIFFICULTY_META[d].label}</option>
                ))}
              </select>
            </div>

            {/* Time limit */}
            <div className="form-group">
              <label htmlFor="cfg-time" className="form-label">Thời gian</label>
              <select
                id="cfg-time"
                className="form-select"
                value={cfgMinutes}
                onChange={(e) => setCfgMinutes(Number(e.target.value))}
              >
                {TIME_LIMIT_OPTIONS.map(t => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Question count */}
          <div className="form-group">
            <label className="form-label">Số câu hỏi</label>
            <div className="count-chips" role="group" aria-label="Số câu hỏi">
              {QUESTION_COUNT_OPTIONS.map(n => (
                <button
                  key={n}
                  type="button"
                  className={`count-chip ${cfgCount === n ? 'active' : ''}`}
                  disabled={maxCount === 0}
                  onClick={() => setCfgCount(n)}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                className={`count-chip ${cfgCount >= 999 ? 'active' : ''}`}
                disabled={maxCount === 0}
                onClick={() => setCfgCount(999)}
              >
                Tất cả
              </button>
            </div>
            <span className="count-hint">
              Sẽ dùng {Math.min(cfgCount, maxCount)} / {maxCount} câu khả dụng
            </span>
          </div>

          {/* Toggles */}
          <label className="setup-toggle">
            <input
              type="checkbox"
              checked={cfgShuffle}
              onChange={(e) => setCfgShuffle(e.target.checked)}
            />
            <span>Trộn thứ tự câu hỏi</span>
          </label>

          <label className="setup-toggle">
            <input
              type="checkbox"
              checked={cfgOnlyAnswered}
              onChange={(e) => setCfgOnlyAnswered(e.target.checked)}
            />
            <span>Chỉ lấy câu đã có đáp án (để chấm điểm được)</span>
          </label>

          <div className="setup-actions">
            <Link to="/history" className="btn btn-ghost">Xem lịch sử</Link>
            <button
              className="btn btn-primary btn-lg"
              onClick={startExam}
              disabled={maxCount === 0}
              id="btn-start-exam"
            >
              {maxCount === 0 ? 'Không có câu hỏi' : `Bắt đầu · ${Math.min(cfgCount, maxCount)} câu`}
            </button>
          </div>
        </section>

        <section className="setup-tips anim-fadeup" style={{ animationDelay: '0.12s' }}>
          <h2 className="tips-title font-display">Phím tắt khi làm bài</h2>
          <div className="tips-grid">
            <div className="tip"><kbd>A</kbd><kbd>B</kbd><kbd>C</kbd><kbd>D</kbd><span>Chọn đáp án</span></div>
            <div className="tip"><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>4</kbd><span>Chọn đáp án</span></div>
            <div className="tip"><kbd>←</kbd><kbd>→</kbd><span>Câu trước / sau</span></div>
            <div className="tip"><kbd>F</kbd><span>Đánh dấu câu hỏi</span></div>
            <div className="tip"><kbd>Ctrl</kbd>+<kbd>Enter</kbd><span>Nộp bài</span></div>
          </div>
        </section>
      </main>
    );
  }

  // ============================================================
  //  RENDER: TAKING
  // ============================================================
  const lowTime = remaining !== null && remaining <= warnAtSeconds;
  const criticalTime = remaining !== null && remaining <= 60;

  return (
    <main className="exam-run" id="exam-page">

      {/* ── Top bar ── */}
      <section className="exam-bar glass-dark">
        <div className="exam-bar-left">
          <span className="exam-progress-text">
            Câu <strong>{current + 1}</strong> / {examQuestions.length}
          </span>
          <div className="exam-progress-track" aria-hidden="true">
            <div
              className="exam-progress-fill"
              style={{ width: `${((current + 1) / examQuestions.length) * 100}%` }}
            />
          </div>
        </div>

        <div className="exam-bar-right">
          <span className="exam-answered">
            Đã trả lời: <strong>{answeredCount}</strong>/{examQuestions.length}
          </span>
          <div
            className={`exam-timer font-mono ${lowTime ? 'low' : ''} ${criticalTime ? 'critical' : ''}`}
            aria-live="polite"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
            </svg>
            {remaining !== null ? formatDuration(remaining) : formatDuration(elapsed)}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setConfirmQuit(true)}>Thoát</button>
          <button className="btn btn-success btn-sm" onClick={() => setConfirmSubmit(true)} disabled={submitting}>
            {submitting ? 'Đang nộp…' : 'Nộp bài'}
          </button>
        </div>
      </section>

      <div className="exam-body">
        {/* ── Question card ── */}
        <section className="exam-main">
          {activeQuestion && (
            <article className="q-card glass anim-fadein" key={activeQuestion.id}>
              <header className="q-card-head">
                <div className="q-card-meta">
                  <span className="badge badge-blue">{activeQuestion.subject}</span>
                  {activeQuestion.exam_code && activeQuestion.question_no && (
                    <span className="badge badge-purple">
                      {activeQuestion.exam_title || activeQuestion.exam_code} · Câu {activeQuestion.question_no}
                    </span>
                  )}
                  {!activeQuestion.exam_code && activeQuestion.chapter && (
                    <span className="q-card-chapter">{activeQuestion.chapter}</span>
                  )}
                  <span className={`badge badge-${activeQuestion.difficulty}`}>
                    {activeQuestion.difficulty}
                  </span>
                </div>
                <button
                  className={`flag-btn ${flagged[activeQuestion.id] ? 'active' : ''}`}
                  onClick={toggleFlag}
                  title="Đánh dấu để xem lại (F)"
                  aria-pressed={Boolean(flagged[activeQuestion.id])}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill={flagged[activeQuestion.id] ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>
                  </svg>
                  {flagged[activeQuestion.id] ? 'Đã đánh dấu' : 'Đánh dấu'}
                </button>
              </header>

              <h2 className="q-card-question">{activeQuestion.question}</h2>

              <QuestionImages images={activeQuestion.image_urls} refs={activeQuestion.refs} />

              <div className="q-options" role="radiogroup" aria-label="Chọn đáp án">
                {activeQuestion.options.map((opt, i) => {
                  const letter = LETTERS[i];
                  const selected = answers[activeQuestion.id] === letter;
                  return (
                    <button
                      key={letter}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`q-option ${selected ? 'selected' : ''}`}
                      onClick={() => selectAnswer(activeQuestion.id, letter)}
                    >
                      <span className="q-option-badge">{letter}</span>
                      <span className="q-option-text">{stripOptionPrefix(opt, letter) || opt}</span>
                    </button>
                  );
                })}
              </div>

              <footer className="q-card-nav">
                <button className="btn btn-ghost" onClick={goPrev} disabled={current === 0}>
                  ← Câu trước
                </button>
                {answers[activeQuestion.id] && (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => setAnswers(prev => {
                      const next = { ...prev };
                      delete next[activeQuestion.id];
                      return next;
                    })}
                  >
                    Bỏ chọn
                  </button>
                )}
                {current === examQuestions.length - 1 ? (
                  <button className="btn btn-success" onClick={() => setConfirmSubmit(true)} disabled={submitting}>
                    Nộp bài ✓
                  </button>
                ) : (
                  <button className="btn btn-primary" onClick={goNext}>Câu sau →</button>
                )}
              </footer>
            </article>
          )}
        </section>

        {/* ── Palette ── */}
        <aside className="exam-side glass-sm">
          <h3 className="side-title">Danh sách câu hỏi</h3>
          <div className="palette">
            {examQuestions.map((q, i) => {
              const isAnswered = Boolean(answers[q.id]);
              const isFlagged  = Boolean(flagged[q.id]);
              return (
                <button
                  key={q.id}
                  className={[
                    'palette-cell',
                    i === current ? 'current' : '',
                    isAnswered ? 'answered' : '',
                    isFlagged ? 'flagged' : '',
                  ].filter(Boolean).join(' ')}
                  onClick={() => setCurrent(i)}
                  aria-label={`Câu ${i + 1}${isAnswered ? ' (đã trả lời)' : ''}${isFlagged ? ' (đã đánh dấu)' : ''}`}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>

          <div className="palette-legend">
            <span><i className="dot answered" /> Đã trả lời</span>
            <span><i className="dot flagged" /> Đánh dấu</span>
            <span><i className="dot current" /> Đang xem</span>
          </div>

          <div className="side-summary">
            <div><span>Đã trả lời</span><strong>{answeredCount}</strong></div>
            <div><span>Chưa làm</span><strong>{examQuestions.length - answeredCount}</strong></div>
            <div><span>Đánh dấu</span><strong>{Object.keys(flagged).length}</strong></div>
            <div><span>Thời gian</span><strong className="font-mono">{formatDuration(elapsed)}</strong></div>
          </div>

          <button className="btn btn-success" style={{ width: '100%' }} onClick={() => setConfirmSubmit(true)} disabled={submitting}>
            {submitting ? 'Đang nộp…' : 'Nộp bài'}
          </button>
        </aside>
      </div>

      {/* ── Confirm submit ── */}
      <ConfirmModal
        isOpen={confirmSubmit}
        onClose={() => setConfirmSubmit(false)}
        onConfirm={() => submitExam(false)}
        title="Nộp bài thi"
        message={
          answeredCount < examQuestions.length
            ? `Bạn còn ${examQuestions.length - answeredCount} câu chưa trả lời. Những câu này sẽ bị tính là sai. Vẫn nộp bài?`
            : `Bạn đã trả lời hết ${examQuestions.length} câu. Nộp bài ngay?`
        }
        confirmLabel="Nộp bài"
        danger={answeredCount < examQuestions.length}
      />

      {/* ── Confirm quit ── */}
      <ConfirmModal
        isOpen={confirmQuit}
        onClose={() => setConfirmQuit(false)}
        onConfirm={() => { submittedRef.current = true; setPhase('setup'); }}
        title="Thoát bài thi"
        message="Toàn bộ câu trả lời sẽ bị mất và không được lưu. Bạn chắc chắn muốn thoát?"
        confirmLabel="Thoát"
        danger
      />
    </main>
  );
}