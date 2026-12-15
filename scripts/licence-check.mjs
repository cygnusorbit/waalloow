// Lists the licences of production dependencies and fails only on strong copyleft (GPL / AGPL / SSPL),
// which would force us to open our own code. Everything else is reported, not policed.
import { readFileSync } from "node:fs";

const lock = JSON.parse(readFileSync(new URL("../package-lock.json", import.meta.url), "utf8"));
const counts = new Map();
const bad = [];
const unknown = [];

for (const [name, info] of Object.entries(lock.packages ?? {})) {
  if (!name || info.dev || info.devOptional) continue;
  const lic = typeof info.license === "string" ? info.license : info.license?.type ?? info.licenses?.map((l) => l.type).join(" OR ");
  const pkg = name.replace(/^.*node_modules\//, "");
  if (!lic) { unknown.push(pkg); continue; }
  counts.set(lic, (counts.get(lic) ?? 0) + 1);
  // an OR expression is fine if at least one option is permissive
  const options = lic.replace(/[()]/g, "").split(/\s+OR\s+/i);
  const strong = (o) => /(^|[^L])GPL|AGPL|SSPL/i.test(o) && !/LGPL/i.test(o);
  if (options.every(strong)) bad.push(`${pkg} (${lic})`);
}

console.log("Production dependency licences:");
for (const [lic, n] of [...counts.entries()].sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(4)}  ${lic}`);
if (unknown.length) console.log(`No licence field (${unknown.length}): ${unknown.slice(0, 10).join(", ")}${unknown.length > 10 ? ", ..." : ""}`);
if (bad.length) {
  console.error(`\nStrong copyleft found:\n  ${bad.join("\n  ")}`);
  process.exit(1);
}
console.log("\nLicence check OK (no strong copyleft in production dependencies).");
