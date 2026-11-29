"use client";

import { useEffect, useState } from "react";
import { useAuthenticatedApiClient } from "@/lib/api";
import type {
  CatalogCategory,
  ExpenseCategoryPolicy,
  FinancialAccount,
  FormRecordRow,
} from "./accounting-reference-options";

export function useActiveCatalogCategories(
  kind: "expense" | "revenue",
  defaultKindFallback = "",
): {
  catalogCategories: readonly CatalogCategory[];
  categoryLoadError: string;
} {
  const { client, hydrated, hasToken } = useAuthenticatedApiClient();
  const [catalogCategories, setCatalogCategories] = useState<readonly CatalogCategory[]>([]);
  const [categoryLoadError, setCategoryLoadError] = useState("");

  useEffect(() => {
    if (!hydrated || !hasToken) return;
    let cancelled = false;
    void client
      .data<readonly Record<string, unknown>[] | { items?: readonly Record<string, unknown>[] }>(
        `master-data/categories?kind=${kind}&is_active=true&limit=200`,
      )
      .then((payload) => {
        if (cancelled) return;
        const rows: readonly Record<string, unknown>[] = Array.isArray(payload)
          ? payload
          : ((payload as { items?: readonly Record<string, unknown>[] }).items ?? []);
        setCatalogCategories(
          rows
            .map((row) => ({
              code: String(row.code ?? ""),
              name: String(row.name ?? row.code ?? ""),
              kind: String(row.kind ?? defaultKindFallback),
              isActive: Boolean(row.isActive ?? row.is_active ?? true),
              defaultAccountCode:
                String(row.defaultAccountCode ?? row.default_account_code ?? "") || undefined,
            }))
            .filter((row) => row.code && row.isActive),
        );
        setCategoryLoadError("");
      })
      .catch((cause) => {
        if (!cancelled) {
          setCatalogCategories([]);
          setCategoryLoadError(cause instanceof Error ? cause.message : "Không thể tải danh mục.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [client, defaultKindFallback, hasToken, hydrated, kind]);

  return { catalogCategories, categoryLoadError };
}

export function usePurchaseFinancialAccounts({
  isPurchase,
  currency,
  initialFinancialAccountId,
}: {
  isPurchase: boolean;
  currency: string;
  initialFinancialAccountId: string;
}) {
  const { client, hydrated, hasToken } = useAuthenticatedApiClient();
  const [financialAccounts, setFinancialAccounts] = useState<readonly FinancialAccount[]>([]);
  const [financialAccountId, setFinancialAccountId] = useState(initialFinancialAccountId);

  useEffect(() => {
    if (!hydrated || !hasToken) return;
    let cancelled = false;
    void client
      .data<readonly FinancialAccount[] | { items?: readonly FinancialAccount[] }>(
        "banking/accounts",
      )
      .then((payload) => {
        if (cancelled) return;
        const accounts: readonly FinancialAccount[] = Array.isArray(payload)
          ? (payload as readonly FinancialAccount[])
          : ((payload as { items?: readonly FinancialAccount[] }).items ?? []);
        setFinancialAccounts(accounts.filter((account) => account.status === "active"));
      })
      .catch(() => {
        if (!cancelled) setFinancialAccounts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [client, hasToken, hydrated]);

  useEffect(() => {
    if (!isPurchase) return;
    const selected = financialAccounts.find(
      (account) => account.id === financialAccountId && account.currency === currency,
    );
    if (!selected) {
      setFinancialAccountId(
        financialAccounts.find((account) => account.currency === currency)?.id ?? "",
      );
    }
  }, [currency, financialAccountId, financialAccounts, isPurchase]);

  return { financialAccounts, financialAccountId, setFinancialAccountId };
}

export function useActiveExpenseCategoryPolicies({
  category,
  initial,
}: {
  category: string;
  initial?: FormRecordRow;
}): readonly ExpenseCategoryPolicy[] {
  const { client, hydrated, hasToken } = useAuthenticatedApiClient();
  const [categoryPolicies, setCategoryPolicies] = useState<readonly ExpenseCategoryPolicy[]>([]);

  useEffect(() => {
    if (!hydrated || !hasToken) return;
    let cancelled = false;
    void client
      .data<readonly ExpenseCategoryPolicy[] | { items?: readonly ExpenseCategoryPolicy[] }>(
        "master-data/expense-categories?limit=200",
      )
      .then((payload) => {
        if (cancelled) return;
        const policies: readonly ExpenseCategoryPolicy[] = Array.isArray(payload)
          ? (payload as readonly ExpenseCategoryPolicy[])
          : ((payload as { items?: readonly ExpenseCategoryPolicy[] }).items ?? []);
        const active = policies
          .map((policy) => {
            const row = policy as unknown as Record<string, unknown>;
            return {
              code: String(row.code ?? ""),
              name: String(row.name ?? ""),
              isActive: Boolean(row.isActive ?? row.is_active),
              fundingTreatment: String(
                row.fundingTreatment ?? row.funding_treatment,
              ) as ExpenseCategoryPolicy["fundingTreatment"],
            };
          })
          .filter((policy) => policy.isActive);
        setCategoryPolicies(active);
      })
      .catch(() => {
        if (!cancelled) setCategoryPolicies([]);
      });
    return () => {
      cancelled = true;
    };
  }, [category, client, hasToken, hydrated, initial]);

  return categoryPolicies;
}
