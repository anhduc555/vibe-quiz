// ============================================================
//  ManagePage.jsx  —  Admin CRUD panel (Phase 1, admin-only)
//  Xem / tìm / lọc / tạo / sửa / xoá câu hỏi (server-side filter).
// ============================================================

import { useState, useEffect, useRef } from 'react';
import { useQuestions } from '../hooks/useQuestions';
import { useToast } from '../hooks/useToast';
import Modal, { ConfirmModal } from '../components/Modal';
import QuestionForm from '../components/QuestionForm';
import ErrorPanel from '../components/ErrorPanel';
import QuestionImages from '../components/QuestionImages';
import ImportFileModal from '../components/ImportFileModal';
import { toErrorMessage } from '../lib/errors';
import { DIFFICULTIES, DIFFICULTY_META, formatDateTime } from '../lib/constants';
import './ManagePage.css';

export default function ManagePage() {
  const {
    questions, loading, error, stats,
    fetchQuestions, createQuestion, createQuestions, updateQuestion, deleteQuestion,
  } = useQuestions();
  const { showToast } = useToast();


  // ── Filter state ───────────────────────────────────────────
  const [search,     setSearch]     = useState('');
  const [filterSubj, setFilterSubj] = useState('');
  const [filterDiff, setFilterDiff] = useState('');

  // Danh sách môn giữ lại để select không bị rỗng khi đang filter
  const [subjectOptions, setSubjectOptions] = useState([]);
  useEffect(() => {
    if (!filterSubj && !filterDiff && !search && stats.subjects.length) {
      setSubjectOptions(stats.subjects);
    }
  }, [stats.subjects, filterSubj, filterDiff, search]);

  // ── Modal state ────────────────────────────────────────────
  const [formMode,   setFormMode]   = useState('create');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [previewTarget, setPreviewTarget] = useState(null);
  const [isSaving,   setIsSaving]   = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);


  // ── Server-side filter (debounce 350ms) ────────────────────
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return; }
    const t = setTimeout(() => {
      fetchQuestions({ subject: filterSubj, difficulty: filterDiff, search });
    }, 350);
    return () => clearTimeout(t);
  }, [search, filterSubj, filterDiff, fetchQuestions]);

  const clearFilters = () => { setSearch(''); setFilterSubj(''); setFilterDiff(''); };
  const hasFilters = Boolean(search || filterSubj || filterDiff);

  // ── Handlers ───────────────────────────────────────────────
  const openCreate = () => { setFormMode('create'); setEditTarget(null); setIsFormOpen(true); };
  const openEdit = (question) => { setFormMode('edit'); setEditTarget(question); setIsFormOpen(true); };

  const handleCreate = async (payload) => {
    setIsSaving(true);
    try {
      await createQuestion(payload);
      showToast('Đã tạo câu hỏi mới!', 'success');
      setIsFormOpen(false);
    } catch (err) {
      showToast(toErrorMessage(err), 'error', 7000);
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdate = async (payload) => {
    setIsSaving(true);
    try {
      await updateQuestion(editTarget.id, payload);
      showToast('Đã cập nhật câu hỏi!', 'success');
      setIsFormOpen(false);
    } catch (err) {
      showToast(toErrorMessage(err), 'error', 7000);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteQuestion(deleteTarget.id);
      showToast('Đã xoá câu hỏi.', 'success');
    } catch (err) {
      showToast(toErrorMessage(err), 'error', 7000);
    }
  };

  const handleImport = async (payloads) => {
    const inserted = await createQuestions(payloads);
    showToast(`Đã nhập ${inserted.length} câu hỏi từ file!`, 'success');
    return inserted;
  };


  // ── Render ─────────────────────────────────────────────────
  return (
    <main className="manage-page" id="manage-page">

      {/* ── Page Header ── */}
      <section className="manage-header anim-fadeup">
        <div>
          <h1 className="manage-title font-display">
            Quản lý <span className="text-gradient">câu hỏi</span>
          </h1>
          <p className="manage-subtitle">
            {loading ? 'Đang tải…' : `${questions.length} câu hỏi`}
            {hasFilters && !loading && ' (đang lọc)'}
            {!loading && stats.noAnswer > 0 && (
              <span className="warn-inline"> · {stats.noAnswer} câu chưa có đáp án</span>
            )}
          </p>
        </div>
        <div className="manage-header-actions">
          <button className="btn btn-ghost btn-lg" onClick={() => setIsImportOpen(true)} id="btn-import-file">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            Quét file
          </button>
          <button className="btn btn-primary btn-lg" onClick={openCreate} id="btn-create-question">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14"/>
            </svg>
            Câu hỏi mới
          </button>
        </div>
      </section>


      {error && (
        <ErrorPanel
          error={error}
          onRetry={() => fetchQuestions({ subject: filterSubj, difficulty: filterDiff, search })}
        />
      )}

      {/* ── Filter Bar ── */}
      <section className="filter-bar glass-sm anim-fadeup" style={{ animationDelay: '0.05s' }}>
        <div className="search-wrap">
          <svg className="search-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          <input
            id="search-input"
            type="search"
            className="form-input search-input"
            placeholder="Tìm theo nội dung câu hỏi hoặc chương…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Tìm câu hỏi"
          />
        </div>

        <select
          id="filter-subject"
          className="form-select filter-select"
          value={filterSubj}
          onChange={(e) => setFilterSubj(e.target.value)}
          aria-label="Lọc theo môn"
        >
          <option value="">Tất cả môn</option>
          {subjectOptions.map(s => <option key={s} value={s}>{s}</option>)}
        </select>

        <select
          id="filter-difficulty"
          className="form-select filter-select"
          value={filterDiff}
          onChange={(e) => setFilterDiff(e.target.value)}
          aria-label="Lọc theo độ khó"
        >
          <option value="">Tất cả độ khó</option>
          {DIFFICULTIES.map(d => (
            <option key={d} value={d}>{DIFFICULTY_META[d].icon} {DIFFICULTY_META[d].label}</option>
          ))}
        </select>

        {hasFilters && (
          <button className="btn btn-ghost btn-sm" onClick={clearFilters} id="btn-clear-filters">
            Xoá lọc
          </button>
        )}
      </section>

      {/* ── Bộ đề ── */}
      {stats.exams.length > 0 && (
        <section className="exam-filter anim-fadeup" style={{ animationDelay: '0.07s' }}>
          <span className="exam-filter-label">Bộ đề:</span>
          <button
            className={`review-filter ${!search && !filterSubj ? 'active' : ''}`}
            onClick={clearFilters}
          >
            Tất cả ({stats.total})
          </button>
          {stats.exams.map(ex => (
            <button
              key={ex.code}
              className="review-filter"
              onClick={() => setSearch(ex.title.split('·')[0].trim())}
              title={`Lọc theo ${ex.title}`}
            >
              {ex.title} ({ex.count})
            </button>
          ))}
        </section>
      )}

      {/* ── Stats row ── */}
      <div className="stats-row anim-fadeup" style={{ animationDelay: '0.1s' }}>
        {[
          { label: 'Tổng',       value: stats.total,  color: 'blue'  },
          { label: 'Dễ',         value: stats.easy,   color: 'green' },
          { label: 'Trung bình', value: stats.medium, color: 'gold'  },
          { label: 'Khó',        value: stats.hard,   color: 'red'   },
        ].map(stat => (
          <div key={stat.label} className={`stat-card glass-sm stat-${stat.color}`}>
            <span className="stat-value">{stat.value}</span>
            <span className="stat-label">{stat.label}</span>
          </div>
        ))}
      </div>

      {/* ── Question Table ── */}
      <section className="table-wrap glass anim-fadeup" style={{ animationDelay: '0.15s' }}>
        {loading ? (
          <div className="table-loading">
            <div className="spinner" style={{ width: 32, height: 32 }} />
            <span>Đang tải câu hỏi…</span>
          </div>
        ) : questions.length === 0 ? (
          <div className="table-empty">
            <div className="empty-icon">📭</div>
            <p>{hasFilters ? 'Không có câu hỏi nào khớp bộ lọc' : 'Chưa có câu hỏi nào'}</p>
            {hasFilters
              ? <button className="btn btn-ghost" onClick={clearFilters}>Xoá bộ lọc</button>
              : <button className="btn btn-primary" onClick={openCreate}>Tạo câu hỏi đầu tiên</button>}
          </div>
        ) : (
          <div className="table-scroll">
            <table className="q-table" role="table" aria-label="Danh sách câu hỏi">
              <thead>
                <tr>
                  <th style={{ width: '3rem' }}>#</th>
                  <th>Câu hỏi</th>
                  <th style={{ width: '8rem' }}>Môn</th>
                  <th style={{ width: '9rem' }}>Đề / Chương</th>
                  <th style={{ width: '4rem' }}>Hình</th>
                  <th style={{ width: '6rem' }}>Độ khó</th>
                  <th style={{ width: '4.5rem' }}>Đáp án</th>
                  <th style={{ width: '8rem' }}>Cập nhật</th>
                  <th style={{ width: '7.5rem' }}>Hành động</th>
                </tr>
              </thead>
              <tbody>
                {questions.map((q, idx) => (
                  <tr key={q.id} className="q-row anim-slidein" style={{ animationDelay: `${Math.min(idx, 12) * 0.03}s` }}>
                    <td className="q-num">{idx + 1}</td>
                    <td className="q-text">
                      <button
                        className="q-question-text"
                        title="Xem chi tiết"
                        onClick={() => setPreviewTarget(q)}
                      >
                        {q.question}
                      </button>
                    </td>
                    <td><span className="badge badge-blue">{q.subject}</span></td>
                    <td className="q-chapter" title={q.chapter || ''}>
                      {q.exam_code
                        ? <span className="badge badge-purple">{q.exam_code} · #{q.question_no}</span>
                        : (q.chapter?.split(':')[0] || '—')}
                    </td>
                    <td className="q-imgcount">
                      {q.image_urls?.length > 0
                        ? <span className="img-badge" title={`${q.image_urls.length} hình`}>🖼 {q.image_urls.length}</span>
                        : <span className="q-dash">—</span>}
                    </td>
                    <td><span className={`badge badge-${q.difficulty}`}>{q.difficulty}</span></td>
                    <td>
                      {q.answer
                        ? <span className="answer-badge">{q.answer}</span>
                        : <span className="answer-badge answer-missing" title="Chưa có đáp án">?</span>}
                    </td>
                    <td className="q-date">{formatDateTime(q.updated_at || q.created_at)}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="btn-icon btn-icon-view"
                          onClick={() => setPreviewTarget(q)}
                          title="Xem trước"
                          aria-label={`Xem câu hỏi ${idx + 1}`}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
                          </svg>
                        </button>
                        <button
                          className="btn-icon btn-icon-edit"
                          onClick={() => openEdit(q)}
                          title="Sửa"
                          aria-label={`Sửa câu hỏi ${idx + 1}`}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                          </svg>
                        </button>
                        <button
                          className="btn-icon btn-icon-delete"
                          onClick={() => setDeleteTarget(q)}
                          title="Xoá"
                          aria-label={`Xoá câu hỏi ${idx + 1}`}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ── Create / Edit Modal ── */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={formMode === 'create' ? '✦ Tạo câu hỏi mới' : '✎ Sửa câu hỏi'}
        size="lg"
      >
        <QuestionForm
          mode={formMode}
          initialData={editTarget}
          subjects={subjectOptions}
          onSubmit={formMode === 'create' ? handleCreate : handleUpdate}
          onClose={() => setIsFormOpen(false)}
          isLoading={isSaving}
        />
      </Modal>

      {/* ── Preview Modal ── */}
      <Modal
        isOpen={!!previewTarget}
        onClose={() => setPreviewTarget(null)}
        title="Xem trước câu hỏi"
        size="md"
      >
        {previewTarget && (
          <div className="preview">
            <div className="preview-meta">
              <span className="badge badge-blue">{previewTarget.subject}</span>
              <span className={`badge badge-${previewTarget.difficulty}`}>{previewTarget.difficulty}</span>
              {previewTarget.chapter && <span className="preview-chapter">{previewTarget.chapter}</span>}
            </div>
            <h3 className="preview-question">{previewTarget.question}</h3>

            {previewTarget.image_urls?.length > 0 && (
              <QuestionImages images={previewTarget.image_urls} refs={previewTarget.refs} />
            )}

            {!previewTarget.answer && (
              <div className="preview-warn">
                ⚠️ Câu này <strong>chưa có đáp án đúng</strong> — bấm “Sửa câu hỏi này” để chọn đáp án.
              </div>
            )}

            <ul className="preview-options">
              {previewTarget.options.map((opt, i) => {
                const letter = ['A', 'B', 'C', 'D'][i];
                const correct = previewTarget.answer === letter;
                return (
                  <li key={letter} className={`preview-option ${correct ? 'correct' : ''}`}>
                    <span className="po-badge">{letter}</span>
                    <span>{opt.replace(new RegExp(`^${letter}[.)]\\s*`), '')}</span>
                    {correct && <span className="po-tag">Đáp án đúng</span>}
                  </li>
                );
              })}
            </ul>
            {previewTarget.explanation && (
              <div className="preview-explain">
                <strong>Giải thích:</strong> {previewTarget.explanation}
              </div>
            )}
            <div className="preview-actions">
              <button className="btn btn-ghost" onClick={() => setPreviewTarget(null)}>Đóng</button>
              <button
                className="btn btn-primary"
                onClick={() => { const t = previewTarget; setPreviewTarget(null); openEdit(t); }}
              >
                Sửa câu hỏi này
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Delete Confirm Modal ── */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Xoá câu hỏi"
        message={`Câu hỏi này sẽ bị xoá vĩnh viễn khỏi database.\n\n"${deleteTarget?.question?.slice(0, 90)}${deleteTarget?.question?.length > 90 ? '…' : ''}"`}
        confirmLabel="Xoá vĩnh viễn"
        danger
      />

      {/* ── Import từ file ── */}
      <ImportFileModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        subjects={stats.subjects}
        onImport={handleImport}
      />

    </main>
  );
}

