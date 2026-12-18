import assert from "node:assert/strict";
import { test } from "node:test";
import { exportFileName, optinState, selectForExport } from "./optin-export.ts";

const d = new Date("2026-01-01");
const rows = [
  { id: "1", email: "a@x.com", source: "homepage", confirmedAt: d, optedOutAt: null },
  { id: "2", email: "b@x.com", source: "homepage", confirmedAt: null, optedOutAt: null },
  { id: "3", email: "c@y.com", source: "signup", confirmedAt: d, optedOutAt: d },
];
const lists = new Map([["1", ["L1"]], ["2", ["L1", "L2"]], ["3", ["L2"]]]);

test("the state follows the Subscribers page", () => {
  assert.deepEqual(rows.map(optinState), ["Subscribed", "Pending", "Unsubscribed"]);
});

test("one list gives exactly the people on it", () => {
  assert.deepEqual(selectForExport(rows, { list: "L1" }, lists).map((r) => r.id), ["1", "2"]);
  assert.deepEqual(selectForExport(rows, { list: "L2" }, lists).map((r) => r.id), ["2", "3"]);
});

test("filters combine, and no filter gives everyone", () => {
  assert.deepEqual(selectForExport(rows, { list: "L1", status: "Pending" }, lists).map((r) => r.id), ["2"]);
  assert.deepEqual(selectForExport(rows, { source: "signup" }, lists).map((r) => r.id), ["3"]);
  assert.deepEqual(selectForExport(rows, { q: "B@X" }, lists).map((r) => r.id), ["2"]);
  assert.equal(selectForExport(rows, {}, lists).length, 3);
});

test("a person on no list never matches a list filter", () => {
  assert.deepEqual(selectForExport(rows, { list: "L3" }, lists), []);
});

test("the file name is safe", () => {
  assert.equal(exportFileName("Signup Users"), "subscribers-signup-users.csv");
  assert.equal(exportFileName('Evil"\r\nname/../'), "subscribers-evil-name.csv");
  assert.equal(exportFileName("日本語"), "subscribers.csv");
  assert.equal(exportFileName(), "subscribers.csv");
});
