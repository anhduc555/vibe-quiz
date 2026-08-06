#!/usr/bin/env python3
# ============================================================
#  build_image_sheet.py
#
#  Gom TOAN BO anh de thi vao MOT file HTML de soat & thay anh nhanh.
#
#  Moi anh goc (nhan Figure/Table) xuat hien DUNG MOT LAN, kem:
#    - danh sach cau hoi dang dung anh do (thay 1 anh = doi nhieu cau)
#    - duong dan file de ghi de (co nut copy)
#    - cac ten alias theo so cau sinh ra tu anh do
#
#  Chay:
#    python scripts/build_image_sheet.py           # link tuong doi (KHUYEN DUNG)
#    python scripts/build_image_sheet.py --embed   # nhung base64, mang di duoc
#
#  Khac biet quan trong:
#    - LINK  : file HTML nhe. Ghi de anh xong chi can F5 la thay anh moi.
#    - EMBED : file ~11MB, anh dong bang. Dung de gui di / luu snapshot;
#              ghi de anh se KHONG cap nhat.
# ============================================================

import argparse
import base64
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXAMS_JSON = ROOT / "scripts" / "out" / "exams.json"
IMG_ROOT = ROOT / "public" / "exams"
PAGES_DIR = ROOT / "scripts" / "out" / "pages"
OUT_HTML = ROOT / "scripts" / "out" / "image-sheet.html"

SUFFIX_LETTERS = "abcdefghijklmnopqrstuvwxyz"


def kind_of(label: str) -> str:
    if label.startswith("figure-"):
        return "diagram"
    if label.startswith("table-"):
        return "table"
    return "image"


def pretty(label: str) -> str:
    parts = label.split("-")
    if len(parts) == 3:
        head = "Figure" if parts[0] == "figure" else "Table"
        return f"{head} {parts[1]}-{parts[2]}"
    return label


def resolve_source(exam_code: str, label: str) -> Path | None:
    own = IMG_ROOT / exam_code / f"{label}.png"
    if own.exists():
        return own
    for alt in sorted(IMG_ROOT.glob(f"*/{label}.png")):
        return alt
    return None


def collect() -> tuple[list[dict], list[dict]]:
    """Gom theo FILE ANH GOC (khong theo cau) de moi anh chi hien 1 lan."""
    data = json.loads(EXAMS_JSON.read_text(encoding="utf-8"))
    groups: dict[Path, dict] = {}

    for q in sorted(data, key=lambda x: (x["exam_code"], x["question_no"])):
        code = q["exam_code"]
        qno = int(q["question_no"])
        refs = list(q.get("references") or [])
        multi = len(refs) > 1
        for idx, label in enumerate(refs):
            src = resolve_source(code, label)
            if src is None:
                continue
            g = groups.setdefault(src, {
                "path": src,
                "label": label,
                "kind": kind_of(label),
                "exam_codes": set(),
                "uses": [],
            })
            g["exam_codes"].add(code)
            suffix = f"_{SUFFIX_LETTERS[idx]}" if multi else ""
            g["uses"].append({
                "exam_code": code,
                "qno": qno,
                "alias": f"{code}-q{qno:02d}-{kind_of(label)}{suffix}{src.suffix}",
                "stem": (q.get("question") or "").strip(),
            })

    items = sorted(
        groups.values(),
        key=lambda g: (min(u["exam_code"] for u in g["uses"]), g["kind"], g["label"]),
    )

    pages = []
    if PAGES_DIR.is_dir():
        for p in sorted(PAGES_DIR.glob("*-page_*.png")):
            code, num = p.stem.split("-page_")
            pages.append({"path": p, "exam_code": code, "num": int(num)})
    return items, pages


def src_attr(path: Path, embed: bool) -> str:
    if embed:
        b64 = base64.b64encode(path.read_bytes()).decode("ascii")
        return f"data:image/png;base64,{b64}"
    return (Path("../..") / path.relative_to(ROOT)).as_posix()


CSS = """
*{box-sizing:border-box}
body{margin:0;font:14px/1.5 system-ui,Segoe UI,Roboto,sans-serif;background:#0f1115;color:#e6e8ee}
header{position:sticky;top:0;z-index:9;background:#161923;border-bottom:1px solid #262b38;padding:14px 20px}
h1{margin:0 0 4px;font-size:17px}
.sub{color:#98a0b3;font-size:12px}
.bar{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:center}
input[type=search],select{background:#0f1115;color:#e6e8ee;border:1px solid #2d3444;border-radius:6px;padding:7px 10px;font-size:13px}
input[type=search]{min-width:250px}
.chip{background:#1d2230;border:1px solid #2d3444;border-radius:999px;padding:5px 11px;font-size:12px;color:#b9c0d0}
.chip b{color:#e6e8ee}
main{padding:18px 20px;display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:16px}
.card{background:#161923;border:1px solid #262b38;border-radius:10px;overflow:hidden;display:flex;flex-direction:column}
.card.shared{border-color:#8a6d1f}
.thumb{background:#fff;display:flex;align-items:center;justify-content:center;min-height:120px;cursor:zoom-in}
.thumb img{max-width:100%;display:block}
.meta{padding:11px 13px;display:flex;flex-direction:column;gap:8px}
.row1{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.tag{font:11px ui-monospace,Consolas,monospace;padding:2px 7px;border-radius:4px;background:#22283a;color:#9fb4ff}
.tag.table{color:#7fd1a8}
.tag.page{color:#ffb37f}
.warn{font-size:11px;color:#e0b341;background:#2a2312;border:1px solid #4a3d13;border-radius:5px;padding:5px 8px}
.qs{display:flex;gap:5px;flex-wrap:wrap}
.q{font:11px ui-monospace,Consolas,monospace;background:#1d2230;border:1px solid #2d3444;border-radius:4px;padding:2px 6px;color:#cdd4e2}
.path{display:flex;gap:6px;align-items:center}
.path code{flex:1;font:11px ui-monospace,Consolas,monospace;color:#8f98ab;word-break:break-all}
button{background:#242b3d;color:#cdd4e2;border:1px solid #313a4f;border-radius:5px;padding:4px 9px;font-size:11px;cursor:pointer}
button:hover{background:#2d3548}
details{font-size:12px;color:#98a0b3}
summary{cursor:pointer;color:#8f98ab}
details ul{margin:6px 0 0;padding-left:18px}
details li{margin:3px 0}
#lb{position:fixed;inset:0;background:#000d;display:none;align-items:center;justify-content:center;z-index:50;padding:24px}
#lb.on{display:flex}
#lb img{max-width:100%;max-height:100%;background:#fff}
.hidden{display:none!important}
h2.sec{grid-column:1/-1;margin:14px 0 0;font-size:14px;color:#98a0b3;border-top:1px solid #262b38;padding-top:14px}
"""

JS = """
const q=document.getElementById('q'),f=document.getElementById('f');
function apply(){
  const t=q.value.trim().toLowerCase(),m=f.value;
  document.querySelectorAll('.card').forEach(c=>{
    const okT=!t||c.dataset.search.includes(t);
    const okM=m==='all'||(m==='shared'&&c.dataset.shared==='1')||c.dataset.exam===m||c.dataset.kind===m;
    c.classList.toggle('hidden',!(okT&&okM));
  });
  document.getElementById('shown').textContent=document.querySelectorAll('.card:not(.hidden)').length;
}
q.addEventListener('input',apply);
f.addEventListener('change',apply);
const lb=document.getElementById('lb'),lbi=lb.querySelector('img');
document.querySelectorAll('.thumb').forEach(t=>t.onclick=()=>{
  lbi.src=t.querySelector('img').src;lb.classList.add('on');
});
lb.onclick=()=>lb.classList.remove('on');
document.addEventListener('keydown',e=>{if(e.key==='Escape')lb.classList.remove('on')});
document.querySelectorAll('.cp').forEach(b=>b.onclick=()=>{
  navigator.clipboard.writeText(b.dataset.p).then(()=>{
    const o=b.textContent;b.textContent='da copy';setTimeout(()=>b.textContent=o,900);
  });
});
apply();
"""


def build(embed: bool) -> tuple[int, int]:
    items, pages = collect()
    total_uses = sum(len(g["uses"]) for g in items)
    shared = sum(1 for g in items if len(g["uses"]) > 1)
    mode = ("NHUNG (base64) - anh dong bang trong file"
            if embed else "LIEN KET - ghi de anh roi F5 la thay ngay")

    out = [
        "<!doctype html><html lang='vi'><head><meta charset='utf-8'>",
        "<meta name='viewport' content='width=device-width,initial-scale=1'>",
        "<title>Bang anh de thi</title><style>", CSS, "</style></head><body>",
        "<header><h1>Bang tong hop anh de thi</h1>",
        f"<div class='sub'>Che do: <b>{mode}</b></div><div class='bar'>",
        "<input type='search' id='q' placeholder='Tim: nhan, so cau, noi dung...'>",
        "<select id='f'><option value='all'>Tat ca</option>",
        "<option value='shared'>Chi anh dung chung (can than)</option>",
        "<option value='exam-v1'>exam-v1</option><option value='exam-v2'>exam-v2</option>",
        "<option value='diagram'>diagram</option><option value='table'>table</option>",
        "<option value='page'>anh trang</option></select>",
        f"<span class='chip'>Anh goc <b>{len(items)}</b></span>",
        f"<span class='chip'>Luot dung <b>{total_uses}</b></span>",
        f"<span class='chip'>Dung chung <b>{shared}</b></span>",
        f"<span class='chip'>Anh trang <b>{len(pages)}</b></span>",
        "<span class='chip'>Dang hien <b id='shown'>-</b></span>",
        "</div></header><main>",
        "<h2 class='sec'>Anh gan vao cau hoi &mdash; moi file xuat hien mot lan</h2>",
    ]

    for g in items:
        p: Path = g["path"]
        rel = p.relative_to(ROOT).as_posix()
        uses = sorted(g["uses"], key=lambda u: (u["exam_code"], u["qno"]))
        multi = len(uses) > 1
        exam0 = sorted(g["exam_codes"])[0]
        search = " ".join([
            g["label"], pretty(g["label"]), rel,
            *[f"q{u['qno']} q{u['qno']:02d} {u['exam_code']}" for u in uses],
            *[u["stem"][:120] for u in uses],
        ]).lower()

        out.append(
            f"<div class='card{' shared' if multi else ''}' data-exam='{html.escape(exam0)}' "
            f"data-kind='{g['kind']}' data-shared='{'1' if multi else '0'}' "
            f"data-search=\"{html.escape(search, quote=True)}\">"
        )
        out.append(
            f"<div class='thumb'><img loading='lazy' src='{src_attr(p, embed)}' "
            f"alt='{html.escape(pretty(g['label']))}'></div><div class='meta'>"
        )
        out.append(
            f"<div class='row1'><span class='tag {g['kind']}'>{html.escape(pretty(g['label']))}</span>"
            f"<span class='tag'>{g['kind']}</span><span class='tag'>{html.escape(exam0)}</span></div>"
        )
        if multi:
            qlist = ", ".join(f"cau {u['qno']}" for u in uses)
            out.append(
                f"<div class='warn'>Dung boi {len(uses)} cau ({html.escape(qlist)}). "
                "Thay file nay se doi anh cua TAT CA cac cau tren.</div>"
            )
        out.append("<div class='qs'>" + "".join(
            f"<span class='q'>{html.escape(u['exam_code'])} &middot; q{u['qno']:02d}</span>"
            for u in uses
        ) + "</div>")
        out.append(
            f"<div class='path'><code>{html.escape(rel)}</code>"
            f"<button class='cp' data-p=\"{html.escape(rel, quote=True)}\">copy</button></div>"
        )
        out.append(
            f"<details><summary>Ten alias theo so cau ({len(uses)})</summary><ul>"
            + "".join(f"<li><code>{html.escape(u['alias'])}</code></li>" for u in uses)
            + "</ul></details>"
        )
        out.append(
            "<details><summary>Noi dung cau hoi</summary><ul>"
            + "".join(f"<li><b>q{u['qno']:02d}</b> &mdash; {html.escape(u['stem'][:190])}</li>"
                      for u in uses)
            + "</ul></details></div></div>"
        )

    if pages:
        out.append("<h2 class='sec'>Anh toan trang</h2>")
        for pg in pages:
            p = pg["path"]
            rel = p.relative_to(ROOT).as_posix()
            search = f"{rel} page trang {pg['num']} {pg['exam_code']}".lower()
            out.append(
                f"<div class='card' data-exam='{html.escape(pg['exam_code'])}' data-kind='page' "
                f"data-shared='0' data-search=\"{html.escape(search, quote=True)}\">"
                f"<div class='thumb'><img loading='lazy' src='{src_attr(p, embed)}' "
                f"alt='trang {pg['num']}'></div><div class='meta'><div class='row1'>"
                f"<span class='tag page'>Trang {pg['num']:02d}</span>"
                f"<span class='tag'>{html.escape(pg['exam_code'])}</span></div>"
                f"<div class='path'><code>{html.escape(rel)}</code>"
                f"<button class='cp' data-p=\"{html.escape(rel, quote=True)}\">copy</button>"
                "</div></div></div>"
            )

    out += ["</main><div id='lb'><img alt=''></div><script>", JS, "</script></body></html>"]

    OUT_HTML.parent.mkdir(parents=True, exist_ok=True)
    OUT_HTML.write_text("".join(out), encoding="utf-8")
    return len(items), len(pages)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--embed", action="store_true",
                    help="nhung anh base64 -> 1 file mang di duoc, anh dong bang")
    args = ap.parse_args()

    n_img, n_pages = build(args.embed)
    print(f"Anh goc (moi file 1 lan): {n_img}")
    print(f"Anh toan trang          : {n_pages}")
    print(f"Che do                  : {'EMBED (base64)' if args.embed else 'LINK (tuong doi)'}")
    print(f"Xuat                    : {OUT_HTML.relative_to(ROOT).as_posix()}"
          f"  ({OUT_HTML.stat().st_size / 1048576:.2f} MB)")
    if not args.embed:
        print("\nGhi de file anh trong public/exams/... roi F5 la thay ngay.")
        print("Sau khi thay anh, dong bo lai alias theo so cau:")
        print("  python scripts/plan_image_rename.py --apply copy")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())