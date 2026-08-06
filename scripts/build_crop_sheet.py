#!/usr/bin/env python3
# ============================================================
#  build_crop_sheet.py  —  Bang kiem tra 98 anh de bai bang mat
#
#  Sinh scripts/out/crop-sheet.html: moi dong la 1 cau, ben canh
#  anh vua cat la anh Figure/Table CU (dung chung nhieu cau) de
#  doi chieu. Mo bang trinh duyet, keo mot luot la thay ngay cau
#  nao cat sai.
#
#  Chay: python scripts/build_crop_sheet.py
# ============================================================

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CROPS = ROOT / "scripts" / "out" / "crops.json"
DST = ROOT / "scripts" / "out" / "crop-sheet.html"

CSS = """
:root { color-scheme: light dark; }
* { box-sizing: border-box; }
body { margin: 0; padding: 24px; font: 14px/1.5 system-ui, sans-serif; }
h1 { font-size: 20px; margin: 0 0 4px; }
p.sub { margin: 0 0 20px; opacity: .7; }
.filters { position: sticky; top: 0; padding: 10px 0; margin-bottom: 12px;
           background: Canvas; border-bottom: 1px solid color-mix(in srgb, CanvasText 15%, transparent); }
button { font: inherit; padding: 5px 12px; margin-right: 6px; cursor: pointer;
         border: 1px solid color-mix(in srgb, CanvasText 25%, transparent);
         border-radius: 999px; background: transparent; color: inherit; }
button.on { background: color-mix(in srgb, CanvasText 12%, transparent); font-weight: 600; }
.row { display: grid; grid-template-columns: 90px 1fr 300px; gap: 18px;
       padding: 18px 0; border-bottom: 1px solid color-mix(in srgb, CanvasText 12%, transparent); }
.meta { font: 12px/1.6 ui-monospace, monospace; }
.meta b { font-size: 15px; display: block; margin-bottom: 4px; }
.tag { display: inline-block; padding: 1px 7px; border-radius: 999px; font-size: 11px;
       background: color-mix(in srgb, CanvasText 12%, transparent); margin-top: 4px; }
.new img, .old img { max-width: 100%; border: 1px solid color-mix(in srgb, CanvasText 20%, transparent);
                     border-radius: 6px; background: #fff; }
.cap { font: 11px ui-monospace, monospace; opacity: .6; margin-bottom: 4px; }
.old { opacity: .85; }
"""

JS = """
const btns = document.querySelectorAll('[data-f]');
btns.forEach(b => b.onclick = () => {
  btns.forEach(x => x.classList.toggle('on', x === b));
  const f = b.dataset.f;
  document.querySelectorAll('.row').forEach(r => {
    r.style.display = (f === 'all' || r.dataset[f] === '1') ? '' : 'none';
  });
});
"""


def main() -> None:
    rows = json.loads(CROPS.read_text(encoding="utf-8"))

    html = [
        "<!doctype html><meta charset='utf-8'>",
        "<title>Kiem tra anh de bai</title>",
        f"<style>{CSS}</style>",
        "<h1>Anh de bai theo tung cau</h1>",
        f"<p class='sub'>{len(rows)} anh &middot; cot giua = anh MOI vua cat "
        "(hinh/bang + cau dan, khong co dap an) &middot; cot phai = anh Figure/Table cu</p>",
        "<div class='filters'>",
        "<button data-f='all' class='on'>Tat ca</button>",
        "<button data-f='multi'>Cau bi vat cot (noi manh)</button>",
        "<button data-f='figure'>Co hinh ve</button>",
        "<button data-f='table'>Bang so lieu</button>",
        "</div>",
    ]

    for r in rows:
        code = r["exam_code"]
        old = f"/exams/{code}/{r['references'][0]}.png" if r["references"] else ""
        html += [
            f"<div class='row' data-multi='{1 if r['parts'] > 1 else 0}'"
            f" data-figure='{1 if r['has_figure'] else 0}'"
            f" data-table='{0 if r['has_figure'] else 1}'>",
            "<div class='meta'>",
            f"<b>{code.replace('exam-', 'De ')}<br>Cau {r['question_no']}</b>",
            f"{r['size']}<br>manh: {r['parts']}",
            f"<span class='tag'>{'hinh ve' if r['has_figure'] else 'bang'}</span>",
            "</div>",
            f"<div class='new'><div class='cap'>MOI: {r['image']}</div>"
            f"<img src='..{r['image']}' loading='lazy'></div>",
            f"<div class='old'><div class='cap'>CU: {old}</div>"
            + (f"<img src='..{old}' loading='lazy'>" if old else "") + "</div>",
            "</div>",
        ]

    html.append(f"<script>{JS}</script>")
    DST.write_text("\n".join(html), encoding="utf-8")
    print(f"Da sinh {DST.relative_to(ROOT).as_posix()}  ({len(rows)} dong)")
    print("Mo file nay bang trinh duyet de soat anh.")


if __name__ == "__main__":
    main()