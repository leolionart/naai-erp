import pg from "pg";
import { describe, expect, it } from "vitest";
import { masterDataPgTypes } from "./pg-master-data.store.js";

describe("masterDataPgTypes", () => {
  it("keeps PostgreSQL DATE (OID 1082) text values as raw YYYY-MM-DD strings without UTC shifting", () => {
    const parser = masterDataPgTypes.getTypeParser(1082, "text");
    expect(parser("2026-12-31")).toBe("2026-12-31");
    expect(parser("2027-01-01")).toBe("2027-01-01");
    expect(parser("2024-02-29")).toBe("2024-02-29");
    expect(typeof parser("2026-12-31")).toBe("string");
  });

  it("delegates non-DATE OIDs and binary format to pg.types.getTypeParser", () => {
    const intParser = masterDataPgTypes.getTypeParser(23, "text");
    expect(intParser).toBe(pg.types.getTypeParser(23, "text"));
    expect(intParser("42")).toBe(42);

    const binaryDateParser = masterDataPgTypes.getTypeParser(1082, "binary");
    expect(binaryDateParser).toBe(pg.types.getTypeParser(1082, "binary"));
  });
});
