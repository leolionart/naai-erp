import type ExcelJS from "exceljs";
import type { ManagementWorkbookInput } from "./management-workbook-types.js";
import { finish, header, title } from "./management-workbook-format.js";

export function addControlsSheet(book: ExcelJS.Workbook, input: ManagementWorkbookInput) {
  const controls = book.addWorksheet("Controls");
  title(controls, input, "KIỂM SOÁT NGUỒN VÀ PHẠM VI WORKBOOK", 4);
  header(controls, 3, ["Kiểm soát", "Giá trị", "Trạng thái", "Ghi chú"]);
  controls.addRow([
    "Organization ID",
    input.organizationId,
    "pass",
    "Phạm vi tổ chức của toàn bộ dữ liệu xuất",
  ]);
  controls.addRow([
    "Payroll / Bảng lương",
    "Không xuất",
    "unavailable",
    "Chưa có canonical payroll resource; không suy diễn từ expense hoặc workbook cũ",
  ]);
  controls.addRow([
    "Bonus / Tỉ lệ thưởng",
    "Không xuất",
    "unavailable",
    "Chưa có canonical bonus resource; không suy diễn quyết định thưởng từ expense",
  ]);
  for (const item of input.controls ?? [])
    controls.addRow([item.name, item.value, item.status, item.note]);
  finish(controls, [30, 24, 16, 72], [], []);
}
