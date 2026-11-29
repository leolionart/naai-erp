import { describe, expect, it } from "vitest";
import {
  actionLabel,
  actionsFor,
  formatInputMoney,
  normalizePlan,
  normalizeSubscription,
} from "./customer-subscriptions/subscription-presentation";

describe("customer subscription presentation helpers", () => {
  it("normalizes service plan and subscription wire shapes across camelCase and snake_case", () => {
    const plan = normalizePlan({
      id: "plan-1",
      code: "RETAINER",
      name: "Gói bảo trì",
      service_line_code: "SYSTEM_MAINTENANCE",
      default_unit_price_minor: "5000000",
      active: true,
      resource_version: "2",
      next_actions: ["update", "deactivate"],
      recurrence: { frequency: "quarter", interval: 1, billingDay: 5 },
    });
    expect(plan).toMatchObject({
      id: "plan-1",
      code: "RETAINER",
      serviceLineCode: "SYSTEM_MAINTENANCE",
      defaultPriceMinor: "5000000",
      billingInterval: "quarter",
      intervalCount: "1",
      billingDay: "5",
      isActive: true,
      version: "2",
      permittedNextActions: ["update", "deactivate"],
    });

    const subscription = normalizeSubscription({
      id: "sub-1",
      customer_party_id: "party-1",
      service_plan_id: "plan-1",
      project_id: "proj-1",
      quantity: "2",
      unit_price_minor: "5000000",
      starts_on: "2026-01-01",
      lifecycle: "active",
      recurrenceSnapshot: { frequency: "month", interval: 1 },
      nextActions: ["update", "pause", "cancel", "schedule-preview"],
    });
    expect(subscription.customerPartyId).toBe("party-1");
    expect(actionsFor(subscription)).toEqual(["pause", "cancel"]);
    expect(actionLabel("pause")).toBe("Tạm dừng");
    expect(formatInputMoney("5000000")).toBe("5.000.000");
  });
});
