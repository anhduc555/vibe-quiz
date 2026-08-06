#!/usr/bin/env python3
# ============================================================
#  clean_raw.py — Làm sạch text thô trích từ PDF
#
#  Chạy:  python scripts/clean_raw.py
#  Output: scripts/out/raw-clean-v1.txt , raw-clean-v2.txt
#
#  pdftotext thay ligature (fi, fl, ff...) bằng ký tự điều khiển,
#  script này map chúng về chữ đúng để đọc/soát được.
# ============================================================

import io
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "scripts" / "out"

LIGATURE_MAP = {
    "\x0c": "",       # form feed
    "\x0b": " ",
    "\x0e": "ff",     # ﬀ
    "\x1c": "fi",     # ﬁ
    "\x1d": "fl",     # ﬂ
    "\x1e": "ffi",    # ﬃ
    "\x1f": "ffl",    # ﬄ
    "\x16": "—",      # em dash
    "\x17": "-",
    "\x18": "'",
    "\x19": "'",
}


def clean(s: str) -> str:
    for bad, good in LIGATURE_MAP.items():
        s = s.replace(bad, good)
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s


def main():
    for v in ("v1", "v2"):
        src = OUT / f"raw-exam-{v}.txt"
        dst = OUT / f"raw-clean-{v}.txt"
        s = clean(src.read_text(encoding="utf-8", errors="replace"))
        dst.write_text(s, encoding="utf-8")
        left = sorted({hex(ord(c)) for c in s if ord(c) < 32 and c not in "\n\r\t"})
        print(f"{v}: {len(s)} chars, {s.count(chr(10))} lines, ctrl con lai: {left}")


if __name__ == "__main__":
    main()