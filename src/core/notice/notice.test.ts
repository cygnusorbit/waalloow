import assert from "node:assert/strict";
import { test } from "node:test";
import { saveNotice } from "./notice.ts";

const fakeDb = { insert: () => ({ values: () => ({ onDuplicateKeyUpdate: async () => undefined }) }) } as never;

test("banner: script links and empty enabled banners are refused, good ones are cleaned", async () => {
  await assert.rejects(saveNotice(fakeDb, "t", { enabled: true, text: "Hi", linkLabel: "Go", href: "javascript:alert(1)" }), /web address/);
  await assert.rejects(saveNotice(fakeDb, "t", { enabled: true, text: "  ", linkLabel: "", href: "" }), /message/);
  const ok = await saveNotice(fakeDb, "t", { enabled: true, text: "  Upgrade today  ", linkLabel: " See plans ", href: "/pricing" });
  assert.deepEqual(ok, { enabled: true, text: "Upgrade today", linkLabel: "See plans", href: "/pricing" });
});
