// ============================================================
//  QuestionForm.jsx  —  Create / Edit question form
//
//  Props:
//    mode         {'create'|'edit'}
//    initialData  {object|null}   — câu hỏi hiện tại khi sửa
//    subjects     {string[]}      — gợi ý danh sách môn đã có
//    onSubmit     {function}      — nhận payload đã chuẩn hoá
//    onClose      {function}
//    isLoading    {boolean}
// ============================================================

import { useState, useEffect } from 'react';
import { DIFFICULTY_META, normalizeOptions, stripOptionPrefix } from '../lib/constants';
import './QuestionForm.css';

const EMPTY_FORM = {
  subject:     '',
  chapter:     '',
  question:    '',
  option_a:    '',
  option_b:    '',
  option_c:    '',
  option_d:    '',
  answer:      '',
  explanation: '',
  difficulty:  'medium',
};

export default function QuestionForm({
  mode = 'create',
  initialData = null,
  subjects = [],
  onSubmit,
  onClose,
  isLoading = false,
}) {

  // ── Form state ─────────────────────────────────────────────
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});

  // Pre-fill when editing
  useEffect(() => {
    if (mode === 'edit' && initialData) {
      // options lưu dạng array: ["A. text", "B. text", ...]
      const opts = normalizeOptions(initialData.options);
      setForm({
        subject:     initialData.subject     || '',
        chapter:     initialData.chapter     || '',
        question:    initialData.question    || '',
        option_a:    stripOptionPrefix(opts[0] || '', 'A'),
        option_b:    stripOptionPrefix(opts[1] || '', 'B'),
        option_c:    stripOptionPrefix(opts[2] || '', 'C'),
        option_d:    stripOptionPrefix(opts[3] || '', 'D'),
        answer:      initialData.answer      || '',
        explanation: initialData.explanation || '',
        difficulty:  initialData.difficulty  || 'medium',
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setErrors({});
  }, [mode, initialData]);

  // ── Field change handler ───────────────────────────────────
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  };

  // ── Client-side validation ─────────────────────────────────
  const validate = () => {
    const e = {};
    if (!form.subject.trim())   e.subject   = 'Bắt buộc nhập môn học';
    if (!form.question.trim())  e.question  = 'Bắt buộc nhập nội dung câu hỏi';
    if (!form.option_a.trim())  e.option_a  = 'Bắt buộc';
    if (!form.option_b.trim())  e.option_b  = 'Bắt buộc';
    if (!form.option_c.trim())  e.option_c  = 'Bắt buộc';
    if (!form.option_d.trim())  e.option_d  = 'Bắt buộc';
    if (!form.answer)           e.answer    = 'Chọn đáp án đúng';
    return e;
  };

  // ── Submit handler (wires UI to parent SELF CODE) ──────────
  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    // Shape the payload to match the DB schema
    const payload = {
      subject:     form.subject.trim(),
      chapter:     form.chapter.trim(),
      question:    form.question.trim(),
      options: [
        `A. ${form.option_a.trim()}`,
        `B. ${form.option_b.trim()}`,
        `C. ${form.option_c.trim()}`,
        `D. ${form.option_d.trim()}`,
      ],
      answer:      form.answer,
      explanation: form.explanation.trim(),
      difficulty:  form.difficulty,
    };

    // Giữ nguyên metadata của bộ đề khi sửa (ảnh, mã đề, số câu)
    if (mode === 'edit' && initialData) {
      if (initialData.image_urls) payload.image_urls = initialData.image_urls;
      if (initialData.refs)       payload.refs       = initialData.refs;
      if (initialData.exam_code)  payload.exam_code  = initialData.exam_code;
      if (initialData.exam_title) payload.exam_title = initialData.exam_title;
      if (initialData.question_no) payload.question_no = initialData.question_no;
    }

    onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="question-form" noValidate>

      {/* Metadata bộ đề (chỉ hiện khi sửa câu từ đề PDF) */}
      {mode === 'edit' && initialData?.exam_code && (
        <div className="qf-exam-note">
          <span className="badge badge-purple">
            {initialData.exam_title || initialData.exam_code} · Câu {initialData.question_no}
          </span>
          {initialData.image_urls?.length > 0 && (
            <span className="qf-img-note">🖼 {initialData.image_urls.length} hình đính kèm (giữ nguyên)</span>
          )}
        </div>
      )}

      {/* Row 1: Subject + Chapter */}
      <div className="form-row">
        <div className="form-group">
          <label htmlFor="qf-subject" className="form-label">Môn học *</label>
          <input
            id="qf-subject"
            name="subject"
            className={`form-input ${errors.subject ? 'input-error' : ''}`}
            value={form.subject}
            onChange={handleChange}
            placeholder="VD: Macroeconomics"
            list="subject-suggestions"
          />
          <datalist id="subject-suggestions">
            {subjects.map(s => <option key={s} value={s}/>)}
          </datalist>
          {errors.subject && <span className="field-error">{errors.subject}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="qf-chapter" className="form-label">Chương / Chủ đề</label>
          <input
            id="qf-chapter"
            name="chapter"
            className="form-input"
            value={form.chapter}
            onChange={handleChange}
            placeholder="VD: Chapter 3: GDP"
          />
        </div>
      </div>

      {/* Question text */}
      <div className="form-group">
        <label htmlFor="qf-question" className="form-label">Nội dung câu hỏi *</label>
        <textarea
          id="qf-question"
          name="question"
          className={`form-textarea ${errors.question ? 'input-error' : ''}`}
          rows={3}
          value={form.question}
          onChange={handleChange}
          placeholder="Nhập đầy đủ nội dung câu hỏi…"
        />
        {errors.question && <span className="field-error">{errors.question}</span>}
      </div>

      {/* Options A–D */}
      <div className="form-section-label">Các phương án trả lời</div>
      <div className="options-grid">
        {['a','b','c','d'].map(letter => (
          <div key={letter} className={`form-group option-group ${form.answer === letter.toUpperCase() ? 'option-selected' : ''}`}>
            <label htmlFor={`qf-option-${letter}`} className="form-label option-label">
              <span className="option-badge">{letter.toUpperCase()}</span>
              {errors[`option_${letter}`] && <span className="field-error inline-error">{errors[`option_${letter}`]}</span>}
            </label>
            <input
              id={`qf-option-${letter}`}
              name={`option_${letter}`}
              className={`form-input ${errors[`option_${letter}`] ? 'input-error' : ''}`}
              value={form[`option_${letter}`]}
              onChange={handleChange}
              placeholder={`Nội dung phương án ${letter.toUpperCase()}…`}
            />
          </div>
        ))}
      </div>

      {/* Row: Correct Answer + Difficulty */}
      <div className="form-row">
        <div className="form-group">
          <label htmlFor="qf-answer" className="form-label">Đáp án đúng *</label>
          <select
            id="qf-answer"
            name="answer"
            className={`form-select ${errors.answer ? 'input-error' : ''}`}
            value={form.answer}
            onChange={handleChange}
          >
            <option value="">— Chọn —</option>
            <option value="A">A</option>
            <option value="B">B</option>
            <option value="C">C</option>
            <option value="D">D</option>
          </select>
          {errors.answer && <span className="field-error">{errors.answer}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="qf-difficulty" className="form-label">Độ khó</label>
          <select
            id="qf-difficulty"
            name="difficulty"
            className="form-select"
            value={form.difficulty}
            onChange={handleChange}
          >
            {Object.entries(DIFFICULTY_META).map(([key, meta]) => (
              <option key={key} value={key}>{meta.icon} {meta.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Explanation */}
      <div className="form-group">
        <label htmlFor="qf-explanation" className="form-label">Giải thích (không bắt buộc)</label>
        <textarea
          id="qf-explanation"
          name="explanation"
          className="form-textarea"
          rows={2}
          value={form.explanation}
          onChange={handleChange}
          placeholder="Giải thích vì sao đáp án này đúng…"
        />
      </div>

      {/* Actions */}
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={isLoading}>
          Huỷ
        </button>
        <button type="submit" className="btn btn-primary" disabled={isLoading} id={`qf-submit-${mode}`}>
          {isLoading
            ? <><span className="spinner" style={{width:16,height:16}}/>Đang lưu…</>
            : mode === 'create' ? '+ Tạo câu hỏi' : '✓ Lưu thay đổi'
          }
        </button>
      </div>

    </form>
  );
}
