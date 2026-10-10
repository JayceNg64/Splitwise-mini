# Cấu trúc thư mục backend — Splitwise-mini

Cập nhật ngày **09/10/2026** theo mã nguồn đã triển khai, thay thế cấu trúc đề xuất ban đầu. Backend đã có code và kiểm thử; kết nối Atlas thật cấu hình trong `.env`.

## 1. Công nghệ và phạm vi

Ứng dụng nằm trong `backend/`, dùng **Node.js 22.12+ + TypeScript + Express 5 + MongoDB Node.js Driver**. Zod kiểm tra request; Nodemailer gửi OTP khi dùng SMTP. Không dùng Mongoose; kiểu document nằm trong `database/types.ts`, truy vấn bằng driver MongoDB.

Đã có API OTP/phiên đăng nhập, nhóm/thành viên/lời mời, khoản chi, số dư, hai chế độ hoàn trả, xác nhận/từ chối, ảnh và báo cáo CSV. Dùng lại lõi `src/settlement.mjs` ở thư mục gốc. Frontend đã kết nối API, đăng nhập OTP và dùng dữ liệu MongoDB.

## 2. Cây thư mục thực tế

```text
Splitwise-mini/
├── src/
│   ├── settlement.mjs                 # Lõi chia tiền và gợi ý hoàn trả
│   └── settlement.d.mts               # Khai báo kiểu TypeScript
├── tests/                             # Kiểm thử thuật toán độc lập
├── frontend/                          # Giao diện React gọi API
└── backend/
    ├── src/
    │   ├── app.ts                     # Express, CORS, rate limit, routes/lỗi
    │   ├── server.ts                  # HTTP server và đóng kết nối khi dừng
    │   ├── config/
    │   │   └── env.ts                 # Kiểm tra biến môi trường
    │   ├── database/
    │   │   ├── client.ts              # MongoClient, collections, transaction
    │   │   ├── page.ts                # Phân trang và tổng kết quả cùng snapshot
    │   │   ├── types.ts               # Kiểu document MongoDB
    │   │   ├── indexes.ts             # Unique, partial, TTL và index truy vấn
    │   │   ├── check.ts               # Kiểm tra kết nối/replica set
    │   │   ├── migrate.ts             # Tạo indexes, chạy lại được
    │   │   └── seed.ts                # Nhóm/khoản chi mẫu khi phát triển
    │   ├── middleware/
    │   │   ├── authenticate.ts        # Bearer token và người dùng
    │   │   └── error-handler.ts       # Lỗi HTTP thống nhất
    │   ├── modules/
    │   │   ├── auth/
    │   │   │   ├── auth.routes.ts     # HTTP handlers OTP/me/logout
    │   │   │   ├── auth.schema.ts     # Kiểm tra email/OTP
    │   │   │   └── auth.service.ts    # OTP một lần, lượt thử, tạo phiên
    │   │   ├── groups/
    │   │   │   ├── groups.routes.ts   # Định tuyến các API theo nhóm
    │   │   │   ├── groups.controller.ts # Nhận request, gọi service, trả response
    │   │   │   ├── groups.schema.ts   # Nhóm/thành viên/vai trò
    │   │   │   ├── groups.service.ts  # Tạo/sửa nhóm, thành viên và quyền
    │   │   │   └── groups.repository.ts # Đọc sổ, transaction, chống trùng, phiên bản
    │   │   ├── members/
    │   │   │   └── invitations.service.ts # Tạo/nhận, liệt kê và thu hồi lời mời
    │   │   ├── expenses/
    │   │   │   ├── expenses.schema.ts # Chia đều, theo tiền hoặc trọng số
    │   │   │   ├── expenses.query.ts  # Tìm tên, lọc danh mục/ngày/trạng thái hủy
    │   │   │   └── expenses.service.ts # Thêm/sửa/hủy, kiểm tra quyền và tổng tiền
    │   │   ├── settlements/
    │   │   │   ├── settlements.schema.ts # Request phương án và hoàn trả
    │   │   │   └── settlements.service.ts # Pending, xác nhận/từ chối, phiên bản
    │   │   ├── attachments/
    │   │   │   └── attachments.service.ts # Kiểm tra và lưu ảnh vào MongoDB
    │   │   └── reports/
    │   │       └── reports.service.ts # Thống kê, lọc ngày, CSV
    │   ├── integrations/
    │   │   └── email.ts               # SMTP hoặc file thư phát triển
    │   └── shared/
    │       ├── crypto.ts              # Token, hash, HMAC, payload hash
    │       ├── errors.ts              # AppError, kiểm tra điều kiện
    │       ├── http.ts                # Parse ID và Idempotency-Key
    │       ├── permissions.ts         # Thành viên và owner/admin
    │       ├── schema.ts              # ID, email, tiền, ngày, phân trang
    │       ├── serialize.ts           # Chuyển _id thành id khi trả API
    │       └── settlement-core.ts     # Adapter gọi lõi tính toán
    ├── tests/
    │   └── api.test.ts                # API + MongoDB replica set tạm
    ├── tools/
    │   ├── setup.mjs                  # Tạo .env và AUTH_SECRET
    │   └── copy-core.mjs              # Đưa lõi .mjs vào bản build
    ├── .env.example                   # Cấu hình mẫu
    ├── .gitignore
    ├── package.json
    ├── package-lock.json
    ├── tsconfig.json
    ├── tsconfig.build.json
    └── README.md                      # Chạy, Atlas, Compass và hợp đồng API
```

`.env`, `.local/`, `node_modules/`, `dist/` và logs được bỏ qua trong Git. Bản build chứa JavaScript backend và bản sao lõi thuật toán, chạy bằng `npm start`.

## 3. Trách nhiệm và luồng dữ liệu

`routes` ánh xạ URL. `controller` đọc/kiểm tra request rồi gọi `service`. `service` xử lý nghiệp vụ, truy vấn collection MongoDB và gọi helper trong `groups.repository.ts`. Repository chứa phần dùng chung: đọc sổ nhất quán, quyền nhóm, transaction, chống trùng và phiên bản.

```text
Frontend/HTTP client → routes + authenticate → controller + schema
                    → service → repository helpers / collections → MongoDB
```

`database/` quản lý kết nối, kiểu document, indexes và seed. Code database nằm trong backend; database server ở Atlas hoặc replica set cục bộ. Chưa tạo riêng repository cho mọi collection: truy vấn đặc thù nằm trong service, truy vấn dùng chung nằm trong repository.

`groups.controller.ts` ghép API theo nhóm, gồm khoản chi/hoàn trả/báo cáo. Số dư và phương án dùng `shared/settlement-core.ts`, chưa cần thư mục `balances/` riêng. Các module nhỏ chưa tách controller/schema thành file riêng nếu chưa cần.

## 4. Database và tính nhất quán

| Collection | Trách nhiệm |
|---|---|
| `users`, `otps`, `sessions` | Email unique, HMAC OTP, hash token và hạn sử dụng |
| `groups` | Nhóm, thành viên, vai trò, phiên bản sổ |
| `expenses` | Tổng chi, payers/shares, kiểu chia, hủy mềm |
| `settlements` | Pending/confirmed/rejected và thông tin xác nhận |
| `invitations` | Email nhận, member liên kết, hash token, hạn và trạng thái |
| `activity` | Nhật ký có thời gian và dữ liệu trước/sau |
| `attachments` | Ảnh binary, người tạo và nhóm |
| `idempotency_receipts` | Kết quả commit để trả lại khi retry |

MongoDB cần replica set để transaction cập nhật nhiều collection. Mỗi thao tác ghi chạm group document để điều phối request đồng thời. Dữ liệu, nhật ký, phiên bản và receipt được commit cùng nhau; driver retry xung đột và kiểm tra lại nghiệp vụ.

Chỉ khoản chi có hiệu lực và hoàn trả `confirmed` chưa bị điều chỉnh đổi số dư. Cho phép nhiều pending thực tế; khai báo trùng cần xác nhận cảnh báo. Unique index cũ đã được gỡ trong migration. Chỉ người nhận được xác nhận/từ chối; cần `reviewedVersion` hiện tại khi xác nhận. Hoàn trả từng phần và trả thừa được phản ánh đầy đủ; trả thừa cần xác nhận cảnh báo. Điều chỉnh confirmed cần hai bên đồng thuận.

Tiền dùng số nguyên an toàn, VND theo đồng. Lõi phân bổ bảo toàn tổng; tổng báo cáo dùng `BigInt`, trả chuỗi số nguyên. Số dư/phương án đọc snapshot toàn sổ, bỏ khoản hủy và không tính pending/rejected.

## 5. API và xác thực

API có tiền tố `/api`. Xem đường dẫn, body và ví dụ trong [README backend](../backend/README.md#4-quy-ước-api).

- `auth/`: yêu cầu/xác minh OTP, người dùng hiện tại, đăng xuất.
- `groups/:groupId/...`: nhóm, thành viên, lời mời, khoản chi, số dư, hoàn trả, báo cáo, ảnh, nhật ký.
- `/invitations/accept`: nhận lời mời bằng tài khoản đúng email.
- API ghi nghiệp vụ cần `Idempotency-Key`; request sai schema bị từ chối.

Token gửi qua `Authorization: Bearer ...`. OTP hạn 5 phút, tối đa 5 lượt thử, gửi lại sau 60 giây. Phiên hạn 7 ngày. `MAIL_MODE=file` ghi thư thử vào `.local/mail/`; SMTP gửi email sau khi cấu hình. Production không cho dùng file mail.

## 6. Chạy và kiểm thử

Chạy trong `backend/`:

```sh
npm ci
npm run setup
# Điền MONGODB_URI thật trong .env trước khi chạy database/server.
npm run db:check
npm run db:migrate
npm run dev
```

Kiểm tra bằng `npm run typecheck`, `npm run build`, `npm test`. Kiểm thử API dùng MongoDB replica set tạm riêng, không dùng database Atlas của bạn. Kiểm thử thuật toán chạy `npm test` ở thư mục gốc. `db:seed` tạo dữ liệu mẫu trong development.

Cần cấu hình cluster Atlas và SMTP nếu dùng email thật; frontend đã sử dụng API. Lời mời trả token để chia sẻ thủ công. Backend không chuyển tiền ngân hàng. Xem giới hạn vận hành và hướng dẫn Compass trong [README backend](../backend/README.md).

Tham khảo: [Cấu trúc frontend](frontend-folder-structure.md), [quy tắc nghiệp vụ](../01-requirements/business-rules.md), [hai chế độ hoàn trả](settlement-modes.md).


## Bổ sung tuần 3

- `modules/auth/session.service.ts`: cấp phiên dùng chung cho đăng nhập Google; luồng truy cập khách/khôi phục bằng mã đã gỡ theo yêu cầu.
- `modules/auth/google.routes.ts`: Google OAuth với state, PKCE và cookie; cần cấu hình `.env` trước khi dùng.
- `modules/expenses/expenses.service.ts`: đề xuất, phiên bản, người trả chấp thuận; bản đang chờ tách khỏi bản có hiệu lực.
- `modules/settlements/adjustments.service.ts`: người gửi hủy pending và điều chỉnh confirmed qua hai bên.
- `modules/groups/lifecycle.service.ts`: đổi tên, ngừng hoạt động, chuyển owner, lưu trữ/mở lại.
- `shared/plan-worker.ts`: tính phương án ngoài luồng HTTP; controller quản lý job tạm để polling.
- `database/backup.ts`, `tools/backup.ts`: snapshot mã hóa và khôi phục vào database trống.
- Collection bổ sung: `oauth_states`. Xem tên chính xác trong `database/client.ts` và indexes.

Phân quyền tài chính theo báo cáo tuần 3: chỉ người tạo sửa/hủy khoản mình; chỉ người gửi khai báo và người nhận xác nhận hoàn trả. Owner/admin không làm thay. Xem [đối chiếu nghiệm thu](week3-compliance.md) và [hướng dẫn API](../backend/README.md).
