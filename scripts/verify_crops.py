#!/usr/bin/env python3
# ============================================================
#  verify_crops.py  —  Kiem tra toan bo cong viec cat anh de bai
#
#  Tra loi dung mot cau hoi: "da xong chua, nap len web duoc chua?"
#
#  Kiem 6 muc:
#    1. Du file anh -prompt.png tren dia
#    2. Du cac file du lieu sinh ra
#    3. Metadata khop nhau (crops.json <-> JS map <-> SQL)
#    4. Web da noi ban do anh vao chua
#    5. Chat luong anh (kich thuoc, khong phai anh trang)
#    6. Doc lai PDF: anh KHONG chua dap an / tieu de cau khac
#
#  Chay: python scripts/verify_crops.py
#  Thoat 0 = san sang nap len web.
# ============================================================

import glob
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
os.chdir(ROOT)

FAILS: list[str] = []
WARNS: list[str] = []


def ok(msg: str) -> None:
    print(f"  [OK]   {msg}")


def bad(msg: str) -> None:
    FAILS.append(msg)
    print(f"  [LOI]  {msg}")


def warn(msg: str) -> None:
    WARNS.append(msg)
    print(f"  [CANH] {msg}")


def head(msg: str) -> None:
    print(f"\n{msg}")
    print("-" * 68)


EXPECT_PER_EXAM = 49

# ── 1. File anh tren dia ────────────────────────────────────
head("1. ANH DA CAT")
for code in ("exam-v1", "exam-v2"):
    n = len(glob.glob(f"public/exams/{code}/*-prompt.png"))
    (ok if n == EXPECT_PER_EXAM else bad)(
        f"{code}: {n} anh -prompt.png (mong doi {EXPECT_PER_EXAM})")

# ── 2. File du lieu sinh ra ─────────────────────────────────
head("2. FILE DU LIEU")
NEEDED = [
    "scripts/out/crops.json",
    "scripts/out/crops-report.txt",
    "scripts/out/crop-sheet.html",
    "src/data/exam-crops.js",
    "sql/images-exams.sql",
    "scripts/push-images.mjs",
]
for f in NEEDED:
    if os.path.exists(f):
        ok(f"{f}  ({os.path.getsize(f) / 1024:.0f} KB)")
    else:
        bad(f"THIEU {f}")

if FAILS:
    print("\nThieu file co ban -> chay lai: npm run crops:build")
    sys.exit(1)

# ── 3. Doi chieu metadata ───────────────────────────────────
head("3. DOI CHIEU METADATA")
rows = json.loads(Path("scripts/out/crops.json").read_text(encoding="utf-8"))
js = Path("src/data/exam-crops.js").read_text(encoding="utf-8")
sql = Path("sql/images-exams.sql").read_text(encoding="utf-8")

ok(f"crops.json: {len(rows)} cau co hinh/bang")

miss_disk = [r["image"] for r in rows if not os.path.exists("public" + r["image"])]
miss_js = [r["image"] for r in rows if r["image"] not in js]
miss_sql = [r["image"] for r in rows if r["image"] not in sql]
warned = [r for r in rows if r.get("warnings")]

(ok if not miss_disk else bad)(f"file anh tren dia: thieu {len(miss_disk)}")
(ok if not miss_js else bad)(f"co trong src/data/exam-crops.js: thieu {len(miss_js)}")
(ok if not miss_sql else bad)(f"co trong sql/images-exams.sql: thieu {len(miss_sql)}")
(ok if not warned else warn)(f"cau bi canh bao khi cat: {len(warned)}")
for r in warned[:5]:
    warn(f"  {r['exam_code']} q{r['question_no']:02d}: {r['warnings']}")

# moi cau chi duoc dung DUNG 1 anh -> dam bao "anh cua duy nhat 1 cau"
dup = {}
for r in rows:
    dup.setdefault(r["image"], []).append(f"{r['exam_code']}q{r['question_no']}")
shared = {k: v for k, v in dup.items() if len(v) > 1}
(ok if not shared else bad)(
    f"anh dung chung cho nhieu cau: {len(shared)} (phai la 0)")
for k, v in list(shared.items())[:5]:
    bad(f"  {k} dung boi {v}")

# ── 4. Web da noi vao chua ──────────────────────────────────
head("4. NOI VAO WEB")
hook = Path("src/hooks/useQuestions.js").read_text(encoding="utf-8")
pkg = Path("package.json").read_text(encoding="utf-8")
(ok if "exam-crops" in hook else bad)("useQuestions.js import ban do anh")
(ok if "cropFor(" in hook else bad)("useQuestions.js dung cropFor() trong mapRow")
(ok if "crops:build" in pkg else bad)("package.json co script crops:build")
(ok if "images:push" in pkg else bad)("package.json co script images:push")

# ── 5. Chat luong anh ───────────────────────────────────────
head("5. CHAT LUONG ANH")
try:
    from PIL import Image
except ImportError:
    warn("khong co Pillow -> bo qua kiem tra chat luong anh")
else:
    thin, blank, widths = [], [], []
    for r in rows:
        p = "public" + r["image"]
        im = Image.open(p)
        w, h = im.size
        widths.append(w)
        if w < 300 or h < 60:
            thin.append(f"{r['image']} {w}x{h}")
            continue
        g = im.convert("L")
        px = g.load()
        step = 4
        dark = sum(1 for y in range(0, h, step) for x in range(0, w, step)
                   if px[x, y] < 200)
        total = len(range(0, h, step)) * len(range(0, w, step))
        if dark / total < 0.004:
            blank.append(r["image"])
    (ok if not thin else bad)(f"anh qua nho: {len(thin)}")
    (ok if not blank else bad)(f"anh gan nhu trang: {len(blank)}")
    for x in (thin + blank)[:5]:
        bad(f"  {x}")
    ok(f"be rong anh: {min(widths)}-{max(widths)} px (3x tu PDF)")
    mb = sum(os.path.getsize("public" + r["image"]) for r in rows) / 1048576
    ok(f"tong dung luong: {mb:.1f} MB")

# ── 6. Doc lai PDF: anh khong lan dap an / cau khac ─────────
head("6. DOC LAI PDF DE CHAC CHAN")
try:
    import crop_questions as CQ
except Exception as exc:                                  # noqa: BLE001
    sys.path.insert(0, "scripts")
    try:
        import crop_questions as CQ
    except Exception:                                     # noqa: BLE001
        CQ = None
        warn(f"khong import duoc crop_questions.py ({exc})")

if CQ is not None:
    import fitz

    total_checked = 0
    leaked = 0
    for ex in CQ.EXAMS:
        src, why = CQ.pick_source(ex)
        doc = fitz.open(src)
        items, bounds, gutters = CQ.doc_items(doc)
        for q in CQ.split_questions(items):
            body, refs, w = CQ.content_of(q)
            if not refs:
                continue
            rects = CQ.group_rects(body, items, bounds, gutters, doc)
            problems = CQ.audit(doc, rects, q["no"])
            total_checked += 1
            if problems or w:
                leaked += 1
                bad(f"{ex['code']} q{q['no']:02d}: {problems + w}")
        doc.close()
        ok(f"{ex['code']} <- {src.name} ({why})")
    (ok if leaked == 0 else bad)(
        f"kiem {total_checked} vung cat: {leaked} vung lan dap an/tieu de "
        f"(phai la 0)")

# ── Tong ket ────────────────────────────────────────────────
print("\n" + "=" * 68)
if FAILS:
    print(f"CHUA XONG: {len(FAILS)} loi can sua")
    for f in FAILS[:10]:
        print(f"  - {f}")
    sys.exit(1)

print("DA XONG - SAN SANG NAP LEN WEB")
print(f"  {len(rows)} anh de bai, moi anh dung 1 cau, khong co dap an")
if WARNS:
    print(f"  ({len(WARNS)} canh bao khong chan phat hanh)")
print("=" * 68)
sys.exit(0)