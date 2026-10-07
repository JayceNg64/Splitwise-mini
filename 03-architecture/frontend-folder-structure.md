# Cấu trúc thư mục frontend — Splitwise-mini

Cập nhật ngày **07/10/2026** theo mã nguồn hiện tại. Tài liệu này mô tả cấu trúc đã triển khai, thay thế cây thư mục đề xuất ban đầu.

## 1. Công nghệ và phạm vi

Ứng dụng nằm trong `frontend/`, có `package.json` và bộ kiểm thử riêng. Frontend dùng **React + TypeScript + Vite**, React Router, **CSS thuần** và font Inter cài cục bộ; hiện chưa dùng Tailwind CSS.

Đã có giao diện cho 15 màn hình Figma và một trang danh sách khoản chi bổ sung. Thư mục `pages/` có **16 file**; form thêm/sửa khoản chi dùng chung và trang gom tiền dùng lại phần hiển thị phương án hoàn trả. Các file gộp cũ `AuthPages.tsx`, `OverviewPages.tsx`, `GroupPages.tsx`, `ExpensePages.tsx`, `SettlementPages.tsx` đã được thay bằng các file màn hình riêng.

Đây là frontend demo: quản lý nhóm, khoản chi, số dư, hoàn trả, xác nhận và báo cáo trên dữ liệu lưu trong trình duyệt. Giao diện đăng nhập email/OTP đã có, nhưng chưa kết nối dịch vụ xác thực hoặc backend.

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
    │   │   ├── providers.tsx          # DemoProvider, cập nhật và lưu dữ liệu demo
    │   │   └── layouts/
    │   │       ├── AppLayout.tsx       # Sidebar, topbar, tìm kiếm, menu điện thoại
    │   │       └── DemoMemberPicker.tsx # Dropdown chọn thành viên xem demo
    │   ├── pages/
    │   │   ├── WelcomePage.tsx         # Chào mừng và lựa chọn đăng nhập
    │   │   ├── EmailLoginPage.tsx      # Nhập email
    │   │   ├── OtpPage.tsx             # Nhập/gửi lại mã, báo lỗi và giới hạn lượt thử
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
    │   │   │   └── demo.ts            # Tạo bộ dữ liệu demo ban đầu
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
    └── README.md                      # Hướng dẫn chạy và phạm vi demo
```

`node_modules/`, `dist/`, `*.tsbuildinfo`, `.env` và `test-results/` được bỏ qua trong Git theo `frontend/.gitignore`. Chúng không nằm trong cây mã nguồn cần commit.

## 3. Đường dẫn và file màn hình

Routes được khai báo trực tiếp trong `src/app/App.tsx`. `/` chuyển đến `/welcome`; đường dẫn không tồn tại hiển thị giao diện lỗi ngay trong `App.tsx`.

| Đường dẫn | File trong `src/pages/` | Chức năng |
|---|---|---|
| `/welcome` | `WelcomePage.tsx` | Chào mừng, lựa chọn đăng nhập |
| `/login` | `EmailLoginPage.tsx` | Nhập email để thử luồng OTP |
| `/login/otp` | `OtpPage.tsx` | Nhập và gửi lại mã demo |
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

- `app/` quản lý điều hướng, bố cục và trạng thái chung. `DemoMemberPicker` chọn thành viên để thử luồng nghiệp vụ, không phải cơ chế xác thực.
- `pages/` ghép giao diện, giữ trạng thái form/bộ lọc/modal và gọi thao tác dữ liệu. Hiện nhiều form vẫn nằm trực tiếp trong file màn hình.
- `features/groups/types.ts` chứa các kiểu nghiệp vụ chung; `demo.ts` cung cấp dữ liệu khởi tạo. Dữ liệu mặc định có 5 khoản chi với tổng 6.435.000 ₫ và số dư nhất quán.
- `features/settlements/ledger.ts` gọi trực tiếp lõi `src/settlement.mjs` ở thư mục gốc để chia tiền, tính số dư và phương án. Adapter cũng kiểm tra lưu/hủy khoản chi, khai báo, xác nhận hoặc từ chối hoàn trả; tăng phiên bản sổ khi cần.
- `shared/ui/index.tsx` cung cấp thành phần dùng chung và `ScreenContext` chọn icon theo màn hình. Các icon trỏ tới `public/figma/`, không phụ thuộc URL Figma tạm thời khi ứng dụng chạy.
- `shared/lib/` xử lý định dạng tiền/ngày và xuất CSV. Báo cáo giữ khoản đã hủy để đối soát nhưng loại khỏi tổng chi; nhật ký thay đổi cũ chưa có thời điểm nên hiển thị riêng ngoài bộ lọc ngày.

Tiền dùng số nguyên `amountMinor` theo đồng VND. Tổng phần người trả và phần phải chịu phải bằng tổng khoản chi. Chỉ hoàn trả `confirmed` thay đổi số dư; `pending` và `rejected` không được tính. Phương án gắn phiên bản sổ, hỗ trợ hoàn trả từng phần và kiểm tra lại khi sổ thay đổi. Chế độ gom yêu cầu người dùng chọn người gom, hiển thị riêng bước thu/phân phối và phạm vi chứng nhận tối ưu.

## 5. Lưu trữ và giao diện sáng/tối

| Dữ liệu | Vị trí | Khóa |
|---|---|---|
| Nhóm, thành viên, khoản chi, hoàn trả, nhóm/người đang xem | `localStorage` | `splitwise-mini.demo.v1` |
| Lựa chọn sáng/tối | `localStorage` | `splitwise-mini.theme` |
| Email cho luồng OTP demo | `sessionStorage` | `splitwise-demo-email` |

`public/theme-init.js` chọn theme đã lưu, hoặc theme hệ điều hành ở lần mở đầu, trước khi React hiển thị. `ThemeToggle.tsx` chuyển theme qua `data-theme` trên phần tử `<html>` và lưu lựa chọn. `theme.css` điều chỉnh màu cho trang, form, bảng, trạng thái và dropdown.

Luồng OTP demo là `/login` → `/login/otp` → `/groups`, với mã thử **482190**, 5 lượt thử và gửi lại sau 30 giây. Không có email được gửi hoặc tài khoản được xác thực thật. Dữ liệu lưu riêng theo hostname và trình duyệt.

## 6. Kiểm tra và phần tích hợp còn lại

Chạy trong `frontend/`:

```sh
npm ci
npm run dev
npm run build
npm test
```

`npm run build` kiểm tra TypeScript và tạo bản build Vite. `npm test` chạy Vitest với `ledger.test.ts` và `csv.test.ts`. Bộ kiểm thử lõi thuật toán ở thư mục gốc chạy riêng bằng `npm test` tại thư mục gốc.

Chưa có thư mục HTTP client, các file `*.api.ts`, hook dữ liệu API, backend, Google OAuth, dịch vụ OTP hoặc lời mời thật. Khi tích hợp backend, cần thay nguồn dữ liệu trong provider bằng API và thực thi kiểm tra quyền, phiên bản sổ, chống trùng cùng lưu giao dịch nguyên tử phía máy chủ. Các thư mục hoặc file API bổ sung chỉ nên đưa vào cây này sau khi được triển khai.

Giao diện được dựng từ design context của 11 màn hình và ảnh người dùng cung cấp cho 4 màn hình còn lại. Các ảnh trong `artifacts/` phục vụ kiểm tra giao diện; chúng không phải tài nguyên để dựng màn hình.

Tham khảo: [Hướng dẫn frontend](../frontend/README.md), [quy tắc nghiệp vụ](../01-requirements/business-rules.md), [hai chế độ hoàn trả](settlement-modes.md).
