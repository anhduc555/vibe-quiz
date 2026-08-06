# LỘ TRÌNH NẠP ĐÁP ÁN LÊN WEB — hướng dẫn thực thi cho Gemini

> File này là **bản kế hoạch thi hành**, không phải tài liệu tham khảo chung.
> Đọc hết mục 0 → 3 trước khi chạy bất kỳ lệnh nào ở mục 4.
> Tài liệu tổng quan project: `README.md`.

**Ký hiệu phân vai:**

| Ký hiệu | Nghĩa |
|---|---|
| 🤖 | Gemini tự làm được (đọc/sửa file, chạy lệnh, xem ảnh) |
| 👤 | Bắt buộc người dùng làm (cần đăng nhập Supabase Dashboard / trình duyệt) |
| ✅ | Điểm kiểm tra — phải đạt mới được đi tiếp |

---

## 0. Bối cảnh 30 giây

| Hạng mục | Giá trị |
|---|---|
| Project | **QuizForge** — React 19 + Vite + Supabase (Postgres, Auth, RLS, Realtime) |
| Web đang chạy | <https://anhduc555.github.io/vibe-quiz/> |
| Supabase project ref | `xwslbyyymcexonzoshfh` |
| SQL Editor | <https://supabase.com/dashboard/project/xwslbyyymcexonzoshfh/sql/new> |
| Nội dung | 2 bộ đề × 60 câu = **120 câu**, môn *Principles of Macroeconomics Part I* |
| Chấm điểm | Web so `đáp án người dùng chọn` với cột `questions.answer` trong DB |

**Điểm cốt tử phải hiểu:** đáp án **không nằm trong code frontend**. Web đọc trực tiếp
từ bảng `public.questions` trên Supabase. Vì vậy:

> **"Nạp đáp án lên web" = UPDATE cột `answer` (và `explanation`) trong Supabase.
> KHÔNG cần build lại, KHÔNG cần `npm run deploy:pages`.** Nạp xong, F5 là thấy.

---

## 1. Trạng thái hiện tại (đã kiểm chứng bằng lệnh, không phải phỏng đoán)

| Hạng mục | Trạng thái | Cách đã kiểm chứng |
|---|---|---|
| Kết nối Supabase | ✓ sẵn sàng (3 bảng OK, Auth OK) | `npm run check` |
| Câu hỏi trên DB | **120 / 120 đã có** | REST count → `Content-Range: 0-119/120` |
| Đáp án trên DB | **0 / 120** — `answer` toàn bộ đang `NULL` | REST count `answer=not.is.null` → `*/0` |
| File đáp án trong repo | `sql/answers-exams.sql` — **đủ 120 dòng, hợp lệ** | `python scripts/verify_answers.py` → `TAT CA HOP LE` |
| Ảnh Figure/Table | 73 PNG trong `public/exams/`, đã publish | HTTP 200 khi tải qua GitHub Pages |
| Câu cần đối chiếu hình | **16 câu** gắn cờ `[CẦN ĐỐI CHIẾU HÌNH]` | grep trong `sql/answers-exams.sql` |

**Hệ quả đang thấy trên web:** trang `/exam` bật sẵn tuỳ chọn *"Chỉ lấy câu đã có đáp án"*,
nên hiện tại **2 bộ đề không ra câu nào để thi**. Đây chính là triệu chứng cần chữa.

---

## 2. Mục tiêu & tiêu chí hoàn thành (Definition of Done)

1. `select count(*) from questions where exam_code is not null and answer is not null` → **120**.
2. `explanation` có nội dung cho cả 120 câu (để trang `/results` xem lại có giải thích).
3. Trang `/exam` chọn `exam-v1` hoặc `exam-v2`, giữ tick *"Chỉ lấy câu đã có đáp án"* → **ra đủ 60 câu**.
4. Làm thử 3–5 câu → `/results` chấm điểm đúng và hiện lời giải.
5. Số câu còn cờ `[CẦN ĐỐI CHIẾU HÌNH]` giảm từ **16 → 0** (mỗi câu đã mở hình xác nhận).
6. Không có câu nào bị sửa nội dung đề / phương án / hình — **chỉ `answer` + `explanation` thay đổi**.

---

## 3. Luồng dữ liệu — sửa ở đâu là đúng

```
scripts/build_answers.py        ← ★ NGUỒN SỰ THẬT DUY NHẤT (dict V1, V2)
        │  python scripts/build_answers.py
        ▼
sql/answers-exams.sql           ← file SINH TỰ ĐỘNG, tuyệt đối không sửa tay
        │  dán vào Supabase SQL Editor → Run
        ▼
public.questions (Supabase)     ← answer + explanation
        │  web đọc realtime qua anon key
        ▼
https://anhduc555.github.io/vibe-quiz/   ← /exam chấm điểm được, /results có lời giải
```

Nhánh phụ (chỉ để đọc, không ảnh hưởng web):

```
scripts/build_answer_md.py → scripts/out/dap-an-loi-giai.md   (bản đáp án dễ đọc)
scripts/build_image_sheet.py → scripts/out/image-sheet.html    (xem toàn bộ 73 hình 1 trang)
```

**Quy tắc vàng:** muốn đổi 1 đáp án → sửa `scripts/build_answers.py` → chạy lại script → chạy lại SQL.
Sửa trực tiếp `sql/answers-exams.sql` sẽ bị ghi đè ở lần build sau.

---

## 4. LỘ TRÌNH

### Giai đoạn 1 — Kiểm tra trước khi nạp (~3 phút) 🤖

```bash
npm run check                        # env + 3 bảng + cấu hình Auth
python scripts/verify_answers.py     # 120 dòng, A–D, escape SQL, khớp exams.json
```

✅ **Điều kiện đi tiếp:** `npm run check` in `✓ Supabase đã sẵn sàng.`
và `verify_answers.py` in `KET QUA: TAT CA HOP LE`.

`verify_answers.py` kiểm 5 tầng: đủ 120 dòng (1..60 mỗi đề, không trùng/thiếu) · đáp án chỉ A–D ·
dấu nháy trong SQL cân bằng (chống lỗi cú pháp) · mọi `(exam_code, question_no)` tồn tại trong
`exams.json` · **22 cặp câu trùng nội dung giữa 2 đề phải cùng đáp án**.

> Nếu bước này FAIL thì **dừng** — đừng nạp SQL lỗi vào DB.

---

### Giai đoạn 2 — Nạp 120 đáp án vào Supabase (~5 phút)

Chọn **một** cách. Cách A là mặc định.

#### Cách A — Supabase SQL Editor ⭐ (nhanh nhất, không cần key bí mật) 👤

1. Mở <https://supabase.com/dashboard/project/xwslbyyymcexonzoshfh/sql/new>
2. 🤖 Gemini mở `sql/answers-exams.sql` và đưa **toàn bộ** nội dung cho người dùng copy
3. Dán vào editor → **Run** (`Ctrl+Enter`)
4. Đọc 3 bảng kết quả script tự in ra ở cuối:
   - Bảng 1: mỗi đề `so_cau = 60`, `da_co_dap_an = 60`, `da_co_loi_giai = 60`
   - Bảng 2: phân bố A/B/C/D — không được lệch kiểu "50 câu cùng 1 đáp án"
   - Bảng 3: danh sách câu còn cờ `[CẦN ĐỐI CHIẾU HÌNH]` → dùng cho Giai đoạn 4

File bọc trong `begin; … commit;` nên hoặc vào hết, hoặc không vào gì — không có trạng thái nửa vời.
Chỉ `UPDATE` theo `(exam_code, question_no)`, **chạy lại bao nhiêu lần cũng an toàn**.

#### Cách B — Nhập qua web `/manage` (chỉ dùng để sửa lẻ vài câu) 👤

Đăng nhập tài khoản `admin` → `/manage` → câu nào cột **Đáp án** hiện `?` → **Sửa** → chọn A/B/C/D → **Lưu**.
Nội dung câu hỏi và hình được giữ nguyên. **Không dùng cách này cho 120 câu** (mất hàng giờ, dễ sai).

#### Cách C — Script tự động (tuỳ chọn, khi cần lặp nhiều lần) 🤖

Anon key trong `.env.local` **chỉ đọc được** (RLS chỉ cho `admin` ghi), nên script muốn ghi phải
dùng `service_role` key. Nếu chọn hướng này:

- Tạo `scripts/push-answers.mjs`: đọc `scripts/build_answers.py` hoặc `sql/answers-exams.sql`,
  gọi PATCH `/rest/v1/questions?exam_code=eq.…&question_no=eq.…` theo lô.
- Key **chỉ** truyền qua biến môi trường của phiên shell, ví dụ PowerShell:
  `$env:SUPABASE_SERVICE_KEY = "<key>"` rồi `node scripts/push-answers.mjs`
- ⛔ **TUYỆT ĐỐI KHÔNG** đặt `service_role` / `sb_secret_…` vào `.env.local`, `.env.production`,
  hay bất cứ file được commit — trái quy tắc đã ghi trong `.env.example` và `.env.production`.

---

### Giai đoạn 3 — Xác minh sau khi nạp 🤖 + 👤

**3.1 Kiểm bằng lệnh (không cần mở dashboard)** — chạy trong PowerShell tại thư mục project:

```powershell
$u = "https://xwslbyyymcexonzoshfh.supabase.co/rest/v1/questions"
$k = "sb_publishable_q97XVP7PUviQCQc7jqBMxg_SXNW8oqN"

# Phải ra */120
curl.exe -s -o nul -D - "$u`?select=id&exam_code=not.is.null&answer=not.is.null" `
  -H "apikey: $k" -H "Prefer: count=exact" 2>&1 | findstr /i content-range

# Phải ra */120
curl.exe -s -o nul -D - "$u`?select=id&exam_code=not.is.null&explanation=not.is.null" `
  -H "apikey: $k" -H "Prefer: count=exact" 2>&1 | findstr /i content-range
```

✅ Cả hai lệnh trả `Content-Range: */120`. (Trước khi nạp, lệnh đầu trả `*/0`.)

**3.2 Kiểm bằng SQL (tuỳ chọn, sâu hơn)** — dán vào SQL Editor:

```sql
select exam_code, answer, count(*)
from public.questions
where exam_code is not null
group by exam_code, answer
order by exam_code, answer;
```

**3.3 Kiểm trên web thật** 👤

1. Mở <https://anhduc555.github.io/vibe-quiz/> → **Làm bài**
2. Chọn chip `exam-v1`, **giữ tick** *"Chỉ lấy câu đã có đáp án"*, số câu = 60 → **Bắt đầu**
3. ✅ Ra đủ 60 câu (trước đó: 0 câu)
4. Làm 3 câu tuỳ ý → **Nộp bài** → ✅ `/results` chấm điểm đúng + hiện lời giải dưới mỗi câu
5. Lặp với `exam-v2`

> Không cần `npm run deploy:pages` ở giai đoạn này. Chỉ deploy lại khi sửa **code**, không phải khi sửa **dữ liệu**.

---

### Giai đoạn 4 — Đối chiếu 16 câu bằng hình ★ việc chính của Gemini 🤖

Đề PDF gốc **không kèm answer key**; 120 đáp án là kết quả giải trực tiếp. 16 câu dưới đây phụ thuộc
chi tiết đồ thị mà OCR chưa đọc chắc, nên lời giải đang mang cờ `[CẦN ĐỐI CHIẾU HÌNH]`.
Gemini đọc ảnh trực tiếp → đây là phần Gemini làm tốt hơn pipeline OCR.

**Ảnh xem ở đâu:**
- Local: `public/exams/<exam-code>/<figure>.png`
- Công khai: `https://anhduc555.github.io/vibe-quiz/exams/<exam-code>/<figure>.png` (đã kiểm HTTP 200)
- Xem hàng loạt: mở `scripts/out/image-sheet.html` trong trình duyệt
- Đề + đáp án dạng dễ đọc: `scripts/out/dap-an-loi-giai.md`

| # | Đề | Câu | Đáp án hiện tại | Hình | Cần xác nhận điều gì trên hình |
|---|---|---|---|---|---|
| 1 | v1 | 3 | C | `figure-34-9` | Điểm A nằm **trái** LRAS (→ C, giảm thuế) hay **phải** LRAS (→ B) |
| 2 | v1 | 22 | C | `figure-26-3` | Nhãn các điểm A–F; cân bằng mới phải nằm trên **cả** cung mới và cầu mới |
| 3 | v1 | 23 | B | `figure-32-5` | Vị trí g, h, i, j, k; từ j phải sang điểm **thấp hơn + lệch phải** |
| 4 | v1 | 27 | C | `figure-33-9` | Thứ tự P1/P2/P3 và Y1/Y2 trên trục |
| 5 | v1 | 41 | C | `figure-28-3` | Lượng lao động cân bằng trên trục hoành (đang giả định 5.000) |
| 6 | v1 | 43 | B | `figure-26-4` | Đường **D1 hay D2** cắt đường cung tại lãi suất thực 8% |
| 7 | v1 | 46 | C | `figure-32-3` | 4% có đúng là lãi suất **cân bằng**? Nếu không → đáp án chuyển A |
| 8 | v1 | 51 | C | `figure-33-5` | Điểm B ở phía sản lượng **cao hơn** (→ C) hay **thấp hơn** (→ B) mức tự nhiên |
| 9 | v1 | 55 | A | `figure-26-3` | Nhãn A–F: cặp điểm ứng với lãi suất **tăng** + lượng vốn vay **giảm** |
| 10 | v1 | 58 | B | `figure-34-5` | MD1 nằm **trái** MD2 (→ B) hay **phải** MD2 (→ A) |
| 11 | v2 | 5 | A | `figure-34-3` | Thứ tự 4 mũi tên đánh số của hiệu ứng lãi suất |
| 12 | v2 | 23 | B | `figure-26-4` | D1 hay D2 đi qua giao điểm ở 8% (**phải khớp với v1 Q43**) |
| 13 | v2 | 34 | C | `figure-28-4` | Đọc lượng **cung** và **cầu** lao động tại mức lương $2 → hiệu số |
| 14 | v2 | 38 | C | `figure-26-3` | Nhãn A–F (**phải khớp với v1 Q22**) |
| 15 | v2 | 43 | C | `figure-30-1` | Đoạn dư cung tiền là **AC hay AB** theo nhãn A, B, C |
| 16 | v2 | 50 | C | `figure-33-5` | Điểm B cao/thấp hơn mức tự nhiên (**phải khớp với v1 Q51**) |

**Ràng buộc chéo bắt buộc** (`verify_answers.py` sẽ chặn nếu vi phạm):

| Cặp câu | Cùng hình | Bắt buộc |
|---|---|---|
| v1 Q22 ↔ v2 Q38 | `figure-26-3` | cùng đáp án |
| v1 Q43 ↔ v2 Q23 | `figure-26-4` | cùng đáp án |
| v1 Q51 ↔ v2 Q50 | `figure-33-5` | cùng đáp án |

#### Prompt mẫu để tự làm việc với từng hình

```
Đây là hình <figure> của đề <exam-code>, dùng cho câu <no>.
Đề bài và 4 phương án: <dán từ scripts/out/dap-an-loi-giai.md>
Lời giải hiện tại kết luận đáp án <X>, với điều kiện: <phần sau [CẦN ĐỐI CHIẾU HÌNH]>.

Hãy đọc hình và trả lời ĐÚNG 3 dòng, không thêm gì khác:
1. QUAN SÁT: các nhãn/vị trí đọc được trên hình (trục, đường, điểm, giá trị).
2. KẾT LUẬN: đáp án đúng là <A/B/C/D>.
3. TRẠNG THÁI: KHỚP (giữ nguyên) | LỆCH (đổi từ <X> sang <Y>) | KHÔNG ĐỌC ĐƯỢC (giữ cờ).
```

#### Cách áp dụng kết quả

1. 🤖 Mở `scripts/build_answers.py`, tìm dòng của câu đó trong dict `V1` / `V2`.
2. Sửa theo 1 trong 3 tình huống:
   - **KHỚP** → giữ nguyên đáp án, **xoá** `" " + CHECK + " …"` khỏi lời giải và thay bằng
     câu xác nhận, ví dụ: `Đã đối chiếu hình: điểm A nằm bên trái LRAS.`
   - **LỆCH** → đổi chữ đáp án, viết lại lời giải theo dữ kiện đọc được, xoá `CHECK`.
   - **KHÔNG ĐỌC ĐƯỢC** → giữ nguyên cả đáp án và `CHECK`, ghi rõ đã thử.
3. Sau khi sửa xong **cả nhóm** (đừng sửa 1 câu rồi chạy lại 16 lần):

```bash
python scripts/build_answers.py       # sinh lại sql/answers-exams.sql
python scripts/verify_answers.py      # phải in KET QUA: TAT CA HOP LE
python scripts/build_answer_md.py     # cập nhật scripts/out/dap-an-loi-giai.md
```

4. 👤 Nạp lại: quay lại **Giai đoạn 2 Cách A** (chỉ `UPDATE`, an toàn tuyệt đối khi chạy lại).
5. 🤖 Lặp lại **Giai đoạn 3.1** để chắc DB vẫn 120/120.
6. ✅ Kiểm số câu còn cờ:

```bash
python -c "print(open('sql/answers-exams.sql',encoding='utf-8').read().count('[CẦN ĐỐI CHIẾU HÌNH]'))"
```

Kết quả bao gồm cả 1 lần xuất hiện trong phần chú thích đầu file và 1 lần trong câu truy vấn cuối file
→ **còn 0 câu cần đối chiếu khi số này bằng 2**.

---

### Giai đoạn 5 — Chốt và đồng bộ tài liệu 🤖

1. Cập nhật `README.md`, mục **"⚠️ Đáp án đúng"**: đổi từ *"120 câu được nạp với `answer = NULL`"*
   sang trạng thái thật (đã có đủ đáp án + lời giải, nạp bằng `sql/answers-exams.sql`).
2. Cân nhắc thêm 2 lối tắt vào `package.json` (hiện `build_answers.py` / `verify_answers.py`
   chưa được gắn vào npm script nào):

```json
"answers:build":  "python scripts/build_answers.py && python scripts/verify_answers.py",
"answers:md":     "python scripts/build_answer_md.py"
```

3. Commit + đẩy source:

```bash
git add -A
git commit -m "answers: nap dap an + loi giai cho 120 cau, doi chieu 16 hinh"
npm run push
```

4. **Chỉ** chạy `npm run deploy:pages` nếu giai đoạn 5 có sửa code/README ảnh hưởng bản build.
   Riêng phần dữ liệu đáp án thì **không cần deploy**.

---

## 5. Quy tắc bắt buộc — vi phạm là làm hỏng dữ liệu

| # | Quy tắc |
|---|---|
| 1 | **Không sửa tay `sql/answers-exams.sql`** — file tự sinh, sẽ bị ghi đè. Sửa `scripts/build_answers.py`. |
| 2 | **Không đổi** `question`, `options`, `image_urls`, `exam_code`, `question_no`. Chỉ được đổi `answer` + `explanation`. |
| 3 | `answer` chỉ nhận `A`/`B`/`C`/`D`. `build_answers.py` có `assert` chặn; đừng vô hiệu hoá assert đó. |
| 4 | **Không đặt `service_role` / `sb_secret_…` vào bất kỳ file nào được commit.** Chỉ truyền qua biến môi trường phiên shell. |
| 5 | Không xoá cờ `[CẦN ĐỐI CHIẾU HÌNH]` khi **chưa** thực sự mở hình xác nhận. Cờ là thông tin an toàn, không phải rác. |
| 6 | Không dùng `DELETE` / `INSERT` cho việc này. Chỉ `UPDATE … where exam_code = … and question_no = …`. |
| 7 | Sau mỗi lần sinh lại SQL, **phải** chạy `verify_answers.py` trước khi nạp. |
| 8 | Trong SQL literal, dấu nháy đơn phải nhân đôi (`''`). Script tự escape — đừng tự viết chuỗi SQL bằng tay. |

---

## 6. Bảng lệnh tra nhanh

| Việc | Lệnh |
|---|---|
| Kiểm env + bảng + Auth | `npm run check` |
| Kiểm file đáp án | `python scripts/verify_answers.py` |
| Sinh lại SQL đáp án | `python scripts/build_answers.py` |
| Sinh bản đáp án dễ đọc | `python scripts/build_answer_md.py` |
| Xem toàn bộ hình 1 trang | mở `scripts/out/image-sheet.html` |
| Đếm câu còn cờ đối chiếu | `python -c "print(open('sql/answers-exams.sql',encoding='utf-8').read().count('[CẦN ĐỐI CHIẾU HÌNH]'))"` |
| Chạy web local | `npm run dev` → <http://localhost:5173> |
| Deploy web (khi sửa code) | `npm run deploy:pages` |

---

## 7. Sự cố thường gặp

| Hiện tượng | Nguyên nhân | Cách xử lý |
|---|---|---|
| SQL Editor báo `syntax error at or near` | Dán thiếu phần đầu/cuối file, hoặc lời giải mới có dấu `'` chưa escape | Dán lại **toàn bộ** file; nếu tự sửa lời giải thì phải chạy lại `build_answers.py` (script tự escape) |
| Chạy xong nhưng `da_co_dap_an = 0` | `exam_code` / `question_no` trên DB không khớp (chưa chạy `migration-exams.sql` + `seed-exams.sql`) | Chạy `sql/schema.sql` → `sql/migration-exams.sql` → `sql/seed-exams.sql`, rồi nạp lại đáp án |
| `/exam` vẫn ra 0 câu sau khi nạp | Cache trình duyệt / chưa reload | Hard refresh (`Ctrl+Shift+R`); kiểm lại bằng lệnh ở Giai đoạn 3.1 |
| `/manage` báo *Không có quyền* khi sửa | Tài khoản đang là `student` | `update public.profiles set role='admin' where email='<email>';` rồi tải lại trang |
| `verify_answers.py` báo `nhom LECH dap an` | Hai câu trùng nội dung giữa 2 đề bị đặt đáp án khác nhau | Sửa cho khớp trong `build_answers.py` (xem bảng ràng buộc chéo ở Giai đoạn 4) |
| `verify_answers.py` báo số nháy lẻ | Lời giải viết tay có `'` chưa nhân đôi | Không tự viết SQL; luôn sinh qua `build_answers.py` |

---

## 8. Checklist bàn giao

```
[ ] npm run check                          → ✓ Supabase đã sẵn sàng
[ ] python scripts/verify_answers.py       → KET QUA: TAT CA HOP LE
[ ] Đã Run sql/answers-exams.sql trên SQL Editor (không lỗi)
[ ] REST count answer      = */120
[ ] REST count explanation = */120
[ ] /exam + exam-v1 (giữ tick "chỉ câu có đáp án") → 60 câu
[ ] /exam + exam-v2 (giữ tick)                     → 60 câu
[ ] Nộp thử → /results chấm đúng + có lời giải
[ ] 16 câu [CẦN ĐỐI CHIẾU HÌNH] đã mở hình xác nhận (còn 0 câu treo)
[ ] Đã cập nhật README mục "⚠️ Đáp án đúng"
[ ] git commit + npm run push