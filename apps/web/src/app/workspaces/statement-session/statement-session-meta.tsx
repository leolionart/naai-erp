import type { ReactNode } from "react";

export function Meta({ label, value }: Readonly<{ label: string; value: ReactNode }>) {
  return (
    <div>
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="mt-1 font-medium">{value}</div>
    </div>
  );
}
