import assert from "node:assert/strict";
import { test } from "node:test";
import { roleCanOpen, areasOf, isStaffRole, ITEM_AREAS, STAFF_ROLES } from "../staff/roles.ts";
import { applyKit, EMPTY_KIT, validateKit } from "./brandkit.ts";
import { hashToken } from "./invites.ts";
import { pickWorkspace, type Membership } from "./workspaces.ts";

const styles = ["modern-office", "cozy-library"];

test("Staff roles: each role opens only its own admin items; no role reaches settings or integrations", () => {
  assert.equal(roleCanOpen("editor", "admin.pages"), true);
  assert.equal(roleCanOpen("editor", "admin.orders"), false);
  assert.equal(roleCanOpen("support", "admin.customers"), true);
  assert.equal(roleCanOpen("support", "admin.refunds"), false);
  assert.equal(roleCanOpen("support", "admin.coupons"), false);
  assert.equal(roleCanOpen("finance", "admin.refunds"), true);
  assert.equal(roleCanOpen("finance", "admin.coupons"), true);
  assert.equal(roleCanOpen("finance", "admin.dashboard"), true);
  assert.equal(roleCanOpen(null, "admin.pages"), false);
  for (const k of ["admin.plans", "admin.payments", "admin.smtp-sender", "admin.staff", "admin.platform-settings", "admin.api-keys", "admin.tenants"]) {
    for (const r of Object.keys(STAFF_ROLES)) assert.equal(roleCanOpen(r as "editor", k), false, `${r} must not open ${k}`);
    assert.equal(k in ITEM_AREAS, false);
  }
  assert.deepEqual(areasOf("finance"), ["finance"]);
  assert.equal(isStaffRole("master"), false);
});

test("Invite tokens: stored as a hash, never the token", () => {
  const h = hashToken("abc");
  assert.equal(h.length, 64);
  assert.notEqual(h, "abc");
  assert.equal(h, hashToken("abc"));
  assert.notEqual(h, hashToken("abd"));
});

test("Brand kit: validation, locks and applying to a backdrop", () => {
  assert.throws(() => validateKit({ brandColor: "blue" }, styles), /colour like/);
  assert.throws(() => validateKit({ lockColor: true }, styles), /Choose a brand colour/);
  assert.throws(() => validateKit({ lockStyles: true, approvedStyles: ["nope"] }, styles), /Approve at least one style/);
  const kit = validateKit({ brandName: " Acme ", brandColor: "#AA00BB", approvedStyles: ["cozy-library", "nope"], lockColor: true, lockStyles: true }, styles);
  assert.deepEqual([kit.brandName, kit.brandColor, kit.approvedStyles], ["Acme", "#aa00bb", ["cozy-library"]]);
  assert.deepEqual(applyKit(kit, { brandName: "", brandColor: "#112233", style: "cozy-library" }), { brandName: "Acme", brandColor: "#aa00bb", style: "cozy-library" });
  assert.throws(() => applyKit(kit, { brandName: "X", brandColor: "#112233", style: "modern-office" }), /approved styles/);
  assert.deepEqual(applyKit(EMPTY_KIT, { brandName: "X", brandColor: "#112233", style: "modern-office" }), { brandName: "X", brandColor: "#112233", style: "modern-office" });
});

test("Current workspace: the chosen one if the person belongs, else their own", () => {
  const list: Membership[] = [
    { workspaceId: "w-other", name: "Other", role: "member", ownerUserId: "boss", personal: true },
    { workspaceId: "w-mine", name: "Mine", role: "owner", ownerUserId: "me", personal: true },
  ];
  assert.equal(pickWorkspace(list, "w-other", "me")?.workspaceId, "w-other");
  assert.equal(pickWorkspace(list, "w-stranger", "me")?.workspaceId, "w-mine");
  assert.equal(pickWorkspace(list, undefined, "me")?.workspaceId, "w-mine");
  assert.equal(pickWorkspace([], undefined, "me"), null);
});

test("Current workspace: a person's personal workspace comes before one they created", () => {
  const list: Membership[] = [
    { workspaceId: "w-made", name: "Made", role: "owner", ownerUserId: "me", personal: false },
    { workspaceId: "w-mine", name: "Mine", role: "owner", ownerUserId: "me", personal: true },
  ];
  assert.equal(pickWorkspace(list, undefined, "me")?.workspaceId, "w-mine");
});
