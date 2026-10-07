# Splitwise-mini

Chia chi phí nhóm, tính số dư và đề xuất ai cần chuyển tiền cho ai.

Hiện có module thuật toán độc lập bằng JavaScript và frontend React + TypeScript
trong `frontend/`, dựng từ thiết kế Figma. Frontend chạy demo với dữ liệu lưu
trong trình duyệt; chưa có API, xác thực thật hay cơ sở dữ liệu.

Chạy giao diện (Node.js 22.12 trở lên):

```text
cd frontend
npm ci
npm run dev
```

Mở địa chỉ Vite hiển thị, chọn **Khám phá bản demo**. Xem [hướng dẫn frontend](frontend/README.md)
về chức năng, kiểm thử và phần thiết kế chưa đối chiếu được do giới hạn Figma.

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

Lõi thuật toán chỉ tạo đề xuất và tính toán. Frontend demo lưu giao dịch và mô
phỏng xác nhận trong trình duyệt. Xác thực người dùng và lưu dữ liệu trên máy
chủ cần được kết nối backend; ứng dụng không thực hiện chuyển tiền thực tế.
