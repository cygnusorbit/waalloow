import assert from "node:assert/strict";
import { test } from "node:test";
import { createOpportunity, removeTags, testConnection, upsertContact } from "./client.ts";

const fakeFetch = (status: number, body: unknown, seen: { url?: string; init?: RequestInit } = {}) =>
  (async (url: string, init: RequestInit) => { seen.url = url; seen.init = init; return new Response(JSON.stringify(body), { status }); }) as unknown as typeof fetch;

test("upsert sends token, location and tags; returns the contact id", async () => {
  const seen: { url?: string; init?: RequestInit } = {};
  const r = await upsertContact({ token: "pit-1", locationId: "loc1" }, { email: "a@b.co", name: "Ann", tags: ["backscreen"] }, fakeFetch(200, { contact: { id: "c9" } }, seen));
  assert.equal(r.id, "c9");
  assert.equal(seen.url, "https://services.leadconnectorhq.com/contacts/upsert");
  assert.equal((seen.init?.headers as Record<string, string>).Authorization, "Bearer pit-1");
  assert.deepEqual(JSON.parse(String(seen.init?.body)), { locationId: "loc1", email: "a@b.co", name: "Ann", tags: ["backscreen"] });
});

test("upsert and test connection report failures plainly", async () => {
  await assert.rejects(upsertContact({ token: "t", locationId: "l" }, { email: "a@b.co" }, fakeFetch(401, { message: "Unauthorized" })), /Unauthorized/);
  assert.equal((await testConnection({ token: "t", locationId: "l" }, fakeFetch(200, {}))).ok, true);
  assert.match((await testConnection({ token: "t", locationId: "l" }, fakeFetch(403, {}))).message, /rejected/);
  const down = (async () => { throw new Error("net"); }) as unknown as typeof fetch;
  assert.match((await testConnection({ token: "t", locationId: "l" }, down)).message, /Could not reach/);
});

test("upsert sends custom fields in GHL's shape", async () => {
  const seen: { url?: string; init?: RequestInit } = {};
  await upsertContact({ token: "t", locationId: "l" }, { email: "a@b.co", customFields: [{ key: "waalloow_plan", value: "pro" }] }, fakeFetch(200, { contact: { id: "c" } }, seen));
  assert.deepEqual(JSON.parse(String(seen.init?.body)).customFields, [{ key: "waalloow_plan", field_value: "pro" }]);
});

test("opportunities and tag removal call the right endpoints", async () => {
  const seen: { url?: string; init?: RequestInit } = {};
  const o = await createOpportunity({ token: "t", locationId: "l" }, { pipelineId: "p", stageId: "s", contactId: "c", name: "N", value: 4.99 }, fakeFetch(200, { opportunity: { id: "o1" } }, seen));
  assert.equal(o.id, "o1");
  assert.equal(seen.url, "https://services.leadconnectorhq.com/opportunities/");
  assert.equal(JSON.parse(String(seen.init?.body)).monetaryValue, 4.99);
  await removeTags({ token: "t" }, "c1", ["plan-free"], fakeFetch(200, {}, seen));
  assert.equal(seen.init?.method, "DELETE");
  assert.match(String(seen.url), /contacts\/c1\/tags$/);
  await assert.rejects(removeTags({ token: "t" }, "c1", ["x"], fakeFetch(500, {})), /refused/);
});
