#!/usr/bin/env python3
"""Kiểm tra file sql/IMPORT-EXAMS.sql trước khi chạy trên Supabase."""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "sql" / "IMPORT-EXAMS.sql"

t = SRC.read_text(encoding="utf-8")

rows = re.findall(r"(?m)^  \('Macroeconomics', ", t)
print(f"File: {SRC.relative_to(ROOT)}  ({SRC.stat().st_size / 1024:.0f} KB)")
print(f"So dong INSERT: {len(rows)}")

for code in ("exam-v1", "exam-v2"):
    n = len(re.findall(rf"(?m)^  \(.*?'{code}'", t))
    print(f"  {code}: {n} cau")

print(f"So lenh INSERT: {t.count('insert into public.questions')}")
print(f"Co BEGIN/COMMIT: {'begin;' in t and 'commit;' in t}")
print(f"Co ALTER TABLE (migration): {'add column if not exists exam_code' in t}")
print(f"Co ON CONFLICT (chay lai an toan): {'on conflict (exam_code, question_no)' in t}")
print(f"Co unique index: {'questions_exam_no_uniq' in t}")

# Đếm số ảnh được tham chiếu
imgs = set(re.findall(r"/exams/exam-v\d/[a-z0-9-]+\.png", t))
print(f"So anh duoc tham chieu: {len(imgs)}")

# Kiểm tra ảnh có tồn tại trong public/
missing = [p for p in imgs if not (ROOT / "public" / p.lstrip("/")).exists()]
print(f"Anh thieu file: {len(missing)}")
if missing:
    for p in missing[:5]:
        print(f"  ! {p}")

ok = len(rows) == 120 and not missing and "commit;" in t
print("\n" + ("KET LUAN: FILE SAN SANG" if ok else "KET LUAN: CAN KIEM TRA LAI"))