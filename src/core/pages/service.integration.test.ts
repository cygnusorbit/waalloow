import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import * as s from "../db/schema.ts";
import { createPage, getPage, getPublishedBySlug, listPages, savePage } from "./service.ts";

const url = process.env.DATABASE_URL;

test("pages: draft is hidden, publish shows it, tenants are separate, slugs are unique", { skip: !url }, async () => {
  const pool = createPool({ uri: url as string, timezone: "Z", connectionLimit: 4 });
  const db = drizzle(pool, { schema: s, mode: "default" });
  const a = randomUUID();
  const b = randomUUID();
  try {
    await db.insert(s.tenants).values([{ id: a, type: "direct", name: "A" }, { id: b, type: "direct", name: "B" }]);
    const id = await createPage(db, a, { title: "Pricing", slug: "Pricing" });
    assert.equal(await getPublishedBySlug(db, a, "pricing"), null, "draft not public");
    await assert.rejects(createPage(db, a, { title: "Again", slug: "pricing" }), /already exists/);
    await createPage(db, b, { title: "Pricing B", slug: "pricing" }); // same slug in another tenant is fine
    await assert.rejects(createPage(db, a, { title: "x", slug: "admin" }), /reserved/);

    await savePage(db, a, id, { content: [{ type: "Hero", props: { id: "h1", title: "Hi" } }], root: {} }, true);
    const live = await getPublishedBySlug(db, a, "pricing");
    assert.ok(live);
    assert.equal(await getPublishedBySlug(db, b, "pricing"), null, "other tenant's slug is its own page, still a draft");
    assert.equal(await getPage(db, b, id), null, "cannot read another tenant's page");
    assert.equal((await listPages(db, a)).length, 1);
    await savePage(db, b, id, { content: [], root: {} }, true); // wrong tenant: updates nothing
    assert.equal(JSON.stringify((await getPage(db, a, id))?.data).includes("Hero"), true);
    await assert.rejects(savePage(db, a, id, { nope: 1 }, true), /Invalid/);
  } finally {
    await db.delete(s.sitePages).where(inArray(s.sitePages.tenantId, [a, b]));
    await db.delete(s.tenants).where(inArray(s.tenants.id, [a, b]));
    await pool.end();
  }
});
