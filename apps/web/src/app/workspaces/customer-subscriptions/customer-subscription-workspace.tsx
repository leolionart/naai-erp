"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SchedulePreviewDialog } from "./schedule-preview-dialog";
import { ServicePlanCatalogCard } from "./service-plan-catalog-card";
import { ServicePlanDialog } from "./service-plan-dialog";
import { SubscriptionDialog } from "./subscription-form-dialog";
import { LifecycleDialog } from "./subscription-lifecycle-dialog";
import { SubscriptionListCard } from "./subscription-list-card";
import type { ServicePlan, Subscription } from "./subscription-presentation";
import { SubscriptionSummaryStrip } from "./subscription-summary-strip";
import { useCustomerSubscriptions } from "./use-customer-subscriptions";

export function CustomerSubscriptionWorkspace() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [editor, setEditor] = useState<Subscription | null | undefined>();
  const [planEditor, setPlanEditor] = useState<ServicePlan | null | undefined>();
  const [actionEditor, setActionEditor] = useState<{
    subscription: Subscription;
    action: string;
  }>();
  const [scheduleSubscription, setScheduleSubscription] = useState<Subscription>();

  const status = searchParams.get("status") ?? "all";
  const customerId = searchParams.get("customerId") ?? "all";
  const planId = searchParams.get("servicePlanId") ?? "all";
  const projectId = searchParams.get("projectId") ?? "all";

  const { subscriptions, plans, parties, projects, loading, error, load } =
    useCustomerSubscriptions({
      status,
      customerId,
      planId,
      projectId,
    });

  const partyNames = useMemo(
    () => new Map(parties.map((party) => [party.id, party.name])),
    [parties],
  );
  const planNames = useMemo(() => new Map(plans.map((plan) => [plan.id, plan.name])), [plans]);
  const projectNames = useMemo(
    () => new Map(projects.map((project) => [project.id, project.name])),
    [projects],
  );
  const active = subscriptions.filter((item) => item.status === "active");
  const scheduledValue = active.reduce(
    (sum, item) => sum + BigInt(item.unitPriceMinor) * BigInt(item.quantity),
    0n,
  );
  const paused = subscriptions.filter((item) => item.status === "paused").length;

  function setFilter(name: string, selected: string) {
    const next = new URLSearchParams(searchParams.toString());
    if (selected === "all") next.delete(name);
    else next.set(name, selected);
    if (name === "customerId") next.delete("projectId");
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`);
  }

  return (
    <div className="flex flex-col gap-4">
      <SubscriptionSummaryStrip
        totalCount={subscriptions.length}
        activeCount={active.length}
        scheduledValue={scheduledValue}
        pausedCount={paused}
      />

      <SubscriptionListCard
        subscriptions={subscriptions}
        parties={parties}
        plans={plans}
        projects={projects}
        partyNames={partyNames}
        planNames={planNames}
        projectNames={projectNames}
        status={status}
        customerId={customerId}
        planId={planId}
        projectId={projectId}
        loading={loading}
        error={error}
        onFilterChange={setFilter}
        onRefresh={() => void load()}
        onCreateSubscription={() => setEditor(null)}
        onEditSubscription={setEditor}
        onSelectLifecycleAction={setActionEditor}
        onPreviewSchedule={setScheduleSubscription}
      />

      <ServicePlanCatalogCard
        plans={plans}
        onCreatePlan={() => setPlanEditor(null)}
        onEditPlan={setPlanEditor}
        onSaved={load}
      />

      <SubscriptionDialog
        initial={editor}
        open={editor !== undefined}
        parties={parties}
        plans={plans}
        projects={projects}
        onOpenChange={(open) => !open && setEditor(undefined)}
        onSaved={load}
      />
      <ServicePlanDialog
        initial={planEditor}
        open={planEditor !== undefined}
        onOpenChange={(open) => !open && setPlanEditor(undefined)}
        onSaved={load}
      />
      <LifecycleDialog
        selection={actionEditor}
        onOpenChange={(open) => !open && setActionEditor(undefined)}
        onSaved={load}
      />
      <SchedulePreviewDialog
        subscription={scheduleSubscription}
        onOpenChange={(open) => !open && setScheduleSubscription(undefined)}
      />
    </div>
  );
}
