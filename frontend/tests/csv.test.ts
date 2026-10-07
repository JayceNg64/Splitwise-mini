import { it, expect } from "vitest";
import { csvDocument } from "../src/shared/lib/csv";
it("giữ tiếng Việt, dấu phẩy, dấu nháy và dòng mới trong ô CSV", () => {
  expect(
    csvDocument([
      ["Nội dung", "Số tiền"],
      ['Cà phê, "Đà Lạt"\nBuổi sáng', 420000],
    ]),
  ).toBe(
    '\uFEFF"Nội dung","Số tiền"\r\n"Cà phê, ""Đà Lạt""\nBuổi sáng","420000"',
  );
});
it("không diễn giải nội dung do người dùng nhập thành công thức", () => {
  for (const text of ["=1+1", "+1", "-1", "@SUM(A1)", "  =1+1", "\t=1+1"])
    expect(csvDocument([[text]])).toContain(`"'${text}"`);
});
