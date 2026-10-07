# Frontend Splitwise-mini

React + TypeScript + Vite, CSS thuần và font Inter lưu cục bộ. Màu sắc, bố cục và icon lấy từ [file Figma](https://www.figma.com/design/V402JMb1QwN1eU7FEVZnUl/Splitwise-mini?node-id=0-1).

## Chạy và kiểm tra

Yêu cầu Node.js 22.12 trở lên. Chạy trong thư mục `frontend/`:

```sh
npm ci
npm run dev
npm run build
npm test
```

Mở URL do Vite hiển thị (mặc định http://127.0.0.1:5173), chọn **Khám phá bản demo**.
Kiểm thử thuật toán gốc: chạy `npm test` trong thư mục cha.

## Đã triển khai

- Trang chào mừng, email và OTP. Luồng demo `/login` → `/login/otp` → `/groups`; mã thử **482190**, hỗ trợ nhập/dán mã, báo lỗi, 5 lượt thử và gửi lại sau 30 giây. Không gửi email hay xác thực tài khoản thật.
- Danh sách nhóm, tạo nhóm, thêm thành viên theo tên và đổi vai trò trong bản demo.
- Tổng quan nhóm, danh sách và tìm kiếm khoản chi, chi tiết, sửa và hủy khoản chi có lưu lịch sử.
- Nhiều người thanh toán; chọn nhóm con chịu chi; chia đều, theo số tiền hoặc trọng số; bảo toàn phần đồng lẻ.
- Sổ số dư của mọi thành viên, giải thích bốn thành phần tạo nên số dư và tải sổ CSV.
- Hai chế độ hoàn trả: ít lần chuyển nhất và gom qua thành viên được người dùng chọn; hiển thị đúng phạm vi chứng nhận tối ưu.
- Khai báo hoàn trả từng phần, ảnh đính kèm cục bộ (tối đa 1 MB), xác nhận hoặc từ chối có lý do.
- Chỉ người nhận trong phiên demo được xác nhận. Giao dịch chờ không đổi số dư; kiểm tra lại giao dịch khi phiên bản sổ thay đổi; chặn người gửi khai báo thêm khi còn khoản đang chờ.
- Báo cáo theo khoảng ngày, trung bình/người, danh mục lớn nhất, biểu đồ theo ngày, tỷ lệ danh mục, lọc giao dịch và CSV tiếng Việt. Giữ khoản đã hủy trong lịch sử nhưng loại khỏi tổng chi; chặn xuất khi khoảng ngày không hợp lệ. Nhật ký thay đổi cũ chưa có thời điểm nên hiển thị riêng, không áp dụng bộ lọc ngày.
- Giao diện thích ứng điện thoại, menu thu gọn, dữ liệu giữ sau khi tải lại trang.
- Chế độ sáng/tối: nút mặt trăng/mặt trời ở thanh trên cùng và trang đăng nhập. Lưu lựa chọn trong `splitwise-mini.theme`; lần mở đầu dùng chế độ của hệ điều hành.

## Phạm vi demo và phần còn lại

Chưa có backend, Google OAuth, gửi email/OTP, dịch vụ lời mời, đồng bộ nhiều người hoặc kiểm tra ngân hàng. Bộ chọn thành viên trên đầu trang chỉ dùng thử luồng xác nhận, không phải cơ chế đăng nhập hay bảo mật. Dữ liệu lưu dưới khóa `splitwise-mini.demo.v1` trong localStorage; mỗi hostname/trình duyệt có dữ liệu riêng. Không dùng bản này làm sổ sản xuất nhiều người.

Figma có 15 màn hình. Đã lấy design context chi tiết và ảnh của 11 màn hình, lưu phần tham chiếu tại `design/`. Bốn màn hình còn lại được triển khai theo ảnh chụp người dùng cung cấp ngày 07/10/2026 (MCP vẫn bị giới hạn). Đối chiếu theo ảnh, không khẳng định khớp từng pixel với thông số Figma:

| Node | Màn hình | Trạng thái frontend |
|---|---|---|
| `15:16316` | Nhập và gửi lại OTP | Đã dựng, tương tác demo; chưa kết nối API xác thực |
| `15:16402` | Tổng quan các nhóm | Đã dựng thống kê, thẻ nhóm và điều hướng thành viên |
| `15:17185` | Sổ và giải thích số dư | Đã dựng bảng sổ, giải thích, chú giải và tải CSV |
| `15:18131` | Lịch sử thống kê và CSV | Đã dựng thống kê, biểu đồ, lịch sử, bộ lọc và xuất CSV |

Phần demo bổ sung nhãn trạng thái, chọn thành viên, input và bộ chọn người gom để thao tác được. Số liệu mẫu dùng một sổ nhất quán (5 khoản chi, tổng 6.435.000 ₫, Minh +875.000 ₫, Lan +200.000 ₫, Huy −500.000 ₫, An −575.000 ₫); không sao chép các số liệu minh họa mâu thuẫn giữa các frame.

## Tổ chức mã

- `src/app/`: router, layout và provider dữ liệu demo.
- `src/pages/`: 16 file màn hình (15 màn hình thiết kế và trang danh sách khoản chi bổ sung). Form thêm/sửa khoản chi dùng chung; hai chế độ hoàn trả dùng lại phần hiển thị phương án.
- `src/features/`: kiểu dữ liệu, dữ liệu mẫu, thành phần nghiệp vụ và thao tác sổ.
- `src/features/settlements/ledger.ts`: adapter gọi trực tiếp module `../src/settlement.mjs` của repository; không sao chép thuật toán.
- `src/shared/`: UI, xử lý tiền và CSV.
- `src/styles/`: token và responsive CSS.
- `public/figma/`: icon SVG gốc, chạy không phụ thuộc URL Figma tạm thời.
- `tests/`: kiểm thử luồng sổ, kiểm tra tiền và CSV.

Khi có backend, thay provider demo bằng API; chuyển kiểm tra quyền, chống trùng và kiểm tra phiên bản sổ sang giao dịch nguyên tử phía máy chủ. Không dùng dữ liệu localStorage làm nguồn xác thực.

## Đối chiếu file màn hình

| File trong `src/pages/` | Đường dẫn |
|---|---|
| `WelcomePage.tsx` | `/welcome` |
| `EmailLoginPage.tsx` | `/login` |
| `OtpPage.tsx` | `/login/otp` |
| `GroupsPage.tsx` | `/groups` |
| `CreateGroupPage.tsx` | `/groups/new` |
| `GroupOverviewPage.tsx` | `/groups/:groupId` |
| `MembersPage.tsx` | `/groups/:groupId/members` |
| `ExpensesPage.tsx` | `/groups/:groupId/expenses` |
| `ExpenseFormPage.tsx` | `/groups/:groupId/expenses/new`, `/groups/:groupId/expenses/:expenseId/edit` |
| `ExpenseDetailPage.tsx` | `/groups/:groupId/expenses/:expenseId` |
| `BalancesPage.tsx` | `/groups/:groupId/balances` |
| `SettlementPlanPage.tsx` | `/groups/:groupId/settlements` |
| `CollectorPlanPage.tsx` | `/groups/:groupId/settlements/collector` |
| `SettlementFormPage.tsx` | `/groups/:groupId/settlements/new` |
| `PendingPage.tsx` | `/groups/:groupId/pending` |
| `ReportsPage.tsx` | `/groups/:groupId/reports` |
