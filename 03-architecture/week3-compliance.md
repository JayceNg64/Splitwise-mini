# Đối chiếu triển khai theo báo cáo tuần 3

Cập nhật 10/10/2026. Nguồn chuẩn là `D:/Project 2 + 3/week 3 report.docx`; OTP được người dùng yêu cầu giữ 5 phút. Hai file Word gốc đã được ghi đè sau khi kiểm tra nội dung, ảnh và bản render. Bảng dưới phân biệt code đã triển khai với cấu hình và nghiệm thu môi trường thật.

| Use case | Triển khai | Kiểm chứng |
|---|---|---|
| UC01 Truy cập | Email OTP 5 phút và Google state + PKCE; đã bỏ khách, recovery và link không cần đăng nhập theo yêu cầu mới | Kiểm thử OTP/Google; API access cũ trả 404, recoveryKey bị từ chối, phiên khách cũ trả 401 |
| UC02 Tạo nhóm | Tên, mô tả, VND, danh sách tên tạm; ID tách tài khoản | API tạo/idempotency; E2E nhóm rỗng và tạo nhóm |
| UC03 Quản lý | Tên/mô tả, thêm/đổi tên, member/admin/owner, mời/thu hồi, ngừng/kích hoạt, chuyển owner | API quyền nhóm, lời mời, giữ ID, ngừng khi hết nợ/yêu cầu; UI quản lý |
| UC04 Khoản chi | Người tạo là người trả; nhiều payer, ba kiểu chia; mọi payer chấp thuận đúng revision mới có hiệu lực | API xác nhận đồng thời, chia sai rollback; E2E hai payer |
| UC05 Sửa/hủy | Creator-only; sửa tài chính cần hợp payer cũ/mới; bản hiệu lực giữ nguyên khi chờ/từ chối/rút; lịch sử trước/sau | API payer bị loại vẫn cần xác nhận, owner không sửa hộ; E2E hủy hai payer |
| UC06 Số dư | Chỉ expense hiệu lực và settlement confirmed chưa điều chỉnh; tổng bằng 0 | Core/API và frontend; không tính pending/rejected/canceled/adjusted |
| UC07 Gợi ý | Hai chế độ; worker tối đa 10 giây; ngưỡng exact 1–20; chứng nhận/fallback; 202 + pollUrl sau 750ms | Core đối chiếu nghiệm nhỏ, dữ liệu lớn; API cả hai chế độ; E2E |
| UC08 Khai báo | Chỉ sender, trả một phần/ngoài gợi ý, ảnh; cảnh báo trả vượt và trùng, vẫn cho phép lần chuyển thật khác | API quyền, trùng, trả vượt; E2E khai báo một phần |
| UC09 Xác nhận | Receiver xác nhận/từ chối; sender hủy pending, kiểm tra phiên bản, idempotency | API đồng thời, phiên bản cũ, E2E xác nhận/hủy |
| UC10 Điều chỉnh | Request/approve/reject/withdraw hai bên; giữ original, adjusted một lần, không chuyển tiền thực tế | API bảo toàn bản gốc/đảo tác động một lần; E2E hai bên |
| UC11 Báo cáo | Ngày/category/member/type; tổng/category/phần chịu; bảng 20 dòng; CSV có metadata và payers/shares; expectedRevision; nhật ký trước/sau | API lọc/export stale/formula CSV; E2E xuất file và mobile. JSON báo cáo còn đọc toàn sổ, phân trang bảng ở frontend |
| UC12 Lưu trữ | Không còn yêu cầu chờ; không cân bằng cần acknowledge; chỉ đọc/mở lại | API quyền và chặn ghi; E2E lưu trữ/mở lại |

## Kết quả kiểm thử

- Lõi tính toán: 38 test; frontend: 17 test.
- Backend: 30 test, MongoDB replica set tạm; không đọc URI Atlas thật hoặc gửi email SMTP trong test.
- Build/typecheck backend và build frontend.
- E2E Chrome và Microsoft Edge (Edge ở chiều rộng 360px): OTP, lời mời qua đăng nhập, chi phí, hoàn trả, cả hai phương án, CSV, màn hình nhỏ, phê duyệt payer, điều chỉnh, hủy và lưu trữ/mở lại.
- Tải cục bộ: 1.000 expense, 10 phiên đăng nhập cùng tài khoản hoạt động đồng thời, 60 request gồm danh sách/số dư/báo cáo; kiểm tra p95 dưới 2.000ms. Đây không phải benchmark Atlas hoặc 10 người dùng với mạng thật.
- Backup: snapshot AES-256-GCM; restore vào DB trống tạm; so sánh dữ liệu và kiểm tra file bị sửa không được khôi phục.

## Những mục cần hoàn tất trên môi trường sử dụng

1. Google: người dùng đang tạo Web OAuth Client. Điền 4 biến Google trong backend `.env`, khởi động lại và thử đăng nhập thật. Không cần quyền Drive/Gmail; chỉ `openid email profile`.
2. Sao lưu vận hành: đặt BACKUP_KEY, lịch hàng ngày, kho bản sao ngoài máy và cảnh báo lỗi; nghiệm thu RPO 24h/RTO 4h trên hạ tầng thật. Lệnh backup/restore và diễn tập cục bộ đã có; chưa bật lịch tự chạy.
3. Triển khai: domain/HTTPS, SMTP và callback production; kiểm tra hiệu năng lại tại môi trường đó. Rate limit/job đang lưu RAM một instance; nhiều instance cần kho chung/sticky routing.
4. Tương thích: chưa nghiệm thu Firefox/Safari thật hoặc kiểm toán đầy đủ bàn phím/trình đọc màn hình. Không coi kiểm thử Chromium là thay thế Safari.
5. Quy mô: ledger và JSON báo cáo đọc toàn nhóm; backup giữ snapshot trong RAM, BSON theo collection có giới hạn kích thước. Phù hợp ứng dụng nhỏ; ảnh và lịch sử lớn cần lưu trữ/backup streaming.

## Dữ liệu trước khi nâng cấp

Các expense cũ không có `effective` vẫn được tính là đã có hiệu lực để bảo toàn sổ đã lưu; không tự dựng lịch sử xác nhận cho dữ liệu cũ. Các đề xuất mới đi qua quy trình tuần 3. Khởi động backend/migration sẽ gỡ unique index cũ giới hạn một pending mỗi sender, giữ nguyên các giao dịch.

## Điều chỉnh phạm vi theo yêu cầu ngày 10/10/2026

Người dùng yêu cầu bỏ backend “Truy cập nhanh hoặc khôi phục bằng mã”. Đã gỡ module access và trang liên quan; giữ OTP, Google và lời mời email; vai trò viewer đã ngừng cho gán. Đây là thay đổi so với phần tài khoản tùy chọn của UC01/UC02/FR01 trong báo cáo. Hai báo cáo Word chưa được sửa lại cho thay đổi mới này. Dữ liệu khách cũ giữ nguyên, phiên khách cũ không còn được chấp nhận.
