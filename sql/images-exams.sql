-- ============================================================
--  images-exams.sql  —  Gán ảnh đề bài (cắt theo từng câu)
--  TỰ ĐỘNG SINH bởi scripts/build_crop_data.py — đừng sửa tay.
--
--  Mỗi ảnh chỉ chứa hình/bảng + câu dẫn của DUY NHẤT câu đó,
--  tổng 98 câu có hình trên 2 bộ đề.
--
--  CÁCH DÙNG: Supabase → SQL Editor → New query → dán → Run.
--  Chạy lại bao nhiêu lần cũng an toàn (chỉ UPDATE, không INSERT).
-- ============================================================

begin;

update public.questions as t
set image_urls = v.imgs,
    refs       = v.refs,
    updated_at = now()
from (values
  ('exam-v1', 2, '["/exams/exam-v1/exam-v1-q02-prompt.png"]'::jsonb, '["table-23-7"]'::jsonb),
  ('exam-v1', 3, '["/exams/exam-v1/exam-v1-q03-prompt.png"]'::jsonb, '["figure-34-9"]'::jsonb),
  ('exam-v1', 4, '["/exams/exam-v1/exam-v1-q04-prompt.png"]'::jsonb, '["table-25-1"]'::jsonb),
  ('exam-v1', 5, '["/exams/exam-v1/exam-v1-q05-prompt.png"]'::jsonb, '["table-29-5"]'::jsonb),
  ('exam-v1', 6, '["/exams/exam-v1/exam-v1-q06-prompt.png"]'::jsonb, '["table-28-6"]'::jsonb),
  ('exam-v1', 7, '["/exams/exam-v1/exam-v1-q07-prompt.png"]'::jsonb, '["figure-34-1"]'::jsonb),
  ('exam-v1', 8, '["/exams/exam-v1/exam-v1-q08-prompt.png"]'::jsonb, '["figure-28-1"]'::jsonb),
  ('exam-v1', 9, '["/exams/exam-v1/exam-v1-q09-prompt.png"]'::jsonb, '["figure-33-8"]'::jsonb),
  ('exam-v1', 10, '["/exams/exam-v1/exam-v1-q10-prompt.png"]'::jsonb, '["figure-25-1"]'::jsonb),
  ('exam-v1', 11, '["/exams/exam-v1/exam-v1-q11-prompt.png"]'::jsonb, '["figure-32-7"]'::jsonb),
  ('exam-v1', 12, '["/exams/exam-v1/exam-v1-q12-prompt.png"]'::jsonb, '["figure-26-3"]'::jsonb),
  ('exam-v1', 14, '["/exams/exam-v1/exam-v1-q14-prompt.png"]'::jsonb, '["figure-30-2"]'::jsonb),
  ('exam-v1', 15, '["/exams/exam-v1/exam-v1-q15-prompt.png"]'::jsonb, '["table-24-10"]'::jsonb),
  ('exam-v1', 16, '["/exams/exam-v1/exam-v1-q16-prompt.png"]'::jsonb, '["table-24-12"]'::jsonb),
  ('exam-v1', 18, '["/exams/exam-v1/exam-v1-q18-prompt.png"]'::jsonb, '["table-23-6"]'::jsonb),
  ('exam-v1', 19, '["/exams/exam-v1/exam-v1-q19-prompt.png"]'::jsonb, '["table-23-1"]'::jsonb),
  ('exam-v1', 20, '["/exams/exam-v1/exam-v1-q20-prompt.png"]'::jsonb, '["figure-30-2"]'::jsonb),
  ('exam-v1', 21, '["/exams/exam-v1/exam-v1-q21-prompt.png"]'::jsonb, '["figure-32-5"]'::jsonb),
  ('exam-v1', 22, '["/exams/exam-v1/exam-v1-q22-prompt.png"]'::jsonb, '["figure-26-3"]'::jsonb),
  ('exam-v1', 23, '["/exams/exam-v1/exam-v1-q23-prompt.png"]'::jsonb, '["figure-32-5"]'::jsonb),
  ('exam-v1', 24, '["/exams/exam-v1/exam-v1-q24-prompt.png"]'::jsonb, '["table-23-5"]'::jsonb),
  ('exam-v1', 25, '["/exams/exam-v1/exam-v1-q25-prompt.png"]'::jsonb, '["table-29-9"]'::jsonb),
  ('exam-v1', 26, '["/exams/exam-v1/exam-v1-q26-prompt.png"]'::jsonb, '["table-29-9"]'::jsonb),
  ('exam-v1', 27, '["/exams/exam-v1/exam-v1-q27-prompt.png"]'::jsonb, '["figure-33-9"]'::jsonb),
  ('exam-v1', 29, '["/exams/exam-v1/exam-v1-q29-prompt.png"]'::jsonb, '["table-23-3"]'::jsonb),
  ('exam-v1', 30, '["/exams/exam-v1/exam-v1-q30-prompt.png"]'::jsonb, '["figure-28-3"]'::jsonb),
  ('exam-v1', 32, '["/exams/exam-v1/exam-v1-q32-prompt.png"]'::jsonb, '["figure-30-3"]'::jsonb),
  ('exam-v1', 34, '["/exams/exam-v1/exam-v1-q34-prompt.png"]'::jsonb, '["figure-33-6"]'::jsonb),
  ('exam-v1', 35, '["/exams/exam-v1/exam-v1-q35-prompt.png"]'::jsonb, '["figure-34-6"]'::jsonb),
  ('exam-v1', 36, '["/exams/exam-v1/exam-v1-q36-prompt.png"]'::jsonb, '["figure-30-1"]'::jsonb),
  ('exam-v1', 37, '["/exams/exam-v1/exam-v1-q37-prompt.png"]'::jsonb, '["figure-25-1"]'::jsonb),
  ('exam-v1', 40, '["/exams/exam-v1/exam-v1-q40-prompt.png"]'::jsonb, '["table-31-1"]'::jsonb),
  ('exam-v1', 41, '["/exams/exam-v1/exam-v1-q41-prompt.png"]'::jsonb, '["figure-28-3"]'::jsonb),
  ('exam-v1', 42, '["/exams/exam-v1/exam-v1-q42-prompt.png"]'::jsonb, '["figure-34-2"]'::jsonb),
  ('exam-v1', 43, '["/exams/exam-v1/exam-v1-q43-prompt.png"]'::jsonb, '["figure-26-4"]'::jsonb),
  ('exam-v1', 44, '["/exams/exam-v1/exam-v1-q44-prompt.png"]'::jsonb, '["figure-26-5"]'::jsonb),
  ('exam-v1', 45, '["/exams/exam-v1/exam-v1-q45-prompt.png"]'::jsonb, '["table-31-2"]'::jsonb),
  ('exam-v1', 46, '["/exams/exam-v1/exam-v1-q46-prompt.png"]'::jsonb, '["figure-32-3"]'::jsonb),
  ('exam-v1', 47, '["/exams/exam-v1/exam-v1-q47-prompt.png"]'::jsonb, '["table-24-6"]'::jsonb),
  ('exam-v1', 49, '["/exams/exam-v1/exam-v1-q49-prompt.png"]'::jsonb, '["figure-25-1"]'::jsonb),
  ('exam-v1', 50, '["/exams/exam-v1/exam-v1-q50-prompt.png"]'::jsonb, '["figure-30-3"]'::jsonb),
  ('exam-v1', 51, '["/exams/exam-v1/exam-v1-q51-prompt.png"]'::jsonb, '["figure-33-5"]'::jsonb),
  ('exam-v1', 53, '["/exams/exam-v1/exam-v1-q53-prompt.png"]'::jsonb, '["table-23-4"]'::jsonb),
  ('exam-v1', 55, '["/exams/exam-v1/exam-v1-q55-prompt.png"]'::jsonb, '["figure-26-3"]'::jsonb),
  ('exam-v1', 56, '["/exams/exam-v1/exam-v1-q56-prompt.png"]'::jsonb, '["figure-33-6"]'::jsonb),
  ('exam-v1', 57, '["/exams/exam-v1/exam-v1-q57-prompt.png"]'::jsonb, '["figure-32-4"]'::jsonb),
  ('exam-v1', 58, '["/exams/exam-v1/exam-v1-q58-prompt.png"]'::jsonb, '["figure-34-5"]'::jsonb),
  ('exam-v1', 59, '["/exams/exam-v1/exam-v1-q59-prompt.png"]'::jsonb, '["table-26-1"]'::jsonb),
  ('exam-v1', 60, '["/exams/exam-v1/exam-v1-q60-prompt.png"]'::jsonb, '["table-29-4"]'::jsonb),
  ('exam-v2', 1, '["/exams/exam-v2/exam-v2-q01-prompt.png"]'::jsonb, '["figure-32-3"]'::jsonb),
  ('exam-v2', 2, '["/exams/exam-v2/exam-v2-q02-prompt.png"]'::jsonb, '["table-23-4"]'::jsonb),
  ('exam-v2', 3, '["/exams/exam-v2/exam-v2-q03-prompt.png"]'::jsonb, '["table-26-3"]'::jsonb),
  ('exam-v2', 4, '["/exams/exam-v2/exam-v2-q04-prompt.png"]'::jsonb, '["figure-28-1"]'::jsonb),
  ('exam-v2', 5, '["/exams/exam-v2/exam-v2-q05-prompt.png"]'::jsonb, '["figure-34-3"]'::jsonb),
  ('exam-v2', 6, '["/exams/exam-v2/exam-v2-q06-prompt.png"]'::jsonb, '["figure-32-7"]'::jsonb),
  ('exam-v2', 7, '["/exams/exam-v2/exam-v2-q07-prompt.png"]'::jsonb, '["table-28-6"]'::jsonb),
  ('exam-v2', 8, '["/exams/exam-v2/exam-v2-q08-prompt.png"]'::jsonb, '["figure-32-7"]'::jsonb),
  ('exam-v2', 10, '["/exams/exam-v2/exam-v2-q10-prompt.png"]'::jsonb, '["table-28-7"]'::jsonb),
  ('exam-v2', 11, '["/exams/exam-v2/exam-v2-q11-prompt.png"]'::jsonb, '["table-24-4"]'::jsonb),
  ('exam-v2', 12, '["/exams/exam-v2/exam-v2-q12-prompt.png"]'::jsonb, '["figure-33-6"]'::jsonb),
  ('exam-v2', 13, '["/exams/exam-v2/exam-v2-q13-prompt.png"]'::jsonb, '["figure-25-1"]'::jsonb),
  ('exam-v2', 14, '["/exams/exam-v2/exam-v2-q14-prompt.png"]'::jsonb, '["table-24-8"]'::jsonb),
  ('exam-v2', 15, '["/exams/exam-v2/exam-v2-q15-prompt.png"]'::jsonb, '["figure-34-4"]'::jsonb),
  ('exam-v2', 16, '["/exams/exam-v2/exam-v2-q16-prompt.png"]'::jsonb, '["table-23-5"]'::jsonb),
  ('exam-v2', 17, '["/exams/exam-v2/exam-v2-q17-prompt.png"]'::jsonb, '["figure-33-5"]'::jsonb),
  ('exam-v2', 18, '["/exams/exam-v2/exam-v2-q18-prompt.png"]'::jsonb, '["figure-34-2"]'::jsonb),
  ('exam-v2', 20, '["/exams/exam-v2/exam-v2-q20-prompt.png"]'::jsonb, '["table-24-3"]'::jsonb),
  ('exam-v2', 21, '["/exams/exam-v2/exam-v2-q21-prompt.png"]'::jsonb, '["table-23-7"]'::jsonb),
  ('exam-v2', 22, '["/exams/exam-v2/exam-v2-q22-prompt.png"]'::jsonb, '["table-23-9"]'::jsonb),
  ('exam-v2', 23, '["/exams/exam-v2/exam-v2-q23-prompt.png"]'::jsonb, '["figure-26-4"]'::jsonb),
  ('exam-v2', 24, '["/exams/exam-v2/exam-v2-q24-prompt.png"]'::jsonb, '["figure-32-5"]'::jsonb),
  ('exam-v2', 25, '["/exams/exam-v2/exam-v2-q25-prompt.png"]'::jsonb, '["figure-33-8"]'::jsonb),
  ('exam-v2', 26, '["/exams/exam-v2/exam-v2-q26-prompt.png"]'::jsonb, '["table-29-2"]'::jsonb),
  ('exam-v2', 27, '["/exams/exam-v2/exam-v2-q27-prompt.png"]'::jsonb, '["table-23-7"]'::jsonb),
  ('exam-v2', 28, '["/exams/exam-v2/exam-v2-q28-prompt.png"]'::jsonb, '["figure-34-2"]'::jsonb),
  ('exam-v2', 29, '["/exams/exam-v2/exam-v2-q29-prompt.png"]'::jsonb, '["figure-26-3"]'::jsonb),
  ('exam-v2', 30, '["/exams/exam-v2/exam-v2-q30-prompt.png"]'::jsonb, '["figure-34-2"]'::jsonb),
  ('exam-v2', 32, '["/exams/exam-v2/exam-v2-q32-prompt.png"]'::jsonb, '["table-31-2"]'::jsonb),
  ('exam-v2', 33, '["/exams/exam-v2/exam-v2-q33-prompt.png"]'::jsonb, '["figure-25-1"]'::jsonb),
  ('exam-v2', 34, '["/exams/exam-v2/exam-v2-q34-prompt.png"]'::jsonb, '["figure-28-4"]'::jsonb),
  ('exam-v2', 35, '["/exams/exam-v2/exam-v2-q35-prompt.png"]'::jsonb, '["table-29-7"]'::jsonb),
  ('exam-v2', 37, '["/exams/exam-v2/exam-v2-q37-prompt.png"]'::jsonb, '["figure-33-6"]'::jsonb),
  ('exam-v2', 38, '["/exams/exam-v2/exam-v2-q38-prompt.png"]'::jsonb, '["figure-26-3"]'::jsonb),
  ('exam-v2', 40, '["/exams/exam-v2/exam-v2-q40-prompt.png"]'::jsonb, '["table-29-9"]'::jsonb),
  ('exam-v2', 42, '["/exams/exam-v2/exam-v2-q42-prompt.png"]'::jsonb, '["figure-30-2"]'::jsonb),
  ('exam-v2', 43, '["/exams/exam-v2/exam-v2-q43-prompt.png"]'::jsonb, '["figure-30-1"]'::jsonb),
  ('exam-v2', 45, '["/exams/exam-v2/exam-v2-q45-prompt.png"]'::jsonb, '["table-29-9"]'::jsonb),
  ('exam-v2', 46, '["/exams/exam-v2/exam-v2-q46-prompt.png"]'::jsonb, '["table-25-1"]'::jsonb),
  ('exam-v2', 47, '["/exams/exam-v2/exam-v2-q47-prompt.png"]'::jsonb, '["figure-30-3"]'::jsonb),
  ('exam-v2', 49, '["/exams/exam-v2/exam-v2-q49-prompt.png"]'::jsonb, '["table-23-6"]'::jsonb),
  ('exam-v2', 50, '["/exams/exam-v2/exam-v2-q50-prompt.png"]'::jsonb, '["figure-33-5"]'::jsonb),
  ('exam-v2', 51, '["/exams/exam-v2/exam-v2-q51-prompt.png"]'::jsonb, '["figure-25-1"]'::jsonb),
  ('exam-v2', 52, '["/exams/exam-v2/exam-v2-q52-prompt.png"]'::jsonb, '["figure-30-2"]'::jsonb),
  ('exam-v2', 53, '["/exams/exam-v2/exam-v2-q53-prompt.png"]'::jsonb, '["figure-30-2"]'::jsonb),
  ('exam-v2', 54, '["/exams/exam-v2/exam-v2-q54-prompt.png"]'::jsonb, '["table-26-1"]'::jsonb),
  ('exam-v2', 55, '["/exams/exam-v2/exam-v2-q55-prompt.png"]'::jsonb, '["figure-32-5"]'::jsonb),
  ('exam-v2', 58, '["/exams/exam-v2/exam-v2-q58-prompt.png"]'::jsonb, '["table-31-1"]'::jsonb),
  ('exam-v2', 59, '["/exams/exam-v2/exam-v2-q59-prompt.png"]'::jsonb, '["figure-26-4"]'::jsonb)
) as v(code, no, imgs, refs)
where t.exam_code = v.code and t.question_no = v.no;

commit;

-- ── Kiểm tra sau khi chạy ──────────────────────────────────
select
  exam_code,
  count(*)                                                     as so_cau,
  count(*) filter (where jsonb_array_length(image_urls) > 0)    as co_anh,
  count(*) filter (where image_urls::text like '%-prompt.png%') as anh_moi
from public.questions
where exam_code is not null
group by exam_code
order by exam_code;
