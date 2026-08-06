#!/usr/bin/env python3
# ============================================================
#  check_md.py — Kiểm tra file Markdown đáp án
#
#  Chạy:  python scripts/check_md.py
#
#  Xác nhận: file đúng UTF-8, tiếng Việt đọc được, mỗi câu có
#  đúng 1 phương án được đánh dấu ✅, và tổng số câu là 120.
# ============================================================

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MD = ROOT / "scripts" / "out" / "dap-an-loi-giai.md"


def main():
    raw = MD.read_bytes()
    text = raw.decode("utf-8")  # sẽ raise nếu không phải UTF-8 hợp lệ
    print(f"UTF-8 hop le: OK ({len(raw)} bytes, {len(text)} ky tu)")

    blocks = re.split(r"^### ", text, flags=re.M)[1:]
    print(f"So khoi cau hoi: {len(blocks)}")

    bad = []
    for b in blocks:
        head = b.split("\n", 1)[0]
        m = re.search(r"\*\*Đáp án: ([A-D])\*\*", head)
        if not m:
            bad.append(("khong doc duoc dap an", head[:40]))
            continue
        ans = m.group(1)
        ticks = re.findall(r"^- ([A-D])\..*✅\s*$", b, flags=re.M)
        if len(ticks) != 1:
            bad.append((f"co {len(ticks)} dau tick", head[:40]))
        elif ticks[0] != ans:
            bad.append((f"tick {ticks[0]} != dap an {ans}", head[:40]))

    print(f"Khoi co van de: {len(bad)}")
    for why, head in bad[:10]:
        print("  ", why, "|", head)

    # Đếm ghi chú cần đối chiếu hình
    n_check = text.count("[CẦN ĐỐI CHIẾU HÌNH]")
    print(f"Ghi chu can doi chieu hinh: {n_check}")

    # Mẫu tiếng Việt để mắt người xác nhận không bị mojibake
    print("\nMau tieng Viet (dong dau):")
    print("  ", text.split("\n")[0])

    ok = len(blocks) == 120 and not bad
    print("\nKET QUA:", "HOP LE" if ok else "CO LOI")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())