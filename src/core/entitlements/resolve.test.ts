import assert from "node:assert/strict";
import { test } from "node:test";
import { can, limitFor, resolveEntitlements, type EntitlementInput } from "./resolve.ts";

const base: EntitlementInput = {
  tenantStatus: "active",
  planEntitlements: [
    { key: "backscreen", limitValue: null },
    { key: "creativestudio.generate", limitValue: 50 },
  ],
  moduleSwitches: [],
  platformModuleKeys: ["backscreen", "creativestudio"],
};

test("plan entitlements are granted", () => {
  const ent = resolveEntitlements(base);
  assert.ok(can(ent, "backscreen"));
  assert.ok(can(ent, "backscreen.video_export"), "module key covers its features");
  assert.ok(can(ent, "creativestudio.generate"));
  assert.ok(!can(ent, "creativestudio.edit"), "only the generate feature was granted");
  assert.equal(limitFor(ent, "creativestudio.generate"), 50);
  assert.equal(limitFor(ent, "creativestudio.edit"), undefined);
});

test("suspended or terminated tenants get nothing", () => {
  assert.equal(resolveEntitlements({ ...base, tenantStatus: "suspended" }).size, 0);
  assert.equal(resolveEntitlements({ ...base, tenantStatus: "terminated" }).size, 0);
});

test("a module switched off removes all its keys; switched on grants it", () => {
  const off = resolveEntitlements({ ...base, moduleSwitches: [{ moduleKey: "creativestudio", enabled: false }] });
  assert.ok(!can(off, "creativestudio.generate"));
  assert.ok(can(off, "backscreen"));

  const on = resolveEntitlements({ ...base, planEntitlements: [], moduleSwitches: [{ moduleKey: "backscreen", enabled: true }] });
  assert.ok(can(on, "backscreen"));
});

test("modules the platform does not offer are never granted", () => {
  const ent = resolveEntitlements({
    ...base,
    planEntitlements: [{ key: "ghost", limitValue: null }],
    moduleSwitches: [{ moduleKey: "phantom", enabled: true }],
  });
  assert.ok(!can(ent, "ghost"));
  assert.ok(!can(ent, "phantom"));
});

test("a parent ceiling caps what a child tenant can get, even with a switch on", () => {
  const ent = resolveEntitlements({
    ...base,
    parentModuleKeys: ["backscreen"],
    moduleSwitches: [{ moduleKey: "creativestudio", enabled: true }],
  });
  assert.ok(can(ent, "backscreen"));
  assert.ok(!can(ent, "creativestudio.generate"));
  assert.ok(!can(ent, "creativestudio"));
});

test("a feature key is not confused with a module that merely shares a prefix", () => {
  const ent = resolveEntitlements({ ...base, planEntitlements: [{ key: "backscreen", limitValue: null }] });
  assert.ok(!can(ent, "back"));
  assert.ok(!can(ent, "backscreener"));
});

test("a contract's custom limit replaces the plan's limit, and never reaches a module the tenant may not have", () => {
  const ent = resolveEntitlements({ ...base, limitOverrides: { "creativestudio.generate": 500, "other.thing": 3 } });
  assert.equal(limitFor(ent, "creativestudio.generate"), 500);
  assert.equal(ent.has("other.thing"), false, "a module the platform does not offer is not granted by a contract");
  assert.equal(limitFor(resolveEntitlements({ ...base, limitOverrides: { "creativestudio.generate": null } }), "creativestudio.generate"), null, "null means unlimited");
  assert.equal(resolveEntitlements({ ...base, tenantStatus: "suspended", limitOverrides: { "creativestudio.generate": 5 } }).size, 0);
});
