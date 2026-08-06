// ============================================================
//  ReviewPage.jsx  —  Tra đáp án & lời giải (không cần làm bài)
//  Route: /review
//
//  Dùng để ôn tập: chọn bộ đề, xem đề bài + hình, hiện đáp án và
//  lời giải chi tiết. Có tìm kiếm (theo chữ hoặc số câu), lọc
//  riêng các câu cần đối chiếu hình, và chế độ "tự kiểm tra"
//  (ẩn hết đáp án rồi mở từng câu).
// ============================================================

import { useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuestions } from '../hooks/useQuestions';
import ErrorPanel from '../components/ErrorPanel';
import QuestionImages from '../components/QuestionImages';
import { LETTERS, stripOptionPrefix } from '../lib/constants';
import './ReviewPage.css';

const CHECK_TAG = '[CẦN ĐỐI CHIẾU HÌNH]';

export default function ReviewPage() {
  const { questions, loading, error, stats } = useQuestions();

  const [examCode, setExamCode]       = useState('');
  const [search, setSearch]           = useState('');
  const [revealAll, setRevealAll]     = useState(true);
  const [opened, setOpened]           = useState({});
  const [onlyFlagged, setOnlyFlagged] = useState(false);

  // Mặc định chọn bộ đề đầu tiên khi dữ liệu về
  useEffect(() => {
    if (!examCode && stats.exams.length > 0) setExamCode(stats.exams[0].code);
  }, [stats.exams, examCode]);

  const list = useMemo(() => {
    const term = search.trim().toLowerCase();
    return questions
      .filter((q) => {
        if (!q.exam_code) return false;
        if (examCode && q.exam_code !== examCode) return false;
        if (onlyFlagged && !q.explanation?.includes(CHECK_TAG)) return false;
        if (!term) return true;
        if (/^\d+$/.test(term) && String(q.question_no) === term) return true;
        return (
          q.question?.toLowerCase().includes(term) ||
          q.explanation?.toLowerCase().includes(term) ||
          (q.refs || []).some((r) => String(r).toLowerCase().includes(term))
        );
      })
      .sort((a, b) => (a.question_no || 0) - (b.question_no || 0));
  }, [questions, examCode, search, onlyFlagged]);

  const summary = useMemo(() => {
    const scoped = questions.filter(
      (q) => q.exam_code && (!examCode || q.exam_code === examCode)
    );
    return {
      total:     scoped.length,
      answered:  scoped.filter((q) => q.answer).length,
      explained: scoped.filter((q) => q.explanation).length,
      flagged:   scoped.filter((q) => q.explanation?.includes(CHECK_TAG)).length,
    };
  }, [questions, examCode]);

  const isOpen = (q) => revealAll || Boolean(opened[q.id]);

  const toggleOne = (id) =>
    setOpened((prev) => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = true;
      return next;
    });

  /** Tách phần ghi chú "cần đối chiếu hình" ra khỏi lời giải */
  const splitExplain = (text) => {
    if (!text) return { body: '', note: '' };
    const i = text.indexOf(CHECK_TAG);
    if (i === -1) return { body: text, note: '' };
    return {
      body: text.slice(0, i).trim(),
      note: text.slice(i + CHECK_TAG.length).trim(),
    };
  };

  // ── Loading / error / empty ────────────────────────────────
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
      <main className="review-page" id="review-page">
        <ErrorPanel error={error} />
        <Link to="/" className="btn btn-ghost">Về trang chủ</Link>
      </main>
    );
  }

  if (stats.exams.length === 0) {
    return (
      <main className="exam-state">
        <div className="state-card glass anim-popin">
          <div className="state-icon">📚</div>
          <h1 className="font-display">Chưa có bộ đề nào</h1>
          <p>
            Nạp câu hỏi bằng <code>sql/seed-exams.sql</code>, sau đó nạp đáp án
            bằng <code>npm run answers</code>.
          </p>
          <Link to="/" className="btn btn-primary">Về trang chủ</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="review-page" id="review-page">

      {/* ── Hero ── */}
      <section className="review-hero anim-fadeup">
        <span className="badge badge-green">Ôn tập</span>
        <h1 className="review-h1 font-display">
          Đáp án &amp; <span className="text-gradient">lời giải</span>
        </h1>
        <p className="review-sub">
          {summary.total} câu · <strong>{summary.answered}</strong> có đáp án ·{' '}
          <strong>{summary.explained}</strong> có lời giải
          {summary.flagged > 0 && (
            <> · <strong>{summary.flagged}</strong> cần đối chiếu hình</>
          )}
        </p>
      </section>

      {summary.answered < summary.total && (
        <div className="review-warn glass-sm anim-fadeup">
          <span>📝</span>
          <div>
            Còn <strong>{summary.total - summary.answered}</strong> câu chưa có đáp án
            trong database. Chạy <code>npm run answers</code> hoặc dán{' '}
            <code>sql/answers-exams.sql</code> vào Supabase SQL Editor.
          </div>
        </div>
      )}

      {/* ── Toolbar ── */}
      <section className="review-toolbar glass anim-fadeup" style={{ animationDelay: '0.05s' }}>
        <div className="rt-exams" role="group" aria-label="Chọn bộ đề">
          {stats.exams.map((ex) => (
            <button
              key={ex.code}
              type="button"
              className={`rt-chip ${examCode === ex.code ? 'active' : ''}`}
              onClick={() => setExamCode(ex.code)}
              title={ex.title}
            >
              {ex.title} · {ex.count} câu
            </button>
          ))}
          <button
            type="button"
            className={`rt-chip ${examCode === '' ? 'active' : ''}`}
            onClick={() => setExamCode('')}
          >
            Cả hai đề
          </button>
        </div>

        <div className="rt-row">
          <div className="rt-search">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              className="form-input"
              placeholder="Tìm theo nội dung, lời giải, hoặc số câu (vd: 42)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Tìm câu hỏi"
            />
            {search && (
              <button className="rt-clear" onClick={() => setSearch('')} aria-label="Xoá tìm kiếm">
                ×
              </button>
            )}
          </div>

          <label className="rt-toggle">
            <input
              type="checkbox"
              checked={revealAll}
              onChange={(e) => { setRevealAll(e.target.checked); setOpened({}); }}
            />
            <span>Hiện sẵn đáp án</span>
          </label>

          {summary.flagged > 0 && (
            <label className="rt-toggle">
              <input
                type="checkbox"
                checked={onlyFlagged}
                onChange={(e) => setOnlyFlagged(e.target.checked)}
              />
              <span>Chỉ câu cần đối chiếu hình</span>
            </label>
          )}

          <Link to="/exam" className="btn btn-primary btn-sm rt-cta">Làm bài thi</Link>
        </div>

        {!revealAll && (
          <p className="rt-hint">
            Chế độ tự kiểm tra: tự nghĩ đáp án trước, rồi bấm <em>&ldquo;Xem đáp án&rdquo;</em> ở từng câu.
          </p>
        )}
      </section>

      {/* ── Bảng đáp án nhanh ── */}
      {examCode && list.length > 0 && (
        <section className="review-key glass-sm anim-fadeup" style={{ animationDelay: '0.08s' }}>
          <h2 className="rk-title font-display">Bảng đáp án nhanh</h2>
          <div className="rk-grid">
            {list.map((q) => (
              <a key={q.id} href={`#q-${q.id}`} className="rk-cell" title={`Tới câu ${q.question_no}`}>
                <span className="rk-no font-mono">{q.question_no}</span>
                <span className={`rk-ans ${q.answer ? '' : 'rk-empty'}`}>{q.answer || '–'}</span>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* ── Danh sách câu hỏi ── */}
      {list.length === 0 ? (
        <div className="review-empty glass-sm">
          Không tìm thấy câu nào khớp. <button className="inline-link" onClick={() => { setSearch(''); setOnlyFlagged(false); }}>Xoá bộ lọc</button>
        </div>
      ) : (
        <section className="review-list">
          {list.map((q) => {
            const open = isOpen(q);
            const { body, note } = splitExplain(q.explanation);
            return (
              <article key={q.id} id={`q-${q.id}`} className="rv-card glass-sm">
                <header className="rv-head">
                  <span className="rv-no font-mono">Câu {q.question_no}</span>
                  {q.exam_title && <span className="badge badge-purple">{q.exam_title}</span>}
                  {(q.refs || []).map((r) => (
                    <span key={r} className="rv-ref font-mono">{r}</span>
                  ))}
                  {note && <span className="rv-flag" title="Cần mở hình để xác nhận">⚠ đối chiếu hình</span>}
                </header>

                <h3 className="rv-question">{q.question}</h3>

                <QuestionImages images={q.image_urls} refs={q.refs} />

                <ul className="rv-options">
                  {q.options.map((opt, i) => {
                    const letter = LETTERS[i];
                    const correct = open && q.answer === letter;
                    return (
                      <li key={letter} className={`rv-option ${correct ? 'is-correct' : ''}`}>
                        <span className="rv-badge">{letter}</span>
                        <span className="rv-text">{stripOptionPrefix(opt, letter) || opt}</span>
                        {correct && <span className="rv-tag">Đáp án đúng</span>}
                      </li>
                    );
                  })}
                </ul>

                {!open ? (
                  <button className="btn btn-ghost btn-sm rv-reveal" onClick={() => toggleOne(q.id)}>
                    Xem đáp án
                  </button>
                ) : (
                  <>
                    {!q.answer && (
                      <div className="rv-explain rv-missing">
                        Câu này chưa có đáp án trong database.
                      </div>
                    )}
                    {body && (
                      <div className="rv-explain">
                        <strong>Lời giải:</strong> {body}
                      </div>
                    )}
                    {note && (
                      <div className="rv-explain rv-note">
                        <strong>⚠ Cần đối chiếu hình:</strong> {note}
                      </div>
                    )}
                    {!revealAll && (
                      <button className="btn btn-ghost btn-sm rv-reveal" onClick={() => toggleOne(q.id)}>
                        Ẩn đáp án
                      </button>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}