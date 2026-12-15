import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { SignOutButton } from "@/components/sign-out-button";
import { requireAdminUser } from "@/core/auth/require-staff";
import { roleCanOpen } from "@/core/staff/roles";
import { getDb } from "@/core/db/client";
import { menuOrder } from "@/core/db/schema";
import { buildMenu } from "@/core/menu/build";
import { platformManifest } from "@/core/modules/core";
import { getPlatformTenantId } from "@/core/tenancy/platform";
import { scoped } from "@/core/db/scoped";
import { modules } from "@/registry";
import pkg from "../../../package.json";

async function AdminFrame({ children }: { children: ReactNode }) {
  const { session, master, role } = await requireAdminUser();
  const db = getDb();
  const tenantId = await getPlatformTenantId(db);
  const order = tenantId ? await scoped(db, { tenantId }).select(menuOrder) : [];
  const full = buildMenu({ manifests: [platformManifest, ...modules], surface: "admin", entitlements: new Map(), order });
  // Staff see only the items their role may open; the Master sees everything.
  const menu = master ? full : full.map((g) => ({ ...g, items: g.items.filter((i) => roleCanOpen(role, i.key)) })).filter((g) => g.items.length > 0);

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-60 shrink-0 flex-col border-r border-neutral-200 bg-neutral-50 p-4">
        <p className="mb-6 text-lg font-semibold">WaallooW</p>
        <nav aria-label="Admin" className="space-y-5">
          {menu.map((g) => (
            <div key={g.group}>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-500">{g.group}</p>
              <ul className="space-y-1">
                {g.items.map((i) => (
                  <li key={i.key}>
                    <Link href={i.href} className="block rounded px-2 py-1 text-sm text-neutral-800 hover:bg-neutral-200">
                      {i.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <p className="mt-auto pt-6 text-xs text-neutral-500">v{pkg.version}</p>
      </aside>
      <div className="flex-1">
        <header className="flex items-center justify-end gap-4 border-b border-neutral-200 px-6 py-3 text-sm">
          <span className="text-neutral-600">{session.user.email}</span>
          <SignOutButton />
        </header>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-neutral-500">Loading…</p>}>
      <AdminFrame>{children}</AdminFrame>
    </Suspense>
  );
}
