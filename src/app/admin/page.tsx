import { count } from "drizzle-orm";
import { requireMaster } from "@/core/auth/require-master";
import { getDb } from "@/core/db/client";
import { tenants, user } from "@/core/db/schema";

export default async function AdminDashboard() {
  await requireMaster();
  const db = getDb();
  const [t] = await db.select({ n: count() }).from(tenants);
  const [u] = await db.select({ n: count() }).from(user);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <dl className="grid max-w-md grid-cols-2 gap-4">
        <div className="rounded-lg border border-neutral-200 p-4">
          <dt className="text-sm text-neutral-500">Tenants</dt>
          <dd className="text-2xl font-semibold">{t?.n ?? 0}</dd>
        </div>
        <div className="rounded-lg border border-neutral-200 p-4">
          <dt className="text-sm text-neutral-500">Users</dt>
          <dd className="text-2xl font-semibold">{u?.n ?? 0}</dd>
        </div>
      </dl>
    </div>
  );
}
