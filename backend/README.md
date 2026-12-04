# Backend Splitwise-mini

Backend **Express 5 + TypeScript + MongoDB**, dùng MongoDB Node.js Driver chính thức. Code kết nối và truy vấn database nằm trong backend; lõi chia tiền dùng lại từ `../src/settlement.mjs`.

Đã có API OTP/phiên đăng nhập, nhóm/thành viên/lời mời, khoản chi, số dư, hai chế độ hoàn trả, xác nhận/từ chối, ảnh và báo cáo CSV. Frontend đã gọi API và sử dụng dữ liệu MongoDB.

## 1. Chuẩn bị MongoDB Atlas

Compass là ứng dụng xem/quản lý dữ liệu. Cài Compass hoặc đăng nhập Atlas chưa tạo ra database server cho backend.

1. Trong Atlas, tạo project nếu chưa có, sau đó tạo cluster **Free/M0**, ví dụ tên `splitwise-mini`.
2. Tạo **Database User** với mật khẩu riêng và quyền đọc/ghi database `splitwise_mini`. Tài khoản này khác tài khoản đăng nhập website Atlas.
3. Trong **Network Access**, thêm IP hiện tại của máy chạy backend.
4. Chọn **Connect → Drivers → Node.js**, sao chép connection string và thay username/password. Ký tự đặc biệt trong mật khẩu khi đưa vào URI phải được URL-encode.
5. Điền URI vào `MONGODB_URI` trong `.env`; giữ `MONGODB_DB=splitwise_mini`.

Ví dụ minh họa, không phải thông tin kết nối thật:

```dotenv
MONGODB_URI=mongodb+srv://<db-user>:<encoded-password>@<cluster-host>/?retryWrites=true&w=majority
MONGODB_DB=splitwise_mini
```

Nguồn: [Tạo cluster Free](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/), [kết nối ứng dụng Node.js](https://www.mongodb.com/docs/atlas/driver-connection/).

Backend dùng transaction nhiều collection nên cần **replica set**, Atlas đáp ứng điều này. Nếu dùng MongoDB trên máy, phải khởi tạo replica set; standalone chưa đủ. Xem [MongoDB transactions](https://www.mongodb.com/docs/drivers/node/v6.x/crud/transactions/).

## 2. Chạy backend

Yêu cầu Node.js **22.12+**. Chạy trong thư mục `backend/`:

```powershell
npm ci
npm run setup
```

`setup` tạo `.env` từ `.env.example`, sinh `AUTH_SECRET` ngẫu nhiên, không ghi đè file đã tồn tại. Điền `MONGODB_URI` thật trong `.env`. URI mặc định dành cho replica set cục bộ; cần thay khi dùng Atlas. `.env` và `.local/` được bỏ qua trong Git.

```powershell
npm run db:check
npm run db:migrate
npm run dev
```

API ở `http://127.0.0.1:3001/api`; kiểm tra bằng `GET /api/health`. Server cũng tạo/kiểm tra indexes khi khởi động. `db:migrate` tạo indexes và bỏ unique index cũ giới hạn một pending mỗi người gửi. Không sửa dữ liệu tài chính cũ: khoản chi không có trường `effective` vẫn được xem là bản có hiệu lực trước khi nâng cấp.

Trong Compass, chọn **New Connection** và dùng cùng URI để xem database `splitwise_mini`. Collections xuất hiện khi backend tạo indexes/lưu dữ liệu.

```powershell
npm run build
npm start
```

Bản build trong `dist/` gồm JavaScript backend và bản sao lõi `dist/src/settlement.mjs`, không cần TypeScript runtime.

## 3. Đăng nhập OTP

Mặc định `MAIL_MODE=file`: thư được ghi vào `backend/.local/mail/*.json` để phát triển, **không gửi email thật**. File thư chứa OTP để người phát triển đọc; database chỉ lưu HMAC. API không trả mã và server không in OTP ra log.

```http
POST /api/auth/otp/request
Content-Type: application/json

{ "email": "ban@example.com" }
```

Lấy OTP trong file thư mới nhất rồi xác minh:

```http
POST /api/auth/otp/verify
Content-Type: application/json

{ "email": "ban@example.com", "code": "<6 chữ số trong thư>", "name": "Tên bạn" }
```

Kết quả có `accessToken`, `expiresAt`, `user`. Dùng header `Authorization: Bearer <accessToken>` cho API riêng tư. OTP có hạn 5 phút, tối đa 5 lượt thử, gửi lại sau 60 giây. Phiên có hạn 7 ngày, database chỉ lưu SHA-256 token. `POST /api/auth/logout` thu hồi phiên hiện tại. Hạn được kiểm tra khi đọc, không phụ thuộc lúc MongoDB dọn TTL.

Để gửi email thật, đặt `MAIL_MODE=smtp` và cấu hình `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`. Cổng 587 thường dùng `SMTP_SECURE=false` với STARTTLS; cổng 465 thường dùng `true`. Production bắt buộc SMTP. Luồng SMTP đã được kiểm tra gửi OTP thật và người nhận xác nhận nhận được ngày 09/10/2026. Chạy `npm run mail:check` để kiểm tra kết nối/xác thực mà không gửi thư; khởi động lại backend sau khi đổi `.env`.

## 4. Quy ước API

- Mọi API ghi nghiệp vụ cần `Idempotency-Key`, dài 8–128 ký tự gồm chữ/số và `._:-`. Dùng UUID mới cho mỗi thao tác; retry giữ cùng key/payload. Dùng key cũ với payload khác trả `409 IDEMPOTENCY_CONFLICT`. OTP/logout không cần header này.
- User ID khác member ID. Trong phần chia và hoàn trả dùng **member ID** trong nhóm.
- Tiền là số nguyên `amountMinor`, VND tính theo đồng, trong giới hạn số nguyên an toàn JavaScript.
- Khoản chi tạo/sửa/hủy chỉ tăng `ledgerVersion` khi bản thay đổi được chấp thuận và có hiệu lực. Xác nhận hoàn trả hoặc chấp thuận điều chỉnh cũng tăng phiên bản. Pending/từ chối không đổi số dư hoặc phiên bản. Thêm/liên kết thành viên cũng tăng phiên bản. `revision` là số nội bộ điều phối ghi đồng thời.
- Danh sách nhận `limit` (mặc định 30, tối đa 100), `offset` (mặc định 0).
- Lỗi: `{ "error": { "code": "STALE_LEDGER", "message": "..." } }`; lỗi schema có thêm `fields`.

Các đường dẫn trong bảng có tiền tố `/api`. Ký hiệu `G` là `/groups/:groupId`.

| API                                        | Chức năng/body                                                    |
| ------------------------------------------ | ----------------------------------------------------------------- |
| `GET /auth/me`, `POST /auth/logout`        | Người dùng hiện tại, đăng xuất                                    |
| `GET /groups`                              | Danh sách nhóm có quyền truy cập                                  |
| `POST /groups`                             | `{name, kind?, currency?: "VND", members?: [{name}]}`             |
| `GET G`, `PATCH G`                         | Thông tin nhóm; owner/admin sửa `{name?, kind?, description?, expectedVersion}`                  |
| `GET G/ledger`                             | Snapshot nhóm, khoản chi, hoàn trả và phiên bản                   |
| `GET G/members`, `POST G/members`          | Danh sách; owner/admin thêm `{name}`                              |
| `PATCH G/members/:memberId/role`           | Owner đổi `{role: "admin" hoặc "member", expectedVersion}`        |
| `POST G/invitations`                       | Owner/admin tạo `{email, memberId?}`                              |
| `POST /invitations/accept`                 | Người nhận đúng email chấp nhận `{token}`                         |
| `GET G/expenses`                           | Danh sách; lọc `canceled=true/false`                              |
| `POST G/expenses`                          | Thêm khoản chi theo ví dụ dưới                                    |
| `GET G/expenses/:expenseId`                | Chi tiết và tối đa 100 nhật ký gần nhất                           |
| `PATCH G/expenses/:expenseId`              | Cùng body thêm khoản chi, cập nhật đầy đủ nội dung                |
| `POST G/expenses/:expenseId/cancel`        | Hủy mềm `{expectedVersion, reason}`                                       |
| `GET G/balances`                           | Số dư và phiên bản                                                |
| `GET G/settlements/plan`                   | `mode=min-transfers` mặc định; `mode=collector` cần `collectorId` |
| `GET G/settlements`                        | Danh sách; lọc `status=pending/confirmed/rejected`                |
| `POST G/settlements`                       | Người gửi khai báo theo ví dụ dưới                                |
| `POST G/settlements/:settlementId/confirm` | Người nhận xác nhận `{reviewedVersion}`                           |
| `POST G/settlements/:settlementId/reject`  | Người nhận từ chối `{reason}`                                     |
| `POST G/attachments`                       | `{name, mimeType, base64}`                                        |
| `GET G/attachments/:attachmentId`          | Thành viên tải ảnh                                                |
| `GET G/reports`, `GET G/reports/export`    | JSON/CSV; lọc `from/to` ngày `YYYY-MM-DD`, gồm cả hai đầu         |
| `GET G/activity`                           | Nhật ký có phân trang                                             |

Thành viên chưa có tài khoản vẫn được chia tiền. Khi mời người đó, truyền `memberId` để giữ nguyên lịch sử. Lời mời có hạn 7 ngày, chỉ đúng email được nhận; phát hành lại thu hồi token cũ cho email/member đó. API trả token để chia sẻ thủ công, **chưa tự gửi email lời mời**. Không có API xóa thành viên có lịch sử.

Mọi thành viên đã đăng nhập được tạo khoản chi. Chỉ người tạo được sửa/hủy khoản mình tạo; owner/admin không được sửa/hủy hộ. Người tạo phải là một người trả. Khoản chi chỉ có hiệu lực khi mọi người trả chấp thuận đúng phiên bản. Sửa tài chính cần xác nhận hợp các người trả cũ và mới; từ chối/rút đề xuất giữ nguyên bản có hiệu lực. Người chỉ xem không ghi dữ liệu. Chỉ người gửi khai báo hoàn trả của mình. Người nhận phải liên kết tài khoản và chỉ người nhận được xác nhận/từ chối; owner/admin không xác nhận thay.

### Khoản chi

```json
{
  "title": "Ăn tối",
  "amountMinor": 300000,
  "date": "2026-10-08",
  "category": "Ăn uống",
  "payers": [{ "memberId": "<UUID A>", "amountMinor": 300000 }],
  "split": "equal",
  "participantIds": ["<UUID A>", "<UUID B>", "<UUID C>"],
  "expectedVersion": 1
}
```

`split=amount`: thay `participantIds` bằng `shares: [{memberId, amountMinor}]`. `split=weighted`: thay bằng `weights: [{memberId, weight}]`, trọng số nguyên không âm, tổng dương. Người trả không nhất thiết chịu phần chi. Tổng trả và tổng phần chia phải bằng tổng khoản chi. PATCH dùng cùng body đầy đủ; backend tự tính shares khi chia đều/trọng số.

### Hoàn trả

```json
{
  "from": "<member UUID người gửi>",
  "to": "<member UUID người nhận>",
  "amountMinor": 50000,
  "date": "2026-10-08",
  "note": "Hoàn trả một phần",
  "ledgerVersion": 2
}
```

Có thể thêm `attachmentId` từ API upload. Ảnh PNG/JPEG/WebP tối đa 2 MiB; `base64` thuần không có tiền tố data URL. Kiểm tra loại ảnh bằng chữ ký file, không phải dịch vụ quét nội dung.

Cho phép nhiều giao dịch thực tế đang chờ. Trùng người gửi, người nhận, số tiền và ngày cần `acknowledgeDuplicate: true`; trả vượt số dư nợ cần `acknowledgeOverpayment: true`. Phương án trả kèm `pendingSettlements` để giao diện nhắc xử lý khoản chờ. Người nhận xác nhận với `reviewedVersion` bằng phiên bản hiện tại; nếu sổ đổi phải xem lại rồi gửi phiên bản mới. Hoàn trả từng phần/trả thừa được phản ánh đầy đủ theo giao dịch xác nhận; ứng dụng không tự chuyển tiền.

### Báo cáo

`totalExpenseMinor`, `totalConfirmedSettlementMinor`, `byCategory[].amountMinor` trả **chuỗi số nguyên** để cộng nhiều khoản lớn không mất chính xác. `currentBalances` luôn là số dư toàn sổ hiện tại, không lọc theo ngày. Bộ lọc ngày áp dụng ngày nghiệp vụ của khoản chi/hoàn trả. Khoản hủy vẫn có trong danh sách/CSV, không cộng vào tổng chi.

### Bổ sung API ngày 09/10/2026

- `GET /api/groups/:groupId/invitations`: owner/admin xem lời mời, lọc `status=pending|accepted|revoked|expired`, có `limit/offset`. Không trả token hoặc hash token. `expired` được suy ra từ hạn của lời mời pending.
- `POST /api/groups/:groupId/invitations/:invitationId/revoke`: owner/admin thu hồi lời mời pending (kể cả hết hạn), body `{}`, cần `Idempotency-Key`. Ghi nhật ký, không đổi số dư/ledgerVersion. Lời mời đã nhận hoặc đã thu hồi trả `409`; retry cùng key trả kết quả cũ. Nhận và thu hồi đồng thời chỉ một thao tác thành công.
- `GET /api/groups/:groupId/expenses` nhận thêm `q` tìm chuỗi trong tên, không phân biệt hoa/thường; ký tự regex được hiểu là văn bản. `category` khớp chính xác; `from/to` lọc ngày nghiệp vụ gồm cả hai đầu. Kết hợp được với `canceled`, `limit`, `offset`. Khoảng ngày đảo ngược hoặc ngày không tồn tại trả `400`.
- Danh sách nhóm, khoản chi, hoàn trả, lời mời và nhật ký trả `{items, limit, offset, total, hasMore}`. Tổng và trang được đọc trong cùng snapshot transaction; `total` là số kết quả sau bộ lọc, trước phân trang. Offset vượt số kết quả trả items rỗng và total vẫn đúng.

Ví dụ: `GET /api/groups/:groupId/expenses?q=Dinner&from=2026-10-01&to=2026-10-31&canceled=false&limit=20&offset=0`. Client cần URL-encode giá trị query có dấu/khoảng trắng.

## 5. Collections và tính nhất quán

| Collection             | Nội dung                                                   |
| ---------------------- | ---------------------------------------------------------- |
| `users`                | Tài khoản; email unique                                    |
| `otps`, `sessions`     | HMAC OTP, hash token, thời hạn; TTL                        |
| `groups`               | Thông tin nhóm, members, ledgerVersion/revision            |
| `expenses`             | Khoản chi, payers/shares, trạng thái hủy                   |
| `settlements`          | Hoàn trả và điều chỉnh hai bên; không giới hạn một pending |
| `invitations`          | Email nhận, hash token, thời hạn và trạng thái             |
| `activity`             | Nhật ký, dữ liệu trước/sau sửa khoản chi                   |
| `attachments`          | Ảnh binary, người tạo và nhóm                              |
| `idempotency_receipts` | Kết quả đã commit cho retry cùng key/payload               |

Mỗi thao tác ghi cùng nhóm cập nhật group document trong transaction. Hai request đồng thời sẽ xung đột ghi; driver retry rồi nghiệp vụ kiểm tra lại. Lỗi rollback cả dữ liệu, phiên bản, nhật ký và receipt. Số dư/phương án đọc nhiều collection trong cùng snapshot transaction.

Giới hạn hiện tại: nhóm tối đa 100 thành viên; `/ledger`, báo cáo và số dư đọc toàn sổ, phù hợp dự án nhỏ. Rate limit theo IP lưu trong bộ nhớ một server; cần kho dùng chung nếu chạy nhiều instance. Chưa có job dọn ảnh không tham chiếu hoặc lưu trữ nhật ký/receipt lâu dài.

## 6. Kiểm thử và seed

```powershell
npm run typecheck
npm run build
npm test
```

Kiểm thử khởi chạy MongoDB replica set tạm bằng `mongodb-memory-server`, không đọc URI Atlas từ `.env`, không ghi database của bạn. Lần đầu cần tải binary; máy cần cho phép process MongoDB và kết nối localhost. Sau kiểm thử dừng replica set và dọn dữ liệu tạm.

Kiểm thử gồm OTP/phiên hết hạn, quyền, lời mời, tiền, cả hai phương án, từng phần/trả thừa, hủy/lịch sử, pending/rejected, chống trùng, rollback, request đồng thời, CSV và ảnh.

Seed chỉ dùng với `NODE_ENV=development`:

```powershell
$env:SEED_EMAIL="ban@example.com"
npm run db:seed
```

Tạo nhóm và khoản chi mẫu, chạy lại không tạo trùng. Đăng nhập email đó qua OTP bình thường; không có token/mật khẩu mặc định. Mời thành viên mẫu liên kết tài khoản để kiểm tra xác nhận thật.

Tham khảo: [Cấu trúc backend](../03-architecture/backend-folder-structure.md), [quy tắc nghiệp vụ](../01-requirements/business-rules.md).

## 7. Kiểm thử giao diện với backend

Chạy `npm run test:e2e` trong backend sau khi cài dependencies của cả backend và frontend. Cần Google Chrome. Lệnh build backend, chạy MongoDB replica set và API/Vite ở cổng tạm, kiểm tra hai tài khoản qua OTP giả lập, lời mời, khoản chi, hoàn trả, báo cáo/CSV, mobile và đăng xuất. Không đọc Atlas hoặc gửi email thật. Ảnh kết quả ở `frontend/artifacts/integration/`.

CSV báo cáo hỗ trợ `kind=all|expenses|settlements` để chọn loại bản ghi xuất. API JSON vẫn trả cả khoản chi và hoàn trả trong khoảng ngày; tham số kind chỉ lọc dòng CSV.


## 8. Bổ sung theo báo cáo tuần 3

- `POST G/expenses/:expenseId/decision`: `{revision, decision: "approve"|"reject"|"withdraw", reason?}`. Từ chối/rút cần lý do; bản đề xuất và bản có hiệu lực tách nhau.
- `POST G/settlements/:id/adjust`: `{action: "cancel"|"request"|"approve"|"reject"|"withdraw", expectedVersion, adjustmentId?, reason?}`. Chỉ người gửi hủy pending; điều chỉnh confirmed cần phía còn lại chấp thuận, giữ bản gốc và triệt tiêu tác động đúng một lần.
- `POST G/lifecycle`: `{action: "archive"|"reopen"|"deactivate"|"reactivate"|"transfer"|"rename", expectedVersion, reason, memberId?, name?, acknowledgeBalance?}`. Không lưu trữ khi có yêu cầu chờ; ngừng thành viên phải hết nợ và hết yêu cầu chờ; chỉ owner chuyển quyền owner.
- Báo cáo lọc ngày/category/member; CSV kiểm tra `expectedRevision` từ JSON báo cáo để tránh xuất nhầm phiên bản, gồm nhóm/tiền/ngày xuất/phiên bản/bộ lọc và payers/shares. Bảng giao diện phân trang 20 dòng; API báo cáo vẫn tải toàn sổ.
- Phương án chạy trong worker, tối đa 4 worker, giới hạn 10 giây. `SOLVER_EXACT_LIMIT` từ 1–20, mặc định 20. Sau 750ms chưa xong API trả `202` với `pollUrl`; client truy vấn đến khi hoàn tất. Job giữ 60 giây, chỉ tài khoản khởi tạo trong nhóm được đọc, mất khi server khởi động lại. Nhiều instance cần sticky routing hoặc kho job chung.
- Header `X-API-Version: 1`. Thu hồi quyền và trạng thái lưu trữ được kiểm tra tại backend cho mọi request ghi.

## 9. Cấu hình đăng nhập Google

Tại Google Auth Platform, tạo client loại **Web application**, tên **Splitwise Mini Local**. JavaScript origin có thể đặt `http://localhost:5173`; redirect URI phải là `http://localhost:5173/api/auth/google/callback`. Vite proxy chuyển callback tới backend 3001.

Trong `backend/.env`:

```dotenv
GOOGLE_CLIENT_ID=<Client ID do Google cấp>
GOOGLE_CLIENT_SECRET=<Client secret do Google cấp>
GOOGLE_REDIRECT_URI=http://localhost:5173/api/auth/google/callback
GOOGLE_FRONTEND_URL=http://localhost:5173
```

Khởi động lại backend và truy cập frontend qua `http://localhost:5173` trong toàn bộ luồng. Không đưa secret vào biến `VITE_` hoặc commit Git. Chỉ dùng quyền `openid email profile`. Backend kiểm tra state/cookie, PKCE, email đã xác minh và chống dùng lại callback. Chưa cấu hình thì nút Google được ẩn. Khi triển khai phải đăng ký callback HTTPS của domain thật.

Nguồn: [Google OAuth cho web server](https://developers.google.com/identity/protocols/oauth2/web-server).

## 10. Sao lưu và khôi phục

Cấu hình riêng `BACKUP_KEY` gồm 64 ký tự hex ngẫu nhiên trong môi trường backend; giữ bản sao khóa ở nơi riêng khỏi file backup. `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` sinh khóa. Không đổi khóa trước khi lưu lại khóa cũ để đọc backup cũ.

```powershell
npm run db:backup
npm run db:restore -- .local/backups/<file>.swmb splitwise_restore_drill
```

Backup đọc snapshot các collection và mã hóa AES-256-GCM. Restore chỉ vào database mới, rỗng, có prefix `splitwise_restore_`; xác thực file trước khi ghi và tạo lại indexes. Không ghi đè database nguồn. Dành cho quy mô nhỏ, toàn snapshot nằm trong RAM và BSON mỗi collection bị giới hạn kích thước; cần giải pháp streaming/backup của hạ tầng nếu dữ liệu ảnh lớn. Phiên đăng nhập và receipt có trong bản sao: hạn sử dụng vẫn được kiểm tra khi khôi phục.

Đã kiểm thử restore với MongoDB tạm, so sánh bản ghi và chặn file bị thay đổi. Lịch backup hàng ngày, lưu bản sao ngoài máy, cảnh báo thất bại và diễn tập phục hồi trên hạ tầng thật **chưa kích hoạt**; khi triển khai cấu hình lịch chạy lệnh backup hàng ngày và kiểm tra đầu ra. Mốc RPO 24h/RTO 4h trong báo cáo là tiêu chí cần nghiệm thu trên môi trường triển khai.

## Thay đổi phạm vi ngày 10/10/2026

Theo yêu cầu người dùng, đã gỡ truy cập khách/khôi phục bằng mã, toàn bộ `/api/access` và trường `recoveryKey` của OTP. Chỉ đăng nhập email OTP hoặc Google. Phiên khách cũ bị từ chối; dữ liệu và collection cũ được giữ nguyên, không tự xóa hay gộp tài khoản. Lời mời đúng email vẫn được hỗ trợ. API không còn cho gán viewer; dữ liệu viewer cũ giữ quyền chỉ đọc cho đến khi chủ nhóm đổi sang vai trò hiện hành. Hàm cấp phiên dùng chung nằm ở `modules/auth/session.service.ts`.
