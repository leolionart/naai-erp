import type ExcelJS from "exceljs";
import type { ManagementWorkbookInput } from "./management-workbook-types.js";
import {
  exactMoney,
  finish,
  header,
  optionalMoney,
  title,
  totalRow,
  typedDate,
} from "./management-workbook-format.js";

export function addCoreManagementSheets(book: ExcelJS.Workbook, input: ManagementWorkbookInput) {
  const revenue = book.addWorksheet("Doanh thu");
  title(revenue, input, "DOANH THU THEO NGUỒN GHI NHẬN", 13);
  header(revenue, 3, [
    "Ngày",
    "Nguồn",
    "Tham chiếu",
    "Khách hàng",
    "Dự án",
    "Hợp đồng",
    "Đã xuất hóa đơn",
    "Đã ghi nhận",
    "Đã thu",
    "Trạng thái",
    "Từ ngày",
    "Đến ngày",
    "VAT đầu ra",
  ]);
  for (const item of input.revenue)
    revenue.addRow([
      typedDate(item.date),
      item.sourceType,
      item.reference,
      item.customerName,
      item.projectName ?? null,
      item.contractReference ?? null,
      exactMoney(item.invoicedMinor),
      exactMoney(item.recognizedMinor),
      exactMoney(item.collectedMinor),
      item.state,
      typedDate(input.startsOn),
      typedDate(input.endsOn),
      exactMoney(item.taxMinor ?? "0"),
    ]);
  totalRow(revenue, 4, [7, 8, 9]);
  finish(revenue, [14, 22, 24, 32, 28, 22, 18, 18, 18, 16, 14, 14, 16], [1, 11, 12], [7, 8, 9, 13]);

  const receivables = book.addWorksheet("Công nợ");
  title(receivables, input, "CÔNG NỢ PHẢI THU THEO KHÁCH HÀNG VÀ HÓA ĐƠN", 10);
  header(receivables, 3, [
    "Khách hàng",
    "Số hóa đơn",
    "Dự án",
    "Ngày hóa đơn",
    "Hạn thanh toán",
    "Tổng hóa đơn",
    "Đã thu",
    "Còn phải thu",
    "Tuổi nợ",
    "Trạng thái",
  ]);
  for (const item of input.receivables)
    receivables.addRow([
      item.customerName,
      item.documentNumber,
      item.projectName ?? null,
      typedDate(item.documentDate),
      typedDate(item.dueDate),
      exactMoney(item.grossMinor),
      exactMoney(item.collectedMinor),
      exactMoney(item.outstandingMinor),
      item.agingBucket,
      item.state,
    ]);
  totalRow(receivables, 4, [6, 7, 8]);
  finish(receivables, [32, 20, 28, 15, 17, 18, 18, 18, 16, 16], [4, 5], [6, 7, 8]);

  const expenses = book.addWorksheet("Chi phí");
  title(expenses, input, "CHI PHÍ THEO CHỨNG TỪ GỐC", 12);
  header(expenses, 3, [
    "Ngày",
    "Nguồn",
    "Tham chiếu",
    "Nhà cung cấp / Người nhận",
    "Dự án",
    "Hạng mục",
    "Diễn giải",
    "Trước thuế",
    "VAT",
    "Tổng chi phí",
    "Nguồn tiền",
    "Trạng thái",
  ]);
  for (const item of input.expenses)
    expenses.addRow([
      typedDate(item.date),
      item.sourceType,
      item.reference,
      item.supplierOrPayeeName ?? null,
      item.projectName ?? null,
      item.categoryName,
      item.description,
      exactMoney(item.netMinor),
      exactMoney(item.taxMinor),
      exactMoney(item.grossMinor),
      item.fundingSource ?? null,
      item.state,
    ]);
  totalRow(expenses, 4, [8, 9, 10]);
  finish(expenses, [14, 20, 24, 34, 28, 24, 42, 18, 16, 18, 22, 16], [1], [8, 9, 10]);

  const metrics = book.addWorksheet("Chỉ số tháng");
  title(metrics, input, "CHỈ SỐ TÀI CHÍNH THEO THÁNG", 9);
  header(metrics, 3, [
    "Tháng",
    "Doanh thu xuất HĐ",
    "Doanh thu ghi nhận",
    "Tiền đã thu",
    "Chi phí",
    "Lợi nhuận kế toán",
    "Công nợ",
    "VAT đầu ra",
    "VAT đầu vào",
  ]);
  for (const item of input.monthlyMetrics)
    metrics.addRow([
      item.month,
      exactMoney(item.invoicedRevenueMinor),
      exactMoney(item.recognizedRevenueMinor),
      exactMoney(item.collectedRevenueMinor),
      exactMoney(item.expenseMinor),
      exactMoney(item.accountingProfitMinor),
      exactMoney(item.receivableMinor),
      exactMoney(item.outputVatMinor),
      exactMoney(item.inputVatMinor),
    ]);
  totalRow(metrics, 4, [2, 3, 4, 5, 6, 8, 9]);
  finish(metrics, [14, 20, 20, 18, 18, 20, 18, 18, 18], [], [2, 3, 4, 5, 6, 7, 8, 9]);

  const plans = book.addWorksheet("Kế hoạch & mục tiêu");
  title(plans, input, "KẾ HOẠCH, MỤC TIÊU VÀ THỰC TẾ", 9);
  header(plans, 3, [
    "Tháng",
    "Mục tiêu doanh thu",
    "Dự báo doanh thu",
    "Doanh thu thực tế",
    "Dự báo chi phí",
    "Chi phí thực tế",
    "Tiền cuối kỳ dự báo",
    "Tiền cuối kỳ thực tế",
    "Trạng thái",
  ]);
  for (const item of input.plans)
    plans.addRow([
      item.month,
      exactMoney(item.revenueTargetMinor),
      exactMoney(item.forecastRevenueMinor),
      exactMoney(item.actualRevenueMinor),
      exactMoney(item.forecastExpenseMinor),
      exactMoney(item.actualExpenseMinor),
      optionalMoney(item.forecastClosingCashMinor),
      optionalMoney(item.actualClosingCashMinor),
      item.state,
    ]);
  totalRow(plans, 4, [2, 3, 4, 5, 6]);
  finish(plans, [14, 20, 20, 20, 20, 20, 22, 22, 16], [], [2, 3, 4, 5, 6, 7, 8]);

  const categories = book.addWorksheet("Hạng mục chi");
  title(categories, input, "CHI PHÍ THEO HẠNG MỤC VÀ THÁNG", 4);
  header(categories, 3, ["Tháng", "Mã hạng mục", "Hạng mục chi", "Số tiền"]);
  for (const item of input.expenseCategories)
    categories.addRow([
      item.month,
      item.categoryCode,
      item.categoryName,
      exactMoney(item.amountMinor),
    ]);
  totalRow(categories, 4, [4]);
  finish(categories, [14, 20, 34, 20], [], [4]);
}
