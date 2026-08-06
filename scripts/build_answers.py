#!/usr/bin/env python3
# ============================================================
#  build_answers.py — Sinh SQL cập nhật đáp án + lời giải
#
#  Chạy:  python scripts/build_answers.py
#  Output: sql/answers-exams.sql
#
#  Nguồn dữ liệu đã dùng để giải:
#    - scripts/out/raw-clean-v[12].txt : đề + TOÀN BỘ số liệu bảng
#    - scripts/out/embedded-ocr.md     : nhãn trục/đường trên đồ thị
#    - scripts/out/points-ocr.md       : nhãn điểm trên đồ thị
#
#  LƯU Ý: đề PDF gốc KHÔNG kèm answer key. Đáp án dưới đây do
#  giải trực tiếp. Câu nào phụ thuộc chi tiết hình vẽ mà OCR
#  không đọc chắc được thì lời giải có ghi "[CẦN ĐỐI CHIẾU HÌNH]".
# ============================================================

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DST = ROOT / "sql" / "answers-exams.sql"

CHECK = "[CẦN ĐỐI CHIẾU HÌNH]"

V1 = {
1: ("B", "Lực lượng lao động = 46 tr × 75% = 34,5 tr. Số người thất nghiệp = 34,5 tr × 8% = 2,76 triệu. Lưu ý: tỷ lệ thất nghiệp tính trên LỰC LƯỢNG LAO ĐỘNG, không phải trên dân số trưởng thành (nếu lấy 46 × 8% = 3,68 tr sẽ ra đáp án nhiễu C)."),
2: ("A", "Bảng 23-7. Lạm phát 1976→1977 theo GDP deflator = (200 − 150)/150 = 33,3%. Real GDP = Nominal/Deflator × 100: năm 1976 = 3750/150 × 100 = 2500; năm 1977 = 6000/200 × 100 = 3000. Tăng trưởng sản lượng = (3000 − 2500)/2500 = 20%. Vậy lạm phát 33,3% và sản lượng tăng 20%."),
3: ("C", "Câu hỏi yêu cầu biện pháp TÀI KHOÁ (fiscal), nên loại ngay A và D vì đó là nghiệp vụ thị trường mở của NHTW (chính sách tiền tệ). Điểm A nằm bên trái LRAS (sản lượng dưới mức toàn dụng) nên cần MỞ RỘNG tổng cầu: giảm thuế. Giảm chi tiêu chính phủ (B) là thắt chặt, càng làm sản lượng giảm thêm. " + CHECK + " nếu điểm A nằm bên PHẢI LRAS thì đáp án đúng là B."),
4: ("C", "Bảng 25-1, tính theo giá năm gốc. Athens: 200.000 × $10 + 400.000 × $4 = 2.000.000 + 1.600.000 = $3,6 tr; dân số 6.000 → $600/người. Troy: 300.000 × $10 + 250.000 × $4 = 3.000.000 + 1.000.000 = $4,0 tr; dân số 8.000 → $500/người. Vậy real GDP cao hơn ở Troy, còn real GDP bình quân đầu người cao hơn ở Athens."),
5: ("B", "Bảng 29-5: Reserves = $30.000, Deposits = $200.000. Dự trữ bắt buộc = 6% × 200.000 = $12.000. Dự trữ vượt mức = 30.000 − 12.000 = $18.000. Ngân hàng có thể cho vay thêm đúng phần vượt mức = $18.000. (C sai vì $12.000 là dự trữ BẮT BUỘC chứ không phải vượt mức.)"),
6: ("A", "U-1 = số người thất nghiệp từ 15 tuần trở lên / lực lượng lao động dân sự = 1,6 tr / 100 tr = 1,6%. Các con số 3,1% (U-2), 6,2% (U-3), 7,0% (U-4) là các thước đo khác."),
7: ("B", "Hình 34-1: trục lãi suất có 4%, 3%, 2%; cân bằng ở 3%. Ở mức 2% (thấp hơn cân bằng), lượng cầu tiền LỚN HƠN lượng cung tiền → DƯ CẦU tiền (nên A sai). Để có thêm tiền, dân bán trái phiếu; giá trái phiếu giảm làm lãi suất tăng về 3% → B đúng. C sai vì khi lãi suất tăng về cân bằng, chi tiêu mua hàng GIẢM chứ không tăng."),
8: ("A", "Trục tung ghi 'Percent of Labor Force' với mốc 10%, nên cả hai đường đều là các TỶ LỆ nhỏ (dưới ~10%). Dân số trưởng thành (adult population) đo bằng triệu người, không thể vẽ trên trục này → loại B và C. Tỷ lệ tham gia lực lượng lao động khoảng 60–67%, cũng không nằm trong khoảng 0–10% → loại D. Vậy đường A là tỷ lệ thất nghiệp (biến động mạnh), đường B là tỷ lệ thất nghiệp tự nhiên (mượt)."),
9: ("D", "Hình 33-8: theo nhãn trên hình, P3 > P2 > P1 và Y1 < Y2 < Y3. Điểm Z là cân bằng ban đầu ở giữa. Chuyển sang (P1, Y1) tức là GIÁ GIẢM và SẢN LƯỢNG GIẢM cùng lúc — đây là dấu hiệu của tổng cầu SUY GIẢM (AD dịch trái). Nếu tổng cung ngắn hạn giảm thì giá phải TĂNG trong khi sản lượng giảm (xem câu 25 đề 2 — stagflation)."),
10: ("C", "Hình 25-1 là hàm sản xuất Y/L theo K/L. Muốn vẫn đứng ĐÚNG điểm A thì (i) tư bản trên mỗi lao động K/L phải không đổi, và (ii) bản thân đường cong không được dịch chuyển, tức vốn nhân lực, tài nguyên và công nghệ TRÊN MỖI LAO ĐỘNG cũng phải giữ nguyên. Phương án C: mọi thứ đều nhân đôi (kể cả số lao động) nên mọi đại lượng bình quân đầu người không đổi → vẫn ở điểm A. Phương án D làm tài nguyên/công nghệ bình quân giảm một nửa → đường cong dịch xuống."),
11: ("C", "Capital flight (dòng vốn tháo chạy) khỏi Mexico: NCO tăng → cầu vốn vay trong nước tăng → lãi suất thực TĂNG (r2 → r3). Đồng thời lượng peso cung ra thị trường ngoại hối tăng → peso MẤT GIÁ, tỷ giá thực giảm (e2 → e1). Vậy cân bằng mới là r3 và e1."),
12: ("B", "Trong thị trường vốn vay, CẦU vốn vay đến từ người ĐI VAY để đầu tư (hộ gia đình và doanh nghiệp), còn CUNG đến từ người tiết kiệm. Vì vậy A và C sai ngay ở phần giải thích nguồn gốc. D2 nằm bên phải D1 nên đây là sự TĂNG cầu vốn vay, xuất phát từ hộ gia đình và doanh nghiệp muốn vay để đầu tư."),
13: ("B", "Lực lượng lao động = 50 tr × 60% = 30 tr. Thất nghiệp = 30 tr × 5% = 1,5 triệu. (2,5 tr = 50 × 5% là bẫy do lấy sai mẫu số.)"),
14: ("C", "Hình 30-2: cung tiền M = 5.000; cân bằng với MD1 cho giá trị của tiền = 0,5 nên mức giá P = 1/0,5 = 2. Dùng phương trình số lượng M × V = P × Y: 5.000 × V = 2 × 20.000 = 40.000 → V = 8. Nghĩa là mỗi tờ đô la được dùng 8 lần/năm. (Kết quả này khớp chéo với câu 52 đề 2: cùng P = 2, nếu V = 4 thì Y = 10.000.)"),
15: ("C", "Bảng 24-10, giỏ hàng gồm 6 quả bóng chày và 2 chiếc gậy. Chi phí giỏ năm 2008 = 6 × $3,25 + 2 × $75 = $19,50 + $150 = $169,50."),
16: ("B", "Quy đổi về đô la năm 2010: chi tiêu 2009 × (CPI 2010 / CPI 2009) = $5.000 × (168,0 / 160,0) = $5.000 × 1,05 = $5.250."),
17: ("A", "Số nhân tiền = 1 / tỷ lệ dự trữ = 1 / 0,05 = 20. Fed MUA trái phiếu nên bơm tiền vào hệ thống: dự trữ TĂNG $20 tr, và cung tiền cuối cùng tăng 20 × $20 tr = $400 triệu."),
18: ("B", "Bảng 23-6, năm gốc là 2013 (giá waffle $4,00, pancake $3,00). Năm 2010: nominal = 2,00×80 + 1,00×100 = $260; real = 4,00×80 + 3,00×100 = $620 → deflator = 260/620 × 100 = 41,94. Năm 2011: nominal = 2,00×100 + 2,00×120 = $440; real = 4,00×100 + 3,00×120 = $760 → deflator = 440/760 × 100 = 57,89. Lạm phát = (57,89 − 41,94)/41,94 = 38,0% ≈ 38,20%. (Phương án D 41,90 chính là deflator năm 2010 — bẫy.)"),
19: ("C", "Bảng 23-1, đi lần lượt: GNP = GDP + thu nhập công dân ở nước ngoài − thu nhập người nước ngoài ở trong nước = 200 + 9 − 5 = 204. NNP = 204 − khấu hao 6 = 198. National income = 198 − thuế gián thu 10 = 188. Personal income = 188 − lợi nhuận giữ lại 8 − thuế TNDN 12 − đóng góp bảo hiểm xã hội 30 + lãi chính phủ trả cho hộ gia đình 8 + chuyển nhượng 55 = 201. Disposable personal income = 201 − thuế cá nhân 60 − nontax payments 11 = $130. (Nếu quên trừ nontax payments $11 sẽ ra $141 — phương án nhiễu D.)"),
20: ("D", "Trong khung 'giá trị của tiền', đường CẦU tiền dốc xuống theo giá trị của tiền. A (giá trị của tiền tăng) và B (mức giá giảm) chỉ là DI CHUYỂN DỌC trên chính đường cầu, không làm nó dịch chuyển. C (Fed mua trái phiếu) làm dịch đường CUNG tiền chứ không phải cầu tiền. Vậy không phương án nào giải thích được sự dịch chuyển MD1 → MD2."),
21: ("A", "Thâm hụt ngân sách TĂNG → tiết kiệm quốc gia giảm → cung vốn vay dịch trái → lãi suất thực TĂNG từ 3% lên 4%. Lãi suất cao hơn làm NCO giảm → lượng đô la cung ra thị trường ngoại hối giảm → đô la LÊN GIÁ, tỷ giá thực tăng từ 0,75 lên 1. Vậy chuyển tới 4% và 1."),
22: ("C", "Ngân sách từ thâm hụt sang thặng dư → tiết kiệm công tăng → CUNG vốn vay dịch PHẢI. Đồng thời tín dụng thuế đầu tư (investment tax credit) → CẦU vốn vay dịch PHẢI. Hai đường cùng dịch phải nên LƯỢNG vốn vay chắc chắn tăng, còn lãi suất thì chưa xác định dấu. Chỉ có phương án mô tả điểm cân bằng mới nằm trên cả đường cung mới và cầu mới mới thoả. " + CHECK + " cần đọc nhãn điểm A–F trên hình để xác nhận cặp điểm."),
23: ("B", "Thặng dư ngân sách tăng → tiết kiệm quốc gia tăng → lãi suất thực giảm → NCO tăng → CUNG đô la trên thị trường ngoại hối TĂNG (dịch phải) → tỷ giá thực GIẢM và lượng đô la giao dịch TĂNG. Từ j phải chuyển tới điểm nằm THẤP HƠN và LỆCH PHẢI. " + CHECK + " cần đọc vị trí các điểm g, h, i, j, k trên hình."),
24: ("D", "Năm 2015 là NĂM GỐC của bảng 23-5. Ở năm gốc, giá dùng để tính real GDP đúng bằng giá hiện hành nên nominal GDP = real GDP và GDP deflator = 100 (deflator là chỉ số, không viết kèm dấu %, nên B sai về mặt trình bày)."),
25: ("B", "Bảng 29-9: Reserves $60.000 / Deposits $500.000 = 12% tổng dự trữ. Trong đó 2% là dự trữ VƯỢT MỨC nên tỷ lệ dự trữ BẮT BUỘC = 12% − 2% = 10%. Khi không ngân hàng nào giữ dự trữ vượt mức, số nhân tiền = 1/0,10 = 10."),
26: ("B", "Tỷ lệ dự trữ bắt buộc = 10% (xem câu 25). Fed mua $10.000 trái phiếu và toàn bộ được gửi vào Metropolis. Tổng dự trữ hệ thống = 60.000 + 10.000 = $70.000. Khi mọi ngân hàng cho vay hết dự trữ vượt mức, tiền gửi cuối cùng = 70.000 / 0,10 = $700.000, so với $500.000 ban đầu → cung tiền TĂNG $200.000."),
27: ("C", "Hình 33-9: nhãn cho thấy P1 > P2 > P3 và Y2 < Y1. Xuất phát từ cân bằng dài hạn LRAS = AD1 = SRAS1. Tổng cung ngắn hạn GIẢM (SRAS dịch trái/lên) → mức giá TĂNG và sản lượng GIẢM. Vậy đi tới mức giá cao hơn P1 cùng sản lượng thấp hơn Y2 → (P1, Y2). " + CHECK + " để xác nhận thứ tự P và Y trên hình."),
28: ("A", "'Một đô la mua được ÍT bông ở Ai Cập hơn ở Mỹ' nghĩa là bông ĐẮT hơn ở Ai Cập. Nhà kinh doanh sẽ mua ở nơi RẺ (Mỹ) và bán ở nơi ĐẮT (Ai Cập). Việc tăng mua tại Mỹ làm giá bông ở Mỹ TĂNG (và giá ở Ai Cập giảm), tức chênh lệch bị thu hẹp — đúng như phương án A."),
29: ("B", "GDP theo phương pháp chi tiêu. C = 1108 + 702 + 203 + 302 = $2315 (nhà ở mới KHÔNG tính vào C). I = nhà ở mới 816 + thiết bị 333 + thay đổi tồn kho 75 + công trình mới 267 = $1491. G = 236 + 419 + 1182 = $1837 (KHÔNG tính transfer payments $707). NX = 217 − 129 = $88. GDP = 2315 + 1491 + 1837 + 88 = $5731 — khớp với dòng 'Total income $5731'."),
30: ("A", "Tại MỨC LƯƠNG CÂN BẰNG, lượng cầu lao động đúng bằng lượng cung lao động nên không có ai muốn làm việc ở mức lương đó mà không tìm được việc → số người thất nghiệp (dạng thất nghiệp do dư cung lao động) = 0. Thất nghiệp chỉ xuất hiện khi lương bị đẩy CAO HƠN mức cân bằng (ví dụ lương tối thiểu có hiệu lực)."),
31: ("A", "Hai ý cần ghép: (1) Do LỢI SUẤT GIẢM DẦN của tư bản, thêm một đơn vị vốn làm tăng sản lượng nhiều hơn ở nước NGHÈO (đang ít vốn). (2) GNP đo thu nhập của CÔNG DÂN nước đó; nếu vốn tăng thêm do người NƯỚC NGOÀI đầu tư thì phần lợi nhuận chảy ra nước ngoài, GNP tăng ít hơn. Vậy GNP/người tăng nhiều hơn khi vốn đến từ đầu tư TRONG NƯỚC."),
32: ("B", "Hình 30-3: MS1 ứng với lượng tiền 10.000 và giá trị của tiền cân bằng 0,5 → P = 2. Vận tốc V = P × Y / M = 2 × 30.000 / 10.000 = 6,0. (Kiểm chứng bằng MS2: lượng tiền 15.000, giá trị của tiền 0,33 → P = 3 → V = 3 × 30.000/15.000 = 6,0, cùng kết quả.)"),
33: ("C", "Đồng nhất thức của nền kinh tế mở: S = I + NCO. Thay số: S = $40 tỷ + (−$20 tỷ) = $20 tỷ. NCO âm nghĩa là có dòng vốn ròng CHẢY VÀO, nên tiết kiệm trong nước nhỏ hơn đầu tư trong nước."),
34: ("A", "Hình 33-6: các đường LRAS xếp từ trái sang phải là LRAS1, LRAS2, LRAS3; cân bằng ngắn hạn là giao của SRAS và AD. 'Bùng nổ ngắn hạn' (expansion) nghĩa là sản lượng thực tế LỚN HƠN sản lượng tự nhiên, tức LRAS phải nằm bên TRÁI điểm cân bằng ngắn hạn → LRAS1."),
35: ("D", "Nếu KHÔNG có hiệu ứng chèn ép, AD dịch một đoạn = số nhân × ΔG = 5 × $15 tỷ = $75 tỷ (đó là khoảng cách AD1→AD2). Thực tế AD chỉ dịch AD1→AD3 = $55 tỷ. Mức độ chèn ép (crowding out) = 75 − 55 = $20 tỷ."),
36: ("A", "Hình 30-1: MS2 nằm bên PHẢI MS1 nên cung tiền TĂNG (loại C). Cung tiền tăng làm GIÁ TRỊ của tiền GIẢM và mức giá TĂNG (loại B). Tiền nhiều hơn thì cầu hàng hoá dịch vụ TĂNG chứ không giảm (loại D). Vậy chỉ A đúng: giá trị cân bằng của tiền giảm."),
37: ("C", "Hình 25-1 có dạng lõm xuống (độ dốc giảm dần) — đó chính là biểu hiện của LỢI SUẤT GIẢM DẦN theo tư bản: càng nhiều vốn trên mỗi lao động thì phần sản lượng tăng thêm càng nhỏ. A và B sai vì trong dài hạn tỷ lệ tiết kiệm cao hơn chỉ nâng MỨC (level) năng suất/thu nhập, KHÔNG nâng TỐC ĐỘ TĂNG TRƯỞNG vĩnh viễn."),
38: ("A", "Lạm phát = (208 − 200)/200 = 4%. Lãi suất thực ≈ lãi suất danh nghĩa − lạm phát = 9% − 4% = 5,00%."),
39: ("C", "Lạm phát = (198,17 − 184)/184 = 14,17/184 = 7,7%. Lãi suất thực = 5,8% − 7,7% = −1,9% (âm, vì lạm phát vượt lãi suất danh nghĩa)."),
40: ("B", "Xuất khẩu (exports) là những gì BÁN RA nước ngoài, gồm cả hàng hoá và dịch vụ: $10 tỷ (goods sold abroad) + $25 tỷ (services sold abroad) = $35 tỷ. ($60 tỷ = 40 + 20 là NHẬP khẩu — bẫy.)"),
41: ("C", "Tại mức lương cân bằng, số lao động được thuê chính là lượng cân bằng nơi đường cầu cắt đường cung lao động. Đọc trên hình 28-3 được 5.000 lao động. Kết quả này nhất quán với câu 30: tại cân bằng số người thất nghiệp = 0. " + CHECK + " để xác nhận lượng cân bằng trên trục hoành."),
42: ("D", "Kiểm tra từng phương án với r1 = 0,08; r2 = 0,12; Y1 = 13.000; Y2 = 10.000; P1 = 1,0; P2 = 1,2 (lãi suất cao đi kèm sản lượng thấp). A sai: sản lượng danh nghĩa tại r2 = 1,2 × 10.000 = 12.000 < 1,0 × 13.000 = 13.000. B sai: sản lượng thực tại r2 = 10.000 < 13.000. C sai: mô hình không nói gì về lạm phát kỳ vọng. D đúng: M = P × Y / V = 1,2 × 10.000 / 4 = $3.000."),
43: ("B", "Trục tung của thị trường vốn vay là LÃI SUẤT THỰC, nên dữ kiện 'lạm phát 3%' chỉ là dữ kiện gây nhiễu — không cần dùng. Với lãi suất thực cân bằng 8% và đường cung cố định, đường cầu phải là đường đi qua giao điểm ứng với 8% trên trục. " + CHECK + " để xác nhận đường nào (D1 hay D2) cắt đường cung tại 8%."),
44: ("A", "Luật thuế khuyến khích hộ gia đình TIẾT KIỆM NHIỀU HƠN → CUNG vốn vay dịch PHẢI. Kết quả: lãi suất GIẢM và lượng vốn vay giao dịch TĂNG. Trên hình 26-5, từ điểm A ($100, 6%) chuyển tới lượng $125 với lãi suất 5% — đó là điểm D."),
45: ("C", "PPP đúng khi tỷ giá danh nghĩa = tỷ lệ mức giá hai nước (khi đó tỷ giá thực = 1). Britain: e = 0,6 và 120/200 = 0,6 → KHỚP. Venezuela: e = 6 và 1200/200 = 6 → KHỚP. Germany: e = 0,80 nhưng 200/200 = 1,0 → không. Japan: e = 100 nhưng 18000/200 = 90 → không. Saudi Arabia: e = 4 nhưng 900/200 = 4,5 → không. Vậy chỉ Britain và Venezuela."),
46: ("C", "Trong mô hình kinh tế mở, ba thị trường liên kết qua đồng nhất thức S = I + NCO: tiết kiệm quốc gia bằng đầu tư trong nước cộng dòng vốn ra ròng. B chỉ đúng khi NCO = 0, không phải trường hợp tổng quát. " + CHECK + " nếu 4% KHÔNG phải lãi suất cân bằng trên hình thì thị trường ngoại hối sẽ dư cung/dư cầu và đáp án chuyển thành A."),
47: ("B", "Bảng 24-6, giỏ hàng = 2 gối + 15 hotdog. 2009: 2×$40 + 15×$3 = 80 + 45 = $125. 2010: 2×$45 + 15×$4 = 90 + 60 = $150. 2011: 2×$50 + 15×$3 = 100 + 45 = $145. Vậy chi phí giỏ TĂNG từ 2009 sang 2010 rồi GIẢM từ 2010 sang 2011."),
48: ("A", "Tỷ giá thực = (tỷ giá danh nghĩa × giá trong nước) / giá nước ngoài = (10 peso/$ × $20) / 150 peso = 200/150 = 4/3. Tỷ giá thực 4/3 > 1 nghĩa là một đơn vị hàng Mỹ đổi được 4/3 đơn vị hàng Mexico → hàng ĐẮT hơn ở MỸ. Kiểm tra trực tiếp: hàng Mỹ giá $20 = 200 peso, trong khi ở Mexico chỉ 150 peso."),
49: ("D", "Cả ba phát biểu đều đúng và cùng là hệ quả của lợi suất giảm dần: trong dài hạn tỷ lệ tiết kiệm cao hơn làm tăng MỨC năng suất (A) và MỨC thu nhập (B), nhưng KHÔNG làm tăng vĩnh viễn TỐC ĐỘ tăng trưởng của chúng (C). Lưu ý phân biệt với câu 37: câu đó các phương án nói về 'growth rate' nên sai, câu này nói về 'level' nên đúng."),
50: ("C", "Hình 30-3: MS1 (10.000) dịch sang MS2 (15.000) tức cung tiền TĂNG. Chỉ nghiệp vụ Fed MUA trái phiếu trên thị trường mở mới bơm thêm dự trữ và làm tăng cung tiền → C. D (Fed bán trái phiếu) làm cung tiền giảm; A và B là hệ quả/di chuyển dọc, không phải nguyên nhân dịch đường cung."),
51: ("C", "Điểm B là cân bằng NGẮN HẠN lệch khỏi LRAS, nằm trên SRAS2 với sản lượng cao hơn mức tự nhiên (bùng nổ). Giữ AD không đổi, trong dài hạn kỳ vọng và chi phí điều chỉnh làm SRAS dịch TRÁI, đưa nền kinh tế về LRAS: mức giá TĂNG và sản lượng GIẢM, về điểm A. " + CHECK + " nếu B nằm ở phía sản lượng THẤP hơn tự nhiên thì đáp án là B (giá giảm, sản lượng tăng)."),
52: ("C", "Trong giỏ hàng CPI, nhóm nhà ở (housing) chiếm khoảng 41% — tỷ trọng lớn nhất. Vậy nếu chi phí nhà ở tăng 10% và các thứ khác không đổi, CPI tăng khoảng 10% × 0,41 ≈ 4,1%."),
53: ("B", "Bảng 23-4. Deflator = Nominal/Real × 100. Năm 1931: 76,5/834,9 × 100 = 9,16. Năm 1930: 91,2/892,8 × 100 = 10,22. Lạm phát 1931 = (9,16 − 10,22)/10,22 = −10,3% (giảm phát, đúng với thời Đại Suy thoái). Vậy deflator 9,16 và lạm phát −10,3."),
54: ("D", "A sai: tăng trưởng real GDP nhanh hơn nói về TỐC ĐỘ, không suy ra MỨC sống cao hơn (nước A có thể khởi điểm rất thấp). B sai: real GDP có thể tăng nhanh chỉ vì DÂN SỐ hoặc số lao động tăng nhanh, chứ không nhất thiết do năng suất tăng nhanh hơn. Vì cả hai đều sai nên chọn D."),
55: ("A", "Ngân sách từ THẶNG DƯ sang THÂM HỤT → tiết kiệm công giảm → tiết kiệm quốc gia giảm → CUNG vốn vay dịch TRÁI (cầu không đổi). Kết quả: lãi suất thực TĂNG và lượng vốn vay giao dịch GIẢM. " + CHECK + " cần đọc nhãn các điểm A–F trên hình 26-3 để chọn đúng cặp điểm."),
56: ("C", "Hình 33-6: 'suy thoái' nghĩa là sản lượng thực tế NHỎ HƠN sản lượng tự nhiên, tức LRAS nằm bên PHẢI điểm cân bằng ngắn hạn (giao SRAS và AD) → LRAS3 (đường xa nhất về bên phải). Đối chiếu câu 34: LRAS1 ứng với bùng nổ, còn LRAS2 ứng với đúng mức toàn dụng."),
57: ("B", "Doanh nghiệp Mỹ muốn mua thêm tư bản TRONG NƯỚC → CẦU vốn vay tăng, đường cầu ở panel (a) dịch PHẢI → lãi suất thực tăng → NCO GIẢM → lượng đô la cung ra thị trường ngoại hối GIẢM, tức đường CUNG ở panel (c) dịch TRÁI. Vậy: cầu panel (a) sang phải và cung panel (c) sang trái."),
58: ("B", "MD1 là đường cầu tiền ban đầu nằm bên TRÁI, MD2 nằm bên phải; nên dịch từ MD2 về MD1 là cầu tiền GIẢM. Cầu tiền giảm khi thu nhập/chi tiêu giảm → phương án B (chính phủ giảm chi tiêu làm thu nhập của dân giảm). A làm cầu tiền TĂNG (sai chiều); C là dịch đường CUNG tiền rồi di chuyển dọc MD, không làm MD dịch. " + CHECK + " nếu trên hình MD1 lại nằm bên PHẢI MD2 thì đáp án đúng là A."),
59: ("A", "Cổ tức mỗi cổ phiếu ≈ Yld% × giá đóng cửa (Close). GenMills: 3,0% × 51,09 = $1,53. Microsoft: 2,6% × 35,67 = $0,93. Graco: 1,5% × 68,09 = $1,02. Hershey: 1,8% × 83,38 = $1,50. Cao nhất là GenMills ($1,53). Lưu ý không được chỉ nhìn Yld% hay chỉ nhìn giá, phải nhân hai số."),
60: ("B", "Bảng 29-4: tỷ lệ dự trữ hiện tại = 1.000/8.000 = 12,5%. Có người gửi thêm $500: tiền gửi = $8.500, dự trữ thực có = $1.500. Muốn GIỮ NGUYÊN tỷ lệ 12,5% thì dự trữ cần giữ = 12,5% × 8.500 = $1.062,50. Phần dôi ra cho vay được = 1.500 − 1.062,50 = $437,50."),
}

V2 = {
1: ("D", "Trong mô hình kinh tế mở, ở thị trường NGOẠI HỐI (panel c), lượng đô la CUNG ra thị trường đúng bằng dòng vốn ra ròng NCO, và vì NCO chỉ phụ thuộc lãi suất thực (đã xác định ở panel a) nên đường cung panel (c) là đường thẳng đứng do NCO quyết định. Đường cầu panel (c) do xuất khẩu ròng quyết định; các đường ở panel (a) do tiết kiệm và đầu tư quyết định."),
2: ("B", "Bảng 23-4. Deflator 1931 = 76,5/834,9 × 100 = 9,16. Deflator 1930 = 91,2/892,8 × 100 = 10,22. Lạm phát 1931 = (9,16 − 10,22)/10,22 = −10,3%. Vậy 9,16 và −10,3 (giảm phát thời Đại Suy thoái)."),
3: ("B", "Tiết kiệm tư nhân = Y − C − T, với T là thuế RÒNG sau chuyển nhượng. Thay số: 8,7 − 6,1 − 1,0 = $1,6 nghìn tỷ. (Tiết kiệm công = T − G = 1,0 − 0,8 = $0,2 nghìn tỷ; tổng tiết kiệm quốc gia = 1,6 + 0,2 = $1,8 nghìn tỷ — đó là phương án nhiễu C.)"),
4: ("A", "Trục tung là 'Percent of Labor Force' với mốc 10%, nên cả hai đường phải là tỷ lệ nhỏ dưới ~10%. Dân số trưởng thành đo bằng triệu người nên không thể ở trục này (loại B, C); tỷ lệ tham gia lực lượng lao động khoảng 60–67% nên cũng không (loại D). Vậy đường A là tỷ lệ thất nghiệp, đường B là tỷ lệ thất nghiệp tự nhiên."),
5: ("A", "Hiệu ứng lãi suất (interest-rate effect) giải thích vì sao AD dốc xuống, theo trình tự: mức giá TĂNG → hộ gia đình cần giữ nhiều tiền hơn nên CẦU TIỀN tăng → LÃI SUẤT tăng → đầu tư và tiêu dùng giảm nên LƯỢNG HÀNG HOÁ được cầu GIẢM. Trên hình các mũi tên đánh số theo đúng thứ tự này. " + CHECK + " cần đọc vị trí các mũi tên 1–4 để xác nhận thứ tự."),
6: ("C", "Capital flight khỏi Mexico: NCO tăng → cầu vốn vay trong nước tăng → lãi suất thực TĂNG (r2 → r3); đồng thời peso được cung ra nhiều hơn trên thị trường ngoại hối → peso MẤT GIÁ nên tỷ giá thực GIẢM (e2 → e1). Cân bằng mới: r3 và e1."),
7: ("A", "U-1 = số người thất nghiệp từ 15 tuần trở lên / lực lượng lao động dân sự = 1,6 tr / 100 tr = 1,6%. Các mức 3,1%, 6,2%, 7,0% lần lượt là U-2, U-3, U-4."),
8: ("B", "Capital flight làm NCO TĂNG nên ở Panel B đường NCO dịch từ NCO1 sang NCO2 → B đúng. Phương án A sai chiều: ở thị trường vốn vay, capital flight làm CẦU vốn vay TĂNG (D1 → D2), không phải D2 → D1. Vì A sai nên D ('tất cả đều đúng') cũng sai."),
9: ("B", "Tỷ giá thực = tỷ giá danh nghĩa × (giá trong nước / giá nước ngoài). Tỷ giá danh nghĩa không đổi, còn giá ở Mexico tăng NHANH HƠN các nước khác nên tỷ số giá tăng → tỷ giá thực của Mexico TĂNG (hàng Mexico đắt lên tương đối so với hàng nước ngoài)."),
10: ("A", "Bảng 28-7: cân bằng tại mức lương $6 với lượng cầu = lượng cung = 12.000. Lương tối thiểu $4 nằm THẤP HƠN mức cân bằng $6 nên KHÔNG có hiệu lực (không ràng buộc): thị trường vẫn giao dịch ở $6 và không tạo ra thất nghiệp → 0 người. (Bẫy: lấy 18.000 − 8.000 = 10.000 ở mức $4 là sai vì mức lương đó không xảy ra.)"),
11: ("C", "Bảng 24-4, giỏ hàng = 5 quyển sách + 10 máy tính. Chi phí giỏ năm 2012 = 5 × $24 + 10 × $9 = $120 + $90 = $210."),
12: ("A", "Cân bằng ngắn hạn là giao của SRAS và AD. 'Bùng nổ ngắn hạn' nghĩa là sản lượng thực tế VƯỢT mức tự nhiên, nên LRAS phải nằm bên TRÁI cân bằng ngắn hạn → LRAS1 (đường xa nhất về bên trái)."),
13: ("C", "Muốn vẫn ở đúng điểm A trên hàm sản xuất Y/L theo K/L thì tất cả đại lượng BÌNH QUÂN MỖI LAO ĐỘNG phải không đổi. Phương án C: vốn vật chất, số lao động, vốn nhân lực, tài nguyên và công nghệ đều nhân đôi → K/L không đổi và đường cong không dịch → vẫn ở A. Phương án D giữ nguyên tài nguyên/công nghệ trong khi lao động nhân đôi nên các đại lượng bình quân giảm, đường cong dịch xuống."),
14: ("B", "Bảng 24-8, giỏ = 2 tivi + 300 hamburger. 2013: 2×$600 + 300×$2 = 1200 + 600 = $1800. 2014: 2×$550 + 300×$3 = 1100 + 900 = $2000. 2015: 2×$500 + 300×$2 = 1000 + 600 = $1600. Vậy chi phí giỏ TĂNG từ 2013 sang 2014 rồi GIẢM từ 2014 sang 2015."),
15: ("D", "Cả ba đều làm lãi suất cân bằng GIẢM. A: Fed tăng cung tiền → MS dịch phải → lãi suất giảm. B: cầu tiền giảm → MD dịch trái → lãi suất giảm. C: mức giá giảm làm người ta cần giữ ít tiền hơn → cầu tiền giảm → lãi suất giảm. Vậy chọn D."),
16: ("B", "Bảng 23-5, năm gốc 2015 (cereal $4,00; milk $1,50). Năm 2016: nominal = 4,00×120 + 2,00×200 = $880; real = 4,00×120 + 1,50×200 = $780 → deflator = 112,82. Năm 2017: nominal = 5,00×150 + 2,50×200 = $1250; real = 4,00×150 + 1,50×200 = $900 → deflator = 138,89. Lạm phát = (138,89 − 112,82)/112,82 = 23,1%."),
17: ("D", "Cả ba phát biểu đều đúng về đường LRAS thẳng đứng. A: LRAS thẳng đứng nghĩa là thay đổi cung tiền không ảnh hưởng sản lượng thực trong dài hạn — đúng là tính TRUNG LẬP CỦA TIỀN. B: điểm A nằm trên cả LRAS và SRAS1 nên vừa là cân bằng dài hạn vừa là cân bằng ngắn hạn. C: hoành độ của LRAS chính là sản lượng tự nhiên Y1. Vậy chọn D."),
18: ("D", "Với r1 = 0,08; r2 = 0,12; Y1 = 13.000; Y2 = 10.000; P1 = 1,0; P2 = 1,2 (lãi suất cao ↔ sản lượng thấp). A sai: sản lượng danh nghĩa ở r2 = 1,2 × 10.000 = 12.000 < 13.000 ở r1. B sai: sản lượng thực ở r2 (10.000) thấp hơn. C sai: mô hình không đề cập lạm phát kỳ vọng. D đúng: M = P × Y / V = 1,2 × 10.000 / 4 = $3.000."),
19: ("C", "Lạm phát 2017→2018 = (126 − 105)/105 = 20%. Đề cho lạm phát 2018→2019 THẤP HƠN 20%, nên chỉ số giá 2019 < 126 × 1,20 = 151,2. A và B sai vì lạm phát vẫn có thể dương (chỉ số vẫn tăng trên 126 và có thể vượt 147). D sai vì 'thấp hơn 20%' không suy ra 'thấp hơn 1,2%'."),
20: ("B", "Bảng 24-3, giỏ = 4 pound thịt heo + 3 bushel ngô. Chi phí giỏ 2012 = 4 × $20 + 3 × $12 = $80 + $36 = $116."),
21: ("A", "Bảng 23-7, 1975 → 1976. Lạm phát theo deflator = (150 − 120)/120 = 25%. Real GDP 1975 = 3000/120 × 100 = 2500; real GDP 1976 = 3750/150 × 100 = 2500 → sản lượng KHÔNG tăng. Vậy lạm phát 25% và sản lượng không tăng."),
22: ("C", "Bảng 23-9, năm gốc 2008 (ice cream $2,50; pie $5,00). Năm 2009: nominal = 3,00×50 + 6,00×25 = $300; real = 2,50×50 + 5,00×25 = $250 → deflator = 120. Năm 2010: nominal = 4,00×40 + 6,00×30 = $340; real = 2,50×40 + 5,00×30 = $250 → deflator = 136. Lạm phát = (136 − 120)/120 = 13,3%."),
23: ("B", "Trục tung thị trường vốn vay là LÃI SUẤT THỰC nên dữ kiện 'lạm phát 3%' là dữ kiện nhiễu, không dùng tới. Với lãi suất thực cân bằng 8% và đường cung cố định, đường cầu phải cắt đường cung đúng tại mức 8% trên trục. " + CHECK + " để xác nhận D1 hay D2 đi qua giao điểm 8%."),
24: ("A", "Thâm hụt ngân sách TĂNG → tiết kiệm quốc gia giảm → cung vốn vay dịch trái → lãi suất thực TĂNG 3% → 4%. Lãi suất cao làm NCO giảm → cung đô la trên thị trường ngoại hối giảm → đô la LÊN GIÁ, tỷ giá thực tăng 0,75 → 1. Vậy tới 4% và 1."),
25: ("C", "Stagflation = lạm phát ĐI KÈM suy giảm sản lượng, tức mức giá TĂNG và sản lượng GIẢM cùng lúc (do SRAS dịch trái). Theo nhãn trên hình 33-8, P3 là mức giá cao nhất và Y1 là sản lượng thấp nhất, nên từ Z chuyển tới P3 và Y1. Đối chiếu câu 9 đề 1: chuyển tới P1, Y1 (giá giảm, sản lượng giảm) là do AD giảm."),
26: ("C", "M1 chỉ gồm các tài sản có tính thanh khoản cao nhất: Currency $150 tỷ + Demand deposits $300 tỷ + Other checkable deposits $50 tỷ + Traveler's checks $5 tỷ = $505 tỷ. Không tính tiền gửi có kỳ hạn, tiết kiệm, quỹ tương hỗ thị trường tiền tệ (những khoản này thuộc M2), và tuyệt đối không tính dư nợ thẻ tín dụng."),
27: ("A", "Bảng 23-7, 1976 → 1977. Lạm phát = (200 − 150)/150 = 33,3%. Real GDP 1976 = 3750/150 × 100 = 2500; real GDP 1977 = 6000/200 × 100 = 3000 → tăng trưởng = 500/2500 = 20%. Vậy lạm phát 33,3% và sản lượng tăng 20%."),
28: ("A", "Đường cầu tiền MD được vẽ ỨNG VỚI MỘT MỨC GIÁ CHO TRƯỚC. Vì vậy khi di chuyển dọc trên MD1, mức giá được giữ cố định ở P1, chỉ có lãi suất và lượng tiền cầu thay đổi. B sai vì lãi suất chính là biến đang thay đổi; C sai vì cung tiền không đổi; D sai vì mô hình không dùng lạm phát kỳ vọng ở đây."),
29: ("B", "CẦU vốn vay xuất phát từ người ĐI VAY để đầu tư (hộ gia đình và doanh nghiệp), còn người có thu nhập dư muốn cho vay tạo ra CUNG. Do đó A và C sai ở phần nguồn gốc. D2 nằm bên phải D1 nên đó là sự TĂNG cầu vốn vay từ hộ gia đình và doanh nghiệp muốn vay để đầu tư."),
30: ("B", "Chuỗi nhân quả của hiệu ứng lãi suất: mức giá TĂNG từ P1 lên P2 → người dân cần giữ nhiều tiền hơn nên đường cầu tiền dịch từ MD1 sang MD2 → lãi suất tăng từ r1 lên r2 → đầu tư/tiêu dùng giảm nên sản lượng được cầu giảm từ Y1 xuống Y2. A sai vì Fed tăng cung tiền sẽ làm lãi suất GIẢM; C sai chiều thay đổi giá; D sai cả chiều dịch MD lẫn chiều lãi suất."),
31: ("A", "Đồng nhất thức nền kinh tế mở: S = I + NX. Suy ra NX = S − I = $60 tr − $40 tr = $20 triệu (thặng dư thương mại, đi kèm dòng vốn ra ròng $20 triệu)."),
32: ("C", "PPP đúng khi tỷ giá danh nghĩa bằng tỷ lệ mức giá. Britain: e = 0,6 và 120/200 = 0,6 → khớp. Venezuela: e = 6 và 1200/200 = 6 → khớp. Germany: 0,80 ≠ 200/200 = 1,0. Japan: 100 ≠ 18000/200 = 90. Saudi Arabia: 4 ≠ 900/200 = 4,5. Vậy Britain và Venezuela."),
33: ("C", "Đường cong lõm (độ dốc giảm dần) thể hiện LỢI SUẤT GIẢM DẦN theo tư bản: mỗi đơn vị vốn thêm trên một lao động đem lại phần sản lượng tăng thêm nhỏ hơn. A và B sai vì tiết kiệm cao hơn chỉ nâng MỨC năng suất/thu nhập trong dài hạn, không nâng vĩnh viễn TỐC ĐỘ TĂNG TRƯỞNG."),
34: ("C", "Lương tối thiểu $2 nằm CAO HƠN mức lương cân bằng nên có hiệu lực: xuất hiện dư cung lao động. Số người thất nghiệp = lượng cung lao động − lượng cầu lao động tại mức lương $2. " + CHECK + " cần đọc hai giá trị này trên hình 28-4 để chốt con số."),
35: ("D", "Bảng 29-7: tỷ lệ dự trữ = 19.800 / 180.000 = 11%. Số nhân tiền = 1 / 0,11 = 9,09 ≈ 9,1."),
36: ("B", "Tăng trưởng real GDP bình quân đầu người ≈ tăng trưởng real GDP − tăng trưởng dân số (chính xác hơn: (1+g_GDP)/(1+g_pop) − 1). Thử phương án B: 1,05/1,03 − 1 = 1,94% → KHỚP. A: 1,04/1,03 − 1 = 0,97%. C: 1,04/1,06 − 1 = −1,89%. D: 1,05/1,06 − 1 = −0,94%. Vậy chọn B (dân số tăng 3%, real GDP tăng 5%)."),
37: ("C", "'Suy thoái' nghĩa là sản lượng thực tế NHỎ HƠN sản lượng tự nhiên, tức LRAS nằm bên PHẢI cân bằng ngắn hạn (giao SRAS và AD) → LRAS3. Đối chiếu câu 12: LRAS1 ứng với bùng nổ ngắn hạn."),
38: ("C", "Ngân sách từ thâm hụt sang thặng dư → tiết kiệm công tăng → CUNG vốn vay dịch PHẢI; đồng thời tín dụng thuế đầu tư → CẦU vốn vay dịch PHẢI. Hai đường cùng dịch phải nên LƯỢNG vốn vay chắc chắn TĂNG còn lãi suất không xác định được dấu; điểm cân bằng mới phải nằm trên cả cung mới và cầu mới. " + CHECK + " cần đọc nhãn điểm A–F trên hình 26-3."),
39: ("D", "Những người này vốn đã được TÍNH TRONG lực lượng lao động (họ tự khai là thất nghiệp = đang tìm việc). Nếu xếp lại thành CÓ VIỆC LÀM thì: tử số (số thất nghiệp) giảm còn mẫu số (lực lượng lao động) KHÔNG đổi → tỷ lệ thất nghiệp GIẢM; và vì lực lượng lao động cùng dân số trưởng thành đều không đổi nên tỷ lệ tham gia lực lượng lao động KHÔNG bị ảnh hưởng."),
40: ("B", "Tỷ lệ dự trữ bắt buộc = 12% − 2% = 10%. Fed mua $10.000 và toàn bộ được gửi vào ngân hàng → tổng dự trữ hệ thống = 60.000 + 10.000 = $70.000. Khi không ai giữ dự trữ vượt mức, tiền gửi cuối cùng = 70.000/0,10 = $700.000, tăng $200.000 so với $500.000 ban đầu."),
41: ("D", "Với lợi suất giảm dần, tăng tỷ lệ tiết kiệm chỉ tạo tăng trưởng nhanh TẠM THỜI rồi nền kinh tế về trạng thái dừng ở MỨC real GDP/người CAO HƠN — chứ không có tốc độ tăng trưởng cao vĩnh viễn (loại A, B). Nước đang có ÍT vốn hơn thì sản phẩm biên của vốn cao hơn nên hưởng cú tăng tốc tạm thời MẠNH hơn → D."),
42: ("D", "Trong khung 'giá trị của tiền', A (giá trị của tiền tăng) và B (mức giá giảm) chỉ là di chuyển DỌC trên đường cầu tiền, không làm nó dịch chuyển; C (Fed mua trái phiếu) làm dịch đường CUNG tiền. Vậy không phương án nào giải thích được sự dịch chuyển MD1 → MD2."),
43: ("C", "Với cung tiền MS2 (lớn hơn) mà giá trị của tiền lại ở mức CAO là 2 (tức mức giá rất thấp), lượng tiền người dân muốn giữ nhỏ hơn lượng tiền đang có → DƯ CUNG tiền. Độ lớn dư cung là khoảng cách ngang giữa đường cầu tiền và đường MS2 tại mức giá trị 2. " + CHECK + " cần đọc nhãn A, B, C trên hình để chốt là đoạn AC hay AB."),
44: ("D", "Giỏ hàng = 10 hotdog + 6 hamburger. Chi phí 2006 = 10×$3 + 6×$5 = $60; chi phí 2007 = 10×$5,40 + 6×$6 = $54 + $36 = $90. Lạm phát 2007 = (90 − 60)/60 = 50% và KHÔNG phụ thuộc việc chọn năm gốc → D đúng. A sai (lấy 2006 làm gốc thì CPI 2007 = 150, không phải 90). B sai (50%, không phải 150%). C sai (lấy 2007 làm gốc thì CPI 2007 = 100, còn CPI 2006 = 60/90×100 = 66,7)."),
45: ("A", "Ở đây KHÔNG có nghiệp vụ thị trường mở, chỉ là ngân hàng cho vay hết dự trữ vượt mức. Tổng dự trữ hệ thống giữ nguyên $60.000; khi không ngân hàng nào giữ dự trữ vượt mức, tiền gửi cuối cùng = 60.000/0,10 = $600.000, so với $500.000 ban đầu → cung tiền tăng $100.000. (Cách khác: dự trữ vượt mức 2% × 500.000 = $10.000, nhân số nhân 10 → $100.000.)"),
46: ("C", "Tính theo giá năm gốc. Athens: 200.000×$10 + 400.000×$4 = $3,6 tr; dân số 6.000 → $600/người. Troy: 300.000×$10 + 250.000×$4 = $4,0 tr; dân số 8.000 → $500/người. Vậy real GDP cao hơn ở Troy nhưng real GDP bình quân đầu người cao hơn ở Athens."),
47: ("B", "Hình 30-3: với MS1, lượng tiền = 10.000 và giá trị của tiền cân bằng = 0,5 → mức giá P = 2. Vận tốc V = P × Y / M = 2 × 30.000 / 10.000 = 6,0. (Kiểm chứng với MS2: 15.000 và giá trị 0,33 → P = 3 → V = 3×30.000/15.000 = 6,0.)"),
48: ("B", "Theo PPP, tỷ giá THỰC không đổi (nên loại A và C). Giá ở Anh tăng nhanh hơn ở Mỹ nên đồng bảng MẤT GIÁ so với đô la: một đô la đổi được NHIỀU bảng hơn → tỷ giá danh nghĩa (bảng trên mỗi đô la) TĂNG."),
49: ("A", "Nominal GDP luôn tính theo giá HIỆN HÀNH của chính năm đó (không dùng giá năm gốc). Năm 2010: 2,00 × 80 waffle + 1,00 × 100 pancake = $160 + $100 = $260. ($620 là REAL GDP 2010 theo giá năm gốc 2013 — phương án nhiễu C.)"),
50: ("C", "Điểm B là cân bằng ngắn hạn lệch khỏi LRAS, nằm trên SRAS2 với sản lượng vượt mức tự nhiên. Giữ AD không đổi, trong dài hạn chi phí và kỳ vọng điều chỉnh làm SRAS dịch TRÁI đưa nền kinh tế về LRAS: mức giá TĂNG, sản lượng GIẢM, về điểm A. " + CHECK + " nếu B nằm ở phía sản lượng thấp hơn tự nhiên thì đáp án là B."),
51: ("D", "Cả ba đều đúng: trong dài hạn, tỷ lệ tiết kiệm cao hơn làm tăng MỨC năng suất (A) và MỨC thu nhập (B), nhưng KHÔNG làm tăng vĩnh viễn TỐC ĐỘ TĂNG TRƯỞNG của năng suất hay thu nhập (C) — đúng bản chất lợi suất giảm dần. Vậy chọn D."),
52: ("C", "Hình 30-2: cung tiền M = 5.000; cân bằng với MD1 cho giá trị của tiền 0,5 → mức giá P = 2. Áp dụng M × V = P × Y: 5.000 × 4 = 2 × Y → Y = 20.000/2 = 10.000. (Khớp chéo với câu 14 đề 1: cũng P = 2, nếu Y = 20.000 thì V = 8.)"),
53: ("D", "Cung tiền cố định ở 5.000. Cuối 2009 (MD2): cân bằng ở giá trị của tiền 0,875 → P = 1/0,875 = 1,143. Cuối 2010 (MD1): giá trị của tiền 0,5 → P = 2. Cầu tiền dịch TRÁI làm giá trị của tiền giảm, tức mức giá TĂNG. Lạm phát 2010 = (2 − 1,143)/1,143 = 0,75 = 75%."),
54: ("A", "Cổ tức mỗi cổ phiếu ≈ Yld% × Close. GenMills: 3,0% × 51,09 = $1,53; Microsoft: 2,6% × 35,67 = $0,93; Graco: 1,5% × 68,09 = $1,02; Hershey: 1,8% × 83,38 = $1,50. Cao nhất là GenMills."),
55: ("D", "Thặng dư ngân sách TĂNG → tiết kiệm quốc gia tăng → cung vốn vay dịch phải → lãi suất thực GIẢM từ 3% xuống 2%. Lãi suất thấp làm NCO TĂNG → cung đô la trên thị trường ngoại hối tăng → đô la MẤT GIÁ, tỷ giá thực giảm từ 0,75 xuống 0,5. Vậy tới 2% và 0,5 (ngược hoàn toàn với trường hợp tăng thâm hụt ở câu 24)."),
56: ("C", "Từ bảng 24-12: chi tiêu 2009 = $5.000 và CPI 2009 = 160. Quy về đô la 2011: 5.000 × (CPI 2011/160) = 5.670 → CPI 2011 = 5.670 × 160/5.000 = 181,44. Lạm phát 2011 = (181,44 − 168,0)/168,0 = 8,0%. Lãi suất danh nghĩa = lãi suất thực + lạm phát = 3% + 8% = 11%."),
57: ("B", "U-6 lấy tử số là 'tổng thất nghiệp + toàn bộ lao động gắn bó biên + người làm part-time vì lý do kinh tế' = 9,2 tr, và mẫu số là lực lượng lao động MỞ RỘNG (cộng thêm lao động gắn bó biên). Lao động gắn bó biên = 8,1 − 6,2 = 1,9 tr. Vậy U-6 = 9,2 / (100 + 1,9) = 9,2/101,9 = 9,0%. (9,2% là bẫy do chia cho 100 tr mà quên mở rộng mẫu số.)"),
58: ("B", "Xuất khẩu là phần BÁN RA nước ngoài, gồm cả hàng hoá và dịch vụ: $10 tỷ + $25 tỷ = $35 tỷ. ($60 tỷ = 40 + 20 là nhập khẩu; xuất khẩu ròng = 35 − 60 = −$25 tỷ.)"),
59: ("D", "Đường CUNG vốn vay bắt nguồn từ TIẾT KIỆM QUỐC GIA, mà tiết kiệm quốc gia = tiết kiệm tư nhân + tiết kiệm công. Vì vậy nó chịu ảnh hưởng của cả tiết kiệm công (A), tiết kiệm quốc gia (B) và quyết định của những người có thu nhập dư muốn tiết kiệm và cho vay (C). Cả ba đều đúng → D."),
60: ("A", "Bán tín phiếu cho Fed chỉ ĐỔI tài sản (tín phiếu → dự trữ), tiền gửi KHÔNG đổi nên dự trữ BẮT BUỘC cũng không đổi. Do đó toàn bộ $9.000 nhận được trở thành dự trữ vượt mức: dự trữ vượt mức mới = $18.000 + $9.000 = $27.000, và ngân hàng có thể cho vay đúng $27.000. (Tỷ lệ 9% là dữ kiện nhiễu vì tiền gửi không thay đổi.)"),
}


def q(s):
    return "'" + str(s).replace("'", "''") + "'"


def main():
    lines = [
        "-- ============================================================",
        "--  answers-exams.sql — Đáp án + lời giải chi tiết cho 120 câu",
        "--  TỰ ĐỘNG SINH bởi scripts/build_answers.py — đừng sửa tay.",
        "--",
        "--  CÁCH DÙNG (Supabase → SQL Editor → New query → Run):",
        "--    1. sql/schema.sql",
        "--    2. sql/migration-exams.sql",
        "--    3. sql/seed-exams.sql       (nạp câu hỏi)",
        "--    4. file này                 (nạp đáp án + lời giải)",
        "--",
        "--  Chạy lại an toàn: chỉ UPDATE theo (exam_code, question_no).",
        "--",
        "--  GHI CHÚ QUAN TRỌNG: đề PDF gốc KHÔNG kèm answer key, nên đáp",
        "--  án dưới đây là kết quả GIẢI TRỰC TIẾP. Những câu phụ thuộc chi",
        "--  tiết hình vẽ mà OCR chưa đọc chắc được đều có ghi chú",
        f"--  '{CHECK}' trong phần lời giải — hãy mở hình để xác nhận.",
        "-- ============================================================",
        "",
        "begin;",
        "",
    ]

    total = 0
    flagged = []
    for code, data in (("exam-v1", V1), ("exam-v2", V2)):
        lines.append(f"-- ── {code} ({len(data)} câu) ──")
        lines.append("update public.questions as t set")
        lines.append("  answer      = v.ans,")
        lines.append("  explanation = v.expl,")
        lines.append("  updated_at  = now()")
        lines.append("from (values")
        rows = []
        for no in sorted(data):
            ans, expl = data[no]
            assert ans in "ABCD", (code, no, ans)
            rows.append(f"  ({q(code)}, {no}, {q(ans)}, {q(expl)})")
            total += 1
            if CHECK in expl:
                flagged.append(f"{code} Q{no}")
        lines.append(",\n".join(rows))
        lines.append(") as v(code, no, ans, expl)")
        lines.append("where t.exam_code = v.code and t.question_no = v.no;")
        lines.append("")

    lines += [
        "commit;",
        "",
        "-- ============================================================",
        "--  Kiểm tra sau khi chạy",
        "-- ============================================================",
        "select",
        "  exam_code,",
        "  count(*)                                       as so_cau,",
        "  count(*) filter (where answer is not null)      as da_co_dap_an,",
        "  count(*) filter (where explanation is not null) as da_co_loi_giai",
        "from public.questions",
        "where exam_code is not null",
        "group by exam_code",
        "order by exam_code;",
        "",
        "-- Phân bố đáp án (dùng để phát hiện lệch bất thường)",
        "select exam_code, answer, count(*)",
        "from public.questions",
        "where exam_code is not null",
        "group by exam_code, answer",
        "order by exam_code, answer;",
        "",
        "-- Các câu cần đối chiếu lại với hình vẽ",
        "select exam_code, question_no, answer",
        "from public.questions",
        f"where explanation like '%{CHECK}%'",
        "order by exam_code, question_no;",
    ]

    DST.write_text("\n".join(lines), encoding="utf-8")

    dist = {}
    for data in (V1, V2):
        for ans, _ in data.values():
            dist[ans] = dist.get(ans, 0) + 1

    print(f"Da sinh {DST.relative_to(ROOT)}")
    print(f"  Tong so cau: {total}")
    print(f"  Phan bo dap an: {dict(sorted(dist.items()))}")
    print(f"  Can doi chieu hinh ({len(flagged)}): {', '.join(flagged)}")


if __name__ == "__main__":
    main()