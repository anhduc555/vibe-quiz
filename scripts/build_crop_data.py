#!/usr/bin/env python3
# ============================================================
#  build_crop_data.py  —  Nap 98 anh de bai vao web
#
#  Doc scripts/out/crops.json roi sinh 2 dau ra:
#
#   1. src/data/exam-crops.js
#        Ban do  "exam-v1:9" -> { image, refs }.
#        useQuestions.js doc ban do nay va thay image_urls cua cau
#        tuong ung -> WEB HIEN ANH MOI NGAY, khong can cho DB.
#
#   2. sql/images-exams.sql
#        Cap nhat cot image_urls/refs tren Supabase cho dung 98 cau
#        (nguon su that lau dai). Dan vao SQL Editor va Run, hoac
#        chay: npm run images:push
#
#  Chay: python scripts/build_crop_data.py
# ============================================================

import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CROPS = ROOT / "scripts" / "out" / "crops.json"
JS_DST = ROOT / "src" / "data" / "exam-crops.js"
SQL_DST = ROOT / "sql" / "images-exams.sql"


def q(s: str) -> str:
    return "'" + str(s).replace("'", "''") + "'"


def jq(obj) -> str:
    return "'" + json.dumps(obj, ensure_ascii=False).replace("'", "''") + "'::jsonb"


def build_js(rows: list[dict]) -> str:
    per_exam: dict[str, int] = defaultdict(int)
    for r in rows:
        per_exam[r["exam_code"]] += 1
    counts = " · ".join(f"{k}: {v} câu" for k, v in sorted(per_exam.items()))

    lines = [
        "// ============================================================",
        "//  exam-crops.js  —  Ảnh đề bài cắt riêng cho từng câu hỏi",
        "//",
        "//  TỰ ĐỘNG SINH bởi scripts/build_crop_data.py — đừng sửa tay.",
        "//  Muốn cắt lại:  npm run crops:build",
        "//",
        f"//  {len(rows)} ảnh ({counts}).",
        "//  Mỗi ảnh chứa ĐÚNG hình/bảng + câu dẫn của riêng câu đó,",
        "//  không có tiêu đề 'Question N' và không có đáp án A–D.",
        "//",
        "//  useQuestions.js dùng bản đồ này để thay image_urls lấy từ DB,",
        "//  nên web hiện ảnh mới ngay cả khi Supabase chưa được cập nhật.",
        "// ============================================================",
        "",
        "export const EXAM_CROPS = {",
    ]
    for r in sorted(rows, key=lambda x: (x["exam_code"], x["question_no"])):
        key = f"{r['exam_code']}:{r['question_no']}"
        refs = ", ".join(f"'{x}'" for x in r["references"])
        lines.append(
            f"  '{key}': {{ image: '{r['image']}', refs: [{refs}] }},"
        )
    lines += [
        "};",
        "",
        "/** Ảnh đề bài của một câu, hoặc null nếu câu đó không có hình/bảng. */",
        "export function cropFor(examCode, questionNo) {",
        "  if (!examCode || questionNo == null) return null;",
        "  return EXAM_CROPS[`${examCode}:${Number(questionNo)}`] || null;",
        "}",
        "",
    ]
    return "\n".join(lines)


def build_sql(rows: list[dict]) -> str:
    lines = [
        "-- ============================================================",
        "--  images-exams.sql  —  Gán ảnh đề bài (cắt theo từng câu)",
        "--  TỰ ĐỘNG SINH bởi scripts/build_crop_data.py — đừng sửa tay.",
        "--",
        "--  Mỗi ảnh chỉ chứa hình/bảng + câu dẫn của DUY NHẤT câu đó,",
        f"--  tổng {len(rows)} câu có hình trên 2 bộ đề.",
        "--",
        "--  CÁCH DÙNG: Supabase → SQL Editor → New query → dán → Run.",
        "--  Chạy lại bao nhiêu lần cũng an toàn (chỉ UPDATE, không INSERT).",
        "-- ============================================================",
        "",
        "begin;",
        "",
        "update public.questions as t",
        "set image_urls = v.imgs,",
        "    refs       = v.refs,",
        "    updated_at = now()",
        "from (values",
    ]
    vals = [
        f"  ({q(r['exam_code'])}, {r['question_no']}, "
        f"{jq([r['image']])}, {jq(r['references'])})"
        for r in sorted(rows, key=lambda x: (x["exam_code"], x["question_no"]))
    ]
    lines.append(",\n".join(vals))
    lines += [
        ") as v(code, no, imgs, refs)",
        "where t.exam_code = v.code and t.question_no = v.no;",
        "",
        "commit;",
        "",
        "-- ── Kiểm tra sau khi chạy ──────────────────────────────────",
        "select",
        "  exam_code,",
        "  count(*)                                                     as so_cau,",
        "  count(*) filter (where jsonb_array_length(image_urls) > 0)    as co_anh,",
        "  count(*) filter (where image_urls::text like '%-prompt.png%') as anh_moi",
        "from public.questions",
        "where exam_code is not null",
        "group by exam_code",
        "order by exam_code;",
        "",
    ]
    return "\n".join(lines)


def main() -> None:
    rows = json.loads(CROPS.read_text(encoding="utf-8"))
    missing = [r["image"] for r in rows if not (ROOT / "public" / r["image"].lstrip("/")).exists()]
    if missing:
        raise SystemExit(f"! thieu {len(missing)} file anh, vd: {missing[:3]}")

    JS_DST.parent.mkdir(parents=True, exist_ok=True)
    JS_DST.write_text(build_js(rows), encoding="utf-8")
    SQL_DST.write_text(build_sql(rows), encoding="utf-8")

    print(f"Da sinh {JS_DST.relative_to(ROOT).as_posix()}  ({len(rows)} cau)")
    print(f"Da sinh {SQL_DST.relative_to(ROOT).as_posix()}  "
          f"({SQL_DST.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()