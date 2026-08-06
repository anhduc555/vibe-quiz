#!/usr/bin/env python3
# ============================================================
#  detect_marks.py — Dò nét mực (viết tay) nằm cạnh phương án nào
#
#  Chạy:  python scripts/detect_marks.py
#  Output: scripts/out/marks.md
#
#  2 file PDF là bản ĐÃ LÀM BÀI: có nét vẽ vector (khoanh/tick)
#  và chữ viết tay. Script dò xem mỗi dòng phương án A/B/C/D
#  có nét mực đè lên / sát bên không, để suy ra đáp án đã chọn.
# ============================================================

import re
from collections import defaultdict
from pathlib import Path

import fitz

ROOT = Path(__file__).resolve().parent.parent
PDFS = {
    "exam-v1": ROOT / "exam_v1_260523_221838.pdf",
    "exam-v2": ROOT / "exam_v2_260523_223455.pdf",
}
DST = ROOT / "scripts" / "out" / "marks.md"

OPT_RE = re.compile(r"^([ABCD])\.")
Q_RE = re.compile(r"^Question\s+(\d+)$")


def page_lines(page):
    """Trả về list (y0, y1, x0, x1, text) cho từng dòng text."""
    out = []
    for block in page.get_text("dict")["blocks"]:
        if block.get("type") != 0:
            continue
        for line in block["lines"]:
            txt = "".join(s["text"] for s in line["spans"]).strip()
            if not txt:
                continue
            x0, y0, x1, y1 = line["bbox"]
            out.append((y0, y1, x0, x1, txt))
    out.sort()
    return out


def stroke_boxes(page):
    """Bbox của từng path vector + màu, bỏ path quá lớn (khung/bảng)."""
    boxes = []
    for d in page.get_drawings():
        r = d["rect"]
        if r.is_empty:
            continue
        w, h = r.width, r.height
        # bỏ đường kẻ bảng: rất mảnh và rất dài
        if h < 2 and w > 120:
            continue
        if w < 2 and h > 120:
            continue
        # bỏ khung to
        if w > 300 and h > 200:
            continue
        boxes.append((r, d.get("color"), d.get("fill"), len(d["items"])))
    return boxes


def main():
    out = ["# Nét mực (viết tay) cạnh từng phương án", ""]
    summary = {}

    for code, path in PDFS.items():
        doc = fitz.open(path)
        out.append(f"# {code}")
        out.append("")
        hits = defaultdict(list)
        cur_q = None
        for pno, page in enumerate(doc, start=1):
            lines = page_lines(page)
            strokes = stroke_boxes(page)
            for y0, y1, x0, x1, txt in lines:
                mq = Q_RE.match(txt)
                if mq:
                    cur_q = int(mq.group(1))
                    continue
                mo = OPT_RE.match(txt)
                if not mo or cur_q is None:
                    continue
                letter = mo.group(1)
                # vùng quanh dòng phương án
                zone = fitz.Rect(x0 - 26, y0 - 5, x1 + 30, y1 + 5)
                near = []
                for r, color, fill, nitems in strokes:
                    if r.intersects(zone):
                        near.append((round(r.x0), round(r.y0),
                                     round(r.width), round(r.height), nitems))
                if near:
                    hits[cur_q].append((letter, pno, near, txt[:60]))

        for q in sorted(hits):
            out.append(f"## {code} Q{q}")
            for letter, pno, near, txt in hits[q]:
                out.append(f"- **{letter}** (p{pno}) strokes={len(near)} `{txt}`")
                for x, y, w, h, n in near[:6]:
                    out.append(f"    - x={x} y={y} w={w} h={h} items={n}")
            out.append("")
        summary[code] = sorted(hits)
        out.append("")

    DST.write_text("\n".join(out), encoding="utf-8")
    for code, qs in summary.items():
        print(f"{code}: {len(qs)} cau co net muc canh phuong an -> {qs}")
    print("Da ghi", DST.relative_to(ROOT))


if __name__ == "__main__":
    main()