"use client";

import { useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuthenticatedApiClient } from "@/lib/api";
import {
  type Party,
  type Project,
  type ServicePlan,
  type Subscription,
  digitsOnly,
  formatInputMoney,
  intervalOptions,
} from "./subscription-presentation";

export function SubscriptionDialog({
  initial,
  open,
  parties,
  plans,
  projects,
  onOpenChange,
  onSaved,
}: Readonly<{
  initial: Subscription | null | undefined;
  open: boolean;
  parties: readonly Party[];
  plans: readonly ServicePlan[];
  projects: readonly Project[];
  onOpenChange(open: boolean): void;
  onSaved(): Promise<void>;
}>) {
  const { client } = useAuthenticatedApiClient();
  const [customerId, setCustomerId] = useState(initial?.customerPartyId ?? "");
  const [planId, setPlanId] = useState(initial?.servicePlanId ?? "");
  const [price, setPrice] = useState(formatInputMoney(initial?.unitPriceMinor ?? ""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (open) {
      setCustomerId(initial?.customerPartyId ?? "");
      setPlanId(initial?.servicePlanId ?? "");
      setPrice(formatInputMoney(initial?.unitPriceMinor ?? ""));
      setError("");
    }
  }, [initial, open]);
  const selectedPlan = plans.find((plan) => plan.id === planId);
  const availableProjects = projects.filter((project) => project.customerPartyId === customerId);

  function choosePlan(next: string) {
    setPlanId(next);
    const plan = plans.find((item) => item.id === next);
    if (!initial && plan) setPrice(formatInputMoney(plan.defaultPriceMinor));
  }
  async function submit(formData: FormData) {
    const data = {
      schemaVersion: 1,
      customerPartyId: customerId,
      servicePlanId: planId,
      projectId:
        String(formData.get("project_id") ?? "none") === "none"
          ? null
          : String(formData.get("project_id")),
      quantity: String(formData.get("quantity") ?? "1"),
      unitPriceMinor: digitsOnly(price),
      currency: selectedPlan?.currency ?? initial?.currency ?? "VND",
      recurrence: {
        frequency: String(formData.get("billing_interval") ?? "month"),
        interval: Number(formData.get("interval_count") ?? "1"),
        billingDay: Number(formData.get("billing_day") ?? "1"),
      },
      startsOn: String(formData.get("starts_on") ?? ""),
      endsOn: String(formData.get("ends_on") ?? "") || null,
      reason: String(formData.get("reason") ?? "").trim(),
    };
    setBusy(true);
    setError("");
    try {
      await client.data(
        initial
          ? `customer-service-subscriptions/${encodeURIComponent(initial.id)}`
          : "customer-service-subscriptions",
        {
          method: initial ? "PATCH" : "POST",
          body: data,
          ...(initial?.version ? { expectedVersion: initial.version } : {}),
        },
      );
      await onSaved();
      onOpenChange(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể lưu subscription.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{initial ? "Chỉnh sửa subscription" : "Thêm subscription"}</DialogTitle>
          <DialogDescription>
            Liên kết khách hàng, gói dịch vụ và dự án chuẩn. Subscription không tự tạo doanh thu.
          </DialogDescription>
        </DialogHeader>
        <form action={submit} className="flex flex-col gap-4">
          <FieldGroup>
            <Field>
              <FieldLabel>Khách hàng</FieldLabel>
              <Select
                name="customer_party_id"
                value={customerId}
                onValueChange={setCustomerId}
                disabled={Boolean(initial)}
                required
              >
                <SelectTrigger aria-label="Khách hàng">
                  <SelectValue placeholder="Chọn khách hàng" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {parties.map((party) => (
                      <SelectItem key={party.id} value={party.id}>
                        {party.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>Gói dịch vụ</FieldLabel>
              <Select
                name="service_plan_id"
                value={planId}
                onValueChange={choosePlan}
                disabled={Boolean(initial)}
                required
              >
                <SelectTrigger aria-label="Gói dịch vụ">
                  <SelectValue placeholder="Chọn gói dịch vụ" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {plans
                      .filter((plan) => plan.isActive || plan.id === initial?.servicePlanId)
                      .map((plan) => (
                        <SelectItem key={plan.id} value={plan.id}>
                          {plan.name}
                        </SelectItem>
                      ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>Dự án / hợp đồng</FieldLabel>
              <Select
                name="project_id"
                defaultValue={initial?.projectId ?? "none"}
                disabled={!customerId}
              >
                <SelectTrigger aria-label="Dự án / hợp đồng">
                  <SelectValue placeholder="Không gắn dự án" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="none">Không gắn dự án</SelectItem>
                    {availableProjects.map((project) => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FieldDescription>Chỉ hiển thị dự án thuộc đúng khách hàng đã chọn.</FieldDescription>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="subscription-price">Đơn giá mỗi kỳ</FieldLabel>
                <Input
                  id="subscription-price"
                  inputMode="numeric"
                  value={price}
                  onChange={(event) => setPrice(formatInputMoney(event.target.value))}
                  required
                />
                <FieldDescription>VND, lưu chính xác theo đơn vị đồng.</FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="subscription-quantity">Số lượng</FieldLabel>
                <Input
                  id="subscription-quantity"
                  name="quantity"
                  inputMode="numeric"
                  defaultValue={initial?.quantity ?? "1"}
                  required
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field>
                <FieldLabel>Chu kỳ</FieldLabel>
                <Select
                  name="billing_interval"
                  defaultValue={
                    initial?.billingInterval ?? selectedPlan?.billingInterval ?? "month"
                  }
                >
                  <SelectTrigger aria-label="Chu kỳ">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {intervalOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="subscription-interval-count">Mỗi bao nhiêu chu kỳ</FieldLabel>
                <Input
                  id="subscription-interval-count"
                  name="interval_count"
                  inputMode="numeric"
                  defaultValue={initial?.intervalCount ?? selectedPlan?.intervalCount ?? "1"}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="subscription-billing-day">Ngày tính phí</FieldLabel>
                <Input
                  id="subscription-billing-day"
                  name="billing_day"
                  inputMode="numeric"
                  defaultValue={selectedPlan?.billingDay ?? "1"}
                  required
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="subscription-starts-on">Ngày bắt đầu</FieldLabel>
                <Input
                  id="subscription-starts-on"
                  name="starts_on"
                  type="date"
                  defaultValue={initial?.startsOn}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="subscription-ends-on">Ngày kết thúc</FieldLabel>
                <Input
                  id="subscription-ends-on"
                  name="ends_on"
                  type="date"
                  defaultValue={initial?.endsOn}
                />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="subscription-reason">Lý do tạo/chỉnh sửa</FieldLabel>
              <Textarea id="subscription-reason" name="reason" required />
            </Field>
          </FieldGroup>
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={busy || !customerId || !planId || !digitsOnly(price)}>
              {busy ? "Đang lưu…" : "Lưu subscription"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
