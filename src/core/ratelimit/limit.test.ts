import assert from "node:assert/strict";
import { test } from "node:test";
import { hashBucket, hitRateLimit, MAX_WINDOW_MS } from "./limit.ts";

test("the stored key is a stable hash that hides the email or address", () => {
  assert.equal(hashBucket("magic:e:a@b.test"), hashBucket("magic:e:a@b.test"));
  assert.notEqual(hashBucket("magic:e:a@b.test"), hashBucket("magic:e:c@d.test"));
  assert.match(hashBucket("magic:e:a@b.test"), /^[0-9a-f]{64}$/);
  assert.ok(!hashBucket("magic:e:a@b.test").includes("a@b.test"));
});

test("a window of zero, a fraction, or longer than a day is refused before the database is touched", async () => {
  const noDb = null as never;
  await assert.rejects(hitRateLimit(noDb, "t", "k", 5, 0), /window/);
  await assert.rejects(hitRateLimit(noDb, "t", "k", 5, 1.5), /window/);
  await assert.rejects(hitRateLimit(noDb, "t", "k", 5, MAX_WINDOW_MS + 1), /window/);
});
