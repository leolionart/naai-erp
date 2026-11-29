export type ExecutiveMetricKind = "equity" | "liquidity" | "profitability" | "returns" | "roi";
export type Metric = Readonly<{
  code: string;
  label: string;
  value: string;
  formula: string;
  status: "ready" | "review";
  source: string;
}>;

export const pages = [
  {
    kind: "equity",
    title: "Vốn chủ sở hữu",
    description: "Theo dõi accumulated loss và phần vốn góp đã bị tiêu hao.",
    badge: "Equity",
  },
  {
    kind: "liquidity",
    title: "Thanh khoản & runway",
    description: "Unrestricted cash, operating burn và số tháng runway có kiểm soát.",
    badge: "Liquidity",
  },
  {
    kind: "profitability",
    title: "Khả năng sinh lời",
    description: "Margin và ROS trên doanh thu accrual thuần.",
    badge: "Profitability",
  },
  {
    kind: "returns",
    title: "Hiệu quả vốn & tài sản",
    description: "ROE và ROA dùng bình quân số dư đầu kỳ và cuối kỳ.",
    badge: "Returns",
  },
  {
    kind: "roi",
    title: "ROI theo mục đích",
    description: "Tách biệt ROI dự án và marketing, không gộp sai mẫu số.",
    badge: "Purpose-specific",
  },
] as const;
