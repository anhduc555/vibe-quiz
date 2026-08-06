#!/usr/bin/env python3
# ============================================================
#  ocr_figures.py — OCR nhãn chữ/số trong các hình vẽ của đề
#
#  Chạy:  python scripts/ocr_figures.py
#  Output: scripts/out/figures-ocr.md
#
#  Nhãn trong hình (MD1, MS2, r1, LRAS, Y1, các điểm A/B/C...)
#  là ảnh raster nên pdftotext không đọc được. Script này OCR
#  từng file figure-*.png và in kèm TOẠ ĐỘ để suy ra vị trí
#  tương đối của đường/điểm trên đồ thị.
# ============================================================

import re
from pathlib import Path

from rapidocr_onnxruntime import RapidOCR

ROOT = Path(__file__).resolve().parent.parent
IMG_DIRS = [ROOT / "public" / "exams" / "exam-v1", ROOT / "public" / "exams" / "exam-v2"]
DST = ROOT / "scripts" / "out" / "figures-ocr.md"


def natural_key(p: Path):
    parts = re.split(r"(\d+)", p.name)
    return [int(x) if x.isdigit() else x for x in parts]


def main():
    ocr = RapidOCR()
    out = ["# OCR nhãn trong hình vẽ (kèm toạ độ x,y của tâm mỗi nhãn)", ""]

    files = []
    for d in IMG_DIRS:
        # chỉ OCR bản gốc figure-*.png (bản exam-vX-qNN-* là bản sao)
        files += sorted(
            [f for f in d.glob("figure-*.png")], key=natural_key
        )

    for f in files:
        res, _ = ocr(str(f))
        tag = f"{f.parent.name}/{f.name}"
        out.append(f"## {tag}")
        if not res:
            out.append("(khong doc duoc nhan nao)")
            out.append("")
            continue
        items = []
        for box, txt, score in res:
            xs = [pt[0] for pt in box]
            ys = [pt[1] for pt in box]
            cx, cy = sum(xs) / len(xs), sum(ys) / len(ys)
            items.append((round(cy), round(cx), txt.strip(), round(float(score), 2)))
        items.sort()
        for cy, cx, txt, score in items:
            out.append(f"- y={cy:4d} x={cx:4d}  `{txt}`  ({score})")
        out.append("")
        print(f"{tag}: {len(items)} nhan")

    DST.write_text("\n".join(out), encoding="utf-8")
    print("\nDa ghi", DST.relative_to(ROOT))


if __name__ == "__main__":
    main()