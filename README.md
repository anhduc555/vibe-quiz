# QuizForge

Nền tảng luyện thi trắc nghiệm full-stack: **React 19 + Vite + Supabase (Postgres, Auth, Realtime)**.

Admin quản lý ngân hàng câu hỏi (CRUD), học viên làm bài có bấm giờ, được chấm điểm tự động,
xem lại đáp án chi tiết và theo dõi tiến độ học tập qua biểu đồ phân tích.

---

## Tính năng

| Nhóm | Chi tiết |
|---|---|
| **Ngân hàng câu hỏi** | CRUD đầy đủ, tìm kiếm & lọc phía server (môn / độ khó / nội dung), cập nhật realtime qua Supabase channel |
| **Làm bài** | Chọn môn, độ khó, số câu, giới hạn thời gian; trộn câu hỏi; palette điều hướng; đánh dấu câu; tự động nộp khi hết giờ |
| **Phím tắt** | `A`–`D` hoặc `1`–`4` chọn đáp án · `←` `→` chuyển câu · `F` đánh dấu · `Ctrl`+`Enter` nộp bài |
| **Kết quả** | Vòng tròn điểm có animation, xếp hạng A–F, thống kê đúng/sai/bỏ trống, phân tích theo độ khó & chương, xem lại từng câu kèm giải thích |
| **Tra đáp án** | Trang `/review`: bảng đáp án nhanh, lời giải chi tiết từng câu kèm hình, tìm theo nội dung hoặc số câu, chế độ tự kiểm tra (ẩn/hiện đáp án) |
| **Lịch sử & phân tích** | Điểm trung bình, điểm cao nhất, độ chính xác, tổng thời gian, biểu đồ diễn biến 10 lần gần nhất, hiệu suất theo môn |
| **Phân quyền** | Supabase Auth (email + password), role `admin` / `student`, bảo vệ route bằng `ProtectedRoute`, Row Level Security ở tầng database |

---

## Cấu trúc project

```
exam_v1_*.pdf             # Đề gốc 1 (60 câu)
exam_v2_*.pdf             # Đề gốc 2 (60 câu)
scripts/
  check-supabase.mjs      # `npm run check` — kiểm tra env, bảng, cấu hình Auth
  extract_exams.py        # PDF → 120 câu + ảnh Figure/Table
  inspect_exams.py        # Kiểm tra chất lượng dữ liệu trích xuất
  build_seed_sql.py       # JSON → sql/seed-exams.sql
  clean_raw.py            # Làm sạch ligature fi/fl trong text trích từ PDF
  ocr_embedded.py         # OCR nhãn trục/đường trên đồ thị (MD1, LRAS, P, Y…)
  ocr_points.py           # OCR tên điểm trên đồ thị
  build_answers.py        # NGUỒN đáp án + lời giải → sql/answers-exams.sql
  verify_answers.py       # Kiểm tra 120 câu: đủ, cú pháp, câu trùng cùng đáp án
  build_answer_md.py      # Xuất bản Markdown đáp án để đọc/in
  push-answers.mjs        # `npm run answers` — nạp đáp án lên Supabase
sql/
  schema.sql              # Setup: tables, RLS, grants, triggers, realtime, seed
  migration-exams.sql     # Thêm exam_code, question_no, image_urls, refs
  seed-exams.sql          # 120 câu từ 2 bộ đề (tự sinh)
  answers-exams.sql       # Đáp án + lời giải cho 120 câu (tự sinh)
  verify.sql              # Kiểm tra setup (10 mục PASS / FAIL / WARN)
public/exams/             # Ảnh Figure/Table đã render từ PDF
src/
  App.jsx                 # Routing + providers
  main.jsx
  index.css               # Design system (tokens, glass, buttons, forms, animations)
  context/
    AuthContext.jsx       # AuthProvider: session + profile (role), signIn/signUp/signOut
    auth-context.js       # Context object của Auth
    toast-context.js      # Context object + icon của Toast
  hooks/
    useAuth.js            # Truy cập AuthContext
    useToast.js           # Truy cập ToastContext
    useQuestions.js       # CRUD + realtime + server-side filter + stats
    useExamSessions.js    # Lưu/đọc phiên thi + analytics
  lib/
    supabaseClient.js     # Client + validate URL/key (isSupabaseConfigured)
    constants.js          # Hằng số + helper thuần (format, shuffle, grade…)
    errors.js             # Diễn giải lỗi Supabase thành hướng dẫn khắc phục
  components/
    Navbar.jsx            # Điều hướng + menu người dùng
    ProtectedRoute.jsx    # Chặn route theo đăng nhập / quyền admin
    ErrorPanel.jsx        # Panel lỗi + hướng dẫn sửa (config / query)
    QuestionImages.jsx    # Ảnh Figure/Table + lightbox phóng to
    Modal.jsx             # Dialog + ConfirmModal
    Toast.jsx             # ToastProvider (thông báo toàn cục)
    QuestionForm.jsx      # Form tạo / sửa câu hỏi
    ScoreRing.jsx         # Vòng tròn điểm SVG
  pages/
    DashboardPage.jsx     # Trang chủ: hero, thống kê, môn học, tính năng
    LoginPage.jsx         # Đăng nhập / đăng ký
    ExamPage.jsx          # Cấu hình đề + làm bài
    ReviewPage.jsx        # Tra đáp án & lời giải (không cần làm bài)
    ResultsPage.jsx       # Kết quả + xem lại đáp án
    HistoryPage.jsx       # Lịch sử + phân tích
    ManagePage.jsx        # Admin CRUD panel
vercel.json               # SPA rewrites + cache headers
.github/workflows/
  deploy.yml              # CI: tự build & publish GitHub Pages khi push
.env.example              # Mẫu biến môi trường (dev)
.env.production           # Env dùng khi build deploy (anon key — commit có chủ đích)
```

---

## Cài đặt

### 1. Cài dependencies

```bash
npm install
```

### 2. Cấu hình `.env.local`

Tạo file `.env.local` ở gốc project (có thể copy từ `.env.example`):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

Lấy giá trị tại **Supabase Dashboard → Project Settings → API Keys**:
`Project URL` → `VITE_SUPABASE_URL`, key `anon public` / `publishable` → `VITE_SUPABASE_ANON_KEY`.
Dùng nút **Copy** để tránh copy thiếu ký tự.

> `.env.local` đã được `.gitignore` bỏ qua. Sau khi sửa file này phải **restart dev server**.

### 3. Kiểm tra kết nối

```bash
npm run check
```

Lệnh này đọc `.env.local`, gọi thẳng Supabase và in ra chính xác việc còn phải làm
(sai key / thiếu bảng / cấu hình Auth). Chạy lại sau mỗi lần sửa.

### 4. Chạy dev server

```bash
npm run dev
```

Mở <http://localhost:5173>. Nếu env sai/thiếu, trang chủ cũng hiện panel lỗi kèm hướng dẫn cụ thể.

---

## Setup Supabase (bắt buộc, làm 1 lần)

### Bước 1 — Chạy schema

**Dashboard → SQL Editor → New query** → dán toàn bộ `sql/schema.sql` → **Run**.

Script tạo/bổ sung:

| Thành phần | Nội dung |
|---|---|
| **Bảng** | `questions`, `profiles`, `exam_sessions` |
| **Cột thiếu** | Tự `ALTER TABLE ADD COLUMN IF NOT EXISTS` nếu `questions` đã tồn tại từ trước; tự chuyển `options` sang `jsonb` |
| **Constraints** | `answer ∈ (A,B,C,D)`, `difficulty ∈ (easy,medium,hard)`, FK `created_by → auth.users` |
| **Index** | `subject`, `difficulty`, `created_at`, `(user_id, created_at)` |
| **RLS** | Câu hỏi: ai cũng đọc, chỉ `admin` ghi. Phiên thi: mỗi user chỉ thấy của mình |
| **Grants** | `anon` đọc `questions`; `authenticated` ghi theo RLS |
| **Trigger** | `updated_at` tự cập nhật; tự tạo `profiles` khi có user mới (**user đăng ký đầu tiên = admin**) |
| **Backfill** | Tạo profile cho user đã tồn tại trước đó; nếu chưa có admin thì nâng user cũ nhất lên admin |
| **Realtime** | Thêm `questions` vào publication `supabase_realtime` |
| **Seed** | 7 câu hỏi mẫu — chỉ chạy khi bảng còn trống |

Script **idempotent**: chạy lại bao nhiêu lần cũng an toàn, không mất dữ liệu.

### Bước 2 — Cấu hình Authentication

**Dashboard → Authentication → Sign In / Providers → Email**:

| Cấu hình | Giá trị nên dùng |
|---|---|
| **Enable Email provider** | ✅ Bật |
| **Confirm email** | ❌ **Tắt** khi dev để đăng ký xong vào được ngay. Bật lại khi lên production |
| Minimum password length | `6` (app cũng validate 6) |

**Authentication → URL Configuration**:

| Field | Dev | Production |
|---|---|---|
| Site URL | `http://localhost:5173` | `https://your-domain.vercel.app` |
| Redirect URLs | `http://localhost:5173/**` | `https://your-domain.vercel.app/**` |

### Bước 3 — Bật Realtime (nếu chưa)

`schema.sql` đã tự thêm, nhưng có thể kiểm tra tại
**Database → Publications → `supabase_realtime`** → đảm bảo bảng `questions` được tick.
Không có Realtime app vẫn chạy bình thường, chỉ không tự refresh khi admin sửa dữ liệu.

### Bước 4 — Kiểm tra setup

Từ terminal:

```bash
npm run check
```

Kết quả mong đợi:

```
1. Biến môi trường (.env.local)
  ✓ URL: https://<ref>.supabase.co
  ✓ Key: sb_publishable_…
2. Bảng dữ liệu
  ✓ questions: OK
  ✓ profiles: OK
  ✓ exam_sessions: OK
3. Authentication
  ✓ Email provider: đã bật
  ✓ Cho phép đăng ký tài khoản mới
  ✓ Không bắt xác nhận email
Tổng kết
  ✓ Supabase đã sẵn sàng.
```

Kiểm tra sâu hơn ở phía database: **SQL Editor → New query** → dán `sql/verify.sql` → **Run**.
Script trả về 10 dòng, mỗi dòng có cột `status`:

- `PASS` — đạt
- `FAIL` — chạy lại `schema.sql`
- `WARN` — không nghiêm trọng (ví dụ chưa có câu hỏi / chưa có admin)

### Bước 5 — Tạo tài khoản admin

Vào `/login` → tab **Sign Up** → đăng ký. **Tài khoản đầu tiên tự động là `admin`.**

Nâng quyền thủ công khi cần:

```sql
update public.profiles set role = 'admin' where email = 'you@example.com';
```

---

## Import 2 bộ đề từ PDF (120 câu + hình)

Hai file `exam_v1_*.pdf` và `exam_v2_*.pdf` (mỗi đề 60 câu, môn *Principles of
Macroeconomics Part I*) đã được trích xuất sẵn. Kết quả có trong repo:

| Thành phần | Vị trí | Ghi chú |
|---|---|---|
| Câu hỏi + đáp án lựa chọn | `scripts/out/exams.json` | 120 câu, mỗi câu đủ 4 phương án A–D |
| Ảnh Figure / Table | `public/exams/exam-v1/`, `public/exams/exam-v2/` | 73 ảnh PNG render ở 3× từ PDF |
| SQL import | `sql/seed-exams.sql` | 120 câu, `ON CONFLICT` nên chạy lại an toàn |

**Cách nạp vào Supabase** — SQL Editor, chạy theo thứ tự:

1. `sql/schema.sql`
2. `sql/migration-exams.sql` — thêm `exam_code`, `exam_title`, `question_no`, `image_urls`, `refs`; cho `answer` nhận NULL
3. `sql/seed-exams.sql` — nạp 120 câu

Sau đó `npm run dev` → `/exam` sẽ có 2 chip chọn bộ đề, làm nguyên đề giữ đúng thứ tự câu 1→60,
kèm hình đồ thị/bảng số liệu (bấm vào ảnh để phóng to).

### Đáp án & lời giải cho cả 120 câu

**File PDF gốc không kèm answer key.** Đáp án trong repo là kết quả **giải trực tiếp**
từ đề bài, số liệu bảng và nhãn đọc được trên hình — không phải chép từ nguồn chính thức.

| Thành phần | Vị trí |
|---|---|
| SQL nạp đáp án + lời giải | `sql/answers-exams.sql` |
| Bản Markdown để đọc/in | `scripts/out/dap-an-loi-giai.md` |
| Nguồn dữ liệu (sửa ở đây) | `scripts/build_answers.py` |

**Nạp lên Supabase** — chọn 1 trong 2 cách:

```bash
# Cách 1 — tự động (cần SUPABASE_SERVICE_ROLE_KEY hoặc ADMIN_EMAIL/PASSWORD
#           trong .env.local, xem ghi chú trong .env.example)
npm run answers

# Cách 2 — thủ công: mở Supabase → SQL Editor → dán sql/answers-exams.sql → Run
```

Xong rồi, mở **`/review`** (menu **Đáp án**) để tra cứu mà không cần làm bài: chọn bộ đề,
bảng đáp án nhanh 60 câu, tìm theo nội dung hoặc số câu, và có chế độ *tự kiểm tra*
(tắt “Hiện sẵn đáp án” để tự nghĩ trước khi mở). Khi làm bài ở `/exam`, trang kết quả
hiển thị lời giải ngay dưới mỗi câu.

**16 câu có ghi chú `[CẦN ĐỐI CHIẾU HÌNH]`** trong phần lời giải: đáp án phụ thuộc chi
tiết đồ thị mà OCR không đọc chắc được (thường là tên điểm 1 ký tự như A, B, Z, g–k nằm
rời giữa hình). Mỗi ghi chú nêu rõ điều kiện lật ngược đáp án, ví dụ *“nếu điểm A nằm bên
PHẢI LRAS thì đáp án đúng là B”* — chỉ cần liếc hình vài giây là chốt được. Lọc nhanh các
câu này bằng checkbox **“Chỉ câu cần đối chiếu hình”** ở `/review`.

**Kiểm chứng đã làm:** 22 câu xuất hiện ở cả hai đề (trùng nguyên văn đề bài lẫn 4 phương
án). Hai đề được giải độc lập rồi đối chiếu — cả 22 cặp ra cùng đáp án. Phân bố A=29,
B=35, C=36, D=20.

**Sửa đáp án:** đổi dict `V1`/`V2` trong `scripts/build_answers.py` rồi chạy
`npm run exams:answers` (tự sinh lại SQL + kiểm tra), sau đó `npm run answers`.
Đừng sửa tay `sql/answers-exams.sql` vì file này được sinh tự động.

Ở trang `/exam` có tuỳ chọn **“Chỉ lấy câu đã có đáp án”** (bật mặc định) để chỉ thi
những câu chấm điểm được; tắt đi nếu chỉ muốn đọc đề.

### Chạy lại quá trình trích xuất

```bash
npm run exams:build     # extract PDF → JSON + ảnh, rồi sinh seed-exams.sql
npm run exams:inspect   # kiểm tra: số câu, số ảnh, lỗi font, câu dẫn lạ
```

Yêu cầu Python + `pymupdf` (`pip install pymupdf`). Script tự phục hồi các ligature
`fi`/`fl` bị mất và khoảng trắng bị dính do font trong PDF gốc; bảng số liệu được
giữ nguyên định dạng bằng cách render thành ảnh thay vì lấy text.

---

## Sử dụng

1. Đăng nhập bằng tài khoản admin → menu **Quản lý** xuất hiện → thêm/sửa/xoá câu hỏi.
2. Vào **Làm bài** → chọn môn, độ khó, số câu, thời gian → bắt đầu.
3. Nộp bài → tự động chuyển sang trang kết quả, kèm review từng câu.
4. Vào **Lịch sử** để xem biểu đồ tiến độ.

> Chưa đăng nhập vẫn làm bài được, nhưng kết quả **không được lưu** vào lịch sử.

---

## Scripts

| Command | Mô tả |
|---|---|
| `npm run dev` | Dev server (HMR) |
| `npm run build` | Build production vào `dist/` |
| `npm run preview` | Xem trước bản build |
| `npm run lint` | Kiểm tra code bằng Oxlint |
| `npm run check` | Kiểm tra kết nối & setup Supabase |
| `npm run push` | Push source lên GitHub |
| `npm run deploy:pages` | Build & publish lên GitHub Pages (nhánh `gh-pages`) |
| `npm run deploy` | Build & deploy lên Vercel |
| `npm run exams:build` | Trích xuất PDF → JSON + ảnh, rồi sinh `sql/seed-exams.sql` |
| `npm run exams:inspect` | Kiểm tra chất lượng dữ liệu đề đã trích xuất |
| `npm run exams:answers` | Sinh lại `sql/answers-exams.sql` + kiểm tra 120 câu |
| `npm run exams:answers:md` | Xuất bản Markdown `scripts/out/dap-an-loi-giai.md` |
| `npm run answers` | Nạp đáp án + lời giải lên Supabase qua REST API |

---

## 🌐 Web đang chạy

**https://anhduc555.github.io/vibe-quiz/**

Cập nhật lại web sau khi sửa code — chỉ 1 lệnh:

```bash
npm run deploy:pages
```

---

## Đưa web lên internet (nếu deploy repo khác)

Chọn **một** trong các cách dưới.

### Cách 0 — GitHub Pages qua nhánh `gh-pages` ⭐ (đang dùng, không cần vào Settings)

```bash
npm run push -- https://github.com/<user>/<repo>.git   # lần đầu: đẩy source
npm run deploy:pages                                    # build + publish
```

`scripts/deploy-ghpages.mjs` tự: đọc tên repo từ remote → build với `VITE_BASE` đúng
subpath → tạo `404.html` + `.nojekyll` → commit nội dung `dist/` lên nhánh `gh-pages`
(qua git worktree tạm, không ảnh hưởng `main`) → force push. GitHub tự phát hành,
**không phải mở Settings → Pages**.

### Cách 1 — Vercel bằng 1 lệnh

```bash
npx vercel login      # chọn Continue with GitHub → xác nhận trên trình duyệt
npm run deploy        # lint → build → deploy production
```

`npm run deploy` (script `scripts/deploy.mjs`) tự kiểm tra env, chặn nếu vô tình dùng
`sb_secret_` key, truyền biến môi trường vào lúc build nên **không cần cấu hình gì trên
dashboard Vercel**, và in ra URL công khai khi xong.

Không muốn login qua trình duyệt mỗi lần? Tạo token ở
<https://vercel.com/account/tokens> rồi:

```powershell
$env:VERCEL_TOKEN = "<token>"
npm run deploy
```

### Cách 2 — GitHub Pages ✅ (miễn phí, tự động mỗi lần push, **không cần secrets**)

**Bước 1 — Tạo repo trống:** <https://github.com/new>
- Repository name: `quizforge` (hoặc tên khác)
- Chọn **Public** — Pages miễn phí yêu cầu repo public
- **Không** tick "Add a README file" → **Create repository**

**Bước 2 — Push (1 lệnh):**

```bash
npm run push -- https://github.com/<user>/quizforge.git
```

Script `scripts/push-github.mjs` tự commit phần còn sót, gắn remote, push, rồi in ra
URL web cùng 2 bước cuối. Nếu GitHub hỏi Password, dán **Personal Access Token**
(tạo tại <https://github.com/settings/tokens> → Generate new token (classic) → tick scope `repo`).

**Bước 3 — Bật Pages:** repo → **Settings → Pages → Source** = **GitHub Actions**.

Xong. Tab **Actions** sẽ chạy workflow ~1–2 phút, sau đó web công khai tại
`https://<user>.github.io/quizforge/`. Lần sau chỉ cần `npm run push`.

Workflow đã xử lý sẵn: subpath (`VITE_BASE`), `404.html` cho React Router, `.nojekyll`,
và đọc env từ `.env.production` nên **không phải khai báo secret nào**. (Muốn dùng
project Supabase khác thì thêm secret `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` để ghi đè.)

### Cách 3 — Netlify (kéo–thả, không cần CLI)

```bash
npm run build
```

Rồi kéo thư mục `dist/` vào <https://app.netlify.com/drop>. Thêm file
`dist/_redirects` với nội dung `/* /index.html 200` nếu muốn refresh ở route con không bị 404.

### ⚠️ Bắt buộc sau khi có domain

**Supabase → Authentication → URL Configuration**:

| Field | Giá trị |
|---|---|
| Site URL | `https://<domain-của-bạn>` |
| Redirect URLs | `https://<domain-của-bạn>/**` |

Thiếu bước này thì đăng nhập / đăng ký trên domain mới sẽ bị chặn.

> **Về bảo mật:** `anon public key` được nhúng trong bundle là đúng thiết kế của Supabase —
> quyền truy cập thật do Row Level Security ở database quyết định (xem `sql/schema.sql`).
> Người lạ chỉ đọc được câu hỏi; chỉ `admin` sửa được dữ liệu, và mỗi user chỉ thấy
> lịch sử làm bài của chính mình.

---

## Xử lý sự cố

| Thông báo trên web | Nguyên nhân | Cách sửa |
|---|---|---|
| **API key Supabase không hợp lệ** (`Invalid API key`, 401) | `VITE_SUPABASE_ANON_KEY` sai, bị copy thiếu, hoặc đã bị thu hồi | Supabase → **Project Settings → API Keys** → copy lại **toàn bộ** key `anon public` / `publishable` → dán vào `.env.local` → **restart dev server** |
| **VITE_SUPABASE_ANON_KEY có vẻ bị cắt ngắn** | Key dán vào bị thiếu ký tự | Copy lại bằng nút Copy trên dashboard, không copy thủ công |
| **Bảng dữ liệu chưa được tạo** (`does not exist` / `PGRST205`) | Chưa chạy schema | Dán `sql/schema.sql` vào **SQL Editor** → Run, rồi chạy `sql/verify.sql` để kiểm tra |
| **Không có quyền thực hiện** (RLS) | Tài khoản đang là `student` | `update public.profiles set role = 'admin' where email = '<email>';` |
| **Không kết nối được Supabase** | Mạng hoặc `VITE_SUPABASE_URL` sai | Kiểm tra mạng và URL dạng `https://<ref>.supabase.co` |
| Đổi `.env.local` mà không có tác dụng | Vite chỉ đọc env lúc khởi động | Dừng (`Ctrl+C`) rồi chạy lại `npm run dev` |
| Đăng ký xong không đăng nhập được | Supabase đang bắt xác nhận email | **Authentication → Providers → Email** → tắt *Confirm email*, hoặc mở link trong hộp thư |
| Đăng nhập rồi mà vẫn báo "Admin only" | Profile đang là `student` | Chạy câu `update public.profiles set role='admin' …` ở trên rồi tải lại trang |

Kiểm tra nhanh key bằng dòng lệnh (PowerShell) — trả về `200` là key hợp lệ:

```powershell
$k = "<anon key>"
curl.exe -s -o out.txt -w "%{http_code}`n" `
  "https://<project-ref>.supabase.co/rest/v1/questions?select=id&limit=1" `
  -H "apikey: $k"
```

---

## Ghi chú kỹ thuật

- **Bảo mật:** phân quyền được thực thi ở tầng database (RLS), không chỉ ở UI. `anon key` là public key an toàn để expose ở frontend.
- **Định dạng `options`:** lưu `jsonb` dạng `["A. …", "B. …", "C. …", "D. …"]`; `answer` là một trong `A`/`B`/`C`/`D`.
- **`exam_sessions.answers`:** snapshot đầy đủ câu hỏi + đáp án tại thời điểm thi, nên kết quả cũ không bị sai lệch khi admin sửa/xoá câu hỏi.
- **Làm bài khi chưa đăng nhập:** vẫn thi được, nhưng kết quả không lưu DB — trang kết quả nhận dữ liệu qua router state (`/results/local`).