#!/usr/bin/env python3
"""Dump toan bo text tho cua 2 PDF de doc du lieu bang/hinh phuc vu cham dap an."""
import re
import sys
from pathlib import Path

import fitz

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "scripts" / "out"
OUT.mkdir(parents=True, exist_ok=True)

EXAMS = [
    ("exam-v1", ROOT / "exam_v1_260523_221838.pdf"),
    ("exam-v2", ROOT / "exam_v2_260523_223455.pdf"),
]


def fix(s: str) -> str:
    s = s.replace("\u00ad", "").replace("\ufb01", "fi").replace("\ufb02", "fl")
    s = s.replace("\u001d", "fl").replace("\u001c", "fi").replace("\u001b", "ff")
    s = s.replace("\u0015", "-")
    return s


for code, pdf in EXAMS:
    if not pdf.exists():
        print(f"missing {pdf}", file=sys.stderr)
        continue
    doc = fitz.open(pdf)
    parts = []
    for i, page in enumerate(doc):
        parts.append(f"\n\n========== PAGE {i + 1} ==========\n")
        parts.append(fix(page.get_text("text")))
    doc.close()
    dst = OUT / f"raw-{code}.txt"
    dst.write_text("".join(parts), encoding="utf-8")
    print(f"{code}: {dst.stat().st_size / 1024:.0f} KB -> {dst.name}")