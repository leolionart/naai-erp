export type Section = "journals" | "reports" | "accounts" | "resources";
export type ApiRow = Record<string, unknown>;
export type ApiEnvelope = Readonly<{ data?: unknown; nextActions?: readonly string[] }> & ApiRow;

export const TODAY = new Date().toISOString().slice(0, 10);

export function rowsFrom(payload: ApiEnvelope): ApiRow[] {
  const data = payload.data ?? payload;
  if (Array.isArray(data)) return data as ApiRow[];
  if (data && typeof data === "object") {
    const items = (data as ApiRow).items;
    if (Array.isArray(items)) return items as ApiRow[];
    const rows = (data as ApiRow).rows;
    if (Array.isArray(rows)) return rows as ApiRow[];
  }
  return [];
}

export function display(value: unknown, amount = false): string {
  if (value === null || value === undefined || value === "") return "—";
  if (amount && /^-?\d+$/.test(String(value))) {
    try {
      return `${new Intl.NumberFormat("vi-VN").format(BigInt(String(value)))} ₫`;
    } catch {
      return String(value);
    }
  }
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

export function field(row: ApiRow, ...names: string[]): unknown {
  for (const name of names) {
    const value = row[name];
    if (value !== undefined) return value;
  }
  return undefined;
}

export function encodedMasterDataKey(key: ApiRow): string {
  return btoa(JSON.stringify(key)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function normalizeResourceDefinitions(definitionData: unknown): ApiRow[] {
  if (Array.isArray(definitionData)) {
    return definitionData.map((name) => ({ name }));
  }
  if (definitionData && typeof definitionData === "object") {
    return Object.entries(definitionData as Record<string, unknown>).map(([name, definition]) => ({
      name,
      definition,
    }));
  }
  return [];
}
