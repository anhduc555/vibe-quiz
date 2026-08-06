#!/usr/bin/env python3
# ============================================================
#  plan_image_rename.py
#
#  Lap ke hoach (va tuy chon thuc thi) dat ten anh de thi theo
#  SO CAU HOI, theo quy uoc:
#
#     <ma_de>-q<NN>-<loai>[_a|_b|...].<ext>   -> anh gan vao 1 cau
#     <ma_de>-page_<NN>.<ext>                 -> anh toan trang
#
#  NGUON SU THAT: scripts/out/exams.json
#  File nay da chua san "question_no" + "references" cho ca 120 cau,
#  nen so cau hoi duoc lay TRUC TIEP tu du lieu da parse tu PDF
#  (khong doan bang OCR/Vision) -> do chinh xac tuyet doi.
#
#  Chay:
#    python scripts/plan_image_rename.py                  # dry-run (mac dinh)
#    python scripts/plan_image_rename.py --apply copy     # tao BAN SAO ten moi
#    python scripts/plan_image_rename.py --apply move     # doi ten that
# ============================================================

import argparse
import csv
import json
import re
import shutil
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXAMS_JSON = ROOT / "scripts" / "out" / "exams.json"
IMG_ROOT = ROOT / "public" / "exams"
PAGES_DIR = ROOT / "scripts" / "out" / "pages"
OUT_DIR = ROOT / "scripts" / "out"
PLAN_CSV = OUT_DIR / "rename-plan.csv"
PLAN_MD = OUT_DIR / "rename-plan.md"

PAGE_RE = re.compile(r"^(?P<code>exam-v\d+)-p(?P<num>\d{1,3})$")
SUFFIX_LETTERS = "abcdefghijklmnopqrstuvwxyz"


def ascii_safe(s: str) -> str:
    """cmd.exe tren Windows hay loi codec voi ky tu ngoai ascii."""
    return str(s).encode("ascii", "replace").decode("ascii")


def kind_of(label: str) -> str:
    """Ban chat anh suy ra tu nhan goc trong giao trinh."""
    if label.startswith("figure-"):
        return "diagram"   # do thi / duong cong (AD-AS, MS-MD, loanable funds...)
    if label.startswith("table-"):
        return "table"     # bang so lieu
    return "image"


def resolve_source(exam_code: str, label: str) -> Path | None:
    """Tim file anh thuc te cho mot nhan.

    Uu tien folder cua chinh de do; neu thieu thi dung anh cung nhan
    tu de con lai (Figure/Table cung so la cung mot hinh trong giao trinh)
    - dung logic ma extract_exams.py da ap dung.
    """
    own = IMG_ROOT / exam_code / f"{label}.png"
    if own.exists():
        return own
    for alt in sorted(IMG_ROOT.glob(f"*/{label}.png")):
        return alt
    return None


def build_question_plan(data: list[dict]) -> tuple[list[dict], list[dict]]:
    """Tra ve (rows, unresolved)."""
    rows: list[dict] = []
    unresolved: list[dict] = []

    for q in sorted(data, key=lambda x: (x["exam_code"], x["question_no"])):
        code = q["exam_code"]
        qno = int(q["question_no"])
        refs = list(q.get("references") or [])
        if not refs:
            continue

        multi = len(refs) > 1
        for idx, label in enumerate(refs):
            src = resolve_source(code, label)
            if src is None:
                unresolved.append({"exam": code, "q": qno, "label": label})
                continue

            suffix = f"_{SUFFIX_LETTERS[idx]}" if multi else ""
            new_name = f"{code}-q{qno:02d}-{kind_of(label)}{suffix}{src.suffix}"

            rows.append({
                "exam_code": code,
                "question_no": qno,
                "label": label,
                "current_path": src.relative_to(ROOT).as_posix(),
                "current_name": src.name,
                "new_name": new_name,
                "type": kind_of(label),
                "description": (q.get("question") or "").strip()[:90],
            })
    return rows, unresolved


def build_page_plan() -> list[dict]:
    rows: list[dict] = []
    if not PAGES_DIR.is_dir():
        return rows
    for src in sorted(PAGES_DIR.iterdir()):
        if not src.is_file():
            continue
        m = PAGE_RE.match(src.stem)
        if not m:
            continue
        rows.append({
            "exam_code": m.group("code"),
            "question_no": "",
            "label": f"page-{int(m.group('num'))}",
            "current_path": src.relative_to(ROOT).as_posix(),
            "current_name": src.name,
            "new_name": f"{m.group('code')}-page_{int(m.group('num')):02d}{src.suffix}",
            "type": "full_page",
            "description": f"Anh toan trang {int(m.group('num'))} cua {m.group('code')}",
        })
    return rows


def find_collisions(rows: list[dict]) -> dict[str, list[dict]]:
    """Mot file goc bi yeu cau doi thanh NHIEU ten moi khac nhau.

    Xay ra khi cung mot Figure/Table duoc nhieu cau hoi tham chieu.
    Day la diem chet nguoi cua so do dat ten theo so cau.
    """
    by_src: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        by_src[r["current_path"]].append(r)
    return {k: v for k, v in by_src.items() if len(v) > 1}


def write_plan(rows: list[dict]) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    cols = ["exam_code", "question_no", "label", "current_path",
            "current_name", "new_name", "type", "description"]
    with PLAN_CSV.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader()
        w.writerows(rows)

    lines = ["| # | Ten file hien tai | -> Ten file moi | Mo ta |",
             "|---|---|---|---|"]
    for i, r in enumerate(rows, 1):
        desc = r["description"].replace("|", "/")
        lines.append(f"| {i} | `{r['current_name']}` | `{r['new_name']}` | {desc} |")
    PLAN_MD.write_text("\n".join(lines) + "\n", encoding="utf-8")


def preview(rows: list[dict], limit: int) -> None:
    print(f"{'STT':>4}  {'HIEN TAI':<26} {'->':^3} {'TEN MOI':<34} MO TA")
    print("-" * 118)
    for i, r in enumerate(rows[:limit], 1):
        print(ascii_safe(
            f"{i:>4}  {r['current_name']:<26} {'->':^3} {r['new_name']:<34} "
            f"{r['description'][:40]}"
        ))
    if len(rows) > limit:
        print(f"      ... con {len(rows) - limit} dong nua (xem {PLAN_MD.name})")


def apply_plan(rows: list[dict], mode: str) -> None:
    done = 0
    for r in rows:
        src = ROOT / r["current_path"]
        dst = src.parent / r["new_name"]
        if not src.exists():
            print(ascii_safe(f"  ! thieu nguon: {r['current_path']}"), file=sys.stderr)
            continue
        if dst.resolve() == src.resolve():
            continue
        if mode == "copy":
            shutil.copy2(src, dst)
        else:
            shutil.move(str(src), str(dst))
        done += 1
    print(f"\n{mode.upper()}: da xu ly {done} file.")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", choices=["copy", "move"], default=None,
                    help="copy = tao ban sao ten moi (an toan); move = doi ten that")
    ap.add_argument("--force", action="store_true",
                    help="cho phep move du dang co xung dot ten")
    ap.add_argument("--limit", type=int, default=24, help="so dong xem truoc")
    args = ap.parse_args()

    if not EXAMS_JSON.exists():
        print(f"! Khong tim thay {EXAMS_JSON}", file=sys.stderr)
        return 1

    data = json.loads(EXAMS_JSON.read_text(encoding="utf-8"))
    qrows, unresolved = build_question_plan(data)
    prows = build_page_plan()
    rows = qrows + prows
    write_plan(rows)

    print("=" * 118)
    print("BANG DOI CHIEU - ANH THEO CAU HOI")
    print("=" * 118)
    preview(qrows, args.limit)

    print("\n" + "=" * 118)
    print("BANG DOI CHIEU - ANH TOAN TRANG")
    print("=" * 118)
    preview(prows, args.limit)

    collisions = find_collisions(qrows)
    print("\n" + "=" * 118)
    print("TONG KET")
    print("=" * 118)
    print(f"  Anh gan theo cau      : {len(qrows)} dong ke hoach")
    print(f"  File goc duy nhat     : {len({r['current_path'] for r in qrows})}")
    print(f"  Anh toan trang        : {len(prows)}")
    print(f"  Nhan khong tim ra anh : {len(unresolved)}")
    print(f"  XUNG DOT (1 file -> nhieu ten moi): {len(collisions)}")

    if collisions:
        print("\n  Chi tiet xung dot (day la ly do khong the 'move' truc tiep):")
        for src, group in sorted(collisions.items())[:12]:
            names = ", ".join(f"q{g['question_no']:02d}" for g in group)
            print(ascii_safe(f"    {src}"))
            print(ascii_safe(f"      dung boi {len(group)} cau: {names}"))
        if len(collisions) > 12:
            print(f"    ... con {len(collisions) - 12} file nua")

    if unresolved:
        print("\n  Nhan chua co anh:")
        for u in unresolved[:10]:
            print(ascii_safe(f"    {u['exam']} q{u['q']:02d} -> {u['label']}"))

    print(f"\n  Ke hoach day du: {PLAN_CSV.relative_to(ROOT).as_posix()}")
    print(f"                   {PLAN_MD.relative_to(ROOT).as_posix()}")

    if args.apply == "move" and collisions and not args.force:
        print("\n! TU CHOI 'move': co xung dot ten (xem tren).")
        print("  Mot file anh dang duoc nhieu cau dung chung; doi ten se lam")
        print("  cac cau con lai MAT anh. Dung '--apply copy' hoac them '--force'.")
        return 2

    if args.apply:
        apply_plan(rows, args.apply)
    else:
        print("\n  (dry-run - chua thay doi file nao. Them --apply copy | --apply move)")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())