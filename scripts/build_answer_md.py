#!/usr/bin/env python3
# ============================================================
#  build_answer_md.py — Xuất đáp án + lời giải ra Markdown
#
#  Chạy:  python scripts/build_answer_md.py
#  Output: scripts/out/dap-an-loi-giai.md
#
#  Ghép câu hỏi (exams.json) với đáp án/lời giải (build_answers.py)
#  thành một file dễ đọc: đề bài, 4 phương án, đáp án được đánh dấu,
#  và lời giải chi tiết bên dưới.
# ============================================================

import json
import re
from pathlib import Path

import build_answers as BA

ROOT = Path(__file__).resolve().parent.parent
EXAMS = ROOT / "scripts" / "out" / "exams.json"
DST = ROOT / "scripts" / "out" / "dap-an-loi-giai.md"

LIGATURE = {
    "\x0c": "", "\x0b": " ", "\x0e": "ff",
    "\x1c": "fi", "\x1d": "fl", "\x1e": "ffi", "\x1f": "ffl",
}


def clean(s):
    for a, b in LIGATURE.items():
        s = s.replace(a, b)
    return re.sub(r"[ \t]+", " ", s).strip()


def main():
    data = json.loads(EXAMS.read_text(encoding="utf-8"))
    data.sort(key=lambda x: (x["exam_code"], x["question_no"]))
    keys = {"exam-v1": BA.V1, "exam-v2": BA.V2}

    out = [
        "# Đáp án & lời giải chi tiết — 120 câu Macroeconomics Part I",
        "",
        "> Đề PDF gốc KHÔNG kèm answer key. Đáp án dưới đây là kết quả giải trực tiếp",
        f"> từ đề bài và số liệu bảng/hình. Câu nào có ghi chú `{BA.CHECK}`",
        "> thì cần mở hình để xác nhận chi tiết đồ thị.",
        "",
    ]

    # Bảng đáp án nhanh
    for code in ("exam-v1", "exam-v2"):
        ans = keys[code]
        out.append(f"## Bảng đáp án nhanh — {code}")
        out.append("")
        out.append("| Câu | ĐA | Câu | ĐA | Câu | ĐA | Câu | ĐA | Câu | ĐA | Câu | ĐA |")
        out.append("|---|---|---|---|---|---|---|---|---|---|---|---|")
        for r in range(10):
            cells = []
            for c in range(6):
                no = r + 1 + c * 10
                cells += [str(no), ans[no][0]]
            out.append("| " + " | ".join(cells) + " |")
        out.append("")

    # Chi tiết
    for code in ("exam-v1", "exam-v2"):
        rows = [d for d in data if d["exam_code"] == code]
        out.append(f"## Chi tiết — {code} ({clean(rows[0]['exam_title'])})")
        out.append("")
        for r in rows:
            no = r["question_no"]
            ans, expl = keys[code][no]
            refs = ", ".join(r["references"]) if r["references"] else "—"
            out.append(f"### Câu {no}  ·  **Đáp án: {ans}**")
            out.append("")
            out.append(f"*Hình/bảng tham chiếu: {refs}*")
            out.append("")
            out.append(clean(r["question"]))
            out.append("")
            for o in r["options"]:
                o = clean(o)
                mark = " ✅" if o.startswith(ans + ".") else ""
                out.append(f"- {o}{mark}")
            out.append("")
            out.append(f"**Lời giải:** {expl}")
            out.append("")

    DST.write_text("\n".join(out), encoding="utf-8")
    size = DST.stat().st_size / 1024
    print(f"Da ghi {DST.relative_to(ROOT)}  ({size:.0f} KB)")


if __name__ == "__main__":
    main()