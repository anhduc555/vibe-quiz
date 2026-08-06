#!/usr/bin/env python3
# ============================================================
#  filter_glyphs.py — Lọc glyph thành tên điểm hợp lệ
#
#  Chạy:  python scripts/filter_glyphs.py
#  Output: scripts/out/glyphs-clean.md
#
#  Chỉ giữ glyph là 1 ký tự thuộc tập tên điểm mà đề dùng
#  (A–F, Z cho các hình AS-AD / loanable funds; g–k cho Figure 32-5;
#   a–c cho panel) và có độ tin cậy cao.
# ============================================================

import re
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "scripts" / "out" / "glyphs-ocr.md"
DST = ROOT / "scripts" / "out" / "glyphs-clean.md"

LINE_RE = re.compile(r"y=\s*(-?\d+)\s+x=\s*(-?\d+)\s+(\S+)\s+\(([\d.]+)\)")
POINTS = set("ABCDEFZ") | set("ghijk") | set("abc")
MIN_SCORE = 0.80


def main():
    groups = defaultdict(list)
    cur = None
    for line in SRC.read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            cur = line[3:].split("  ")[0]
            continue
        m = LINE_RE.search(line)
        if not m or cur is None:
            continue
        y, x, txt, score = int(m.group(1)), int(m.group(2)), m.group(3), float(m.group(4))
        if txt not in POINTS or score < MIN_SCORE:
            continue
        groups[cur].append((y, x, txt, score))

    out = [f"# Tên điểm đọc được (1 ký tự, score >= {MIN_SCORE})", ""]
    for fig in sorted(groups):
        items = sorted(groups[fig])
        out.append(f"## {fig}  — {len(items)} diem")
        for y, x, txt, score in items:
            out.append(f"- y={y:4d} x={x:4d}  {txt}  ({score:.2f})")
        out.append("")
        print(f"{fig}: {len(items)} diem -> {[i[2] for i in items]}")

    DST.write_text("\n".join(out), encoding="utf-8")
    print("Da ghi", DST.relative_to(ROOT))


if __name__ == "__main__":
    main()