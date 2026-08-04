-- ============================================================
--  QuizForge — Kiểm tra setup Supabase
--  Chạy trong SQL Editor SAU KHI đã chạy schema.sql.
--  Mỗi dòng kết quả có cột `status`: PASS hoặc FAIL.
-- ============================================================

-- 1. Ba bảng bắt buộc
select
  '1. Tables' as check_name,
  string_agg(t.table_name, ', ' order by t.table_name) as detail,
  case when count(*) = 3 then 'PASS' else 'FAIL — thiếu bảng, hãy chạy lại schema.sql' end as status
from information_schema.tables t
where t.table_schema = 'public'
  and t.table_name in ('questions', 'profiles', 'exam_sessions');

-- 2. Cột của bảng questions
select
  '2. questions columns' as check_name,
  string_agg(c.column_name, ', ' order by c.ordinal_position) as detail,
  case when count(*) = 11 then 'PASS' else 'FAIL — thiếu cột, chạy lại schema.sql' end as status
from information_schema.columns c
where c.table_schema = 'public' and c.table_name = 'questions'
  and c.column_name in ('id','subject','chapter','question','options','answer',
                        'explanation','difficulty','created_by','created_at','updated_at');

-- 3. Kiểu dữ liệu của options phải là jsonb
select
  '3. options is jsonb' as check_name,
  c.data_type as detail,
  case when c.data_type = 'jsonb' then 'PASS' else 'FAIL — options phải là jsonb' end as status
from information_schema.columns c
where c.table_schema = 'public' and c.table_name = 'questions' and c.column_name = 'options';

-- 4. RLS đã bật trên cả 3 bảng
select
  '4. RLS enabled' as check_name,
  string_agg(c.relname || '=' || c.relrowsecurity::text, ', ' order by c.relname) as detail,
  case when bool_and(c.relrowsecurity) then 'PASS' else 'FAIL — chạy lại schema.sql' end as status
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('questions', 'profiles', 'exam_sessions');

-- 5. Số policy trên mỗi bảng
select
  '5. Policies' as check_name,
  string_agg(x.tablename || '=' || x.cnt::text, ', ' order by x.tablename) as detail,
  case when min(x.cnt) >= 3 then 'PASS' else 'FAIL — thiếu policy' end as status
from (
  select tablename, count(*) as cnt
  from pg_policies
  where schemaname = 'public'
    and tablename in ('questions', 'profiles', 'exam_sessions')
  group by tablename
) x;

-- 6. Function is_admin + handle_new_user
select
  '6. Functions' as check_name,
  string_agg(p.proname, ', ' order by p.proname) as detail,
  case when count(*) = 3 then 'PASS' else 'FAIL — thiếu function' end as status
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('is_admin', 'handle_new_user', 'touch_updated_at');

-- 7. Trigger tạo profile tự động khi có user mới
select
  '7. Trigger on auth.users' as check_name,
  coalesce(string_agg(t.tgname, ', '), '(none)') as detail,
  case when count(*) >= 1 then 'PASS' else 'FAIL — thiếu trigger on_auth_user_created' end as status
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'auth' and c.relname = 'users'
  and t.tgname = 'on_auth_user_created';

-- 8. Realtime cho bảng questions
select
  '8. Realtime questions' as check_name,
  coalesce(string_agg(pt.pubname, ', '), '(none)') as detail,
  case when count(*) >= 1 then 'PASS' else 'WARN — realtime chưa bật (app vẫn chạy, chỉ không tự refresh)' end as status
from pg_publication_tables pt
where pt.schemaname = 'public' and pt.tablename = 'questions';

-- 9. Dữ liệu hiện có
select
  '9. Row counts' as check_name,
  format('questions=%s, profiles=%s, exam_sessions=%s, admins=%s',
    (select count(*) from public.questions),
    (select count(*) from public.profiles),
    (select count(*) from public.exam_sessions),
    (select count(*) from public.profiles where role = 'admin')) as detail,
  case when (select count(*) from public.questions) > 0
       then 'PASS'
       else 'WARN — chưa có câu hỏi nào, thêm qua trang Quản lý' end as status;

-- 10. Danh sách user & role
select
  '10. Users' as check_name,
  coalesce(string_agg(p.email || ' (' || p.role || ')', ', ' order by p.created_at), '(chưa có user)') as detail,
  case when count(*) filter (where p.role = 'admin') > 0
       then 'PASS'
       else 'WARN — chưa có admin. Đăng ký tài khoản đầu tiên hoặc chạy: update public.profiles set role=''admin'' where email=''<email>'';' end as status
from public.profiles p;