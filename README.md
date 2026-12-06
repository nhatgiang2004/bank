# Web app Dịch vụ Tiết kiệm – BĐ Thiệu Hoá

Web app thay cho AppSheet **THIEUHOA-NGANHANG**, dùng chung Google Sheet dữ liệu "CÁC DỊCH VỤ TIẾT KIỆM_THIỆU HOÁ 2024". Chạy trên Google Apps Script, đọc và ghi thẳng vào Sheet, nên AppSheet cũ vẫn chạy song song.

**Bản xem thử (dữ liệu mẫu, tên giả):** https://nhatgiang2004.github.io/bank/ — đăng nhập `NV0001` / `demo`.

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `apps-script/Code.gs` | Backend: đăng nhập, phân quyền, đọc/ghi các sheet, lưu ảnh hồ sơ vay vào Drive |
| `apps-script/Index.html` | Giao diện (một file). Chạy trên Apps Script thì dùng dữ liệu thật; mở ngoài Apps Script thì tự chuyển sang dữ liệu mẫu |
| `apps-script/appsscript.json` | Cấu hình dự án Apps Script (múi giờ VN, web app) |
| `index.html` | Bản sao giao diện cho GitHub Pages (bản xem thử) |
| `.github/workflows/deploy-apps-script.yml` | Tự đẩy code lên Apps Script khi có secrets |

## Cách 1: cài thủ công (khoảng 5 phút)

Web app đọc và ghi **trực tiếp** vào Google Sheet "CÁC DỊCH VỤ TIẾT KIỆM_THIỆU HOÁ 2024", nên dữ liệu dùng chung với AppSheet hiện tại. Không cần máy chủ riêng, không tốn phí.

1. Mở Google Sheet dữ liệu → menu **Tiện ích mở rộng → Apps Script**.
2. Trong trình soạn thảo:
   - Mở file `Code.gs`, xoá hết nội dung cũ, dán toàn bộ nội dung file [`apps-script/Code.gs`](apps-script/Code.gs).
   - Bấm dấu **+** cạnh "Tệp" → **HTML**, đặt tên đúng là `Index` (không có .html), dán toàn bộ nội dung file [`apps-script/Index.html`](apps-script/Index.html).
3. Bấm **Lưu** (Ctrl+S).
4. Bấm **Triển khai → Tùy chọn triển khai mới** → biểu tượng bánh răng → chọn **Ứng dụng web**:
   - *Thực thi dưới dạng*: **Tôi** (tài khoản chủ Sheet)
   - *Người có quyền truy cập*: **Bất kỳ ai** (việc đăng nhập do app kiểm tra bằng sheet DSNV)
5. Bấm **Triển khai**, cấp quyền khi được hỏi (Sheets và Drive). Sao chép **URL ứng dụng web**, gửi cho nhân viên hoặc lưu ra màn hình điện thoại.

Khi sửa mã sau này: **Triển khai → Quản lý các lần triển khai → Sửa → Phiên bản mới** để URL giữ nguyên.

> Script phải được tạo **từ trong Sheet** (bước 1) để tự nhận đúng Sheet. Nếu tạo script riêng ở script.google.com thì vào **Cài đặt dự án → Thuộc tính tập lệnh**, thêm `SPREADSHEET_ID` = mã Sheet (phần giữa `/d/` và `/edit` trong link Sheet).

## Cách 2: triển khai bằng clasp hoặc GitHub Actions

- Máy tính: cài Node.js, chạy `npm i -g @google/clasp@2.4.2`, `clasp login`, chép `.clasp.json.example` thành `.clasp.json` và điền `scriptId` (Cài đặt dự án → Mã tập lệnh), rồi `clasp push`.
- Tự động: trong GitHub repo vào **Settings → Secrets and variables → Actions**, thêm `CLASPRC_JSON` (nội dung file `~/.clasprc.json` sau khi `clasp login`), `SCRIPT_ID`, và tuỳ chọn `DEPLOYMENT_ID` (mã lần triển khai web app). Mỗi lần push thay đổi trong `apps-script/` lên `main`, workflow sẽ đẩy code và cập nhật web app. Chưa khai báo secrets thì workflow tự bỏ qua.

## Đăng nhập và phân quyền

- Đăng nhập bằng **MNV** (ví dụ NV0012) hoặc **Email**, mật khẩu là cột **MK** trong sheet DSNV.
- Nhân viên có Trangthai khác "Đang làm" sẽ bị chặn.
- `QuyenAppsheet = Admin` được dùng tất cả các mục.
- Người dùng thường: các cột **Quyenxem / Quyenthem / Quyensua / Quyenxoa** quyết định mục nào được xem, thêm, sửa, xoá (giữ nguyên cách ghi của AppSheet, các mục cách nhau bằng dấu phẩy). Tên ngắn kiểu "QUÀ TẶNG" vẫn được hiểu là "QUÀ TẶNG TKBD".
- Quyền được kiểm tra ở cả máy chủ, không chỉ ẩn nút trên giao diện.

## Các màn hình và sheet tương ứng

| Màn hình | Sheet | Chức năng |
|---|---|---|
| Phát sinh TKBĐ | DATAS_TKBD | Nhập THU/CHI/Chốt bàn giao, tự đọc số thành chữ, lọc theo ngày, tổng thu/chi |
| Quà tặng TKBĐ | TKBD_DATA_KM | Tìm theo tên/số sổ, lọc ngày, quà, trạng thái; thêm khách nhận quà; chặn trùng sổ cùng ngày; in phiếu nhận quà (đánh dấu File in = OK) |
| Báo cáo quà tặng | TKBD_DATA_KM | Danh sách khách nhận quà theo khoảng ngày (cột theo từng loại quà) và tổng hợp sử dụng quà theo ngày; in được |
| Vay cầm cố / Vay hưu trí | TH_VAYCAMCO + CT_VAYCAMCO, TH_VAYHUUTRI + CT_VAYHUUTRI | Hồ sơ khách + chụp/tải ảnh từng loại giấy tờ theo danh mục, đếm số giấy tờ đủ/thiếu |
| Dashboard | DATAS_TKBD, TKBD_DATA_KM | Tổng thu, chi, chênh lệch, số khách nhận quà; biểu đồ theo tháng, theo quà, chương trình, nhân viên |
| Danh sách nhân viên | DSNV | Thêm/sửa nhân viên, mật khẩu, phân quyền |
| Chương trình quà tặng | CHUONG_TRINH | Chương trình "Có hiệu lực" được chọn sẵn khi nhập quà |
| Danh mục quà tặng | TKBD_QUA_TANG | Danh sách quà dùng trong form và báo cáo |
| Danh mục vay cầm cố / hưu trí | DM_VAYCAMCO, DM_VAYHUUTRI | Các loại giấy tờ và nhóm |
| Bảng lãi suất | LAI_SUAT_TKBD | Xem/sửa lãi suất theo kỳ hạn |

Các sheet trung gian của AppSheet (XL_TIETKIEM, TIETKIEMBC, DATA_LOC, XL_BC_QUA_TANG_TKBD, CT_SỬ_DỤNG_QUÀ, TH SỬ DỤNG QUÀ TKBĐ, IN PHIẾU, CHON_NGAY_TKBD) không bị web app ghi vào; báo cáo được tính trực tiếp từ dữ liệu gốc. AppSheet cũ vẫn chạy song song bình thường.

## Ảnh hồ sơ vay

Ảnh được thu nhỏ trên điện thoại (tối đa 1600px) rồi lưu vào thư mục Drive **WEBAPP_HO_SO_VAY** của chủ Sheet, ở chế độ riêng tư. Cột "Hình ảnh" lưu mã file Drive; chỉ xem được qua web app khi đã đăng nhập.

## Lưu ý bảo mật

Mật khẩu đang lưu dạng chữ thường trong cột MK (giống AppSheet). Nên đổi các mật khẩu đơn giản như "1" và hạn chế người được mở Sheet gốc.
