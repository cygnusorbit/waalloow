import { MenuOrderList } from "@/components/menu-order-list";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { menuOrder } from "@/core/db/schema";
import { scoped } from "@/core/db/scoped";
import { sortMenuItems } from "@/core/menu/build";
import { platformManifest } from "@/core/modules/core";
import { modules } from "@/registry";

export default async function MenuOrderPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const order = await scoped(getDb(), { tenantId: tenant.id }).select(menuOrder);
  const all = [platformManifest, ...modules];
  const flat = (surface: "app" | "admin") =>
    sortMenuItems(all, surface, order).map((i) => ({ key: i.key, label: i.label, group: i.group }));
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Menu and module order</h1>
      <p className="max-w-lg text-sm text-neutral-600">Drag items, or use the arrows, to change the order. Changes apply right away.</p>
      <section className="space-y-2"><h2 className="font-medium">Admin menu</h2><MenuOrderList surface="admin" initial={flat("admin")} /></section>
      <section className="space-y-2"><h2 className="font-medium">Customer app menu</h2><MenuOrderList surface="app" initial={flat("app")} /></section>
    </div>
  );
}
