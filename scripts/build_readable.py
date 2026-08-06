#!/usr/bin/env python3
# ============================================================
#  build_readable.py — Xuất 120 câu hỏi ra dạng dễ đọc để soát
#
#  Chạy:  python scripts/build_readable.py
#  Output: scripts/out/questions-readable.md
#
#  Đồng thời sửa lỗi mojibake ligature từ PDF (fi/fl/ff -> ...)
# ============================================================

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "scripts" / "out" / "exams.json"
DST = ROOT / "scripts" / "out" / "questions-readable.md"

# Ký tự điều khiển mà pdftotext sinh ra khi gặp ligature trong font
LIGATURE_MAP = {
    "\x0c": "",       # form feed
    "\x1d": "fl",     # ﬂ
    "\x1c": "fi",     # ﬁ
    "\x1e": "ffi",    # ﬃ
    "\x1f": "ffl",    # ﬄ
    "\x0e": "ff",     # ﬀ
    "\u000b": " ",
}


def clean(s: str) -> str:
    if s is None:
        return ""
    for bad, good in LIGATURE_MAP.items():
        s = s.replace(bad, good)
    # gộp khoảng trắng
    s = re.sub(r"[ \t]+", " ", s)
    return s.strip()


def main():
    data = json.loads(SRC.read_text(encoding="utf-8"))
    data.sort(key=lambda x: (x["exam_code"], x["question_no"]))

    out = ["# 120 câu hỏi (đã làm sạch text)", ""]
    for exam_code in sorted({x["exam_code"] for x in data}):
        rows = [x for x in data if x["exam_code"] == exam_code]
        out.append(f"## {exam_code} — {clean(rows[0]['exam_title'])} ({len(rows)} câu)")
        out.append("")
        for r in rows:
            refs = ", ".join(r["references"]) if r["references"] else "-"
            out.append(f"### {exam_code} · Q{r['question_no']}  [ref: {refs}]")
            out.append(clean(r["question"]))
            for o in r["options"]:
                out.append(f"  {clean(o)}")
            out.append("")

    DST.write_text("\n".join(out), encoding="utf-8")

    # Thống kê ký tự lạ còn lại
    raw = SRC.read_text(encoding="utf-8")
    weird = sorted({c for c in raw if ord(c) < 32 and c not in "\n\r\t"})
    print("Da ghi", DST.relative_to(ROOT))
    print("So cau:", len(data))
    print("Ky tu dieu khien con lai trong nguon:", [hex(ord(c)) for c in weird])


if __name__ == "__main__":
    main()