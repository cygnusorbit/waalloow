/**
 * Creates what a fresh database needs: the platform tenant, its domains, the starter plans
 * and the Master account. Safe to run again (it only fills in what is missing).
 *
 *   npm run db:seed        (reads .env.local)
 *
 * Needs: DATABASE_URL, BETTER_AUTH_SECRET, SEED_MASTER_EMAIL, SEED_MASTER_PASSWORD (12+ chars).
 * Optional: PLATFORM_HOSTS (comma separated, default "localhost").
 */
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import { createAuth } from "../src/core/auth/auth.ts";
import { writeAudit } from "../src/core/audit/log.ts";
import * as schema from "../src/core/db/schema.ts";

const need = (name: string): string => {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is required (see .env.example)`);
  return v;
};

const PLATFORM_MODULES = ["backscreen", "creativestudio"];

const STARTER_PLANS: { key: string; name: string; sortOrder: number; entitlements: { key: string; limitValue: number | null }[] }[] = [
  { key: "free", name: "Free", sortOrder: 0, entitlements: [{ key: "backscreen.demo", limitValue: null }] },
  { key: "pro", name: "Pro", sortOrder: 10, entitlements: [{ key: "backscreen", limitValue: null }, { key: "creativestudio.generate", limitValue: 200 }] },
  { key: "pro_plus", name: "Pro Plus", sortOrder: 20, entitlements: [{ key: "backscreen", limitValue: null }, { key: "creativestudio", limitValue: null }] },
];

const main = async () => {
  const email = need("SEED_MASTER_EMAIL").toLowerCase();
  const password = need("SEED_MASTER_PASSWORD");
  const hosts = (process.env.PLATFORM_HOSTS ?? "localhost").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);

  const pool = createPool({ uri: need("DATABASE_URL"), timezone: "Z", connectionLimit: 4, flags: ["FOUND_ROWS"] });
  const db = drizzle(pool, { schema, mode: "default" });
  const auth = createAuth({ db, secret: need("BETTER_AUTH_SECRET"), baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000" });

  try {
    // platform tenant
    let [platform] = await db.select().from(schema.tenants).where(eq(schema.tenants.type, "platform")).limit(1);
    if (!platform) {
      const id = randomUUID();
      await db.insert(schema.tenants).values({ id, type: "platform", name: "WaallooW" });
      [platform] = await db.select().from(schema.tenants).where(eq(schema.tenants.id, id)).limit(1);
      console.log("created platform tenant");
    }
    if (!platform) throw new Error("platform tenant missing after insert");

    for (const host of hosts) {
      const [exists] = await db.select().from(schema.tenantDomains).where(eq(schema.tenantDomains.host, host)).limit(1);
      if (!exists) await db.insert(schema.tenantDomains).values({ id: randomUUID(), tenantId: platform.id, host, verifiedAt: new Date() });
    }

    const [settings] = await db.select().from(schema.tenantSettings).where(eq(schema.tenantSettings.tenantId, platform.id)).limit(1);
    if (!settings) await db.insert(schema.tenantSettings).values({ tenantId: platform.id, businessName: "WaallooW", currency: "USD", timezone: "UTC", language: "en" });

    // platform tenant gets every module
    for (const moduleKey of PLATFORM_MODULES) {
      await db
        .insert(schema.tenantModules)
        .values({ id: randomUUID(), tenantId: platform.id, moduleKey, enabled: true })
        .onDuplicateKeyUpdate({ set: { enabled: true } });
    }

    // starter plans (placeholders; real pricing and limits are decided later)
    for (const plan of STARTER_PLANS) {
      let [row] = await db.select().from(schema.plans).where(eq(schema.plans.key, plan.key)).limit(1);
      if (!row) {
        const id = randomUUID();
        await db.insert(schema.plans).values({ id, key: plan.key, name: plan.name, sortOrder: plan.sortOrder });
        [row] = await db.select().from(schema.plans).where(eq(schema.plans.id, id)).limit(1);
      }
      if (!row) continue;
      for (const e of plan.entitlements) {
        await db
          .insert(schema.planEntitlements)
          .values({ id: randomUUID(), planId: row.id, key: e.key, limitValue: e.limitValue })
          .onDuplicateKeyUpdate({ set: { limitValue: e.limitValue } });
      }
    }

    // The price of one backdrop is a Single Payment plan. Created once; the Master edits the price on Plans and pricing, One-Time.
    const [oneBackdrop] = await db.select().from(schema.plans).where(eq(schema.plans.key, "one-backdrop")).limit(1);
    if (!oneBackdrop) {
      await db.insert(schema.plans).values({ id: randomUUID(), key: "one-backdrop", name: "One backdrop", status: "active", priceAmount: 499, priceCurrency: "USD", billingInterval: "one_time", sortOrder: 100 });
    }

    // Master account
    let [master] = await db.select().from(schema.user).where(eq(schema.user.email, email)).limit(1);
    if (!master) {
      await auth.api.signUpEmail({ body: { name: "Master", email, password } });
      [master] = await db.select().from(schema.user).where(eq(schema.user.email, email)).limit(1);
      console.log(`created Master account ${email}`);
    }
    if (!master) throw new Error("Master user missing after sign-up");
    await db.update(schema.user).set({ role: "admin", emailVerified: true }).where(eq(schema.user.id, master.id));

    const [member] = await db
      .select()
      .from(schema.tenantUsers)
      .where(and(eq(schema.tenantUsers.tenantId, platform.id), eq(schema.tenantUsers.userId, master.id)))
      .limit(1);
    if (!member) {
      await db.insert(schema.tenantUsers).values({ id: randomUUID(), tenantId: platform.id, userId: master.id, role: "owner" });
      await writeAudit(db, platform.id, { actorId: master.id, action: "seed.master", target: master.id });
    }
    console.log("seed complete");
  } finally {
    await pool.end();
  }
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
