#!/usr/bin/env python3
"""Render moi trang PDF thanh PNG do phan giai cao de doc dap an khoanh tay."""
from pathlib import Path
import fitz

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "scripts" / "out" / "pages"
OUT.mkdir(parents=True, exist_ok=True)

EXAMS = [
    ("exam-v1", ROOT / "exam_v1_260523_221838.pdf"),
    ("exam-v2", ROOT / "exam_v2_260523_223455.pdf"),
]

ZOOM = 2.2

for code, pdf in EXAMS:
    doc = fitz.open(pdf)
    n = doc.page_count
    for i, page in enumerate(doc, start=1):
        pix = page.get_pixmap(matrix=fitz.Matrix(ZOOM, ZOOM))
        dst = OUT / f"{code}-p{i:02d}.png"
        pix.save(dst)
    doc.close()
    print(f"{code}: {n} trang -> {OUT}")
