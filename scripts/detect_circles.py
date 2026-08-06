#!/usr/bin/env python3
# ============================================================
#  detect_circles.py — Dò phương án bị KHOANH BÚT trong PDF
#
#  Chạy:  python scripts/detect_circles.py
#  Output: scripts/out/circled.md  +  scripts/out/circled.json
#
#  2 file PDF là bản đã làm bài: chữ in là text thật, còn nét
#  bút được flatten thành các ẢNH raster chồng lên trang.
#  Script:
#    1. Lấy toàn bộ ảnh raster đặt trên trang + rect của chúng.
#    2. Với mỗi dòng phương án "A." / "B." / "C." / "D.",
#       soi vùng quanh CHỮ CÁI xem lớp ảnh có pixel mực không.
#    3. Phương án nào có nhiều mực nhất => phương án được khoanh.
# ============================================================

import json
import re
from collections import defaultdict
from pathlib import Path

import fitz

ROOT = Path(__file__).resolve().parent.parent
PDFS = {
    "exam-v1": ROOT / "exam_v1_260523_221838.pdf",
    "exam-v2": ROOT / "exam_v2_260523_223455.pdf",
}
DST_MD = ROOT / "scripts" / "out" / "circled.md"
DST_JSON = ROOT / "scripts" / "out" / "circled.json"

OPT_RE = re.compile(r"^([ABCD])[\.\)]")
Q_RE = re.compile(r"^Question\s+(\d+)\s*$")

DARK = 160  # ngưỡng xám coi là "mực"


def ink_layers(page):
    """[(rect, pixmap)] cho từng ảnh raster đặt trên trang."""
    layers = []
    for info in page.get_images(full=True):
        xref = info[0]
        try:
            rects = page.get_image_rects(xref)
        except Exception:
            continue
        if not rects:
            continue
        try:
            pix = fitz.Pixmap(page.parent, xref)
        except Exception:
            continue
        if pix.n > 1:
            try:
                pix = fitz.Pixmap(fitz.csGRAY, pix)
            except Exception:
                continue
        for r in rects:
            layers.append((r, pix))
    return layers


def ink_count(layers, rect):
    """Số pixel mực trong vùng rect (toạ độ PDF)."""
    total = 0
    for r, pix in layers:
        inter = r & rect
        if inter.is_empty or r.width <= 0 or r.height <= 0:
            continue
        # map toa do PDF -> pixel cua anh
        fx = pix.width / r.width
        fy = pix.height / r.height
        x0 = max(0, int((inter.x0 - r.x0) * fx))
        x1 = min(pix.width, int((inter.x1 - r.x0) * fx) + 1)
        y0 = max(0, int((inter.y0 - r.y0) * fy))
        y1 = min(pix.height, int((inter.y1 - r.y0) * fy) + 1)
        for y in range(y0, y1):
            for x in range(x0, x1):
                if pix.pixel(x, y)[0] < DARK:
                    total += 1
    return total


def main():
    result = {}
    md = ["# Phương án bị khoanh bút (dò từ lớp ảnh mực trong PDF)", ""]

    for code, path in PDFS.items():
        doc = fitz.open(path)
        per_q = defaultdict(dict)
        for page in doc:
            layers = ink_layers(page)
            if not layers:
                continue
            cur_q = None
            lines = []
            for block in page.get_text("dict")["blocks"]:
                if block.get("type") != 0:
                    continue
                for line in block["lines"]:
                    txt = "".join(s["text"] for s in line["spans"]).strip()
                    if txt:
                        lines.append((line["bbox"], txt))
            lines.sort(key=lambda t: (t[0][1], t[0][0]))
            for (x0, y0, x1, y1), txt in lines:
                mq = Q_RE.match(txt)
                if mq:
                    cur_q = int(mq.group(1))
                    continue
                mo = OPT_RE.match(txt)
                if not mo or cur_q is None:
                    continue
                # vung quanh chu cai phuong an
                zone = fitz.Rect(x0 - 7, y0 - 3, x0 + 16, y1 + 3)
                per_q[cur_q][mo.group(1)] = ink_count(layers, zone)

        picked = {}
        md.append(f"## {code}")
        for q in sorted(per_q):
            counts = per_q[q]
            if not counts:
                continue
            best = max(counts, key=counts.get)
            vals = sorted(counts.values(), reverse=True)
            top = vals[0]
            second = vals[1] if len(vals) > 1 else 0
            # phai co muc ro rang va troi hon han cac phuong an khac
            ok = top >= 25 and top >= second * 2
            mark = best if ok else "?"
            picked[q] = mark
            detail = " ".join(f"{k}={counts[k]}" for k in "ABCD" if k in counts)
            md.append(f"- Q{q}: **{mark}**   ({detail})")
        md.append("")
        result[code] = picked
        found = sum(1 for v in picked.values() if v != "?")
        print(f"{code}: {found}/{len(picked)} cau doc duoc phuong an khoanh")

    DST_MD.write_text("\n".join(md), encoding="utf-8")
    DST_JSON.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print("Da ghi", DST_MD.relative_to(ROOT), "va", DST_JSON.relative_to(ROOT))


if __name__ == "__main__":
    main()