import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveEntitlements } from "../entitlements/resolve.ts";
import type { ModuleManifest } from "../modules/types.ts";
import { buildMenu } from "./build.ts";

const item = (key: string, surface: "app" | "admin", group: string, pos: number) => ({ key, label: key, href: `/${key}`, surface, group, defaultPosition: pos });
const manifests: ModuleManifest[] = [
  { key: "backscreen", name: "BackScreen", version: "1", tablePrefix: "bs_", settingsTab: true, menu: [item("bs.create", "app", "BackScreen", 10), item("bs.mine", "app", "BackScreen", 20)] },
  { key: "creativestudio", name: "CS", version: "1", tablePrefix: "cs_", settingsTab: true, menu: [item("cs.home", "app", "Studio", 10), item("cs.admin", "admin", "Studio", 5)] },
];
const ent = (...keys: string[]) =>
  resolveEntitlements({ tenantStatus: "active", planEntitlements: keys.map((key) => ({ key, limitValue: null })), moduleSwitches: [], platformModuleKeys: ["backscreen", "creativestudio"] });

test("app menu only shows modules the tenant is entitled to", () => {
  const menu = buildMenu({ manifests, surface: "app", entitlements: ent("backscreen"), order: [] });
  assert.deepEqual(menu.map((g) => g.group), ["BackScreen"]);
  assert.deepEqual(menu[0]?.items.map((i) => i.key), ["bs.create", "bs.mine"]);
});

test("admin menu keeps every admin item regardless of plan", () => {
  const menu = buildMenu({ manifests, surface: "admin", entitlements: ent(), order: [] });
  assert.deepEqual(menu.flatMap((g) => g.items.map((i) => i.key)), ["cs.admin"]);
});

test("saved drag-and-drop order beats the default and ignores other surfaces", () => {
  const menu = buildMenu({
    manifests,
    surface: "app",
    entitlements: ent("backscreen"),
    order: [
      { surface: "app", parentKey: "", itemKey: "bs.mine", position: 1 },
      { surface: "admin", parentKey: "", itemKey: "bs.create", position: 0 },
    ],
  });
  assert.deepEqual(menu[0]?.items.map((i) => i.key), ["bs.mine", "bs.create"]);
});
