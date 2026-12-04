# Cấu trúc thư mục frontend — Splitwise-mini

Cập nhật ngày **09/10/2026** theo mã nguồn hiện tại. Tài liệu này mô tả cấu trúc đã triển khai, thay thế cây thư mục đề xuất ban đầu.

## 1. Công nghệ và phạm vi

Ứng dụng nằm trong `frontend/`, có `package.json` và bộ kiểm thử riêng. Frontend dùng **React + TypeScript + Vite**, React Router, **CSS thuần** và font Play cài cục bộ, có bộ ký tự tiếng Việt; hiện chưa dùng Tailwind CSS.

Đã có giao diện cho 15 màn hình Figma và các trang danh sách khoản chi, nhận lời mời bổ sung. Thư mục `pages/` có **17 file**; form thêm/sửa khoản chi dùng chung và trang gom tiền dùng lại phần hiển thị phương án hoàn trả. Các file gộp cũ `AuthPages.tsx`, `OverviewPages.tsx`, `GroupPages.tsx`, `ExpensePages.tsx`, `SettlementPages.tsx` đã được thay bằng các file màn hình riêng.

Frontend đã kết nối backend Express và MongoDB cho đăng nhập OTP, nhóm, lời mời, khoản chi, hoàn trả và báo cáo. Dữ liệu nghiệp vụ được tải từ API.

## 2. Cây thư mục thực tế

Các thư mục có nhiều tài nguyên SVG, ảnh kiểm tra hoặc dữ liệu thiết kế được rút gọn bằng `…`.

```text
Splitwise-mini/
├── src/
│   ├── settlement.mjs                 # Lõi chia tiền và tính phương án hoàn trả
│   └── settlement.d.mts               # Khai báo kiểu để frontend TypeScript sử dụng
├── tests/                             # Kiểm thử lõi thuật toán
├── 03-architecture/
│   └── frontend-folder-structure.md   # Tài liệu này
└── frontend/
    ├── public/
    │   ├── favicon.svg                # Biểu tượng trên tab trình duyệt
    │   ├── theme-init.js              # Áp dụng sáng/tối trước khi React hiển thị
    │   └── figma/
    │       └── … .svg                 # Icon gốc tải về từ Figma
    ├── src/
    │   ├── app/
    │   │   ├── App.tsx                # Routes, GroupScope, thông báo và cuộn trang
    │   │   ├── providers.tsx          # AppProvider, phiên đăng nhập và dữ liệu API
    │   │   └── layouts/
    │   │       └── AppLayout.tsx       # Sidebar, topbar, tìm kiếm, menu điện thoại
    │   ├── pages/
    │   │   ├── WelcomePage.tsx         # Chào mừng và lựa chọn đăng nhập
    │   │   ├── EmailLoginPage.tsx      # Nhập email
    │   │   ├── OtpPage.tsx             # Nhập/gửi lại mã, báo lỗi và giới hạn lượt thử
    │   │   ├── JoinPage.tsx            # Nhận lời mời sau khi đăng nhập
    │   │   ├── GroupsPage.tsx          # Danh sách và thống kê các nhóm
    │   │   ├── CreateGroupPage.tsx     # Tạo nhóm và thành viên ban đầu
    │   │   ├── GroupOverviewPage.tsx   # Tổng quan chi tiêu của nhóm
    │   │   ├── MembersPage.tsx         # Thành viên, vai trò và khu vực lời mời
    │   │   ├── ExpensesPage.tsx        # Danh sách, tìm kiếm và lọc khoản đã hủy
    │   │   ├── ExpenseFormPage.tsx     # Form dùng chung cho thêm và sửa khoản chi
    │   │   ├── ExpenseDetailPage.tsx   # Chi tiết, lịch sử và hủy khoản chi
    │   │   ├── BalancesPage.tsx        # Sổ số dư, giải thích và tải sổ CSV
    │   │   ├── SettlementPlanPage.tsx  # Phương án hoàn trả ít lần chuyển nhất
    │   │   ├── CollectorPlanPage.tsx   # Phương án gom qua một người được chọn
    │   │   ├── SettlementFormPage.tsx  # Khai báo hoàn trả từng phần, ảnh đính kèm
    │   │   ├── PendingPage.tsx         # Xác nhận hoặc từ chối khoản đang chờ
    │   │   └── ReportsPage.tsx         # Bộ lọc, thống kê, biểu đồ, lịch sử và CSV
    │   ├── features/
    │   │   ├── auth/
    │   │   │   └── AuthView.tsx        # Bố cục chung của chào mừng, email và OTP
    │   │   ├── groups/
    │   │   │   ├── types.ts           # Member, Expense, Settlement, Group, DemoState
    │   │   │   ├── api.ts             # Đọc ledger/nhật ký và ánh xạ API
    │   │   │   └── demo.ts            # Dữ liệu mẫu dùng trong kiểm thử
    │   │   ├── expenses/
    │   │   │   └── ExpenseList.tsx     # Danh sách khoản chi và ánh xạ icon danh mục
    │   │   ├── balances/
    │   │   │   └── BalanceList.tsx     # Danh sách số dư dùng ở tổng quan
    │   │   └── settlements/
    │   │       └── ledger.ts          # Adapter gọi lõi thuật toán và thao tác sổ
    │   ├── shared/
    │   │   ├── ui/
    │   │   │   ├── index.tsx          # Button, Badge, Notice, Card, Field, Avatar…
    │   │   │   ├── figma-assets.json  # Ánh xạ màn hình/icon sang SVG cục bộ
    │   │   │   └── ThemeToggle.tsx     # Nút mặt trăng/mặt trời, lưu lựa chọn
    │   │   └── lib/
    │   │       ├── api.ts             # HTTP, phiên, idempotency và tải file
    │   │       ├── useApi.ts          # Tải dữ liệu, hủy request và retry
    │   │       ├── money.ts           # Đọc tiền nguyên, định dạng tiền và ngày
    │   │       ├── csv.ts             # Escape CSV, BOM UTF-8, chống công thức
    │   │       └── download.ts        # Tạo và tải file CSV trong trình duyệt
    │   ├── styles/
    │   │   ├── tokens.css             # Font và biến màu cơ bản
    │   │   ├── globals.css            # Bố cục, thành phần chung và responsive
    │   │   ├── details.css            # Kiểu chi tiết cho trang, OTP, dropdown…
    │   │   └── theme.css              # Biến màu và kiểu cho chế độ tối
    │   ├── main.tsx                   # Khởi tạo React, router, provider và CSS
    │   └── vite-env.d.ts              # Kiểu môi trường Vite
    ├── tests/
    │   ├── api.test.ts                # Retry chống trùng và phiên đăng nhập
    │   ├── ledger.test.ts             # Kiểm thử thao tác sổ, chia tiền, hoàn trả
    │   └── csv.test.ts                # Kiểm thử định dạng và nội dung CSV
    ├── design/
    │   ├── assets.json                # Danh sách tài nguyên nguồn từ Figma
    │   └── 15-….txt                   # Design context đã lưu của 11 màn hình
    ├── artifacts/
    │   └── … .png                     # Ảnh kiểm tra desktop/mobile, OTP, chế độ tối
    ├── tools/
    │   └── download-assets.mjs        # Script tải tài nguyên thiết kế
    ├── .gitignore                     # Bỏ qua thư viện, build, .env và file tạm
    ├── index.html                     # Trang gốc, favicon và khởi tạo theme
    ├── package.json                   # Phụ thuộc và các lệnh dev/build/test
    ├── package-lock.json              # Khóa phiên bản phụ thuộc
    ├── tsconfig.json                  # Cấu hình TypeScript
    ├── vite.config.ts                 # Cấu hình Vite và React
    └── README.md                      # Hướng dẫn chạy và phạm vi tích hợp
```

`node_modules/`, `dist/`, `*.tsbuildinfo`, `.env` và `test-results/` được bỏ qua trong Git theo `frontend/.gitignore`. Chúng không nằm trong cây mã nguồn cần commit.

## 3. Đường dẫn và file màn hình

Routes được khai báo trực tiếp trong `src/app/App.tsx`. `/` chuyển đến `/welcome`; đường dẫn không tồn tại hiển thị giao diện lỗi ngay trong `App.tsx`.

| Đường dẫn | File trong `src/pages/` | Chức năng |
|---|---|---|
| `/welcome` | `WelcomePage.tsx` | Chào mừng, lựa chọn đăng nhập |
| `/login` | `EmailLoginPage.tsx` | Nhập email nhận OTP |
| `/login/otp` | `OtpPage.tsx` | Nhập và gửi lại OTP thật |
| `/join#token=...` | `JoinPage.tsx` | Nhận lời mời đúng email |
| `/groups` | `GroupsPage.tsx` | Danh sách và thống kê nhóm |
| `/groups/new` | `CreateGroupPage.tsx` | Tạo nhóm |
| `/groups/:groupId` | `GroupOverviewPage.tsx` | Tổng quan nhóm |
| `/groups/:groupId/members` | `MembersPage.tsx` | Thành viên và vai trò |
| `/groups/:groupId/expenses` | `ExpensesPage.tsx` | Danh sách khoản chi |
| `/groups/:groupId/expenses/new` | `ExpenseFormPage.tsx` | Thêm khoản chi |
| `/groups/:groupId/expenses/:expenseId` | `ExpenseDetailPage.tsx` | Chi tiết và hủy khoản chi |
| `/groups/:groupId/expenses/:expenseId/edit` | `ExpenseFormPage.tsx` | Sửa khoản chi bằng form dùng chung |
| `/groups/:groupId/balances` | `BalancesPage.tsx` | Sổ số dư và giải thích |
| `/groups/:groupId/settlements` | `SettlementPlanPage.tsx` | Gợi ý hoàn trả ít lần chuyển nhất |
| `/groups/:groupId/settlements/collector` | `CollectorPlanPage.tsx` | Gợi ý gom qua một người |
| `/groups/:groupId/settlements/new` | `SettlementFormPage.tsx` | Khai báo hoàn trả |
| `/groups/:groupId/pending` | `PendingPage.tsx` | Khoản chờ xác nhận |
| `/groups/:groupId/reports` | `ReportsPage.tsx` | Lịch sử, thống kê và CSV |

`GroupScope` trong `App.tsx` đồng bộ nhóm theo URL và chuyển về danh sách nếu nhóm không tồn tại. `CollectorPlanPage` dùng lại `SettlementPlanPage` với chế độ gom tiền. Ba màn hình đăng nhập dùng chung `features/auth/AuthView.tsx`.

## 4. Trách nhiệm và luồng dữ liệu

- app/providers.tsx quản lý tài khoản, tải nhóm và ledger, gọi API ghi rồi tải lại dữ liệu. Thành viên đang thao tác được suy ra từ userId đăng nhập.
- app/App.tsx bảo vệ trang riêng tư, giữ đường dẫn lời mời qua đăng nhập và kiểm tra nhóm theo URL.
- pages/ giữ form, bộ lọc và trạng thái tải/lỗi. Phương án hoàn trả và báo cáo lấy từ API; số dư hiển thị có thể tính từ snapshot ledger bằng lõi chung.
- features/groups/api.ts ánh xạ ledger và lịch sử từ backend.
- shared/lib/api.ts gửi bearer token, timeout 20 giây và Idempotency-Key; retry cùng thao tác sau lỗi mạng/5xx giữ key trong bộ nhớ trang. Phản hồi 401 của phiên cũ không xóa phiên mới.
- shared/lib/useApi.ts hủy yêu cầu khi đổi tài nguyên và cung cấp thao tác thử lại.
- Backend xác thực quyền, kiểm tra phiên bản sổ và ghi transaction. Frontend hiển thị lỗi khi sổ đã thay đổi để người dùng xem lại.

Chỉ khoản chi có hiệu lực và hoàn trả confirmed chưa bị điều chỉnh thay đổi số dư. Link mời dùng fragment #token=... và được chia sẻ thủ công. Người nhận phải đăng nhập đúng email. Dùng nút Làm mới để lấy thay đổi của người khác; chưa có realtime.

## 5. Lưu trữ và sáng/tối

| Dữ liệu | Vị trí |
|---|---|
| Nhóm, thành viên, khoản chi, hoàn trả và nhật ký | MongoDB qua API |
| Token phiên hiện tại | sessionStorage: splitwise.session.token |
| Email, hạn gửi lại OTP, đường dẫn quay lại | sessionStorage: splitwise.login.email / retryAt / returnTo |
| Lựa chọn sáng/tối | localStorage: splitwise-mini.theme |

Theme được áp dụng trước khi React hiển thị qua public/theme-init.js. Phiên backend có hạn 7 ngày, token theo tab; đăng xuất thu hồi phiên máy chủ. OTP có hạn 5 phút, tối đa 5 lần thử, gửi lại sau 60 giây. Không có OTP mặc định.

## 6. Kiểm tra

Trong frontend chạy npm run build và npm test. Trong backend chạy npm run test:e2e để kiểm tra trình duyệt với API và MongoDB tạm, không dùng dữ liệu Atlas hay gửi email thật. Bộ E2E cần Google Chrome và dependencies của cả hai thư mục; lưu ảnh trong frontend/artifacts/integration/.

Các bài test frontend kiểm tra sổ, CSV và HTTP client. Backend có bộ kiểm thử API riêng; lõi thuật toán có npm test ở thư mục gốc. Google OAuth đã tích hợp, chờ cấu hình client thật; email lời mời vẫn chia sẻ thủ công.

Tham khảo: [Hướng dẫn frontend](../frontend/README.md), [cấu trúc backend](backend-folder-structure.md), [hai chế độ hoàn trả](settlement-modes.md).


Bổ sung tuần 3: `OAuthPage.tsx` (callback Google); `ActivityLog.tsx` (lịch sử trước/sau). `MembersPage` quản lý mô tả, tên, vai trò, lifecycle và lời mời email. `ExpenseDetailPage` xử lý chấp thuận đề xuất; `PendingPage` xử lý điều chỉnh hai bên. `useApi` theo dõi job phương án trả 202. Các request báo cáo dùng revision để xuất đúng snapshot.
