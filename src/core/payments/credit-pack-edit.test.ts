import assert from "node:assert/strict";
import { test } from "node:test";
import { addPack, changePack, CreditPackError, removePack, reorderPacks, type CreditBundle } from "./credit-packs.ts";

const packs: CreditBundle[] = [{ id: "a", name: "A", credits: 10, amount: 499 }, { id: "b", name: "B", credits: 30, amount: 1299 }];

test("adding, changing, removing and ordering credit packs", () => {
  const added = addPack(packs, { name: "A", credits: "5", price: "2.50" }, "USD");
  assert.deepEqual(added[2], { id: "a-x", name: "A", credits: 5, amount: 250 });
  assert.equal(changePack(packs, "b", { name: "Big", credits: "40", price: "9" }, "USD")[1]?.amount, 900);
  assert.deepEqual(removePack(packs, "a").map((p) => p.id), ["b"]);
  assert.deepEqual(reorderPacks(packs, ["b", "a"]).map((p) => p.id), ["b", "a"]);
});

test("a bad credit pack says what is wrong", () => {
  assert.throws(() => addPack(packs, { name: "", credits: "5", price: "1" }, "USD"), CreditPackError);
  assert.throws(() => addPack(packs, { name: "X", credits: "0", price: "1" }, "USD"), /Credits/);
  assert.throws(() => addPack(packs, { name: "X", credits: "5", price: "0" }, "USD"), /more than zero/);
  assert.throws(() => changePack(packs, "zz", { name: "X", credits: "5", price: "1" }, "USD"), /gone/);
  assert.throws(() => removePack([packs[0]!], "a"), /at least one/);
  assert.throws(() => reorderPacks(packs, ["a"]), /changed/);
});
