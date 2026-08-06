#!/usr/bin/env python3
# ============================================================
#  ocr_glyphs.py — Đọc nhãn ĐIỂM 1 ký tự bằng cách cắt từng glyph
#
#  Chạy:  python scripts/ocr_glyphs.py
#  Output: scripts/out/glyphs-ocr.md
#          scripts/out/glyphs/*.png  (ảnh từng glyph để mắt người soát)
#
#  Bộ dò chữ của OCR bỏ qua ký tự đơn lẻ giữa đồ thị. Cách làm:
#    1. Nhị phân hoá hình, tìm connected component.
#    2. Giữ component có kích thước cỡ 1 chữ cái (không phải nét
#       đồ thị dài, không phải hạt nhiễu).
#    3. Cắt ra, thêm viền trắng, phóng 10x rồi OCR riêng từng cái.
# ============================================================

from pathlib import Path

import cv2
import numpy as np
from rapidocr_onnxruntime import RapidOCR

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public" / "exams"
OUTDIR = ROOT / "scripts" / "out" / "glyphs"
DST = ROOT / "scripts" / "out" / "glyphs-ocr.md"

# Hình mà đề tham chiếu tên điểm / panel
WANTED = [
    ("exam-v1", "figure-26-3.png"),
    ("exam-v1", "figure-26-5.png"),
    ("exam-v1", "figure-30-1.png"),
    ("exam-v1", "figure-32-5.png"),
    ("exam-v1", "figure-33-5.png"),
    ("exam-v1", "figure-33-8.png"),
    ("exam-v1", "figure-34-9.png"),
    ("exam-v1", "figure-32-3.png"),
    ("exam-v1", "figure-32-4.png"),
    ("exam-v2", "figure-33-8.png"),
    ("exam-v2", "figure-32-3.png"),
    ("exam-v2", "figure-34-3.png"),
    ("exam-v2", "figure-30-1.png"),
]

PAD = 6
SCALE = 10


def glyph_boxes(gray):
    """Tìm các connected component có dáng 1 ký tự."""
    _, bw = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    n, _, stats, _ = cv2.connectedComponentsWithStats(bw, connectivity=8)
    h_img, w_img = gray.shape
    out = []
    for i in range(1, n):
        x, y, w, h, area = stats[i]
        if h < 7 or h > 34:            # quá nhỏ (nhiễu) / quá cao (nét đồ thị)
            continue
        if w < 4 or w > 34:
            continue
        if area < 18:
            continue
        ratio = w / h
        if ratio < 0.15 or ratio > 2.2:  # loại nét thẳng dài
            continue
        fill = area / (w * h)
        if fill > 0.92:                # khối đặc = ô vuông/chấm, không phải chữ
            continue
        if x <= 1 or y <= 1 or x + w >= w_img - 1 or y + h >= h_img - 1:
            continue
        out.append((x, y, w, h))
    return out


def main():
    OUTDIR.mkdir(parents=True, exist_ok=True)
    ocr = RapidOCR()
    md = ["# Nhãn 1 ký tự đọc được (cắt từng glyph, phóng 10x)", ""]

    for sub, name in WANTED:
        f = SRC / sub / name
        if not f.exists():
            continue
        img = cv2.imread(str(f), cv2.IMREAD_GRAYSCALE)
        if img is None:
            continue
        boxes = glyph_boxes(img)
        hits = []
        for (x, y, w, h) in boxes:
            x0, y0 = max(0, x - PAD), max(0, y - PAD)
            x1, y1 = min(img.shape[1], x + w + PAD), min(img.shape[0], y + h + PAD)
            crop = img[y0:y1, x0:x1]
            canvas = np.full((crop.shape[0] + 24, crop.shape[1] + 24), 255, np.uint8)
            canvas[12:12 + crop.shape[0], 12:12 + crop.shape[1]] = crop
            big = cv2.resize(canvas, None, fx=SCALE, fy=SCALE,
                             interpolation=cv2.INTER_CUBIC)
            res, _ = ocr(cv2.cvtColor(big, cv2.COLOR_GRAY2BGR))
            if not res:
                continue
            txt = "".join(r[1].strip() for r in res)
            score = max(float(r[2]) for r in res)
            if not txt or len(txt) > 3:
                continue
            hits.append((y, x, txt, score))
            tag = f"{sub}-{name[:-4]}-y{y}-x{x}-{txt}.png"
            safe = "".join(c for c in tag if c.isalnum() or c in "-_.")
            cv2.imwrite(str(OUTDIR / safe), canvas)

        if not hits:
            continue
        hits.sort()
        md.append(f"## {sub}/{name}  ({img.shape[1]}x{img.shape[0]}) — {len(hits)} glyph")
        for y, x, txt, score in hits:
            md.append(f"- y={y:4d} x={x:4d}  {txt}  ({score:.2f})")
        md.append("")
        print(f"{sub}/{name}: {len(boxes)} ung vien -> {len(hits)} doc duoc")

    DST.write_text("\n".join(md), encoding="utf-8")
    print("Da ghi", DST.relative_to(ROOT))


if __name__ == "__main__":
    main()