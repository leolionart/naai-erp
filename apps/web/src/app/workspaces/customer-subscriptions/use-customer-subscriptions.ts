"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuthenticatedApiClient } from "@/lib/api";
import {
  type Party,
  type Project,
  type ServicePlan,
  type Subscription,
  type SubscriptionRow,
  extractItems,
  normalizePlan,
  normalizeSubscription,
  rowValue,
} from "./subscription-presentation";

export function useCustomerSubscriptions({
  status,
  customerId,
  planId,
  projectId,
}: Readonly<{
  status: string;
  customerId: string;
  planId: string;
  projectId: string;
}>) {
  const { client, hydrated, hasToken } = useAuthenticatedApiClient();
  const [subscriptions, setSubscriptions] = useState<readonly Subscription[]>([]);
  const [plans, setPlans] = useState<readonly ServicePlan[]>([]);
  const [parties, setParties] = useState<readonly Party[]>([]);
  const [projects, setProjects] = useState<readonly Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!hydrated) return;
    if (!hasToken) {
      setError("Cần đăng nhập để quản lý dịch vụ định kỳ.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ limit: "500" });
      if (status !== "all") query.set("status", status);
      if (customerId !== "all") query.set("customerPartyId", customerId);
      if (planId !== "all") query.set("servicePlanId", planId);
      if (projectId !== "all") query.set("projectId", projectId);
      const [subscriptionResult, planResult, partyResult, roleResult, projectResult] =
        await Promise.all([
          client.data<readonly SubscriptionRow[] | { items?: readonly SubscriptionRow[] }>(
            `customer-service-subscriptions?${query}`,
          ),
          client.data<readonly SubscriptionRow[] | { items?: readonly SubscriptionRow[] }>(
            "service-plans",
          ),
          client.data<readonly SubscriptionRow[] | { items?: readonly SubscriptionRow[] }>(
            "master-data/parties",
          ),
          client.data<readonly SubscriptionRow[] | { items?: readonly SubscriptionRow[] }>(
            "master-data/party-roles",
          ),
          client.data<readonly SubscriptionRow[] | { items?: readonly SubscriptionRow[] }>(
            "master-data/projects",
          ),
        ]);
      const roles = extractItems(roleResult);
      const clientIds = new Set(
        roles
          .filter((role) => rowValue(role, "role") === "client")
          .map((role) => rowValue(role, "partyId", "party_id")),
      );
      setSubscriptions(extractItems(subscriptionResult).map(normalizeSubscription));
      setPlans(extractItems(planResult).map(normalizePlan));
      setParties(
        extractItems(partyResult)
          .filter((party) => clientIds.has(rowValue(party, "id")))
          .map((party) => ({
            id: rowValue(party, "id"),
            name: rowValue(party, "businessName", "business_name", "name"),
          })),
      );
      setProjects(
        extractItems(projectResult).map((project) => ({
          id: rowValue(project, "id"),
          name: rowValue(project, "name"),
          customerPartyId: rowValue(project, "clientPartyId", "client_party_id"),
        })),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể tải dịch vụ định kỳ.");
    } finally {
      setLoading(false);
    }
  }, [client, customerId, hasToken, hydrated, planId, projectId, status]);

  useEffect(() => void load(), [load]);

  return {
    subscriptions,
    plans,
    parties,
    projects,
    loading,
    error,
    load,
  };
}
