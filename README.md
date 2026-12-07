# Web app Dịch vụ Tiết kiệm – BĐ Thiệu Hoá

Web app thay cho AppSheet **THIEUHOA-NGANHANG**, dùng chung Google Sheet dữ liệu "CÁC DỊCH VỤ TIẾT KIỆM_THIỆU HOÁ 2024". Chạy trên Google Apps Script, đọc và ghi thẳng vào Sheet, nên AppSheet cũ vẫn chạy song song.

**Bản xem thử (dữ liệu mẫu, tên giả):** https://nhatgiang2004.github.io/bank/ — đăng nhập `NV0001` / `demo`.

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `apps-script/Code.gs` | Backend: đăng nhập, phân quyền, đọc/ghi các sheet, lưu ảnh hồ sơ vay vào Drive |
| `apps-script/Index.html` | Giao diện (một file). Chạy trên Apps Script hoặc GitHub Pages (khi đã khai báo link /exec) thì dùng dữ liệu thật; chưa khai báo thì chạy dữ liệu mẫu |
| `apps-script/appsscript.json` | Cấu hình dự án Apps Script (múi giờ VN, web app) |
| `index.html` | Bản sao giao diện cho GitHub Pages, tự đồng bộ từ `apps-script/Index.html` |
| `config.js` | Link web app `/exec` để GitHub Pages dùng dữ liệu thật |
| `.github/workflows/sync-pages.yml` | Tự chép Index.html ra index.html khi đẩy code |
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

## Chạy trên GitHub Pages với dữ liệu thật

Trang https://nhatgiang2004.github.io/bank/ dùng chung giao diện với Apps Script. Khi mở ngoài Apps Script, trang gọi Code.gs qua link web app `/exec` (hàm `doPost`), nên dữ liệu vẫn đọc ghi thẳng vào Google Sheet và vẫn đăng nhập bằng tài khoản trong DSNV.

Khi dùng GitHub Pages, dự án Apps Script **chỉ cần Code.gs** (và appsscript.json), không cần Index.html. Mở link `/exec` sẽ tự chuyển sang trang GitHub Pages; link `/exec` chỉ là máy chủ dữ liệu.

Làm một lần:
1. Trong Apps Script, dán Code.gs bản mới (có `doPost`), vào **Triển khai > Quản lý bản triển khai > bút chì > Phiên bản mới > Triển khai**. Bản triển khai phải đặt *Thực thi với tư cách: Tôi* và *Người có quyền truy cập: Bất kỳ ai*.
2. Chép **URL ứng dụng web** (kết thúc bằng `/exec`).
3. Trên GitHub mở file `config.js`, bấm bút chì, dán link vào `window.LPB_API = '…'`, rồi **Commit changes**. Sau khoảng 1 phút, trang GitHub Pages dùng dữ liệu thật cho mọi người.

Cách khác không cần sửa file: gửi cho nhân viên link `https://nhatgiang2004.github.io/bank/?api=<link /exec>` (trình duyệt nhớ link này), hoặc bấm **Kết nối dữ liệu thật** ở màn hình đăng nhập rồi dán link.

Tự động: mỗi lần `apps-script/Index.html` thay đổi trên nhánh main, workflow **Sync GitHub Pages** chép nó ra `index.html` ở gốc nên trang Pages luôn chạy bản mới nhất. Riêng Code.gs vẫn phải dán vào Apps Script và triển khai Phiên bản mới (hoặc dùng workflow clasp ở Cách 2). Nếu Code.gs đổi mà chưa triển khai lại, trang sẽ báo rõ là máy chủ đang chạy bản cũ.

### Tốc độ tải

- Từ bản 1.9.0, app làm như AppSheet: sau khi đăng nhập tải **một lần** bảng Phát sinh và Quà tặng (nén, khoảng 300 KB) về trình duyệt, lưu vào máy (IndexedDB). Mọi lọc, tìm kiếm, báo cáo, số liệu Trang chủ tính ngay trên máy, không gọi máy chủ. Cứ 1 phút app hỏi máy chủ có thay đổi không; thao tác lưu/xoá nhận luôn dữ liệu mới trong cùng lệnh.

- Máy chủ (Code.gs) đọc mỗi sheet một lần rồi lưu đệm: danh mục 10 phút, dữ liệu phát sinh 2 phút. Thêm/sửa/xoá qua app thì bỏ đệm ngay. Sửa trực tiếp trên Google Sheet sẽ hiện trong app sau tối đa 2 phút (danh mục 10 phút).
- Trình duyệt giữ kết quả 2 phút nên chuyển qua lại giữa các menu không phải chờ, và lần mở sau hiện ngay bằng dữ liệu khởi động đã lưu, đồng thời cập nhật ở nền.

### Điện thoại

Trên điện thoại app có thanh menu dưới, bảng hiển thị dạng thẻ, nút thêm mới nổi ở góc phải và hộp thoại toàn màn hình. Khi "Thêm vào màn hình chính", icon là logo khai báo trong Cấu hình chung (chưa có logo thì dùng icon đồng xu theo màu app).

### Cảnh báo phiên bản mới

Trang GitHub Pages tự kiểm tra bản mới mỗi 10 phút và mỗi khi quay lại tab. Khi có bản mới, đầu trang hiện danh sách chức năng thay đổi cùng nút **Cập nhật ngay** (tải bản mới) hoặc **Để sau**. Nếu Code.gs trên máy chủ cũ hơn bản giao diện cần (hằng `SERVER_MIN` trong Index.html), tài khoản Admin thấy thêm cảnh báo kèm link Code.gs mới.

## Đăng nhập và phân quyền

- Đăng nhập bằng **MNV** (ví dụ NV0012) hoặc **Email**, mật khẩu là cột **MK** trong sheet DSNV. Có nút **Hiện/Ẩn** mật khẩu.
- **Ghi nhớ đăng nhập**: phiên đăng nhập giữ 30 ngày và lần sau điền sẵn mã nhân viên. Nếu không tick, phiên giữ 12 giờ. Phiên dùng chung cho mọi tab, nên mở menu sang **tab mới** (Ctrl + bấm, chuột giữa, hoặc chuột phải → Mở trong tab mới) vẫn vào thẳng màn hình đó.
- Nhân viên có Trangthai khác "Đang làm" bị chặn ngay, kể cả khi đang đăng nhập.

| | Admin | Nhân viên (User) |
|---|---|---|
| Các chức năng nghiệp vụ, báo cáo, danh mục | Tất cả | Chỉ các ô được tick trong bảng phân quyền |
| Sửa, xoá bản ghi | Mọi bản ghi | Chỉ bản ghi do chính mình nhập |
| Danh sách nhân viên, mật khẩu, phân quyền | Có | Không |
| In phiếu nhận quà | Có | Có (khi được xem Quà tặng TKBĐ) |
| Tự đổi mật khẩu (Tài khoản của tôi) | Có | Có |

- Admin phân quyền trong **Danh sách nhân viên → Sửa**: chọn vai trò, tick Xem/Thêm/Sửa/Xoá cho từng chức năng. Nút **Áp dụng mẫu nhân viên** tick sẵn: xem mọi chức năng (trừ Danh sách nhân viên); thêm, sửa, xoá ở Phát sinh TKBĐ, Quà tặng TKBĐ, Vay cầm cố, Vay hưu trí.
- Quyền vẫn lưu ở 4 cột Quyenxem / Quyenthem / Quyensua / Quyenxoa như AppSheet, nên AppSheet cũ đọc được. Thay đổi quyền có hiệu lực trong vòng 2 phút.
- Quyền được kiểm tra ở máy chủ, không chỉ ẩn nút trên giao diện.

## Các màn hình và sheet tương ứng

| Màn hình | Sheet | Chức năng |
|---|---|---|
| Phát sinh TKBĐ | DATAS_TKBD | Nhập THU/CHI/Chốt bàn giao, tự đọc số thành chữ, lọc theo ngày, tổng thu/chi |
| Quà tặng TKBĐ | TKBD_DATA_KM | Tìm theo tên/số sổ, lọc ngày, quà, trạng thái; thêm khách nhận quà; chặn trùng sổ cùng ngày; in phiếu nhận quà (đánh dấu File in = OK) |
| Báo cáo quà tặng | TKBD_DATA_KM | Danh sách khách nhận quà theo khoảng ngày (cột theo từng loại quà) và tổng hợp sử dụng quà theo ngày; in được |
| Vay cầm cố / Vay hưu trí | TH_VAYCAMCO + CT_VAYCAMCO, TH_VAYHUUTRI + CT_VAYHUUTRI | Hồ sơ khách + chụp/tải ảnh từng loại giấy tờ theo danh mục, đếm số giấy tờ đủ/thiếu |
| Dashboard | DATAS_TKBD, TKBD_DATA_KM | Tổng thu, chi, chênh lệch, số khách nhận quà; biểu đồ theo tháng, theo quà, chương trình, nhân viên |
| *Các mục dưới đây nằm trong menu **Hệ thống**, chia theo tab* | | |
| Danh sách nhân viên | DSNV | Thêm/sửa nhân viên, mật khẩu, phân quyền |
| Chương trình quà tặng | CHUONG_TRINH | Chương trình "Có hiệu lực" được chọn sẵn khi nhập quà |
| Danh mục quà tặng | TKBD_QUA_TANG | Danh sách quà dùng trong form và báo cáo |
| Danh mục vay cầm cố / hưu trí | DM_VAYCAMCO, DM_VAYHUUTRI | Các loại giấy tờ và nhóm |
| Bảng lãi suất | LAI_SUAT_TKBD | Bảng giống bản in của bưu điện (4 mức lãi, ô tô vàng, ngày áp dụng); nhập từ ảnh, sửa trực tiếp hoặc dán từ Excel rồi ghi đè |
| Cấu hình chung | CAU_HINH | Logo (link hoặc tải ảnh), tên ứng dụng, tên đơn vị, bố cục màu (mặc định vàng cam LPB); xem phiên bản và lịch sử thay đổi |
| Mẫu phiếu nhận quà | CAU_HINH | Sửa đơn vị, quốc hiệu, tiêu đề, nội dung, chữ ký, cỡ chữ của phiếu; xem trước trực tiếp |

Các sheet trung gian của AppSheet (XL_TIETKIEM, TIETKIEMBC, DATA_LOC, XL_BC_QUA_TANG_TKBD, CT_SỬ_DỤNG_QUÀ, TH SỬ DỤNG QUÀ TKBĐ, IN PHIẾU, CHON_NGAY_TKBD) không bị web app ghi vào; báo cáo được tính trực tiếp từ dữ liệu gốc. AppSheet cũ vẫn chạy song song bình thường.

## Ảnh hồ sơ vay

Ảnh được thu nhỏ trên điện thoại (tối đa 1600px) rồi lưu vào thư mục Drive **WEBAPP_HO_SO_VAY** của chủ Sheet, ở chế độ riêng tư. Cột "Hình ảnh" lưu mã file Drive; chỉ xem được qua web app khi đã đăng nhập.

## Lưu ý bảo mật

Mật khẩu đang lưu dạng chữ thường trong cột MK (giống AppSheet). Nên đổi các mật khẩu đơn giản như "1" và hạn chế người được mở Sheet gốc.

## Bảng lãi suất

Sheet **LAI_SUAT_TKBD** dùng cấu trúc mới, mỗi dòng một kỳ hạn:

| STT | Kỳ hạn | Lãi cuối kỳ | Bậc thang 100tr-dưới 300tr | Ưu tiên 300tr-dưới 1 tỷ | Ưu tiên từ 5 tỷ | Nổi bật | Ngày áp dụng | Ghi chú |
|---|---|---|---|---|---|---|---|---|

- Lãi ghi dạng số %/năm (4.55). Ô trống là không áp dụng.
- **Nổi bật**: các cột tô vàng, ví dụ `1,2,3,4` (1 = Lãi cuối kỳ … 4 = Từ 5 tỷ). Kỳ hạn có ô nổi bật hiện chữ đỏ.
- **Ngày áp dụng** giống nhau ở mọi dòng; **Ghi chú** (dòng chữ đỏ dưới bảng) ghi ở dòng đầu.
- Dòng **Không kỳ hạn**: lãi tiền gửi không kỳ hạn, ghi ở cột Lãi cuối kỳ.

Lần đầu mở mục Bảng lãi suất, app báo sheet đang theo cấu trúc cũ; Admin bấm **Chuyển sang cấu trúc mới** để nạp bảng áp dụng từ 19/11/2026, kiểm tra rồi bấm **Ghi đè**. Nếu AppSheet cũ còn dùng bảng này, vào AppSheet → Data → LAI_SUAT_TKBD → *Regenerate structure*.

**Nhập từ ảnh:** bấm *Nhập từ ảnh bảng lãi suất*, chọn ảnh bảng lãi mới. App đọc ảnh bằng Claude (mô hình `claude-opus-5-5`), hiện bảng kết quả cạnh ảnh gốc để kiểm tra, sửa từng ô nếu cần, rồi bấm **Ghi đè bảng lãi suất**. Toàn bộ sheet LAI_SUAT_TKBD được thay bằng bảng mới. Để dùng tính năng này:

1. Tạo khoá API tại https://platform.claude.com (mục API keys).
2. Trong Apps Script: **Cài đặt dự án → Thuộc tính tập lệnh → Thêm** `ANTHROPIC_API_KEY` = khoá vừa tạo.

Chưa có khoá thì vẫn cập nhật được bằng **Sửa bảng** hoặc **Dán từ Excel**. Mỗi lần đọc ảnh tốn một ít phí API (vài trăm đồng đến vài nghìn đồng).

## Mẫu phiếu nhận quà

Vào **Hệ thống → Mẫu phiếu nhận quà**. Các trường dữ liệu: `{TEN_KH}`, `{SO_SO}`, `{NGAY_GUI}`, `{SO_TIEN}`, `{SO_TIEN_CHU}`, `{KY_HAN}`, `{CHUONG_TRINH}`, `{QUA_TANG}`, `{THANG_NAM}`, `{NGAY_IN}`, `{NHAN_VIEN}` (tự in đậm). Viết `**chữ**` để in đậm. Mẫu lưu ở sheet **CAU_HINH** (app tự tạo), áp dụng ngay cho mọi lần in phiếu.

## Logo, bố cục màu và phiên bản

Trang chủ hiển thị luôn số liệu tổng quan (thẻ Tổng thu, Chênh lệch, Tổng chi, Khách nhận quà và biểu đồ) cho người có quyền DASHBOARD; menu Dashboard riêng đã bỏ. Phiếu nhận quà có thể dùng logo riêng: Hệ thống > Mẫu phiếu nhận quà > dòng **Logo riêng trên phiếu** (để trống thì dùng logo của app).


- **Bố cục màu**: chọn trong Cấu hình chung, gồm Vàng cam LPB (khuyến nghị, mặc định), Xanh mực, Xanh lá, Đỏ mận. Bấm chọn để xem thử ngay; bấm *Lưu cấu hình* để áp dụng cho mọi người, kể cả màn hình đăng nhập.

- **Hệ thống → Cấu hình chung**: dán link logo (ảnh `https://` hoặc link chia sẻ Google Drive để chế độ “Bất kỳ ai có đường liên kết”), hoặc bấm *Tải ảnh logo lên* (ảnh được thu nhỏ còn 256px và lưu trong sheet CAU_HINH). Có thể đổi tên ứng dụng và tên đơn vị.
- Logo hiện ở màn hình đăng nhập, đầu menu và góc trên trái phiếu nhận quà (bỏ tick *In logo* trong Mẫu phiếu nếu không muốn in).
- **Phiên bản** hiện ở màn hình đăng nhập, cuối menu (bấm vào để xem lịch sử thay đổi) và trong Tài khoản của tôi. Số phiên bản nằm ở hằng `APP_VERSION` trong cả `Code.gs` và `Index.html`; nếu hai file lệch nhau, tab Cấu hình chung sẽ cảnh báo.

## Xử lý khi app đứng ở "Đang tải…"

Từ bản 1.4.1, app không còn đứng yên: quá 45–60 giây không có phản hồi sẽ hiện khung lỗi với nút **Tải lại** và **Xoá phiên và tải lại**. Nếu vẫn gặp:

1. Kiểm tra **Code.gs** và **Index.html** trong dự án Apps Script đều là bản mới nhất (dòng `APP_VERSION` ở hai file phải giống nhau).
2. Sau khi dán code, vào **Triển khai > Quản lý bản triển khai > (bút chì) > Phiên bản: Phiên bản mới > Triển khai**. Nếu không làm bước này, link `/exec` vẫn chạy code cũ.
3. Trong trình soạn Apps Script chọn hàm **kiemTra** rồi bấm **Chạy**. Nhật ký thực thi cho biết có mở được Google Sheet không, mỗi sheet có bao nhiêu dòng và khởi động thử có lỗi gì.
4. Nếu trình duyệt đăng nhập nhiều tài khoản Google cùng lúc, `google.script.run` có thể không trả lời: mở link trong cửa sổ ẩn danh.
