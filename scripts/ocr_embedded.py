#!/usr/bin/env python3
# ============================================================
#  ocr_embedded.py — Trích ảnh nhúng trong PDF rồi OCR nhãn
#
#  Chạy:  python scripts/ocr_embedded.py
#  Output: scripts/out/embedded-ocr.md
#
#  Mỗi hình trong đề là 1 ảnh nhúng riêng. Script lấy đúng ảnh
#  đó (không lẫn chữ của trang), phóng to 3x rồi OCR để đọc các
#  nhãn ngắn: MD1, MS2, r1, Y2, LRAS, và tên điểm A..F.
#  Chỉ in nhãn NGẮN (<= 14 ký tự) vì đó mới là nhãn trên đồ thị.
# ============================================================

from pathlib import Path

import cv2
import fitz
import numpy as np
from rapidocr_onnxruntime import RapidOCR

ROOT = Path(__file__).resolve().parent.parent
PDFS = {
    "v1": ROOT / "exam_v1_260523_221838.pdf",
    "v2": ROOT / "exam_v2_260523_223455.pdf",
}
OUTDIR = ROOT / "scripts" / "out" / "embedded"
DST = ROOT / "scripts" / "out" / "embedded-ocr.md"

SCALE = 3
MAX_LABEL = 14


def main():
    OUTDIR.mkdir(parents=True, exist_ok=True)
    ocr = RapidOCR()
    md = ["# OCR nhãn trên ảnh nhúng (đã phóng to 3x)", ""]

    for tag, path in PDFS.items():
        doc = fitz.open(path)
        for pno, page in enumerate(doc, start=1):
            for idx, info in enumerate(page.get_images(full=True)):
                xref = info[0]
                try:
                    pix = fitz.Pixmap(doc, xref)
                except Exception:
                    continue
                if pix.width < 120 or pix.height < 60:
                    continue  # bỏ logo / ảnh vụn
                if pix.n > 3:
                    pix = fitz.Pixmap(fitz.csRGB, pix)
                img = np.frombuffer(pix.samples, dtype=np.uint8).reshape(
                    pix.height, pix.width, pix.n
                )
                if pix.n == 1:
                    img = cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
                elif pix.n == 3:
                    img = cv2.cvtColor(img, cv2.COLOR_RGB2BGR)

                big = cv2.resize(
                    img, None, fx=SCALE, fy=SCALE, interpolation=cv2.INTER_CUBIC
                )
                name = f"{tag}-p{pno:02d}-i{idx}.png"
                cv2.imwrite(str(OUTDIR / name), img)

                res, _ = ocr(big)
                labels = []
                if res:
                    for box, txt, score in res:
                        t = txt.strip()
                        if not t or len(t) > MAX_LABEL:
                            continue
                        xs = [p[0] for p in box]
                        ys = [p[1] for p in box]
                        labels.append(
                            (
                                round(sum(ys) / len(ys) / SCALE),
                                round(sum(xs) / len(xs) / SCALE),
                                t,
                            )
                        )
                if not labels:
                    continue
                labels.sort()
                md.append(f"## {name}  ({pix.width}x{pix.height})")
                for cy, cx, t in labels:
                    md.append(f"- y={cy:4d} x={cx:4d}  `{t}`")
                md.append("")
                print(f"{name}: {len(labels)} nhan ngan")

    DST.write_text("\n".join(md), encoding="utf-8")
    print("Da ghi", DST.relative_to(ROOT))


if __name__ == "__main__":
    main()