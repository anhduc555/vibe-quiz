#!/usr/bin/env python3
# ============================================================
#  extract_exams.py  —  Trích xuất 2 bộ đề từ PDF
#
#  Chạy:  python scripts/extract_exams.py
#
#  Output:
#    public/exams/<code>/figure-34-9.png   ← đồ thị
#    public/exams/<code>/table-23-7.png    ← bảng số liệu (giữ layout gốc)
#    scripts/out/exams.json                ← 120 câu hỏi
#
#  Ghi chú:
#   • Mỗi nhãn "Figure/Table X-Y" được render thành PNG một lần và
#     dùng lại cho mọi câu tham chiếu nhãn đó.
#   • Dữ liệu bảng bị loại khỏi phần chữ của câu hỏi (đã có trong ảnh),
#     bằng cách cắt từ vị trí bắt đầu câu dẫn ("Refer to…", "The table
#     below…", "Table 25-1. Athens and Troy…"…).
#   • PDF gốc mất ligature fi/fl và nhiều dấu cách → script phục hồi.
# ============================================================

import json
import re
import sys
from pathlib import Path

import fitz  # PyMuPDF

ROOT = Path(__file__).resolve().parent.parent
OUT_JSON = ROOT / "scripts" / "out" / "exams.json"
IMG_ROOT = ROOT / "public" / "exams"

EXAMS = [
    ("exam-v1", "Macroeconomics Part I — Đề 1", ROOT / "exam_v1_260523_221838.pdf"),
    ("exam-v2", "Macroeconomics Part I — Đề 2", ROOT / "exam_v2_260523_223455.pdf"),
]

ZOOM = 3.0
LABEL_RE = re.compile(r"\b(Figure|Table)\s*(\d{1,2})-(\d{1,2})\b")
LABEL_FULL_RE = re.compile(r"^(Figure|Table)\s*(\d{1,2})-(\d{1,2})$")

STOP_PREFIXES = (
    "refer to", "question", "use the", "the table",
    "the following", "suppose", "on the left", "assume", "below is",
    "choose a", "starting from", "which", "a.", "b.", "c.", "d.",
    "if the", "at the", "in dollar", "what", "how many", "an increase",
    "a good", "a country", "the consumer", "the shape", "the position",
    "starting at", "in the market", "on the", "regard the",
)


def loose(phrase: str) -> str:
    """Regex khớp cụm từ dù PDF đã mất hết dấu cách giữa các chữ."""
    return r"\s*".join(re.escape(ch) for ch in phrase if not ch.isspace())


# Các cụm mở đầu câu dẫn — mọi thứ phía trước là dữ liệu bảng
PROSE_STARTS = [
    "Refer to Figure", "Refer to Table", "Refer to this",
    "The table below", "The following table", "The table pertains",
    "Use the following", "Use the", "Below is data", "Below is",
    "This table", "Table", "Figure",
]
PROSE_RE = re.compile("|".join(f"(?:{loose(p)})" for p in PROSE_STARTS))

# ── Phục hồi ligature (áp dụng SAU khi đã chèn lại dấu cách) ──
LIGATURES = {
    "ination": "inflation", "inationary": "inflationary",
    "deator": "deflator", "deators": "deflators",
    "denitely": "definitely", "denition": "definition",
    "identies": "identifies", "identied": "identified",
    "classied": "classified", "satised": "satisfied",
    "specied": "specified", "simplied": "simplified",
    "outow": "outflow", "outows": "outflows",
    "inow": "inflow", "inows": "inflows",
    "ow": "flow", "ows": "flows",
    "ight": "flight", "ights": "flights",
    "decit": "deficit", "decits": "deficits",
    "eect": "effect", "eects": "effects",
    "aect": "affect", "aected": "affected",
    "dierence": "difference", "dierences": "differences",
    "dierent": "different", "oset": "offset",
    "prot": "profit", "prots": "profits",
    "benet": "benefit", "benets": "benefits",
    "conrm": "confirm", "condence": "confidence",
    "specic": "specific", "signicant": "significant",
    "sucient": "sufficient", "ecient": "efficient",
    "nancial": "financial", "nance": "finance",
    "scal": "fiscal", "xed": "fixed", "rst": "first",
    "faireld": "Fairfield", "conict": "conflict",
    "reects": "reflects", "reect": "reflect",
    "unemployedplusdiscouraged": "unemployed plus discouraged",
}

# "b o" → "bo", "p er" → "per"… (áp dụng TRƯỚC khi chèn dấu cách)
SPACED_FIXES = [
    (r"b\s+o(?=[a-z])", "bo"), (r"(?<=[a-z])b\s+o", "bo"),
    (r"p\s+o(?=[a-z])", "po"), (r"(?<=[a-z])p\s+o", "po"),
    (r"p\s+er(?=[a-z])", "per"), (r"(?<=[a-z])p\s+er", "per"),
    (r"b\s+e(?=[a-z])", "be"),
    (r"pro\s+d", "prod"), (r"go\s*o\s*d", "good"), (r"fo\s*o\s*d", "food"),
    (r"b\s*o\s*ok", "book"), (r"cho\s*ose", "choose"),
    (r"mo\s+del", "model"), (r"velo\s+city", "velocity"),
    (r"numb\s+er", "number"), (r"memb\s+er", "member"),
    (r"shap\s+e", "shape"), (r"lab\s+or", "labor"),
]

# Cụm cần chèn lại dấu cách (PDF dính chữ)
SPLIT_PHRASES = [
    "Refer to", "Suppose that", "Suppose the", "Suppose", "Which of the following",
    "How many", "What are", "What is", "What was", "Assume that", "Assume",
    "Starting from", "Determine", "The table below", "The following table",
    "Use the following", "Use the", "Choose a point", "On the left-hand",
    "Also, suppose", "In dollar terms", "For which", "At the equilibrium",
    "None of the above", "All of the above", "Both of the above",
    "billion", "million", "trillion", "percent", "point A", "point B",
    "point C", "point D", "and the", "of the", "in the", "to the", "for the",
    "is the", "are the", "was the", "were the", "than the", "from the",
    "with the", "on the", "at the", "by the", "the same", "as well",
    "real GDP", "nominal GDP", "money supply", "interest rate", "price level",
    "aggregate demand", "aggregate supply", "exchange rate", "unemployment rate",
]


def fix_text(s: str) -> str:
    s = s.replace("\u00ad", "").replace("\ufb01", "fi").replace("\ufb02", "fl")
    s = re.sub(r"-\s*\n\s*", "", s)          # nối từ bị gạch nối cuối dòng
    s = re.sub(r"\s*\n\s*", " ", s)

    for pat, rep in SPACED_FIXES:
        s = re.sub(pat, rep, s)

    # Chèn lại dấu cách
    s = re.sub(r"(?<=[a-z,.\)%])(?=[A-Z])", " ", s)
    s = re.sub(r"(?<=[a-zA-Z])(?=\$)", " ", s)
    s = re.sub(r"(?<=\d)(?=[A-Za-z])", " ", s)
    s = re.sub(r"(?<=[a-z])(?=\d)", " ", s)
    for p in SPLIT_PHRASES:
        s = re.sub(rf"(?<! ){re.escape(p)}", f" {p}", s)

    # Phục hồi ligature theo TỪ NGUYÊN (tránh phá "following")
    def repl(m):
        w = m.group(0)
        low = w.lower()
        if low in LIGATURES:
            fixed = LIGATURES[low]
            return fixed.capitalize() if w[0].isupper() and fixed[0].islower() else fixed
        return w

    s = re.sub(r"[A-Za-z]+", repl, s)

    s = re.sub(r"\s{2,}", " ", s)
    s = re.sub(r"\s+([,.;:%\)])", r"\1", s)
    s = re.sub(r"\(\s+", "(", s)
    s = re.sub(r"\s+'", "'", s)
    return s.strip()


def label_key(kind: str, a: str, b: str) -> str:
    return f"{kind.lower()}-{int(a)}-{int(b)}"


def render_labels(doc, img_dir: Path, exam_code: str) -> dict:
    """Render vùng nội dung dưới mỗi nhãn Figure/Table thành PNG."""
    out = {}
    for page in doc:
        mid = page.rect.width / 2
        blocks = [b for b in page.get_text("blocks") if b[6] == 0 and b[4].strip()]
        if not blocks:
            continue

        left = [b for b in blocks if b[0] < mid]
        right = [b for b in blocks if b[0] >= mid]
        bounds = {}
        if left:
            bounds[0] = (min(b[0] for b in left) - 4, max(b[2] for b in left) + 4)
        if right:
            bounds[1] = (min(b[0] for b in right) - 4, max(b[2] for b in right) + 4)

        imgs = [fitz.Rect(i["bbox"]) for i in page.get_image_info()]

        for b in blocks:
            t = " ".join(b[4].split())
            m = LABEL_FULL_RE.match(t)
            if not m:
                continue
            key = label_key(*m.groups())
            if key in out:
                continue

            col = 0 if b[0] < mid else 1
            if col not in bounds:
                continue
            cx0, cx1 = bounds[col]

            after = sorted(
                [c for c in blocks if (0 if c[0] < mid else 1) == col and c[1] > b[3] + 1],
                key=lambda c: c[1],
            )
            end_y = page.rect.height - 30
            for c in after:
                ct = " ".join(c[4].split())
                low = ct.lower()
                if LABEL_FULL_RE.match(ct) or any(low.startswith(p) for p in STOP_PREFIXES):
                    end_y = c[1] - 2
                    break

            for r in imgs:  # trọn đồ thị nằm dưới nhãn
                if b[3] - 2 <= r.y0 < end_y + 240:
                    end_y = max(end_y, r.y1 + 3)

            clip = fitz.Rect(cx0, b[3] + 1, cx1, min(end_y, page.rect.height))
            if clip.height < 16 or clip.width < 40:
                continue

            page.get_pixmap(clip=clip, matrix=fitz.Matrix(ZOOM, ZOOM)).save(img_dir / f"{key}.png")
            out[key] = f"/exams/{exam_code}/{key}.png"

    # ── Fallback: nhãn không nằm riêng một block (dính vào câu dẫn) ──
    for page in doc:
        mid = page.rect.width / 2
        blocks = [b for b in page.get_text("blocks") if b[6] == 0 and b[4].strip()]
        for b in blocks:
            t = " ".join(b[4].split())
            m = LABEL_RE.search(t)
            if not m or LABEL_FULL_RE.match(t):
                continue
            key = label_key(*m.groups())
            if key in out:
                continue

            col = 0 if b[0] < mid else 1
            same = [c for c in blocks if (0 if c[0] < mid else 1) == col]
            if not same:
                continue
            cx0 = min(c[0] for c in same) - 4
            cx1 = max(c[2] for c in same) + 4

            # Vùng dữ liệu: các block phía TRÊN câu dẫn (bảng đứng trước)
            above = sorted([c for c in same if c[3] <= b[1] + 1], key=lambda c: c[1])
            if not above:
                continue
            start_y = above[0][1] - 2
            for c in above:  # bắt đầu sau tiêu đề "Question N" gần nhất
                ct = " ".join(c[4].split())
                if re.match(r"^Question\s*\d", ct):
                    start_y = c[3] + 1
            clip = fitz.Rect(cx0, start_y, cx1, b[1] - 1)
            if clip.height < 16 or clip.width < 40:
                continue

            page.get_pixmap(clip=clip, matrix=fitz.Matrix(ZOOM, ZOOM)).save(img_dir / f"{key}.png")
            out[key] = f"/exams/{exam_code}/{key}.png"

    # ── Fallback 2: nhãn ở cuối cột → nội dung tràn sang cột/trang sau ──
    pages = list(doc)
    for pno, page in enumerate(pages):
        mid = page.rect.width / 2
        blocks = [b for b in page.get_text("blocks") if b[6] == 0 and b[4].strip()]
        for b in blocks:
            t = " ".join(b[4].split())
            m = LABEL_RE.search(t)
            if not m:
                continue
            key = label_key(*m.groups())
            if key in out:
                continue

            col = 0 if b[0] < mid else 1
            # Vùng tiếp theo theo thứ tự đọc: cột phải cùng trang, hoặc trang sau
            targets = []
            if col == 0:
                targets.append((page, [c for c in blocks if c[0] >= mid]))
            if pno + 1 < len(pages):
                nxt = pages[pno + 1]
                nb = [c for c in nxt.get_text("blocks") if c[6] == 0 and c[4].strip()]
                nmid = nxt.rect.width / 2
                targets.append((nxt, [c for c in nb if c[0] < nmid]))

            for tpage, tblocks in targets:
                if not tblocks:
                    continue
                cx0 = min(c[0] for c in tblocks) - 4
                cx1 = max(c[2] for c in tblocks) + 4
                ordered = sorted(tblocks, key=lambda c: c[1])
                # bỏ header ở đầu cột
                top = ordered[0][1] - 2
                end_y = tpage.rect.height - 30
                for c in ordered:
                    ct = " ".join(c[4].split())
                    low = ct.lower()
                    if any(low.startswith(p) for p in STOP_PREFIXES) or LABEL_FULL_RE.match(ct):
                        end_y = c[1] - 2
                        break
                for r in [fitz.Rect(i["bbox"]) for i in tpage.get_image_info()]:
                    if top - 4 <= r.y0 < end_y + 240:
                        end_y = max(end_y, r.y1 + 3)

                clip = fitz.Rect(cx0, top, cx1, min(end_y, tpage.rect.height))
                if clip.height < 40 or clip.width < 40:
                    continue
                tpage.get_pixmap(clip=clip, matrix=fitz.Matrix(ZOOM, ZOOM)).save(img_dir / f"{key}.png")
                out[key] = f"/exams/{exam_code}/{key}.png"
                break

    return out


def extract_pdf(exam_code: str, title: str, pdf_path: Path, shared: dict | None = None):
    if not pdf_path.exists():
        print(f"  ! Khong tim thay {pdf_path.name}", file=sys.stderr)
        return []

    doc = fitz.open(pdf_path)
    img_dir = IMG_ROOT / exam_code
    img_dir.mkdir(parents=True, exist_ok=True)

    label_images = render_labels(doc, img_dir, exam_code)

    # Nhãn không render được ở đề này → dùng ảnh cùng nhãn từ đề khác
    # (Figure/Table cùng số là cùng một hình trong giáo trình)
    if shared:
        for key, path in shared.items():
            label_images.setdefault(key, path)
    if shared is not None:
        shared.update(label_images)

    raw = "\n".join(p.get_text("text") for p in doc)
    raw = re.sub(r"26/03/2026\s*Principles\s*of\s*Macro\s*economics\.?\s*Part\s*I\.?", "\n", raw)
    raw = re.sub(r"Principles\s*of\s*Macro\s*economics\.?\s*Part\s*I\.?\s*Exam\s*\(60\s*Questions\)", "\n", raw)

    parts = re.split(r"\bQuestion\s*(\d{1,2})\b", raw)
    blocks = [(int(parts[i]), parts[i + 1]) for i in range(1, len(parts) - 1, 2)]

    questions = []
    for qno, body in blocks:
        body = re.sub(r"\n\s*\d{1,2}\s*\n", "\n", body)  # số trang

        opts = list(re.finditer(r"(?m)^\s*([A-D])\s*\.\s*", body))
        if len(opts) < 4:
            opts = list(re.finditer(r"\b([A-D])\s*\.\s*(?=[A-Z0-9$(\-])", body))
        letters = [m.group(1).upper() for m in opts]
        pick = None
        for i in range(len(letters) - 3):
            if letters[i:i + 4] == ["A", "B", "C", "D"]:
                pick = i
        if pick is None:
            print(f"  ! {exam_code} Q{qno}: khong tach duoc dap an", file=sys.stderr)
            continue
        chosen = opts[pick:pick + 4]

        stem_raw = body[: chosen[0].start()]

        refs, seen = [], set()
        for m in LABEL_RE.finditer(stem_raw):
            k = label_key(*m.groups())
            if k not in seen:
                seen.add(k)
                refs.append(k)

        # Bỏ dữ liệu bảng: giữ từ vị trí bắt đầu câu dẫn cuối cùng
        if refs:
            hits = list(PROSE_RE.finditer(stem_raw))
            best = None
            for h in hits:
                tail = stem_raw[h.start():]
                # câu dẫn phải có ít nhất ~25 ký tự và chứa chữ thường
                if len(tail) >= 25 and re.search(r"[a-z]{4}", tail):
                    if best is None or h.start() > best:
                        # chỉ nhận nếu phần còn lại vẫn kết thúc sát đáp án
                        best = h.start()
            if best is not None:
                stem_raw = stem_raw[best:]

        stem = fix_text(stem_raw)
        stem = re.sub(r"^(?:(?:Figure|Table)\s*\d+-\d+\.?\s*)+", "", stem).strip()

        options = []
        for i, m in enumerate(chosen):
            stop = chosen[i + 1].start() if i + 1 < len(chosen) else len(body)
            options.append(f"{m.group(1)}. {fix_text(body[m.end():stop])}")

        questions.append({
            "exam_code": exam_code,
            "exam_title": title,
            "question_no": qno,
            "references": refs,
            "question": stem,
            "options": options,
            "images": [label_images[k] for k in refs if k in label_images],
        })

    questions.sort(key=lambda q: q["question_no"])
    doc.close()

    with_img = sum(1 for q in questions if q["images"])
    missing = [q["question_no"] for q in questions if q["references"] and not q["images"]]
    print(f"  {exam_code}: {len(questions)} cau | {len(label_images)} anh | {with_img} cau co anh")
    if missing:
        print(f"    ! thieu anh: {missing}", file=sys.stderr)
    return questions


def main():
    print("Trich xuat de thi tu PDF\n")
    all_q = []
    shared: dict = {}
    # Lượt 1: render ảnh của cả 2 đề để gom nhãn dùng chung
    for code, title, path in EXAMS:
        extract_pdf(code, title, path, shared)
    # Lượt 2: parse lại, giờ mọi nhãn đều có ảnh
    print()
    for code, title, path in EXAMS:
        all_q.extend(extract_pdf(code, title, path, shared))

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(all_q, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nTong: {len(all_q)} cau -> {OUT_JSON.relative_to(ROOT)}")


if __name__ == "__main__":
    main()