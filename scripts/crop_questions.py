#!/usr/bin/env python3
# ============================================================
#  crop_questions.py  —  Cat anh DE BAI cho tung cau hoi
#
#  MUC TIEU (dung theo anh mau nguoi dung dua):
#    Moi cau -> MOT anh PNG chi chua:
#        [ hinh / bang cua chinh cau do ] + [ cau dan (de bai) ]
#    KHONG chua: tieu de "Question N", dong nhan "Figure 33-8",
#    4 dap an A-D, header/so trang/watermark, va tuyet doi khong
#    lan sang noi dung cua cau khac.
#
#  CACH LAM (khong OCR, khong doan):
#    1. Doc tung DONG chu + tung ANH NHUNG kem toa do that tu PDF.
#    2. Loai nhieu: header ngay thang, so trang, watermark Studocu.
#    3. Sap theo thu tu doc that: (trang, cot trai/phai, y).
#    4. Cat chuoi thanh tung cau tai dong "Question N".
#    5. Trong 1 cau: giu tu SAU dong nhan den TRUOC dap an A.
#    6. Kep vung cat giua item lien truoc va item lien sau -> khong
#       the lan sang cau khac.
#    7. Render 3x, xen vien trang, noi cac manh (cau bi vat cot /
#       vat trang) thanh mot anh duy nhat.
#    8. Tu kiem tra lai bang text trong dung vung da cat.
#
#  Chay:
#    python scripts/crop_questions.py            # xem truoc (khong ghi anh)
#    python scripts/crop_questions.py --apply    # ghi anh + metadata
# ============================================================

import argparse
import json
import re
import sys
from pathlib import Path

import fitz  # PyMuPDF
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "scripts" / "out"
IMG_ROOT = ROOT / "public" / "exams"
CROPS_JSON = OUT_DIR / "crops.json"
REPORT_TXT = OUT_DIR / "crops-report.txt"
DL = Path.home() / "Downloads"

# ── Nguon PDF ────────────────────────────────────────────────
#  attached = file nguoi dung gui kem (co the co watermark Studocu)
#  clean    = ban sach trong repo (cung noi dung, khong watermark)
#  Script se so khop text 60 cau giua 2 ban; neu trung khop thi cat
#  tu ban SACH de anh khong bi dinh watermark / dong "Downloaded by".
EXAMS = [
    {
        "code": "exam-v1",
        "attached": DL / "principles-of-macroeconomics-eco101-part-i-exam-60-questions.pdf",
        "clean": ROOT / "exam_v1_260523_221838.pdf",
    },
    {
        "code": "exam-v2",
        "attached": DL / "exam_v2_260523_223455.pdf",
        "clean": ROOT / "exam_v2_260523_223455.pdf",
    },
]

ZOOM = 3.0          # 3x -> chu net khi phong to tren web
PAD = 4.0           # dem quanh vung cat (pt)
GAP = 1.5           # khoang an toan tranh cham item ke ben (pt)
TRIM_MARGIN = 10    # vien trang giu lai sau khi xen (px)
STITCH_GAP = 18     # khoang trang giua 2 manh khi noi (px)

QHEAD_RE = re.compile(r"^Question\s*(\d{1,2})$", re.I)
LABEL_RE = re.compile(r"^(Figure|Table)\s*(\d{1,2})\s*-\s*(\d{1,2})\.?$", re.I)
LABEL_ANY_RE = re.compile(r"\b(Figure|Table)\s*(\d{1,2})\s*-\s*(\d{1,2})\b", re.I)
OPTION_RE = re.compile(r"^([A-D])\.\s")
PAGENO_RE = re.compile(r"^\d{1,3}$")

NOISE_SUBSTR = (
    "downloaded by", "lomoarcpsd", "studocu", "studeersnel",
    "scan to open", "principles of macroeconomics", "26/03/2026",
    "is not sponsored or endorsed",
)


def ascii_safe(s) -> str:
    return str(s).encode("ascii", "replace").decode("ascii")


def norm(s: str) -> str:
    """Bo het khoang trang -> so sanh text giua 2 ban PDF."""
    return re.sub(r"\s+", "", s or "").lower()


# ── 1. Doc item (dong chu + anh) cua mot trang ──────────────
def is_noise(txt: str, y0: float, y1: float, ph: float) -> bool:
    t = " ".join(txt.split())
    if not t:
        return True
    if y1 <= 12 or y0 >= ph - 22:          # header ngay / so trang / footer
        return True
    low = t.lower()
    if any(k in low for k in NOISE_SUBSTR):
        return True
    if PAGENO_RE.match(t):                  # so trang le loi
        return True
    return False


def page_items(page: fitz.Page, pno: int):
    """Tra ve (item da sap thu tu doc, bien x tung cot, toa do mang giua)."""
    mid = page.rect.width / 2
    ph = page.rect.height

    lines: list[dict] = []
    for blk in page.get_text("dict")["blocks"]:
        if blk.get("type") != 0:
            continue
        for ln in blk["lines"]:
            txt = "".join(sp["text"] for sp in ln["spans"])
            x0, y0, x1, y1 = ln["bbox"]
            if is_noise(txt, y0, y1, ph):
                continue
            t = " ".join(txt.split())
            col = 0 if x0 < mid else 1

            if QHEAD_RE.match(t):
                kind = "qhead"
            elif LABEL_RE.match(t):
                kind = "label"          # xac nhan lai o buoc duoi
            elif OPTION_RE.match(t):
                kind = "option"
            else:
                kind = "text"

            lines.append({
                "kind": kind, "text": t, "page": pno, "col": col,
                "x0": x0, "y0": y0, "x1": x1, "y1": y1,
            })

    # "Figure 30-3." o DAU cau dan bi PDF tach thanh mot dong rieng,
    # nam CUNG BASELINE voi phan chu con lai -> khong phai dong nhan.
    # Chi coi la dong nhan khi no dung MOT MINH tren dong do.
    for it in lines:
        if it["kind"] != "label":
            continue
        h = max(1.0, it["y1"] - it["y0"])
        alone = True
        for other in lines:
            if other is it or other["col"] != it["col"]:
                continue
            if other["kind"] == "image":
                continue
            ov = min(it["y1"], other["y1"]) - max(it["y0"], other["y0"])
            if ov / h > 0.4:
                alone = False
                break
        if not alone:
            it["kind"] = "text"

    # bien x cua tung cot: lay tu chinh cac dong chu -> le trai/phai dep
    bounds: dict[int, tuple[float, float]] = {}
    for col in (0, 1):
        xs = [(l["x0"], l["x1"]) for l in lines if l["col"] == col]
        if xs:
            bounds[col] = (min(a for a, _ in xs), max(b for _, b in xs))

    # mang giua 2 cot: moc chan tuyet doi, khong cho vung cat vuot qua
    if 0 in bounds and 1 in bounds:
        gutter = (bounds[0][1] + bounds[1][0]) / 2
    else:
        gutter = mid

    # anh nhung: bo watermark toan trang, anh vat 2 cot, anh suy bien
    page_area = page.rect.width * ph
    rects: list[fitz.Rect] = []
    for info in page.get_image_info():
        r = fitz.Rect(info["bbox"])
        if r.width < 14 or r.height < 14:
            continue
        if (r.width * r.height) / page_area > 0.30:
            continue
        if r.y1 <= 12 or r.y0 >= ph - 22:
            continue
        if r.x0 < gutter < r.x1 - 40:      # that su nam ca 2 cot
            continue
        rects.append(r)

    # bo anh trung / anh nam long trong anh khac (PDF ve 2 lan)
    keep: list[fitz.Rect] = []
    for r in sorted(rects, key=lambda x: -(x.width * x.height)):
        if any((r & k).get_area() > 0.75 * r.get_area() for k in keep):
            continue
        keep.append(r)

    for r in keep:
        lines.append({
            "kind": "image", "text": "", "page": pno,
            "col": 0 if (r.x0 + r.x1) / 2 < gutter else 1,
            "x0": r.x0, "y0": r.y0, "x1": r.x1, "y1": r.y1,
        })

    lines.sort(key=lambda it: (it["col"], it["y0"], it["x0"]))
    return lines, bounds, gutter


def doc_items(doc: fitz.Document):
    items: list[dict] = []
    bounds: dict[tuple[int, int], tuple[float, float]] = {}
    gutters: dict[int, float] = {}
    for pno, page in enumerate(doc):
        its, bnd, gut = page_items(page, pno)
        items.extend(its)
        gutters[pno] = gut
        for col, xr in bnd.items():
            bounds[(pno, col)] = xr
    items.sort(key=lambda it: (it["page"], it["col"], it["y0"], it["x0"]))
    return items, bounds, gutters


# ── 2. Cat chuoi item thanh tung cau ────────────────────────
def split_questions(items: list[dict]) -> list[dict]:
    out: list[dict] = []
    cur: dict | None = None
    for idx, it in enumerate(items):
        if it["kind"] == "qhead":
            if cur:
                out.append(cur)
            cur = {"no": int(QHEAD_RE.match(it["text"]).group(1)),
                   "head_idx": idx, "items": []}
            continue
        if cur:
            cur["items"].append(it)
    if cur:
        out.append(cur)
    return out


def content_of(q: dict) -> tuple[list[dict], list[str], list[str]]:
    """Chon phan se cat: sau dong nhan -> truoc dap an A.

    Tra ve (items_can_cat, nhan_tham_chieu, canh_bao).
    """
    warn: list[str] = []
    seq = q["items"]

    # diem dung: dap an A dau tien co du B, C, D theo sau
    cut = len(seq)
    for i, it in enumerate(seq):
        if it["kind"] != "option":
            continue
        letter = OPTION_RE.match(it["text"]).group(1)
        if letter == "A":
            later = {OPTION_RE.match(x["text"]).group(1)
                     for x in seq[i:] if x["kind"] == "option"}
            if {"B", "C", "D"} <= later:
                cut = i
                break
    else:
        pass
    if cut == len(seq):
        for i, it in enumerate(seq):
            if it["kind"] == "option":
                cut = i
                warn.append("khong thay du A-D, dung tai dap an dau tien")
                break
    if cut == len(seq):
        warn.append("khong tim thay dap an nao")

    body = seq[:cut]

    # nhan tham chieu (de dat caption tren web)
    refs: list[str] = []
    for it in body:
        for m in LABEL_ANY_RE.finditer(it["text"]):
            key = f"{m.group(1).lower()}-{int(m.group(2))}-{int(m.group(3))}"
            if key not in refs:
                refs.append(key)

    # bo cac dong nhan tran ("Figure 33-8") o DAU vung cat
    while body and body[0]["kind"] == "label":
        body = body[1:]
    # bo not nhan tran con sot lai (vd nhan lap 2 lan)
    body = [it for it in body if it["kind"] != "label"]

    if not body:
        warn.append("vung cat rong")
    return body, refs, warn


# ── 3. Tinh vung cat + render ───────────────────────────────
def group_rects(body: list[dict], items: list[dict],
                bounds: dict[tuple[int, int], tuple[float, float]],
                gutters: dict[int, float],
                doc: fitz.Document) -> list[tuple[int, fitz.Rect]]:
    """Nhom item theo (trang, cot) -> danh sach (trang, hinh chu nhat)."""
    groups: dict[tuple[int, int], list[dict]] = {}
    for it in body:
        groups.setdefault((it["page"], it["col"]), []).append(it)

    keyset = {id(it) for it in body}
    rects: list[tuple[int, fitz.Rect]] = []

    for (pno, col), its in sorted(groups.items()):
        page = doc[pno]
        cx0, cx1 = bounds.get((pno, col), (page.rect.x0 + 20, page.rect.x1 - 20))
        cx0 = min([cx0] + [it["x0"] for it in its])
        cx1 = max([cx1] + [it["x1"] for it in its])

        # khong bao gio vuot qua mang giua -> khong the lay chu cot ben canh
        gut = gutters.get(pno, page.rect.width / 2)
        if col == 0:
            cx1 = min(cx1, gut - 1.0)
        else:
            cx0 = max(cx0, gut + 1.0)

        y_top = min(it["y0"] for it in its)
        y_bot = max(it["y1"] for it in its)

        # item lien truoc / lien sau trong cung trang+cot nhung KHONG
        # thuoc vung cat -> hang rao chan, khong cho lan qua
        same = [it for it in items if it["page"] == pno and it["col"] == col]
        above = [it["y1"] for it in same if id(it) not in keyset and it["y1"] <= y_top + 0.5]
        below = [it["y0"] for it in same if id(it) not in keyset and it["y0"] >= y_bot - 0.5]

        top_limit = max(above) + GAP if above else 12.0
        bot_limit = min(below) - GAP if below else page.rect.height - 22.0

        r = fitz.Rect(
            max(page.rect.x0, cx0 - PAD),
            max(top_limit, y_top - PAD),
            min(page.rect.x1, cx1 + PAD),
            min(bot_limit, y_bot + PAD),
        )
        if r.height >= 8 and r.width >= 30:
            rects.append((pno, r))
    return rects


def trim_white(img: Image.Image, margin: int = TRIM_MARGIN) -> Image.Image:
    """Xen vien trang, giu lai mot vien nho."""
    gray = img.convert("L")
    mask = gray.point(lambda v: 255 if v < 248 else 0)
    box = mask.getbbox()
    if not box:
        return img
    x0 = max(0, box[0] - margin)
    y0 = max(0, box[1] - margin)
    x1 = min(img.width, box[2] + margin)
    y1 = min(img.height, box[3] + margin)
    return img.crop((x0, y0, x1, y1))


def render(doc: fitz.Document, rects: list[tuple[int, fitz.Rect]]) -> Image.Image | None:
    mat = fitz.Matrix(ZOOM, ZOOM)
    parts: list[Image.Image] = []
    for pno, r in rects:
        pix = doc[pno].get_pixmap(clip=r, matrix=mat, colorspace=fitz.csRGB, alpha=False)
        im = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
        im = trim_white(im)
        if im.width > 4 and im.height > 4:
            parts.append(im)
    if not parts:
        return None
    if len(parts) == 1:
        return parts[0]

    w = max(p.width for p in parts)
    h = sum(p.height for p in parts) + STITCH_GAP * (len(parts) - 1)
    canvas = Image.new("RGB", (w, h), "white")
    y = 0
    for i, p in enumerate(parts):
        canvas.paste(p, ((w - p.width) // 2, y))
        y += p.height + (STITCH_GAP if i < len(parts) - 1 else 0)
    return canvas


# ── 4. Tu kiem tra: text nam trong dung vung da cat ─────────
def audit(doc: fitz.Document, rects: list[tuple[int, fitz.Rect]], qno: int) -> list[str]:
    bad: list[str] = []
    for pno, r in rects:
        txt = doc[pno].get_text("text", clip=r)
        lines = [" ".join(l.split()) for l in txt.splitlines() if l.strip()]
        for l in lines:
            if QHEAD_RE.match(l):
                bad.append(f"lan tieu de '{l}'")
            elif OPTION_RE.match(l):
                bad.append(f"lan dap an '{l[:28]}'")
            elif any(k in l.lower() for k in NOISE_SUBSTR):
                bad.append(f"lan watermark/header '{l[:28]}'")
    return sorted(set(bad))


# ── 5. So khop ban attached vs ban clean ────────────────────
def question_texts(doc: fitz.Document) -> dict[int, str]:
    """Text tung cau, da bo header/so trang/watermark -> so khop 2 ban PDF."""
    clean_pages = []
    for p in doc:
        keep = []
        for line in p.get_text("text").splitlines():
            t = " ".join(line.split())
            if not t or PAGENO_RE.match(t):
                continue
            if any(k in t.lower() for k in NOISE_SUBSTR):
                continue
            keep.append(t)
        clean_pages.append("\n".join(keep))
    raw = "\n".join(clean_pages)

    parts = re.split(r"\bQuestion\s*(\d{1,2})\b", raw)
    out: dict[int, str] = {}
    for i in range(1, len(parts) - 1, 2):
        out[int(parts[i])] = norm(parts[i + 1])[:600]
    return out


def pick_source(ex: dict) -> tuple[Path, str]:
    att, cln = ex["attached"], ex["clean"]
    if not att.exists():
        return cln, "chi co ban trong repo"
    if not cln.exists():
        return att, "chi co ban gui kem"

    a = fitz.open(att)
    c = fitz.open(cln)
    ta, tc = question_texts(a), question_texts(c)
    a.close()
    c.close()

    same = set(ta) == set(tc) and all(ta[k] == tc[k] for k in ta)
    if same:
        return cln, f"2 ban trung khop {len(ta)} cau -> dung ban khong watermark"
    diff = [k for k in sorted(set(ta) | set(tc)) if ta.get(k) != tc.get(k)]
    return att, f"2 ban KHAC nhau tai cau {diff[:8]} -> dung dung ban gui kem"


# ── 6. Chay ─────────────────────────────────────────────────
def process(ex: dict, apply: bool) -> tuple[list[dict], list[str]]:
    src, why = pick_source(ex)
    code = ex["code"]
    print("=" * 74)
    print(ascii_safe(f"{code}  <-  {src.name}"))
    print(ascii_safe(f"  nguon: {why}"))

    doc = fitz.open(src)
    items, bounds, gutters = doc_items(doc)
    questions = split_questions(items)
    print(f"  tach duoc {len(questions)} cau tu {doc.page_count} trang")

    img_dir = IMG_ROOT / code
    if apply:
        img_dir.mkdir(parents=True, exist_ok=True)

    rows: list[dict] = []
    problems: list[str] = []

    for q in questions:
        body, refs, warn = content_of(q)
        if not refs:
            continue                      # cau chi co chu -> khong can anh
        rects = group_rects(body, items, bounds, gutters, doc)
        if not rects:
            problems.append(f"{code} q{q['no']:02d}: khong tinh duoc vung cat")
            continue

        bad = audit(doc, rects, q["no"])
        has_img = any(it["kind"] == "image" for it in body)
        n_text = sum(1 for it in body if it["kind"] == "text")

        name = f"{code}-q{q['no']:02d}-prompt.png"
        rel = f"/exams/{code}/{name}"
        size = ""
        if apply:
            im = render(doc, rects)
            if im is None:
                problems.append(f"{code} q{q['no']:02d}: render rong")
                continue
            im.save(img_dir / name, optimize=True)
            size = f"{im.width}x{im.height}"

        rows.append({
            "exam_code": code, "question_no": q["no"], "references": refs,
            "image": rel, "parts": len(rects), "has_figure": has_img,
            "text_lines": n_text, "size": size,
            "source": src.name, "warnings": warn + bad,
        })
        if warn or bad:
            problems.append(ascii_safe(
                f"{code} q{q['no']:02d}: " + "; ".join(warn + bad)))
        if not has_img and n_text <= 3:
            problems.append(ascii_safe(
                f"{code} q{q['no']:02d}: nhan {refs} nhung vung cat chi co "
                f"{n_text} dong chu, khong co hinh nhung"))

    doc.close()
    print(f"  se cat {len(rows)} cau co hinh/bang")
    multi = [r for r in rows if r["parts"] > 1]
    if multi:
        print(f"  {len(multi)} cau bi vat cot/trang -> noi manh: "
              + ", ".join(f"q{r['question_no']:02d}" for r in multi))
    return rows, problems


def debug(code: str, qnos: set[int]) -> None:
    """In chi tiet vung cat cua vai cau -> kiem tra bang mat."""
    ex = next(e for e in EXAMS if e["code"] == code)
    src, _ = pick_source(ex)
    doc = fitz.open(src)
    items, bounds, gutters = doc_items(doc)
    for q in split_questions(items):
        if q["no"] not in qnos:
            continue
        body, refs, warn = content_of(q)
        rects = group_rects(body, items, bounds, gutters, doc)
        print("-" * 74)
        print(ascii_safe(f"{code} q{q['no']:02d}  nhan={refs}  canhbao={warn or '-'}"))
        print("  item se cat:")
        for it in body:
            print(ascii_safe(f"    p{it['page'] + 1} col{it['col']} "
                             f"y{it['y0']:6.1f}-{it['y1']:6.1f} "
                             f"[{it['kind']:5}] {it['text'][:62]}"))
        print("  vung cat:")
        for pno, r in rects:
            txt = " / ".join(l.strip() for l in
                             doc[pno].get_text("text", clip=r).splitlines() if l.strip())
            print(ascii_safe(f"    p{pno + 1} x{r.x0:6.1f}-{r.x1:6.1f} "
                             f"y{r.y0:6.1f}-{r.y1:6.1f}"))
            print(ascii_safe(f"      text trong vung: {txt[:150]}"))
    doc.close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true", help="ghi anh + metadata")
    ap.add_argument("--debug", metavar="CODE:Q,Q,...",
                    help="in chi tiet vung cat, vd: exam-v1:9,23,27")
    args = ap.parse_args()

    if args.debug:
        code, _, nums = args.debug.partition(":")
        debug(code.strip(), {int(n) for n in nums.split(",") if n.strip()})
        return 0

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    all_rows: list[dict] = []
    all_problems: list[str] = []
    for ex in EXAMS:
        rows, probs = process(ex, args.apply)
        all_rows.extend(rows)
        all_problems.extend(probs)

    print("=" * 74)
    print(f"TONG: {len(all_rows)} anh de bai "
          f"({sum(1 for r in all_rows if r['exam_code'] == 'exam-v1')} de 1 / "
          f"{sum(1 for r in all_rows if r['exam_code'] == 'exam-v2')} de 2)")
    print(f"Canh bao: {len(all_problems)}")
    for p in all_problems[:30]:
        print("  ! " + p)
    if len(all_problems) > 30:
        print(f"  ... con {len(all_problems) - 30} dong (xem {REPORT_TXT.name})")

    if args.apply:
        CROPS_JSON.write_text(json.dumps(all_rows, ensure_ascii=False, indent=2),
                              encoding="utf-8")
        lines = [f"{r['exam_code']} q{r['question_no']:02d} | {r['image']} | "
                 f"{r['size']} | manh={r['parts']} | hinh={'co' if r['has_figure'] else 'khong'} | "
                 f"nhan={','.join(r['references'])} | canhbao={'; '.join(r['warnings']) or '-'}"
                 for r in all_rows]
        REPORT_TXT.write_text("\n".join(lines) + "\n", encoding="utf-8")
        print(f"\nMetadata: {CROPS_JSON.relative_to(ROOT).as_posix()}")
        print(f"Bao cao : {REPORT_TXT.relative_to(ROOT).as_posix()}")
    else:
        print("\n(xem truoc - chua ghi anh. Them --apply de thuc thi)")
    return 0


if __name__ == "__main__":
    sys.exit(main())