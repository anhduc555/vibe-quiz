#!/usr/bin/env python3
# ============================================================
#  verify_answers.py — Kiểm tra file sql/answers-exams.sql
#
#  Chạy:  python scripts/verify_answers.py
#
#  Kiểm tra:
#    1. Đủ 120 câu, đúng số hiệu 1..60 cho mỗi đề, không trùng/thiếu.
#    2. Đáp án chỉ thuộc A/B/C/D.
#    3. Cân bằng dấu nháy trong SQL (escape đúng), cân bằng ngoặc.
#    4. Mọi (exam_code, question_no) đều tồn tại trong exams.json.
#    5. Câu TRÙNG NỘI DUNG giữa 2 đề phải có CÙNG đáp án.
# ============================================================

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SQL = ROOT / "sql" / "answers-exams.sql"
EXAMS = ROOT / "scripts" / "out" / "exams.json"

ROW_RE = re.compile(r"^\s*\('(exam-v[12])',\s*(\d+),\s*'([A-D])',\s*'(.*)'\)[,;]?\s*$")

LIGATURE = {"\x1c": "fi", "\x1d": "fl", "\x1e": "ffi", "\x1f": "ffl", "\x0e": "ff"}


def norm(s):
    for a, b in LIGATURE.items():
        s = s.replace(a, b)
    return re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()


def main():
    ok = True
    text = SQL.read_text(encoding="utf-8")

    # ---- 1. Thu thập các dòng đáp án ----
    rows = {}
    for line in text.splitlines():
        m = ROW_RE.match(line)
        if m:
            code, no, ans, expl = m.group(1), int(m.group(2)), m.group(3), m.group(4)
            key = (code, no)
            if key in rows:
                print(f"LOI: trung dong {key}")
                ok = False
            rows[key] = (ans, expl)

    print(f"1. So dong dap an doc duoc: {len(rows)}")
    if len(rows) != 120:
        print("   LOI: phai dung 120 dong")
        ok = False

    for code in ("exam-v1", "exam-v2"):
        nos = sorted(n for c, n in rows if c == code)
        missing = [n for n in range(1, 61) if n not in nos]
        if missing:
            print(f"   LOI {code}: thieu cau {missing}")
            ok = False
        else:
            print(f"   {code}: du cau 1..60")

    # ---- 2. Đáp án hợp lệ ----
    bad = [k for k, (a, _) in rows.items() if a not in "ABCD"]
    print(f"2. Dap an ngoai A/B/C/D: {len(bad)}")
    if bad:
        print("   LOI:", bad)
        ok = False

    # ---- 3. Escape dấu nháy + ngoặc ----
    body = text.split("begin;", 1)[1].split("commit;", 1)[0]
    # trong SQL literal, nháy don phai di theo cap ''
    stripped = body.replace("''", "")
    n_quote = stripped.count("'")
    print(f"3. So dau nhay le sau khi bo cap '': {n_quote} (phai la so CHAN)")
    if n_quote % 2 != 0:
        print("   LOI: dau nhay khong can -> SQL se loi cu phap")
        ok = False
    if text.count("(") != text.count(")"):
        print(f"   LOI: ngoac khong can {text.count('(')} vs {text.count(')')}")
        ok = False
    else:
        print(f"   Ngoac can bang: {text.count('(')}")

    n_update = text.count("update public.questions")
    n_begin, n_commit = text.count("begin;"), text.count("commit;")
    print(f"   update={n_update}, begin={n_begin}, commit={n_commit}")
    if not (n_update == 2 and n_begin == 1 and n_commit == 1):
        print("   LOI: cau truc transaction khong dung")
        ok = False

    # ---- 4. Khớp với exams.json ----
    data = json.loads(EXAMS.read_text(encoding="utf-8"))
    have = {(d["exam_code"], d["question_no"]) for d in data}
    orphan = sorted(k for k in rows if k not in have)
    uncovered = sorted(k for k in have if k not in rows)
    print(f"4. Dong khong khop exams.json: {len(orphan)}; cau chua co dap an: {len(uncovered)}")
    if orphan or uncovered:
        print("   LOI:", orphan[:5], uncovered[:5])
        ok = False

    # ---- 5. Câu trùng nội dung giữa 2 đề phải cùng đáp án ----
    by_text = {}
    for d in data:
        key = norm(d["question"]) + "|" + "|".join(norm(o) for o in d["options"])
        by_text.setdefault(key, []).append((d["exam_code"], d["question_no"]))

    dup_groups = [v for v in by_text.values() if len(v) > 1]
    conflicts = []
    for grp in dup_groups:
        answers = {rows[k][0] for k in grp if k in rows}
        if len(answers) > 1:
            conflicts.append((grp, sorted(answers)))
    print(f"5. Nhom cau trung noi dung: {len(dup_groups)}; nhom LECH dap an: {len(conflicts)}")
    for grp, answers in conflicts:
        labels = ", ".join(f"{c} Q{n}={rows[(c, n)][0]}" for c, n in grp)
        print(f"   LECH: {labels}")
        ok = False
    if dup_groups and not conflicts:
        for grp in dup_groups:
            labels = ", ".join(f"{c}Q{n}" for c, n in grp)
            print(f"   OK cung dap an '{rows[grp[0]][0]}': {labels}")

    print()
    print("KET QUA:", "TAT CA HOP LE" if ok else "CO LOI - xem tren")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())