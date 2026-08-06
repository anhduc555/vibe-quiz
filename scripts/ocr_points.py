#!/usr/bin/env python3
# ============================================================
#  ocr_points.py — OCR nhãn ĐIỂM 1 ký tự trên đồ thị
#
#  Chạy:  python scripts/ocr_points.py
#  Output: scripts/out/points-ocr.md
#
#  Nhiều câu hỏi tham chiếu tên điểm (A, B, C, Z, F, g, h, i, j, k)
#  hoặc panel (a, b, c). Nhãn 1 ký tự rất khó OCR ở cỡ gốc nên
#  script phóng 6x + nhị phân hoá + không lọc theo độ dài.
# ============================================================

from pathlib import Path

import cv2
import numpy as np
from rapidocr_onnxruntime import RapidOCR

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public" / "exams"
DST = ROOT / "scripts" / "out" / "points-ocr.md"

# Các hình mà câu hỏi tham chiếu tên điểm / panel
WANTED = [
    "figure-26-3.png",   # điểm A..F (loanable funds)
    "figure-26-5.png",   # điểm A..E
    "figure-30-1.png",   # điểm A, B, C
    "figure-32-3.png",   # panel a, b, c
    "figure-32-4.png",   # panel a, b, c
    "figure-32-5.png",   # điểm g, h, i, j, k
    "figure-33-5.png",   # điểm A, B, C
    "figure-33-8.png",   # Z, P1..P3, Y1..Y3
    "figure-33-9.png",   # P1..P3, Y1..Y2
    "figure-34-1.png",
    "figure-34-9.png",   # điểm A
    "figure-28-3.png",
    "figure-28-4.png",
    "figure-34-3.png",   # mũi tên 1..4
    "figure-34-4.png",   # r1..r3
    "figure-26-4.png",   # D1, D2
]

SCALE = 6


def variants(img):
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) if img.ndim == 3 else img
    big = cv2.resize(gray, None, fx=SCALE, fy=SCALE, interpolation=cv2.INTER_CUBIC)
    _, otsu = cv2.threshold(big, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    return [("upscaled", big), ("otsu", otsu)]


def main():
    ocr = RapidOCR()
    md = ["# OCR nhãn điểm trên đồ thị (phóng 6x, gộp 2 biến thể ảnh)", ""]

    for sub in ("exam-v1", "exam-v2"):
        for name in WANTED:
            f = SRC / sub / name
            if not f.exists():
                continue
            img = cv2.imread(str(f))
            if img is None:
                continue
            found = {}
            for label, v in variants(img):
                res, _ = ocr(v)
                if not res:
                    continue
                for box, txt, score in res:
                    t = txt.strip()
                    if not t or len(t) > 10:
                        continue
                    xs = [p[0] for p in box]
                    ys = [p[1] for p in box]
                    key = (round(sum(ys) / len(ys) / SCALE / 6) * 6,
                           round(sum(xs) / len(xs) / SCALE / 6) * 6,
                           t)
                    sc = float(score)
                    if key not in found or sc > found[key][0]:
                        found[key] = (sc, label)
            if not found:
                continue
            md.append(f"## {sub}/{name}  ({img.shape[1]}x{img.shape[0]})")
            for (cy, cx, t), (score, label) in sorted(found.items()):
                md.append(f"- y={cy:4d} x={cx:4d}  `{t}`  ({score:.2f}, {label})")
            md.append("")
            print(f"{sub}/{name}: {len(found)} nhan")

    DST.write_text("\n".join(md), encoding="utf-8")
    print("Da ghi", DST.relative_to(ROOT))


if __name__ == "__main__":
    main()