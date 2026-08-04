-- ============================================================
--  migration-exams.sql  —  Mở rộng bảng questions cho bộ đề
--
--  CHẠY SAU sql/schema.sql, trong Supabase → SQL Editor → Run.
--  An toàn khi chạy lại nhiều lần.
--
--  Thêm:
--    exam_code    text     — mã bộ đề (vd 'exam-v1')
--    exam_title   text     — tên hiển thị của bộ đề
--    question_no  int      — số thứ tự câu trong đề
--    image_urls   jsonb    — mảng đường dẫn ảnh Figure/Table
--    references_  jsonb    — mảng nhãn tham chiếu (figure-34-9…)
--  Và cho phép `answer` NULL (đề PDF không kèm đáp án).
-- ============================================================

alter table public.questions add column if not exists exam_code   text;
alter table public.questions add column if not exists exam_title  text;
alter table public.questions add column if not exists question_no int;
alter table public.questions add column if not exists image_urls  jsonb not null default '[]'::jsonb;
alter table public.questions add column if not exists refs        jsonb not null default '[]'::jsonb;

-- Cho phép answer NULL (chưa có đáp án chính thức)
do $$
begin
  alter table public.questions alter column answer drop not null;
exception when others then
  raise notice 'answer da nullable hoac khong the doi: %', sqlerrm;
end $$;

-- CHECK cũ không cho NULL → thay bằng bản chấp nhận NULL
do $$
begin
  if exists (select 1 from pg_constraint where conname = 'questions_answer_check') then
    alter table public.questions drop constraint questions_answer_check;
  end if;
  alter table public.questions
    add constraint questions_answer_check
    check (answer is null or answer in ('A','B','C','D'));
exception when others then
  raise notice 'Bo qua questions_answer_check: %', sqlerrm;
end $$;

-- Mỗi câu trong một đề là duy nhất → import lại không tạo bản trùng
create unique index if not exists questions_exam_no_uniq
  on public.questions (exam_code, question_no)
  where exam_code is not null and question_no is not null;

create index if not exists questions_exam_code_idx on public.questions (exam_code);

-- ============================================================
--  Kết quả
-- ============================================================
select
  count(*)                                              as total_questions,
  count(*) filter (where exam_code is not null)          as from_exams,
  count(*) filter (where jsonb_array_length(image_urls) > 0) as with_images,
  count(*) filter (where answer is null)                 as chua_co_dap_an
from public.questions;