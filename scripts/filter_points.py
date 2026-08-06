#!/usr/bin/env python3
# ============================================================
#  filter_points.py — Lọc nhãn điểm đáng tin từ points-ocr.md
#
#  Chạy:  python scripts/filter_points.py
#
#  points-ocr.md có nhiều nhãn rác (OCR đọc cả nét vẽ). Script
#  chỉ giữ nhãn NGẮN (<=3 ký tự) và điểm tin cậy >= 0.55, đúng
#  dạng tên điểm/đường mà đề tham chiếu.
# ============================================================

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "scripts" / "out" / "points-ocr.md"
DST = ROOT / "scripts" / "out" / "points-clean.md"

LINE_RE = re.compile(r"y=\s*(-?\d+)\s+x=\s*(-?\d+)\s+`(.+?)`\s+\(([\d.]+)")
# tên điểm / đường mà các câu hỏi nhắc tới
GOOD = re.compile(
    r"^(?:[A-FZ]|[a-c]|[ghijk]|[1-4]|D[12]|S[123]|r[123]|e[1-4]|P[123]|Y[123]"
    r"|MD[12]?|MS[12]?|AD[123]?|LRAS[123]?|SRAS[12]?|NCO[12]?)$"
)


def main():
    out = ["# Nhãn điểm/đường đã lọc (score >= 0.55)", ""]
    cur = None
    kept = 0
    for line in SRC.read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            cur = line
            continue
        m = LINE_RE.search(line)
        if not m:
            continue
        y, x, txt, score = int(m.group(1)), int(m.group(2)), m.group(3), float(m.group(4))
        if not GOOD.match(txt) or score < 0.55:
            continue
        if cur:
            out.append("")
            out.append(cur)
            cur = None
        out.append(f"- y={y:4d} x={x:4d}  {txt}  ({score:.2f})")
        kept += 1

    DST.write_text("\n".join(out), encoding="utf-8")
    print(f"Giu lai {kept} nhan -> {DST.relative_to(ROOT)}")


if __name__ == "__main__":
    main()