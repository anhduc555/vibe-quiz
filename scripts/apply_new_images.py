#!/usr/bin/env python3
# ============================================================
#  apply_new_images.py
#
#  Tu dong thay anh moi vao DUNG cau hoi.
#
#  Ban chi can luu anh vao:   scripts/in/new-images/
#  voi ten la NHAN cua anh, vi du:
#      table-31-2.png     hoac  "Table 31-2.png"  hoac  "table 31 2.png"
#      figure-33-5.png    hoac  "Figure 33-5.png"
#  Script tu chuan hoa ten, khong phan biet hoa/thuong/dau cach.
#
#  Script se tu dong:
#    1. Doi chieu nhan -> danh sach cau hoi (tu scripts/out/exams.json)
#    2. Sao luu anh cu vao scripts/out/backup-images/<timestamp>/
#    3. Ghi de anh moi vao MOI thu muc de co nhan do
#       (quan trong: 24 nhan ton tai o CA HAI de - neu chi thay 1 ben
#        thi de con lai van hien anh cu)
#    4. Sinh lai alias ten theo so cau
#    5. Dung lai bang tong hop image-sheet.html
#    6. Bao cao chinh xac cau nao da doi anh
#
#  Chay:
#    python scripts/apply_new_images.py            # xem truoc, khong ghi
#    python scripts/apply_new_images.py --apply    # thuc thi
# ============================================================

import argparse
import json
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DROP_DIR = ROOT / "scripts" / "in" / "new-images"
IMG_ROOT = ROOT / "public" / "exams"
EXAMS_JSON = ROOT / "scripts" / "out" / "exams.json"
BACKUP_ROOT = ROOT / "scripts" / "out" / "backup-images"

VALID_EXT = {".png", ".jpg", ".jpeg", ".gif", ".webp"}
NORM_RE = re.compile(r"^(figure|table)[^0-9]*(\d{1,2})[^0-9]+(\d{1,2})$", re.I)


def ascii_safe(s) -> str:
    return str(s).encode("ascii", "replace").decode("ascii")


def normalize(stem: str) -> str | None:
    """'Table 31-2' / 'table_31_2' / 'TABLE31-2' -> 'table-31-2'."""
    s = stem.strip().lower()
    s = re.sub(r"\.(png|jpg|jpeg|gif|webp)$", "", s)
    m = NORM_RE.match(s)
    if not m:
        return None
    return f"{m.group(1).lower()}-{int(m.group(2))}-{int(m.group(3))}"


def label_index() -> dict[str, list[Path]]:
    """nhan -> danh sach file anh hien co (co the o ca 2 thu muc de)."""
    idx: dict[str, list[Path]] = {}
    for exam_dir in sorted(IMG_ROOT.glob("exam-*")):
        if not exam_dir.is_dir():
            continue
        for p in sorted(exam_dir.glob("*.png")):
            if p.name.startswith("exam-"):
                continue  # bo qua alias theo so cau
            idx.setdefault(p.stem, []).append(p)
    return idx


def question_index() -> dict[str, list[tuple[str, int]]]:
    """nhan -> [(ma_de, so_cau), ...]"""
    data = json.loads(EXAMS_JSON.read_text(encoding="utf-8"))
    idx: dict[str, list[tuple[str, int]]] = {}
    for q in data:
        for label in (q.get("references") or []):
            idx.setdefault(label, []).append((q["exam_code"], int(q["question_no"])))
    for k in idx:
        idx[k] = sorted(set(idx[k]))
    return idx


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true", help="thuc thi ghi de (mac dinh chi xem truoc)")
    args = ap.parse_args()

    DROP_DIR.mkdir(parents=True, exist_ok=True)
    labels = label_index()
    qmap = question_index()

    drops = [p for p in sorted(DROP_DIR.iterdir())
             if p.is_file() and p.suffix.lower() in VALID_EXT]

    if not drops:
        print("=" * 74)
        print("CHUA CO ANH NAO TRONG THU MUC NHAN")
        print("=" * 74)
        print(f"Hay luu anh vao: {DROP_DIR.relative_to(ROOT).as_posix()}")
        print("\nDat ten file theo nhan cua anh, vi du:")
        print("   table-31-2.png      figure-33-5.png      table-25-1.png")
        print("   'Table 31-2.png'    'Figure 33-5.png'   deu duoc")
        print(f"\nCo {len(labels)} nhan dang dung trong du an.")
        print("Danh sach nhan hop le (dat ten file trung mot trong day):\n")
        for i, k in enumerate(sorted(labels), 1):
            qs = qmap.get(k, [])
            info = ", ".join(f"{c.split('-')[1]}q{n}" for c, n in qs[:6])
            more = f" +{len(qs) - 6}" if len(qs) > 6 else ""
            print(ascii_safe(f"  {k:<16} -> {len(qs)} cau  [{info}{more}]"))
            if i % 25 == 0 and i < len(labels):
                print()
        return 0

    matched, unknown = [], []
    for p in drops:
        key = normalize(p.stem)
        if key is None or key not in labels:
            unknown.append((p, key))
        else:
            matched.append((p, key))

    print("=" * 74)
    print("KE HOACH THAY ANH")
    print("=" * 74)
    total_q = 0
    total_writes = 0
    for src, key in matched:
        targets = labels[key]
        qs = qmap.get(key, [])
        total_q += len(qs)
        total_writes += len(targets)
        print(ascii_safe(f"\n  {src.name}  ->  nhan '{key}'"))
        print(ascii_safe(f"    ghi de {len(targets)} file:"))
        for t in targets:
            print(ascii_safe(f"      {t.relative_to(ROOT).as_posix()}"))
        qtxt = ", ".join(f"{c} q{n:02d}" for c, n in qs)
        print(ascii_safe(f"    anh huong {len(qs)} cau: {qtxt}"))
        if len(targets) > 1:
            print("    (nhan nay co o ca 2 de -> thay ca hai de dong bo)")

    if unknown:
        print("\n" + "=" * 74)
        print("KHONG NHAN DIEN DUOC (bo qua, KHONG ghi)")
        print("=" * 74)
        for p, key in unknown:
            why = "ten khong theo dang <figure|table>-<so>-<so>" if key is None \
                  else f"nhan '{key}' khong ton tai trong du an"
            print(ascii_safe(f"  {p.name}: {why}"))

    print("\n" + "=" * 74)
    print(f"  Anh nhan dien duoc : {len(matched)}/{len(drops)}")
    print(f"  So file se ghi de  : {total_writes}")
    print(f"  So cau se doi anh  : {total_q}")
    print("=" * 74)

    if not matched:
        print("\nKhong co gi de lam.")
        return 1

    if not args.apply:
        print("\n(xem truoc - chua ghi gi. Them --apply de thuc thi)")
        return 0

    stamp = time.strftime("%Y%m%d-%H%M%S")
    backup = BACKUP_ROOT / stamp
    written = 0
    for src, key in matched:
        for dst in labels[key]:
            rel = dst.relative_to(ROOT)
            bak = backup / rel
            bak.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(dst, bak)          # sao luu truoc khi ghi de
            shutil.copy2(src, dst)          # ghi de, giu nguyen ten
            written += 1

    print(f"\nDa ghi de {written} file.")
    print(f"Sao luu anh cu: {backup.relative_to(ROOT).as_posix()}")

    for step, cmd in [
        ("dong bo alias theo so cau",
         [sys.executable, "scripts/plan_image_rename.py", "--apply", "copy"]),
        ("dung lai bang tong hop",
         [sys.executable, "scripts/build_image_sheet.py"]),
    ]:
        print(f"\n>>> {step}")
        r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
        if r.returncode != 0:
            print(ascii_safe(r.stdout[-1500:]), file=sys.stderr)
            print(ascii_safe(r.stderr[-1500:]), file=sys.stderr)
            print("! buoc nay that bai")
            return 2
        print(ascii_safe(r.stdout.strip().splitlines()[-1] if r.stdout.strip() else "ok"))

    print("\nHOAN TAT. Mo scripts/out/image-sheet.html de kiem tra bang mat.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())