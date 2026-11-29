"use client";

import Link from "next/link";
import { MoneyCell } from "@/components/financial/money-cell";
import { StatusBadge } from "@/components/financial/status-badge";
import { Queue } from "./project-revenue-shared";
import { useScopeChangesData } from "./use-project-revenue-client";

export function ScopeChangeQueueWorkspace() {
  const { rows } = useScopeChangesData();
  return (
    <Queue
      title="Scope-change queue"
      description="Delta revenue/cost không rewrite approved budget."
      rows={rows}
      columns={[
        {
          id: "title",
          header: "Scope change",
          cell: (r) => (
            <Link className="font-medium underline" href={`/scope-changes/${r.id}`}>
              {r.reason}
            </Link>
          ),
        },
        {
          id: "revenue",
          header: "Revenue delta",
          align: "right",
          cell: (r) => <MoneyCell minor={r.expectedRevenueImpactMinor} />,
        },
        {
          id: "cost",
          header: "Cost delta",
          align: "right",
          cell: (r) => <MoneyCell minor={r.expectedCostImpactMinor} />,
        },
        { id: "state", header: "State", cell: (r) => <StatusBadge status={r.state} /> },
      ]}
    />
  );
}
