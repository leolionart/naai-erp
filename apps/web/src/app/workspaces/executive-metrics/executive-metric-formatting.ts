import type { ExecutiveMetricsContract, ExecutiveRatioContract } from "@naai-erp/contracts";
import type { ExecutiveMetricKind, Metric } from "./executive-metric-pages";

function money(value: string, currency: string) {
  return `${new Intl.NumberFormat("vi-VN").format(BigInt(value))} ${currency === "VND" ? "₫" : currency}`;
}

function ratioValue(ratio: ExecutiveRatioContract) {
  return ratio.valueBps === null
    ? "N/A"
    : `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(ratio.valueBps / 100)}%`;
}

function thousandths(value: string) {
  const raw = BigInt(value);
  const whole = raw / 1000n;
  const fraction = (raw < 0n ? -raw : raw) % 1000n;
  return fraction === 0n ? whole.toString() : `${whole},${fraction.toString().padStart(3, "0")}`;
}

function cleanFormula(formula: string): string {
  const map: Record<string, string> = {
    "max(0, -retained earnings)": "Lỗ lũy kế tính đến cuối kỳ",
    "Approved contributed-capital mapping": "Vốn góp theo đăng ký kinh doanh & thực góp",
    "accumulated-loss-over-contributed-capital-v1": "Tỷ lệ lỗ lũy kế trên vốn góp",
    "equity-roll-forward-control-v1": "Kiểm soát biến động vốn chủ sở hữu",
    "Liability; excluded from contributed capital":
      "Nợ phải trả chủ sở hữu (Không tính vào vốn góp)",
    "Approved unrestricted-cash mapping": "Số dư tiền mặt & tiền gửi khả dụng",
    "reviewed-operating-net-burn-v1": "Tốc độ chi tiêu vận hành bình quân",
    "unrestricted-cash-over-reviewed-net-burn-v1": "Thời gian duy trì dòng tiền khả dụng",
    "signed-revenue-profitability-v1": "Tỷ suất lợi nhuận trên doanh thu",
    "executive-metrics-v1": "Mô hình dồn tích quản trị",
  };
  return map[formula] ?? formula;
}

function ratioMetric(code: string, label: string, ratio: ExecutiveRatioContract): Metric {
  return {
    code,
    label,
    value: ratioValue(ratio),
    formula: cleanFormula(ratio.formulaVersion),
    status: ratio.status === "available" ? "ready" : "review",
    source: ratio.reason ?? `${ratio.numeratorMinor} / ${ratio.denominatorMinor}`,
  };
}

export function reportMetrics(
  report: ExecutiveMetricsContract,
  kind: ExecutiveMetricKind,
): readonly Metric[] {
  if (kind === "equity")
    return [
      {
        code: "accumulated_loss",
        label: "Lỗ lũy kế",
        value: money(report.accumulatedLossMinor, report.currency),
        formula: cleanFormula("max(0, -retained earnings)"),
        status: "ready",
        source: report.sourceBoundary.ledgerCutoffFingerprint,
      },
      {
        code: "contributed_capital",
        label: "Vốn góp",
        value: money(report.contributedCapitalMinor, report.currency),
        formula: cleanFormula("Approved contributed-capital mapping"),
        status: "ready",
        source: report.sourceBoundary.ledgerCutoffFingerprint,
      },
      ratioMetric("equity_consumed", "Equity Consumed", report.equityConsumed),
      {
        code: "equity_roll_forward",
        label: "Kiểm soát biến động vốn",
        value: money(report.equityRollForward.differenceMinor, report.currency),
        formula: cleanFormula(report.equityRollForward.controlVersion),
        status: report.equityRollForward.status === "tied_out" ? "ready" : "review",
        source: `${report.equityRollForward.openingEquityMinor} → ${report.equityRollForward.actualClosingEquityMinor}`,
      },
      {
        code: "owner_loans",
        label: "Công nợ/vãng lai chủ",
        value: money(report.ownerLoansMinor, report.currency),
        formula:
          "Số công ty đang phải trả chủ doanh nghiệp; không mặc định là khoản vay hoặc vốn góp",
        status: "ready",
        source: report.sourceBoundary.ledgerCutoffFingerprint,
      },
    ];
  if (kind === "liquidity")
    return [
      {
        code: "unrestricted_cash",
        label: "Tiền khả dụng",
        value: money(report.unrestrictedCashMinor, report.currency),
        formula: cleanFormula("Approved unrestricted-cash mapping"),
        status: "ready",
        source: report.sourceBoundary.ledgerCutoffFingerprint,
      },
      {
        code: "average_burn",
        label: "Net operating burn bình quân",
        value: report.netBurnMinor === null ? "N/A" : money(report.netBurnMinor, report.currency),
        formula: cleanFormula(report.burnFormulaVersion),
        status: report.netBurnMinor === null ? "review" : "ready",
        source: report.runwayStatus,
      },
      {
        code: "runway",
        label: "Runway",
        value:
          report.runwayMonthsThousandths === null
            ? "N/A"
            : `${thousandths(report.runwayMonthsThousandths)} tháng`,
        formula: cleanFormula(report.runwayFormulaVersion),
        status: report.runwayStatus === "available" ? "ready" : "review",
        source: `Restricted cash excluded: ${report.restrictedCashMinor}`,
      },
    ];
  if (kind === "profitability")
    return [
      ratioMetric("gross_margin", "Gross margin", report.grossMargin),
      ratioMetric("operating_margin", "Operating margin", report.operatingMargin),
      ratioMetric("net_margin", "Net margin", report.netMargin),
      ratioMetric("ros", "ROS", report.ros),
    ];
  if (kind === "returns")
    return [ratioMetric("roe", "ROE", report.roe), ratioMetric("roa", "ROA", report.roa)];
  return report.roi.map((item) => ({
    code: `${item.purpose}_roi:${item.id}`,
    label: item.label,
    value: ratioValue(item.ratio),
    formula: item.formulaVersion,
    status: item.ratio.status === "available" ? "ready" : "review",
    source: `${item.purpose} · ${item.policyVersionId}`,
  }));
}
