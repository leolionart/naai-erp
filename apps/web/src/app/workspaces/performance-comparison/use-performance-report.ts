"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  performanceComparisonApi,
  type PerformanceComparison,
  useAuthenticatedApiClient,
} from "@/lib/api";
import { queryFrom } from "./performance-comparison-helpers";

export function usePerformanceReport(fixedPeriodId?: string) {
  const { client, hydrated, hasToken } = useAuthenticatedApiClient();
  const searchParams = useSearchParams();
  const searchKey = searchParams.toString();
  const query = useMemo(
    () => queryFrom(new URLSearchParams(searchKey), fixedPeriodId),
    [fixedPeriodId, searchKey],
  );
  const [report, setReport] = useState<PerformanceComparison>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    if (!hydrated) return;
    setLoading(true);
    setError(undefined);
    if (!hasToken) {
      setReport(undefined);
      setError("AUTH_REQUIRED");
      setLoading(false);
      return;
    }
    try {
      setReport(
        await client.data<PerformanceComparison>(
          `${performanceComparisonApi.report}?${query.toString()}`,
        ),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể tải performance report");
    } finally {
      setLoading(false);
    }
  }, [client, hasToken, hydrated, query]);

  useEffect(() => void load(), [load]);

  return { report, loading, error, query };
}
