#!/usr/bin/env python3
# ============================================================
#  build_all_sql.py  —  Gộp migration + seed thành 1 file duy nhất
#
#  Chạy:  npm run exams:onefile
#  Output: sql/IMPORT-EXAMS.sql
#
#  Mục đích: chỉ cần dán 1 file vào Supabase SQL Editor là xong,
#  thay vì phải chạy 2 file theo thứ tự.
# ============================================================

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SQL = ROOT / "sql"
DST = SQL / "IMPORT-EXAMS.sql"

HEADER = """-- ============================================================
--  IMPORT-EXAMS.sql  —  NẠP 2 BỘ ĐỀ (120 CÂU + HÌNH) VÀO SUPABASE
--
--  ⚡ CHỈ CẦN CHẠY FILE NÀY LÀ XONG.
--
--  CÁCH DÙNG:
--    1. Mở Supabase Dashboard → SQL Editor → New query
--    2. Dán TOÀN BỘ file này vào
--    3. Bấm Run (hoặc Ctrl+Enter)
--    4. Xem bảng kết quả ở dưới cùng: phải thấy 120 câu
--
--  Yêu cầu: đã chạy sql/schema.sql trước đó (tạo 3 bảng).
--  An toàn khi chạy lại nhiều lần — đáp án đã nhập tay được giữ nguyên.
--
--  TỰ ĐỘNG SINH bởi scripts/build_all_sql.py — đừng sửa tay.
-- ============================================================

"""

PARTS = [
    ("PHẦN 1 / 2 — Mở rộng bảng questions", "migration-exams.sql"),
    ("PHẦN 2 / 2 — Nạp 120 câu hỏi", "seed-exams.sql"),
]


def strip_leading_comment(text: str) -> str:
    """Bỏ block comment tiêu đề ở đầu file (đã có header chung)."""
    lines = text.splitlines()
    i = 0
    while i < len(lines) and (lines[i].strip().startswith("--") or not lines[i].strip()):
        i += 1
    return "\n".join(lines[i:]).strip()


def main():
    out = [HEADER]

    for title, name in PARTS:
        src = SQL / name
        if not src.exists():
            raise SystemExit(f"Thiếu {src.relative_to(ROOT)} — chạy npm run exams:sql trước.")

        body = strip_leading_comment(src.read_text(encoding="utf-8"))

        out.append("-- " + "=" * 60)
        out.append(f"--  {title}")
        out.append("-- " + "=" * 60)
        out.append("")
        out.append(body)
        out.append("")
        out.append("")

    out.append("""-- ============================================================
--  ✅ KIỂM TRA KẾT QUẢ
--  Bảng dưới đây phải hiện 2 dòng, mỗi dòng 60 câu:
-- ============================================================
select
  exam_code                                                  as "Bộ đề",
  count(*)                                                   as "Số câu",
  count(*) filter (where jsonb_array_length(image_urls) > 0)  as "Câu có hình",
  count(*) filter (where answer is not null)                  as "Đã có đáp án"
from public.questions
where exam_code is not null
group by exam_code
order by exam_code;

-- ============================================================
--  BƯỚC TIẾP THEO: nhập đáp án đúng
--
--  PDF gốc không kèm answer key nên 120 câu đang có answer = NULL
--  → chưa chấm điểm được.
--
--  Cách 1 (khuyên dùng): vào web /manage → câu nào cột "Đáp án"
--  hiện dấu ? thì bấm Sửa → chọn A/B/C/D → Lưu.
--
--  Cách 2: nhập hàng loạt bằng SQL (thay đáp án theo tài liệu của bạn):
--
--    update public.questions as t set answer = v.ans
--    from (values
--      ('exam-v1',  1, 'B'),
--      ('exam-v1',  2, 'C'),
--      ('exam-v1',  3, 'C')
--      -- … thêm các câu còn lại
--    ) as v(code, no, ans)
--    where t.exam_code = v.code and t.question_no = v.no;
-- ============================================================
""")

    DST.write_text("\n".join(out), encoding="utf-8")
    kb = DST.stat().st_size / 1024
    print(f"Da tao {DST.relative_to(ROOT)}  ({kb:.0f} KB)")
    print("Dan toan bo file nay vao Supabase SQL Editor roi bam Run.")


if __name__ == "__main__":
    main()