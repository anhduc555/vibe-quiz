// ============================================================
//  questionParser.js — Text thô → mảng câu hỏi { question, options[4], answer, ... }
//
//  Hỗ trợ 3 nguồn:
//    1. JSON  : mảng object đã đúng shape
//    2. CSV   : header có các cột question/A/B/C/D/answer...
//    3. Text  : đề thi dạng tự do (txt/docx/pdf/md)
//
//  Định dạng text nhận diện được:
//    Câu 1: Nội dung câu hỏi?          (hoặc "Question 1.", "1.", "1)")
//    A. đáp án 1        (A) / A: / A- đều được
//    B. đáp án 2
//    C. đáp án 3
//    D. đáp án 4
//    Đáp án: B          (hoặc "Answer: B", "ĐA: B", đánh dấu * trước đáp án đúng)
//    Giải thích: ...    (hoặc "Explanation: ...")
// ============================================================

import { LETTERS, DIFFICULTIES } from './constants';

const QUESTION_RE = /^(?:c[âa]u|question|q|b[àa]i)?\s*#?\s*(\d{1,3})\s*[.):\]]\s*(.*)$/i;
const OPTION_RE   = /^\s*(\*)?\s*[([]?([A-Da-d])[)\].:,-]\s*(.+)$/;
const ANSWER_RE   = /^\s*(?:đáp\s*án|dap\s*an|đ\.?a|answer|ans|key|correct(?:\s*answer)?)\s*[:.\-]?\s*\(?([A-Da-d])\)?\s*$/i;
const EXPLAIN_RE  = /^\s*(?:giải\s*thích|giai\s*thich|explanation|explain|lý\s*do)\s*[:.\-]\s*(.*)$/i;
const CHAPTER_RE  = /^\s*(?:chương|chuong|chapter|phần|part)\s*[:.\-]?\s*(.+)$/i;
const DIFF_RE     = /^\s*(?:độ\s*khó|do\s*kho|difficulty|level)\s*[:.\-]\s*(.+)$/i;

function cleanLine(s) {
  return String(s || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizeDifficulty(raw) {
  const v = String(raw || '').toLowerCase().trim();
  if (DIFFICULTIES.includes(v)) return v;
  if (/dễ|de\b|easy|1/.test(v))  return 'easy';
  if (/khó|kho\b|hard|3/.test(v)) return 'hard';
  return 'medium';
}

/** Đảm bảo option có prefix "A. " để đồng bộ với dữ liệu sẵn có trong DB */
function withPrefix(letter, text) {
  const t = String(text || '').trim().replace(new RegExp(`^${letter}[.)\\]:,-]\\s*`, 'i'), '');
  return `${letter}. ${t}`;
}

// ── 1. JSON ─────────────────────────────────────────────────
function parseJson(text) {
  const data = JSON.parse(text);
  const arr = Array.isArray(data) ? data : (Array.isArray(data.questions) ? data.questions : null);
  if (!arr) throw new Error('JSON phải là một mảng câu hỏi hoặc { "questions": [...] }.');

  return arr.map((raw, i) => {
    let options = raw.options;
    if (!Array.isArray(options)) {
      options = LETTERS.map(L => raw[L] ?? raw[L.toLowerCase()]).filter(v => v != null);
    }
    options = options.map((o, idx) => withPrefix(LETTERS[idx] || '?', o));
    return normalizeDraft({
      question:    raw.question ?? raw.text ?? '',
      options,
      answer:      String(raw.answer ?? raw.correct ?? '').trim().toUpperCase().slice(0, 1),
      explanation: raw.explanation ?? '',
      chapter:     raw.chapter ?? '',
      difficulty:  normalizeDifficulty(raw.difficulty),
    }, i);
  });
}

// ── 2. CSV ──────────────────────────────────────────────────
function splitCsvLine(line) {
  const out = [];
  let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQ = false;
      } else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',' || ch === ';' || ch === '\t') { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out.map(s => s.trim());
}

function looksLikeCsv(text) {
  const first = text.split(/\r?\n/).find(l => l.trim());
  if (!first) return false;
  const head = first.toLowerCase();
  return /question|câu hỏi|cau hoi|noi dung/.test(head) && /(answer|đáp án|dap an|key)/.test(head);
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  const header = splitCsvLine(lines[0]).map(h => h.toLowerCase().replace(/\s+/g, ''));
  const idx = (...names) => header.findIndex(h => names.some(n => h === n || h.includes(n)));

  const iQ = idx('question', 'câuhỏi', 'cauhoi', 'noidung');
  const iA = idx('optiona', 'a');
  const iB = idx('optionb', 'b');
  const iC = idx('optionc', 'c');
  const iD = idx('optiond', 'd');
  const iAns = idx('answer', 'đápán', 'dapan', 'key', 'correct');
  const iExp = idx('explanation', 'giảithích', 'giaithich');
  const iCh  = idx('chapter', 'chương', 'chuong');
  const iDf  = idx('difficulty', 'độkhó', 'dokho', 'level');

  const out = [];
  for (let r = 1; r < lines.length; r++) {
    const c = splitCsvLine(lines[r]);
    if (!c[iQ]) continue;
    out.push(normalizeDraft({
      question:    c[iQ],
      options:     [iA, iB, iC, iD].map((i, k) => (i >= 0 ? withPrefix(LETTERS[k], c[i]) : '')),
      answer:      (c[iAns] || '').trim().toUpperCase().slice(0, 1),
      explanation: iExp >= 0 ? c[iExp] : '',
      chapter:     iCh  >= 0 ? c[iCh]  : '',
      difficulty:  normalizeDifficulty(iDf >= 0 ? c[iDf] : ''),
    }, out.length));
  }
  return out;
}

// ── 3. Text tự do ───────────────────────────────────────────
function parseFreeText(text) {
  const lines = text.split(/\r?\n/).map(cleanLine);
  const drafts = [];
  let cur = null;
  let chapter = '';
  let lastField = null; // 'question' | 'option' | 'explanation'

  const push = () => {
    if (cur && cur.question) {
      drafts.push(normalizeDraft(cur, drafts.length));
    }
    cur = null;
  };

  for (const line of lines) {
    if (!line) { lastField = null; continue; }

    const ch = line.match(CHAPTER_RE);
    if (ch && !cur) { chapter = ch[1].trim(); continue; }

    const qm = line.match(QUESTION_RE);
    // Chỉ coi là câu hỏi mới nếu có nội dung phía sau hoặc chưa có câu nào đang mở
    if (qm && (qm[2] || !cur)) {
      push();
      cur = {
        no: Number(qm[1]),
        question: qm[2] || '',
        options: [], answer: '', explanation: '', chapter,
        difficulty: 'medium',
      };
      lastField = 'question';
      continue;
    }

    if (!cur) continue;

    const am = line.match(ANSWER_RE);
    if (am) { cur.answer = am[1].toUpperCase(); lastField = null; continue; }

    const em = line.match(EXPLAIN_RE);
    if (em) { cur.explanation = em[1].trim(); lastField = 'explanation'; continue; }

    const dm = line.match(DIFF_RE);
    if (dm) { cur.difficulty = normalizeDifficulty(dm[1]); lastField = null; continue; }

    const om = line.match(OPTION_RE);
    // Chỉ nhận option nếu đúng thứ tự A,B,C,D tiếp theo (tránh nhầm câu dẫn)
    if (om) {
      const letter = om[2].toUpperCase();
      const expected = LETTERS[cur.options.length];
      if (letter === expected) {
        cur.options.push(withPrefix(letter, om[3]));
        if (om[1] === '*') cur.answer = letter; // đánh dấu * = đáp án đúng
        lastField = 'option';
        continue;
      }
    }

    // Dòng nối tiếp nội dung trước đó
    if (lastField === 'question')      cur.question    += ' ' + line;
    else if (lastField === 'option')   cur.options[cur.options.length - 1] += ' ' + line;
    else if (lastField === 'explanation') cur.explanation += ' ' + line;
  }
  push();
  return drafts;
}

// ── Chuẩn hoá + validate 1 draft ────────────────────────────
function normalizeDraft(raw, index) {
  const options = LETTERS.map((L, i) => {
    const v = raw.options?.[i];
    return v ? cleanLine(v) : '';
  });

  const issues = [];
  const question = cleanLine(raw.question);
  if (!question) issues.push('Thiếu nội dung câu hỏi');

  const filled = options.filter(Boolean).length;
  if (filled < 2) issues.push('Cần ít nhất 2 phương án');
  else if (filled < 4) issues.push(`Chỉ có ${filled}/4 phương án`);

  let answer = String(raw.answer || '').toUpperCase();
  if (!LETTERS.includes(answer)) { answer = ''; issues.push('Chưa xác định được đáp án'); }

  return {
    _id: `draft-${index}-${Math.random().toString(36).slice(2, 8)}`,
    no: raw.no ?? index + 1,
    question,
    options,
    answer,
    explanation: cleanLine(raw.explanation),
    chapter: cleanLine(raw.chapter),
    difficulty: normalizeDifficulty(raw.difficulty),
    issues,
    selected: issues.length === 0,
  };
}

/** Kiểm tra 1 draft đã đủ điều kiện lưu chưa (dùng lại sau khi user sửa tay) */
export function validateDraft(draft) {
  const issues = [];
  if (!cleanLine(draft.question)) issues.push('Thiếu nội dung câu hỏi');
  const filled = (draft.options || []).filter(o => cleanLine(o)).length;
  if (filled < 2) issues.push('Cần ít nhất 2 phương án');
  else if (filled < 4) issues.push(`Chỉ có ${filled}/4 phương án`);
  if (!LETTERS.includes(String(draft.answer || '').toUpperCase())) issues.push('Chưa xác định được đáp án');
  return issues;
}

/**
 * API chính: text thô + tên file → { drafts, format }
 */
export function parseQuestions(text, fileName = '') {
  const trimmed = String(text || '').trim();
  if (!trimmed) throw new Error('File rỗng hoặc không đọc được nội dung.');

  const lower = fileName.toLowerCase();
  if (lower.endsWith('.json') || /^[[{]/.test(trimmed)) {
    return { format: 'json', drafts: parseJson(trimmed) };
  }
  if (lower.endsWith('.csv') || looksLikeCsv(trimmed)) {
    return { format: 'csv', drafts: parseCsv(trimmed) };
  }
  return { format: 'text', drafts: parseFreeText(trimmed) };
}

/** Draft → payload insert vào bảng questions */
export function draftToPayload(draft, { subject, examCode, examTitle }) {
  const payload = {
    subject,
    chapter:     draft.chapter || null,
    question:    cleanLine(draft.question),
    options:     draft.options.filter(o => cleanLine(o)),
    answer:      String(draft.answer).toUpperCase(),
    explanation: draft.explanation || null,
    difficulty:  draft.difficulty || 'medium',
  };
  if (examCode)  { payload.exam_code = examCode; payload.question_no = draft.no; }
  if (examTitle) payload.exam_title = examTitle;
  return payload;
}