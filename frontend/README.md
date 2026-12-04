# Frontend Splitwise-mini

React + TypeScript + Vite, React Router, CSS thuần và font Play cục bộ, có bộ ký tự tiếng Việt. Giao diện gọi backend Express; dữ liệu nghiệp vụ lưu trong MongoDB.

## Chạy ứng dụng

Yêu cầu Node.js 22.12+. Cấu hình và chạy backend theo [hướng dẫn backend](../backend/README.md), sau đó chạy trong thư mục frontend:

```sh
npm ci
npm run dev
```

Mở URL Vite hiển thị (mặc định http://127.0.0.1:5173), nhập email và mã OTP nhận được. Với MAIL_MODE=file, đọc thư trong backend/.local/mail; với MAIL_MODE=smtp, kiểm tra hộp thư email. OTP có hạn 5 phút, tối đa 5 lượt thử, gửi lại sau 60 giây. Không có mã đăng nhập mặc định.

Vite dev và preview chuyển tiếp /api tới http://127.0.0.1:3001. Có thể đặt VITE_API_URL theo .env.example để dùng API khác; backend phải cho phép origin của frontend. Khi triển khai bản build, cấu hình reverse proxy /api hoặc URL API phù hợp. Không đặt mật khẩu SMTP hoặc URI MongoDB trong biến VITE_*.

## Chức năng đã kết nối

- Đăng nhập OTP, lấy tài khoản hiện tại, bảo vệ trang riêng tư và đăng xuất thu hồi phiên.
- Danh sách nhóm, tạo nhóm, thêm thành viên, phân quyền; danh sách, tạo và thu hồi lời mời.
- Nhận lời mời bằng /join#token=...; giữ đường dẫn qua bước đăng nhập, chỉ đúng email được chấp nhận. Link được chia sẻ thủ công, chưa tự gửi email lời mời.
- Tạo, sửa, hủy khoản chi; nhiều người trả; chia đều, trọng số hoặc số tiền; tìm kiếm và phân trang.
- Số dư, hai phương án hoàn trả từ API; khai báo hoàn trả từng phần; tải ảnh PNG/JPEG tối đa 2 MiB.
- Chỉ người nhận được xác nhận hoặc từ chối; sổ thay đổi phải xem lại; khoản chờ chưa đổi số dư.
- Báo cáo theo ngày, biểu đồ và CSV từ backend; khoản hủy được giữ trong lịch sử nhưng không cộng tổng chi.
- Giao diện desktop/mobile và sáng/tối.

Sau thao tác ghi, ứng dụng tải lại dữ liệu từ backend. Khi người khác cập nhật, dùng nút **Làm mới** để lấy dữ liệu mới; chưa có cập nhật thời gian thực. Backend kiểm tra quyền và phiên bản sổ ngay cả khi giao diện đang cũ. Đã tích hợp Google OAuth, chờ Client ID/Secret trong backend. Chưa có kết nối ngân hàng.

## Trạng thái và tổ chức mã

- src/app/providers.tsx: AppProvider quản lý tài khoản, nhóm, phiên và thao tác API.
- src/shared/lib/api.ts: HTTP, bearer token, timeout, lỗi, tải file và Idempotency-Key. Retry cùng thao tác trong phiên trang giữ key khi lỗi mạng/5xx; tải lại toàn trang sẽ mất bộ nhớ retry.
- src/shared/lib/useApi.ts: tải tài nguyên, hủy request khi đổi trang và thử lại.
- src/features/groups/api.ts: đọc ledger/nhật ký và chuyển dữ liệu API thành kiểu dùng trên giao diện.
- src/pages/: 17 file màn hình, gồm trang nhận lời mời JoinPage.
- src/features/settlements/ledger.ts: adapter dùng lõi thuật toán chung để tính toán hiển thị; backend quyết định kết quả ghi dữ liệu.
- src/features/groups/demo.ts: dữ liệu mẫu cho kiểm thử, không khởi tạo dữ liệu người dùng.

Token nằm trong sessionStorage (splitwise.session.token); nhóm và khoản chi không lưu vào localStorage. Theme vẫn dùng localStorage (splitwise-mini.theme). Phiên backend có hạn 7 ngày; đóng tab sẽ mất token lưu theo tab. API trả 401 cho phiên hiện tại sẽ đưa người dùng về đăng nhập.

## Kiểm thử

```sh
npm run build
npm test
```

Build kiểm tra TypeScript và tạo dist. Vitest kiểm tra thuật toán sổ, CSV và HTTP client (retry chống trùng, hết phiên, phản hồi cũ).

Trong thư mục backend, chạy npm run test:e2e để kiểm tra giao diện với API và MongoDB replica set tạm. Cần cài dependencies của cả frontend/backend và Google Chrome. Bộ kiểm thử dùng email giả lập, không gửi email thật hoặc ghi Atlas. Ảnh kết quả nằm trong frontend/artifacts/integration/.

Thiết kế tham khảo [Figma](https://www.figma.com/design/V402JMb1QwN1eU7FEVZnUl/Splitwise-mini?node-id=0-1); design/ lưu nguồn tham chiếu, public/figma/ chứa icon cục bộ.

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

| `JoinPage.tsx` | `/join#token=...` |


Các luồng tuần 3: đăng nhập email OTP 5 phút; `/oauth` hoàn tất Google. Người trả duyệt phiên bản khoản chi tại chi tiết; trang Chờ duyệt hỗ trợ hủy khai báo và điều chỉnh hoàn trả hai bên. Quản lý nhóm có mô tả, đổi tên thành viên, vai trò chủ nhóm/quản trị viên/thành viên, ngừng/kích hoạt, chuyển owner và lưu trữ/mở lại. Báo cáo có phần chịu theo thành viên, phân trang 20 dòng, CSV theo snapshot và lịch sử trước/sau. Trả vượt/trùng cần xác nhận cảnh báo. Job tính lâu được client polling tự động.

Để kiểm thử Google cục bộ dùng `http://localhost:5173` nhất quán và cấu hình callback qua Vite proxy như [backend README](../backend/README.md#9-cấu-hình-đăng-nhập-google).

Đã gỡ trang `/access` và chức năng tạo link khách/chỉ xem không cần đăng nhập theo yêu cầu ngày 10/10/2026. Thành viên nhận lời mời qua email. Vai trò hiện hành: chủ nhóm, quản trị viên và thành viên; API không còn cho gán viewer.
