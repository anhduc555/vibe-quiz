// ============================================================
//  ImportFileModal.jsx  —  Quét file (.txt/.md/.csv/.json/.docx/.pdf)
//  để tự động tạo câu hỏi hàng loạt.
//
//  Flow: chọn file → extractText (fileText.js) → parseQuestions
//        (questionParser.js) → preview + chọn câu hợp lệ → lưu
//        bằng createQuestions (bulk insert).
//
//  Props:
//    isOpen      {boolean}
//    onClose     {function}
//    subjects    {string[]}   — gợi ý môn học đã có
//    onImport    {function(rows)}  — nhận payload đã build, trả về Promise
// ============================================================

import { useState, useRef, useCallback } from 'react';
import Modal from './Modal';
import { ACCEPTED_EXTENSIONS, isAcceptedFile, extractText } from '../lib/fileText';
import { parseQuestions, validateDraft, draftToPayload } from '../lib/questionParser';
import { DIFFICULTY_META } from '../lib/constants';
import './ImportFileModal.css';

const STEP = { PICK: 'pick', PREVIEW: 'preview', DONE: 'done' };

export default function ImportFileModal({ isOpen, onClose, subjects = [], onImport }) {
  const [step, setStep]         = useState(STEP.PICK);
  const [busy, setBusy]         = useState(false);
  const [progress, setProgress] = useState(null); // { page, total } cho PDF
  const [fileErr, setFileErr]   = useState('');
  const [fileName, setFileName] = useState('');
  const [drafts, setDrafts]     = useState([]);
  const [subject, setSubject]   = useState('');
  const [examCode, setExamCode] = useState('');
  const [examTitle, setExamTitle] = useState('');
  const [result, setResult]     = useState(null); // { savedCount, failedCount, err }
  const inputRef = useRef(null);

  const reset = useCallback(() => {
    setStep(STEP.PICK);
    setBusy(false);
    setProgress(null);
    setFileErr('');
    setFileName('');
    setDrafts([]);
    setSubject('');
    setExamCode('');
    setExamTitle('');
    setResult(null);
    if (inputRef.current) inputRef.current.value = '';
  }, []);

  const handleClose = () => {
    if (busy) return;
    reset();
    onClose();
  };

  // ── 1. Chọn / xử lý file ────────────────────────────────────
  const handleFile = async (file) => {
    if (!file) return;
    setFileErr('');
    if (!isAcceptedFile(file)) {
      setFileErr(`Định dạng không được hỗ trợ. Dùng: ${ACCEPTED_EXTENSIONS.join(', ')}`);
      return;
    }

    setBusy(true);
    setFileName(file.name);
    setProgress(null);
    try {
      const text = await extractText(file, (page, total) => setProgress({ page, total }));
      const { drafts: parsed } = parseQuestions(text, file.name);
      if (parsed.length === 0) {
        setFileErr('Không tìm thấy câu hỏi nào trong file. Kiểm tra lại định dạng nội dung.');
        setBusy(false);
        return;
      }
      setDrafts(parsed);
      // Gợi ý môn học từ chapter đầu tiên nếu chưa chọn
      setStep(STEP.PREVIEW);
    } catch (err) {
      console.error('[ImportFileModal] extract/parse error:', err);
      setFileErr(err?.message || 'Không đọc được nội dung file.');
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const onInputChange = (e) => handleFile(e.target.files?.[0]);

  const onDrop = (e) => {
    e.preventDefault();
    if (busy) return;
    handleFile(e.dataTransfer.files?.[0]);
  };

  // ── 2. Preview / chỉnh sửa nhanh trước khi lưu ──────────────
  const toggleSelect = (id) => {
    setDrafts(prev => prev.map(d => (d._id === id ? { ...d, selected: !d.selected } : d)));
  };

  const toggleSelectAll = (checked) => {
    setDrafts(prev => prev.map(d => (d.issues.length === 0 ? { ...d, selected: checked } : d)));
  };

  const updateDraftField = (id, field, value) => {
    setDrafts(prev => prev.map(d => {
      if (d._id !== id) return d;
      const next = { ...d, [field]: value };
      next.issues = validateDraft(next);
      if (next.issues.length > 0) next.selected = false;
      return next;
    }));
  };

  const updateOption = (id, idx, value) => {
    setDrafts(prev => prev.map(d => {
      if (d._id !== id) return d;
      const options = [...d.options];
      options[idx] = value;
      const next = { ...d, options };
      next.issues = validateDraft(next);
      if (next.issues.length > 0) next.selected = false;
      return next;
    }));
  };

  const validCount    = drafts.filter(d => d.issues.length === 0).length;
  const selectedCount = drafts.filter(d => d.selected).length;
  const allSelected   = validCount > 0 && selectedCount === validCount;

  // ── 3. Lưu vào DB ───────────────────────────────────────────
  const handleImport = async () => {
    if (!subject.trim()) {
      setFileErr('Vui lòng chọn/nhập môn học cho các câu hỏi này.');
      return;
    }
    const selected = drafts.filter(d => d.selected && d.issues.length === 0);
    if (selected.length === 0) {
      setFileErr('Chưa chọn câu hỏi hợp lệ nào để lưu.');
      return;
    }
    setFileErr('');
    setBusy(true);
    try {
      const payloads = selected.map(d => draftToPayload(d, {
        subject: subject.trim(),
        examCode: examCode.trim() || null,
        examTitle: examTitle.trim() || null,
      }));
      const inserted = await onImport(payloads);
      setResult({ savedCount: inserted?.length ?? payloads.length, failedCount: 0 });
      setStep(STEP.DONE);
    } catch (err) {
      console.error('[ImportFileModal] import error:', err);
      const savedCount = err?.insertedCount ?? 0;
      setResult({
        savedCount,
        failedCount: selected.length - savedCount,
        err,
      });
      setStep(STEP.DONE);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="📄 Quét file để tạo câu hỏi"
      size={step === STEP.PREVIEW ? 'xl' : 'md'}
    >
      {/* ── Bước 1: chọn file ── */}
      {step === STEP.PICK && (
        <div className="import-pick">
          <div
            className={`import-dropzone ${busy ? 'is-busy' : ''}`}
            onDrop={onDrop}
            onDragOver={(e) => e.preventDefault()}
            onClick={() => !busy && inputRef.current?.click()}
            role="button"
            tabIndex={0}
          >
            {busy ? (
              <>
                <div className="spinner" style={{ width: 32, height: 32 }} />
                <p>
                  {progress ? `Đang đọc PDF: trang ${progress.page}/${progress.total}…` : 'Đang xử lý file…'}
                </p>
              </>
            ) : (
              <>
                <div className="import-icon">📁</div>
                <p><strong>Bấm để chọn file</strong> hoặc kéo-thả vào đây</p>
                <span className="import-hint">Hỗ trợ: {ACCEPTED_EXTENSIONS.join(', ')}</span>
              </>
            )}
          </div>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_EXTENSIONS.join(',')}
            onChange={onInputChange}
            hidden
          />

          {fileErr && <div className="import-error">⚠️ {fileErr}</div>}

          <div className="import-format-note">
            <strong>Định dạng text tự do được nhận diện:</strong>
            <pre>{`Câu 1: Nội dung câu hỏi?
A. Phương án 1
B. Phương án 2
C. Phương án 3
D. Phương án 4
Đáp án: B
Giải thích: ...`}</pre>
            <span>File .csv/.json có cột/khoá <code>question, A, B, C, D, answer</code> cũng được hỗ trợ.</span>
          </div>
        </div>
      )}

      {/* ── Bước 2: preview + chọn câu để lưu ── */}
      {step === STEP.PREVIEW && (
        <div className="import-preview">
          <div className="import-meta-row">
            <div className="form-group">
              <label className="form-label">Môn học *</label>
              <input
                className="form-input"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="VD: Macroeconomics"
                list="import-subject-suggestions"
              />
              <datalist id="import-subject-suggestions">
                {subjects.map(s => <option key={s} value={s} />)}
              </datalist>
            </div>
            <div className="form-group">
              <label className="form-label">Mã đề (không bắt buộc)</label>
              <input
                className="form-input"
                value={examCode}
                onChange={(e) => setExamCode(e.target.value)}
                placeholder="VD: v1"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Tên đề (không bắt buộc)</label>
              <input
                className="form-input"
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                placeholder="VD: Đề thi giữa kỳ"
              />
            </div>
          </div>

          <div className="import-summary">
            <span><strong>{fileName}</strong> — tìm được {drafts.length} câu, {validCount} hợp lệ</span>
            <label className="import-select-all">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={(e) => toggleSelectAll(e.target.checked)}
              />
              Chọn tất cả câu hợp lệ
            </label>
          </div>

          {fileErr && <div className="import-error">⚠️ {fileErr}</div>}

          <div className="import-draft-list">
            {drafts.map((d, idx) => (
              <div key={d._id} className={`import-draft ${d.issues.length ? 'has-issue' : ''} ${d.selected ? 'is-selected' : ''}`}>
                <div className="import-draft-head">
                  <label className="import-draft-checkbox">
                    <input
                      type="checkbox"
                      checked={d.selected}
                      disabled={d.issues.length > 0}
                      onChange={() => toggleSelect(d._id)}
                    />
                    <span>Câu {idx + 1}</span>
                  </label>
                  {d.issues.length > 0 && (
                    <span className="import-issue-badge" title={d.issues.join('; ')}>
                      ⚠️ {d.issues[0]}
                    </span>
                  )}
                </div>

                <textarea
                  className="form-textarea"
                  rows={2}
                  value={d.question}
                  onChange={(e) => updateDraftField(d._id, 'question', e.target.value)}
                  placeholder="Nội dung câu hỏi…"
                />

                <div className="import-options-grid">
                  {['A', 'B', 'C', 'D'].map((L, i) => (
                    <div key={L} className={`import-option ${d.answer === L ? 'is-answer' : ''}`}>
                      <span className="option-badge">{L}</span>
                      <input
                        className="form-input"
                        value={(d.options[i] || '').replace(new RegExp(`^${L}[.)]\\s*`), '')}
                        onChange={(e) => updateOption(d._id, i, `${L}. ${e.target.value}`)}
                        placeholder={`Phương án ${L}…`}
                      />
                      <button
                        type="button"
                        className={`import-answer-btn ${d.answer === L ? 'active' : ''}`}
                        title="Đặt làm đáp án đúng"
                        onClick={() => updateDraftField(d._id, 'answer', L)}
                      >
                        ✓
                      </button>
                    </div>
                  ))}
                </div>

                <div className="import-draft-footer">
                  <select
                    className="form-select"
                    value={d.difficulty}
                    onChange={(e) => updateDraftField(d._id, 'difficulty', e.target.value)}
                  >
                    {Object.entries(DIFFICULTY_META).map(([key, meta]) => (
                      <option key={key} value={key}>{meta.icon} {meta.label}</option>
                    ))}
                  </select>
                  <input
                    className="form-input"
                    value={d.chapter}
                    onChange={(e) => updateDraftField(d._id, 'chapter', e.target.value)}
                    placeholder="Chương / chủ đề (không bắt buộc)"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="import-actions">
            <button className="btn btn-ghost" onClick={reset} disabled={busy}>← Chọn file khác</button>
            <button
              className="btn btn-primary"
              onClick={handleImport}
              disabled={busy || selectedCount === 0}
            >
              {busy
                ? <><span className="spinner" style={{ width: 16, height: 16 }} />Đang lưu…</>
                : `+ Lưu ${selectedCount} câu hỏi đã chọn`}
            </button>
          </div>
        </div>
      )}

      {/* ── Bước 3: kết quả ── */}
      {step === STEP.DONE && result && (
        <div className="import-done">
          {result.failedCount === 0 ? (
            <div className="import-done-icon success">✅</div>
          ) : (
            <div className="import-done-icon warn">⚠️</div>
          )}
          <p>
            Đã lưu thành công <strong>{result.savedCount}</strong> câu hỏi.
            {result.failedCount > 0 && (
              <> Còn <strong>{result.failedCount}</strong> câu lưu thất bại: {result.err?.message}</>
            )}
          </p>
          <div className="import-actions">
            <button className="btn btn-ghost" onClick={reset}>Quét file khác</button>
            <button className="btn btn-primary" onClick={handleClose}>Đóng</button>
          </div>
        </div>
      )}
    </Modal>
  );
}
