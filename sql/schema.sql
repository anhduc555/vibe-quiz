-- ============================================================
--  QuizForge — Supabase setup script
--
--  CÁCH DÙNG:
--    Supabase Dashboard → SQL Editor → New query
--    → dán TOÀN BỘ file này → Run
--
--  An toàn khi chạy lại nhiều lần (idempotent) và an toàn với
--  database đã có bảng `questions` từ trước (tự bổ sung cột thiếu).
-- ============================================================

create extension if not exists "pgcrypto";

-- ============================================================
--  1. TABLE: questions
-- ============================================================
create table if not exists public.questions (
  id           uuid primary key default gen_random_uuid(),
  subject      text not null,
  chapter      text,
  question     text not null,
  options      jsonb not null default '[]'::jsonb,
  answer       text not null,
  explanation  text,
  difficulty   text not null default 'medium',
  created_by   uuid,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Bổ sung cột còn thiếu nếu bảng được tạo từ trước
alter table public.questions add column if not exists chapter     text;
alter table public.questions add column if not exists options     jsonb not null default '[]'::jsonb;
alter table public.questions add column if not exists explanation text;
alter table public.questions add column if not exists difficulty  text not null default 'medium';
alter table public.questions add column if not exists created_by  uuid;
alter table public.questions add column if not exists created_at  timestamptz not null default now();
alter table public.questions add column if not exists updated_at  timestamptz not null default now();

-- Đảm bảo `options` là jsonb (chuyển đổi nếu đang là text / text[])
do $$
declare
  col_type text;
begin
  select data_type into col_type
  from information_schema.columns
  where table_schema = 'public' and table_name = 'questions' and column_name = 'options';

  if col_type = 'ARRAY' then
    alter table public.questions
      alter column options type jsonb using to_jsonb(options);
  elsif col_type in ('text', 'character varying') then
    alter table public.questions
      alter column options type jsonb using
        case
          when options is null or btrim(options) = '' then '[]'::jsonb
          when btrim(options) like '[%' then options::jsonb
          else to_jsonb(array[options])
        end;
  end if;
end $$;

-- CHECK constraints (thêm nếu chưa có)
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'questions_answer_check') then
    alter table public.questions
      add constraint questions_answer_check check (answer in ('A','B','C','D'));
  end if;
exception when others then
  raise notice 'Bỏ qua questions_answer_check: % (có dữ liệu answer không thuộc A/B/C/D)', sqlerrm;
end $$;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'questions_difficulty_check') then
    alter table public.questions
      add constraint questions_difficulty_check check (difficulty in ('easy','medium','hard'));
  end if;
exception when others then
  raise notice 'Bỏ qua questions_difficulty_check: %', sqlerrm;
end $$;

create index if not exists questions_subject_idx    on public.questions (subject);
create index if not exists questions_difficulty_idx on public.questions (difficulty);
create index if not exists questions_created_at_idx on public.questions (created_at desc);

-- ============================================================
--  2. TABLE: profiles  (role: student | admin)
-- ============================================================
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  role        text not null default 'student' check (role in ('student','admin')),
  created_at  timestamptz not null default now()
);

-- ============================================================
--  3. TABLE: exam_sessions  (kết quả & phân tích)
--  answers = jsonb array snapshot:
--  [{ question_id, question, options, subject, chapter, difficulty,
--     correct, selected, is_correct, explanation }]
-- ============================================================
create table if not exists public.exam_sessions (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid references auth.users(id) on delete cascade,
  subject            text,
  difficulty         text,
  total_questions    int  not null default 0,
  correct_count      int  not null default 0,
  score              numeric(5,2) not null default 0,
  duration_seconds   int  not null default 0,
  time_limit_seconds int,
  answers            jsonb not null default '[]'::jsonb,
  created_at         timestamptz not null default now()
);

create index if not exists exam_sessions_user_idx on public.exam_sessions (user_id, created_at desc);

-- Khoá ngoại questions.created_by → auth.users (thêm nếu chưa có)
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'questions_created_by_fkey') then
    alter table public.questions
      add constraint questions_created_by_fkey
      foreign key (created_by) references auth.users(id) on delete set null;
  end if;
exception when others then
  raise notice 'Bỏ qua questions_created_by_fkey: %', sqlerrm;
end $$;

-- ============================================================
--  4. FUNCTIONS & TRIGGERS
-- ============================================================

-- Tự cập nhật updated_at
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists questions_touch_updated_at on public.questions;
create trigger questions_touch_updated_at
  before update on public.questions
  for each row execute function public.touch_updated_at();

-- Helper kiểm tra quyền admin (security definer để tránh đệ quy RLS)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

grant execute on function public.is_admin() to anon, authenticated;

-- Tự tạo profile khi có user mới.
-- ⚡ User ĐẦU TIÊN đăng ký sẽ tự động là 'admin', các user sau là 'student'.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  admin_exists boolean;
begin
  select exists (select 1 from public.profiles where role = 'admin') into admin_exists;

  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    case when admin_exists then 'student' else 'admin' end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill: tạo profile cho các user đã tồn tại trước khi có trigger
insert into public.profiles (id, email, full_name, role)
select
  u.id,
  u.email,
  coalesce(u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1)),
  'student'
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

-- Nếu chưa có admin nào, nâng user cũ nhất lên admin
do $$
begin
  if not exists (select 1 from public.profiles where role = 'admin') then
    update public.profiles
    set role = 'admin'
    where id = (select id from public.profiles order by created_at asc limit 1);
  end if;
end $$;

-- ============================================================
--  5. ROW LEVEL SECURITY
-- ============================================================
alter table public.profiles      enable row level security;
alter table public.questions     enable row level security;
alter table public.exam_sessions enable row level security;

-- ── profiles ──────────────────────────────────────────────
drop policy if exists "profiles_select_self"  on public.profiles;
create policy "profiles_select_self" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles
  for insert with check (id = auth.uid());

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_delete_admin" on public.profiles;
create policy "profiles_delete_admin" on public.profiles
  for delete using (public.is_admin());

-- ── questions: ai cũng đọc được, chỉ admin ghi ────────────
drop policy if exists "questions_read_all" on public.questions;
create policy "questions_read_all" on public.questions
  for select using (true);

drop policy if exists "questions_admin_insert" on public.questions;
create policy "questions_admin_insert" on public.questions
  for insert with check (public.is_admin());

drop policy if exists "questions_admin_update" on public.questions;
create policy "questions_admin_update" on public.questions
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "questions_admin_delete" on public.questions;
create policy "questions_admin_delete" on public.questions
  for delete using (public.is_admin());

-- ── exam_sessions: mỗi user chỉ thấy bài của mình ─────────
drop policy if exists "sessions_select_own" on public.exam_sessions;
create policy "sessions_select_own" on public.exam_sessions
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "sessions_insert_own" on public.exam_sessions;
create policy "sessions_insert_own" on public.exam_sessions
  for insert with check (user_id = auth.uid());

drop policy if exists "sessions_delete_own" on public.exam_sessions;
create policy "sessions_delete_own" on public.exam_sessions
  for delete using (user_id = auth.uid() or public.is_admin());

-- ============================================================
--  6. GRANTS (PostgREST cần quyền bảng; RLS vẫn kiểm soát dòng)
-- ============================================================
grant usage on schema public to anon, authenticated;

grant select                         on public.questions     to anon, authenticated;
grant insert, update, delete         on public.questions     to authenticated;
grant select, insert, update, delete on public.profiles      to authenticated;
grant select, insert, delete         on public.exam_sessions to authenticated;

-- ============================================================
--  7. REALTIME (để useQuestions tự cập nhật khi có thay đổi)
-- ============================================================
do $$
begin
  begin
    alter publication supabase_realtime add table public.questions;
  exception
    when duplicate_object then null;
    when undefined_object then raise notice 'Chưa có publication supabase_realtime — bỏ qua.';
  end;
end $$;

-- ============================================================
--  8. SEED — chỉ insert khi bảng questions còn trống
-- ============================================================
insert into public.questions (subject, chapter, question, options, answer, explanation, difficulty)
select * from (values
  ('Macroeconomics', 'Chapter 1: GDP & National Accounts',
   'Which of the following is NOT included in GDP?',
   '["A. Government expenditure on public services","B. Investment in new machinery by firms","C. Transfer payments like unemployment benefits","D. Net exports of goods and services"]'::jsonb,
   'C',
   'Transfer payments are not included in GDP because they do not represent production of goods or services — they simply redistribute purchasing power.',
   'medium'),
  ('Macroeconomics', 'Chapter 2: Inflation & CPI',
   'The Consumer Price Index (CPI) measures:',
   '["A. The total value of all goods produced in the economy","B. The average price level of a basket of consumer goods and services","C. The change in the price of a single commodity over time","D. The purchasing power of the currency relative to gold"]'::jsonb,
   'B',
   'CPI tracks the weighted average price of a representative basket of goods and services consumed by households.',
   'easy'),
  ('Macroeconomics', 'Chapter 3: Unemployment',
   'A factory worker loses their job because a robot now performs their task. This is an example of:',
   '["A. Frictional unemployment","B. Cyclical unemployment","C. Structural unemployment","D. Seasonal unemployment"]'::jsonb,
   'C',
   'Structural unemployment occurs when worker skills no longer match the needs of available jobs due to technological change.',
   'medium'),
  ('Macroeconomics', 'Chapter 4: Money & Banking',
   'The money multiplier is calculated as:',
   '["A. 1 / Reserve Ratio","B. Reserve Ratio / 1","C. Money Supply / GDP","D. Nominal Rate - Inflation Rate"]'::jsonb,
   'A',
   'The money multiplier = 1 / Reserve Ratio. A 10% reserve ratio gives a multiplier of 10.',
   'hard'),
  ('Macroeconomics', 'Chapter 5: Fiscal Policy',
   'Expansionary fiscal policy is characterized by:',
   '["A. Increasing taxes and cutting government spending","B. Reducing the money supply through open market operations","C. Increasing government spending and/or cutting taxes","D. Raising interest rates to control inflation"]'::jsonb,
   'C',
   'Expansionary fiscal policy uses increased government spending or tax cuts to stimulate aggregate demand.',
   'easy'),
  ('Microeconomics', 'Chapter 1: Supply & Demand',
   'If the price of a good rises and quantity demanded falls, the demand curve is:',
   '["A. Upward sloping","B. Downward sloping","C. Perfectly elastic","D. Perfectly inelastic"]'::jsonb,
   'B',
   'The law of demand states that as price increases, quantity demanded decreases — giving the demand curve a negative (downward) slope.',
   'easy'),
  ('Microeconomics', 'Chapter 2: Elasticity',
   'If a 10% increase in price leads to a 20% decrease in quantity demanded, the price elasticity of demand is:',
   '["A. 0.5 (inelastic)","B. 2.0 (elastic)","C. 1.0 (unit elastic)","D. 10.0 (perfectly elastic)"]'::jsonb,
   'B',
   'PED = % change in Qd / % change in P = -20% / 10% = -2. The absolute value is 2, which is elastic (> 1).',
   'medium')
) as seed(subject, chapter, question, options, answer, explanation, difficulty)
where not exists (select 1 from public.questions);

-- ============================================================
--  9. KẾT QUẢ
-- ============================================================
select
  (select count(*) from public.questions)     as questions,
  (select count(*) from public.profiles)      as profiles,
  (select count(*) from public.exam_sessions) as exam_sessions,
  (select count(*) from public.profiles where role = 'admin') as admins;

-- ============================================================
--  TIỆN ÍCH: nâng quyền admin thủ công
--  update public.profiles set role = 'admin' where email = 'you@example.com';
-- ============================================================