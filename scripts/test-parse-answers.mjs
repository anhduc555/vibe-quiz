#!/usr/bin/env node
// ============================================================
//  test-parse-answers.mjs — Kiểm tra bộ tách SQL của push-answers
//
//  Chạy: node scripts/test-parse-answers.mjs
//
//  push-answers.mjs dùng regex để đọc 120 dòng đáp án từ
//  sql/answers-exams.sql. File này kiểm tra regex đó tách đúng,
//  đặc biệt là phần lời giải có chứa dấu nháy escape ('').
//  Không cần kết nối Supabase.
// ============================================================

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const sql = readFileSync(resolve(process.cwd(), 'sql/answers-exams.sql'), 'utf8');

// PHẢI giống hệt regex trong push-answers.mjs
const ROW_RE = /\('(exam-v[12])',\s*(\d+),\s*'([A-D])',\s*'((?:[^']|'')*)'\)/g;

const rows = [];
for (const m of sql.matchAll(ROW_RE)) {
  rows.push({
    exam_code: m[1],
    question_no: Number(m[2]),
    answer: m[3],
    explanation: m[4].replace(/''/g, "'"),
  });
}

let ok = true;
const bad = (m) => { console.log('  ✕', m); ok = false; };

console.log(`1. Tách được ${rows.length} dòng`);
if (rows.length !== 120) bad('phải đúng 120 dòng');

for (const code of ['exam-v1', 'exam-v2']) {
  const nos = rows.filter(r => r.exam_code === code).map(r => r.question_no).sort((a, b) => a - b);
  const missing = [];
  for (let i = 1; i <= 60; i++) if (!nos.includes(i)) missing.push(i);
  const dupes = nos.filter((n, i) => nos.indexOf(n) !== i);
  if (missing.length) bad(`${code} thiếu câu ${missing.join(',')}`);
  else if (dupes.length) bad(`${code} trùng câu ${dupes.join(',')}`);
  else console.log(`   ${code}: đủ câu 1..60`);
}

console.log('2. Kiểm tra nội dung');
const badAns = rows.filter(r => !'ABCD'.includes(r.answer));
if (badAns.length) bad(`${badAns.length} đáp án không thuộc A/B/C/D`);

const empty = rows.filter(r => !r.explanation || r.explanation.length < 30);
if (empty.length) bad(`${empty.length} lời giải trống/quá ngắn: ${empty.slice(0, 3).map(r => r.exam_code + 'Q' + r.question_no).join(', ')}`);
else console.log('   Mọi lời giải đều có nội dung (>= 30 ký tự)');

// Sau khi un-escape, không được còn '' và không được đứt giữa câu
const stillEscaped = rows.filter(r => r.explanation.includes("''"));
if (stillEscaped.length) bad(`${stillEscaped.length} lời giải còn dấu nháy đôi ''`);
else console.log('   Đã un-escape dấu nháy đúng');

const truncated = rows.filter(r => /[(（]$/.test(r.explanation.trim()));
if (truncated.length) bad(`${truncated.length} lời giải có dấu hiệu bị cắt giữa câu`);

console.log('3. Vài mẫu để mắt người soát');
for (const key of [['exam-v1', 19], ['exam-v1', 47], ['exam-v2', 57]]) {
  const r = rows.find(x => x.exam_code === key[0] && x.question_no === key[1]);
  if (!r) { bad(`không thấy ${key[0]} Q${key[1]}`); continue; }
  console.log(`   ${r.exam_code} Q${r.question_no} = ${r.answer}`);
  console.log(`     ${r.explanation.slice(0, 100)}…`);
}

const dist = rows.reduce((a, r) => ({ ...a, [r.answer]: (a[r.answer] || 0) + 1 }), {});
console.log('4. Phân bố đáp án:', Object.entries(dist).sort().map(([k, v]) => `${k}=${v}`).join(' '));

console.log('\nKẾT QUẢ:', ok ? 'HỢP LỆ' : 'CÓ LỖI');
process.exit(ok ? 0 : 1);