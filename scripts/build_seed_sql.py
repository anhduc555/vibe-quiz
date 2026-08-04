#!/usr/bin/env python3
# ============================================================
#  build_seed_sql.py  —  Sinh SQL import 120 câu vào Supabase
#
#  Chạy:  python scripts/build_seed_sql.py
#  Output: sql/seed-exams.sql
#
#  Yêu cầu: đã chạy extract_exams.py (có scripts/out/exams.json)
#  và đã chạy sql/schema.sql + sql/migration-exams.sql trên Supabase.
# ============================================================

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "scripts" / "out" / "exams.json"
DST = ROOT / "sql" / "seed-exams.sql"

SUBJECT = "Macroeconomics"


def q(s: str | None) -> str:
    """Escape literal SQL."""
    if s is None:
        return "null"
    return "'" + str(s).replace("'", "''") + "'"


def jq(obj) -> str:
    """JSON literal → jsonb."""
    return "'" + json.dumps(obj, ensure_ascii=False).replace("'", "''") + "'::jsonb"


def main():
    data = json.loads(SRC.read_text(encoding="utf-8"))
    data.sort(key=lambda x: (x["exam_code"], x["question_no"]))

    lines = [
        "-- ============================================================",
        "--  seed-exams.sql  —  120 câu hỏi từ 2 bộ đề PDF",
        "--  TỰ ĐỘNG SINH bởi scripts/build_seed_sql.py — đừng sửa tay.",
        "--",
        "--  CÁCH DÙNG (Supabase → SQL Editor → New query → Run):",
        "--    1. sql/schema.sql",
        "--    2. sql/migration-exams.sql",
        "--    3. file này",
        "--",
        "--  Chạy lại an toàn: dùng ON CONFLICT (exam_code, question_no)",
        "--  nên câu hỏi được cập nhật thay vì nhân bản. Đáp án (answer)",
        "--  và giải thích đã nhập tay sẽ được GIỮ NGUYÊN.",
        "-- ============================================================",
        "",
        "begin;",
        "",
    ]

    for exam_code in sorted({x["exam_code"] for x in data}):
        rows = [x for x in data if x["exam_code"] == exam_code]
        title = rows[0]["exam_title"]
        lines.append(f"-- ── {exam_code}: {title} ({len(rows)} câu) ──")
        lines.append(
            "insert into public.questions "
            "(subject, chapter, exam_code, exam_title, question_no, "
            "question, options, answer, explanation, difficulty, image_urls, refs) values"
        )

        values = []
        for r in rows:
            chapter = f"{title} · Câu {r['question_no']}"
            values.append(
                "  ("
                f"{q(SUBJECT)}, {q(chapter)}, {q(r['exam_code'])}, {q(r['exam_title'])}, "
                f"{r['question_no']}, {q(r['question'])}, {jq(r['options'])}, "
                f"null, null, 'medium', {jq(r['images'])}, {jq(r['references'])}"
                ")"
            )
        lines.append(",\n".join(values))
        lines.append("on conflict (exam_code, question_no) do update set")
        lines.append("  subject     = excluded.subject,")
        lines.append("  chapter     = excluded.chapter,")
        lines.append("  exam_title  = excluded.exam_title,")
        lines.append("  question    = excluded.question,")
        lines.append("  options     = excluded.options,")
        lines.append("  image_urls  = excluded.image_urls,")
        lines.append("  refs        = excluded.refs,")
        lines.append("  updated_at  = now();")
        lines.append("")

    lines += [
        "commit;",
        "",
        "-- ============================================================",
        "--  Kiểm tra sau khi import",
        "-- ============================================================",
        "select",
        "  exam_code,",
        "  count(*)                                                as so_cau,",
        "  count(*) filter (where jsonb_array_length(image_urls) > 0) as co_anh,",
        "  count(*) filter (where answer is not null)               as da_co_dap_an",
        "from public.questions",
        "where exam_code is not null",
        "group by exam_code",
        "order by exam_code;",
        "",
        "-- ============================================================",
        "--  NHẬP ĐÁP ÁN (đề PDF gốc không kèm answer key)",
        "--  Cách 1 — qua web: /manage → Sửa từng câu → chọn đáp án đúng.",
        "--  Cách 2 — hàng loạt bằng SQL, ví dụ 10 câu đầu của đề 1:",
        "--",
        "--    update public.questions as t set answer = v.ans",
        "--    from (values",
        "--      ('exam-v1', 1,'B'), ('exam-v1', 2,'C'), ('exam-v1', 3,'C'),",
        "--      ('exam-v1', 4,'B'), ('exam-v1', 5,'B'), ('exam-v1', 6,'A'),",
        "--      ('exam-v1', 7,'D'), ('exam-v1', 8,'A'), ('exam-v1', 9,'A'),",
        "--      ('exam-v1',10,'C')",
        "--    ) as v(code, no, ans)",
        "--    where t.exam_code = v.code and t.question_no = v.no;",
        "--",
        "--  (Các giá trị trên chỉ là MẪU CÚ PHÁP — hãy thay bằng đáp án",
        "--   đúng theo tài liệu của bạn.)",
        "-- ============================================================",
    ]

    DST.write_text("\n".join(lines), encoding="utf-8")

    n_img = sum(1 for x in data if x["images"])
    size_kb = DST.stat().st_size / 1024
    print(f"Da sinh {DST.relative_to(ROOT)}")
    print(f"  {len(data)} cau | {n_img} cau co anh | {size_kb:.0f} KB")


if __name__ == "__main__":
    main()