import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { createLocalStorage, resolveStoragePath } from "./local.ts";

test("files are stored per tenant and read back", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "waalloow-"));
  const st = createLocalStorage(root);
  await st.put("tenant-a", "bs/p1/sample.png", Buffer.from("A"));
  assert.equal((await st.get("tenant-a", "bs/p1/sample.png"))?.toString(), "A");
  assert.equal(await st.get("tenant-b", "bs/p1/sample.png"), null, "another tenant cannot see it");
  assert.equal(await st.exists("tenant-a", "bs/p1/sample.png"), true);
  assert.equal(await st.exists("tenant-a", "missing.png"), false);
});

test("keys cannot escape the tenant folder", () => {
  const root = "/data";
  for (const bad of ["../x", "a/../../x", "/etc/passwd", "a//b", "", ".hidden/../x", "a/b\\c"]) {
    assert.throws(() => resolveStoragePath(root, "tenant-a", bad), /./, bad);
  }
  for (const badTenant of ["", "..", "a/b", "../t"]) {
    assert.throws(() => resolveStoragePath(root, badTenant, "ok.png"), /./, badTenant);
  }
  assert.equal(resolveStoragePath(root, "tenant-a", "a/b.png"), path.join("/data", "tenant-a", "a", "b.png"));
});
