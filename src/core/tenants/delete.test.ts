import assert from "node:assert/strict";
import { test } from "node:test";
import { tenantTables } from "./delete.ts";

test("tenantTables finds every per-tenant table and never the tenants table", () => {
  const names = tenantTables().map((t) => t.name);
  for (const must of ["orders", "workspaces", "audit_log", "tenant_config"]) assert.ok(names.includes(must), `${must} missing`);
  assert.ok(!names.includes("tenants"));
  assert.ok(names.length >= 30, `only ${names.length} tables found`);
});
