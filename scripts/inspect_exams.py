#!/usr/bin/env python3
"""Kiểm tra chất lượng dữ liệu đã trích xuất: python scripts/inspect_exams.py"""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
data = json.loads((ROOT / "scripts" / "out" / "exams.json").read_text(encoding="utf-8"))

print(f"Tong so cau: {len(data)}")
for code in sorted({q["exam_code"] for q in data}):
    qs = [q for q in data if q["exam_code"] == code]
    nos = sorted(q["question_no"] for q in qs)
    gaps = [n for n in range(1, 61) if n not in nos]
    print(f"\n{code}: {len(qs)} cau | thieu so: {gaps or 'khong'}")
    print(f"  co anh: {sum(1 for q in qs if q['images'])}")
    print(f"  co ref nhung thieu anh: {[q['question_no'] for q in qs if q['references'] and not q['images']]}")
    print(f"  du 4 dap an: {sum(1 for q in qs if len(q['options']) == 4)}/{len(qs)}")

# Từ còn dính lỗi ligature (thiếu fi/fl)
SUSPECT = [
    "ination", "deator", "decit", "eect", "aect", "dierent", "dierence",
    "prot", "benet", "specic", "signicant", "nancial", "scal", "xed",
    "identi", "denite", "outow", "inow", " ow", "ight", "conict",
    "lflf", "flfl",
]
bad = []
for q in data:
    blob = q["question"] + " " + " ".join(q["options"])
    hits = [w for w in SUSPECT if w in blob]
    if hits:
        bad.append((q["exam_code"], q["question_no"], hits))

print(f"\nCau con nghi ngo loi font: {len(bad)}")
for code, no, hits in bad[:15]:
    print(f"  {code}#{no}: {hits}")

# Câu dẫn còn lẫn dữ liệu bảng (nhiều số liên tiếp)
messy = [
    (q["exam_code"], q["question_no"])
    for q in data
    if len(re.findall(r"\$?\d[\d,\.]*", q["question"])) > 8
]
print(f"\nCau nghi con lan du lieu bang: {len(messy)} {messy[:12]}")

# Câu dẫn quá ngắn (có thể mất chữ)
short = [(q["exam_code"], q["question_no"], q["question"]) for q in data if len(q["question"]) < 25]
print(f"\nCau dan qua ngan: {len(short)}")
for code, no, txt in short[:10]:
    print(f"  {code}#{no}: {txt!r}")

print("\n--- Vi du 3 cau ---")
for q in data[:3]:
    print(f"\n[{q['exam_code']} #{q['question_no']}] refs={q['references']} imgs={len(q['images'])}")
    print(f"  {q['question']}")
    for o in q["options"]:
        print(f"    {o}")