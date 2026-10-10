# Splitwise-mini

Chia chi phí nhóm, tính số dư và đề xuất ai cần chuyển tiền cho ai.

Ứng dụng gồm lõi thuật toán JavaScript, frontend React + TypeScript và backend Express + TypeScript + MongoDB. Frontend đã kết nối API cho OTP, nhóm, lời mời, khoản chi, hoàn trả và báo cáo. Cấu hình MongoDB replica set/Atlas và SMTP trong backend/.env.

Chạy giao diện (Node.js 22.12 trở lên):

```text
cd frontend
npm ci
npm run dev
```

Chạy backend ở terminal riêng, mở địa chỉ Vite hiển thị và đăng nhập bằng email/OTP. Xem [hướng dẫn frontend](frontend/README.md)
về chức năng, kiểm thử và phần thiết kế chưa đối chiếu được do giới hạn Figma.

Chạy backend: xem [hướng dẫn MongoDB Atlas, Compass và API](backend/README.md)
và [cấu trúc backend](03-architecture/backend-folder-structure.md).

Chạy module thuật toán tại thư mục gốc (không cần thư viện ngoài):

```text
npm test
npm run demo
npm run benchmark
```

- [Module tính tiền](src/settlement.mjs): chia đều, chia theo trọng số, tính số dư
  có hoàn trả, **ít lần chuyển nhất** và **gom về một người**.
- [Thiết kế hai chế độ và cách gọi từ backend](03-architecture/settlement-modes.md).
- [Ví dụ nhóm 20 người](examples/settlement-demo.mjs): mỗi người đều thanh toán một khoản,
  tổng chi 10 triệu đồng, sau hoàn trả mọi số dư bằng 0.
- [Quy tắc nghiệp vụ](01-requirements/business-rules.md).
- [Phân tích website tham khảo, chứng minh thuật toán và hướng dẫn tích hợp](03-architecture/settlement-algorithm.md).
- [Kết quả kiểm tra chiahoadon.com sau đăng nhập ngày 26/09/2026](03-architecture/chiahoadon-audit-2026-09-26.md).
- [Bộ kiểm thử](tests/run.mjs).

Mỗi hóa đơn có danh sách người chịu phần chi riêng, không mặc định chia cả nhóm.
Chế độ ít lượt nhất ghép các cặp số dư đối nhau, rồi giải chính xác khi còn tối đa
20 người. Nhóm lớn hơn vẫn được chứng nhận nếu đạt cận dưới; trường hợp chưa chứng
nhận trả `optimal: false`. Dùng một loại tiền và cho phép bù trừ trong nhóm.

Chế độ gom qua một người do người dùng chọn cần đúng một lượt cho mỗi người khác
còn công nợ. Kết quả tách bước thu và bước phân phối; bảo đảm ít lượt trong điều
kiện mọi lượt đi qua người gom, không đồng nghĩa ít lượt nhất của toàn nhóm.

Lõi thuật toán tạo đề xuất và tính toán. Backend xác thực người dùng, kiểm tra quyền và lưu giao dịch trong MongoDB. Người nhận xác nhận hoàn trả trên giao diện; ứng dụng không thực hiện chuyển tiền ngân hàng. Dùng nút Làm mới để lấy thay đổi của thành viên khác.

Đối chiếu chức năng theo báo cáo tuần 3 và các bước nghiệm thu còn phụ thuộc cấu hình: [week3-compliance.md](03-architecture/week3-compliance.md).
