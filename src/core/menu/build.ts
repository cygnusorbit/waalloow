import type { ModuleManifest, ModuleMenuItem, Surface } from "../modules/types.ts";
import { can, type Entitlements } from "../entitlements/resolve.ts";

export type MenuOrderRow = { surface: Surface; parentKey: string; itemKey: string; position: number };
export type MenuGroup = { group: string; items: ModuleMenuItem[] };

/**
 * Build the menu for one surface.
 * - App items are shown only when the tenant is entitled to the item's module (locked items are a later phase).
 * - Admin and tenant surfaces are role-gated by the page, not by plans, so every item is kept.
 * - Position: saved drag-and-drop order first, then the manifest default, then key for a stable result.
 */
/** Every item of one surface in display order: saved order first, then manifest default, then key. */
export const sortMenuItems = (manifests: ModuleManifest[], surface: Surface, order: MenuOrderRow[]): ModuleMenuItem[] => {
  const saved = new Map(order.filter((o) => o.surface === surface).map((o) => [o.itemKey, o.position]));
  return manifests
    .flatMap((m) => m.menu.filter((i) => i.surface === surface))
    .sort((a, b) => {
      const pa = saved.get(a.key) ?? a.defaultPosition;
      const pb = saved.get(b.key) ?? b.defaultPosition;
      return pa - pb || a.key.localeCompare(b.key);
    });
};

export const buildMenu = (args: {
  manifests: ModuleManifest[];
  surface: Surface;
  entitlements: Entitlements;
  order: MenuOrderRow[];
}): MenuGroup[] => {
  const items = sortMenuItems(
    args.manifests.filter((m) => args.surface !== "app" || can(args.entitlements, m.key)),
    args.surface,
    args.order,
  );

  const groups = new Map<string, ModuleMenuItem[]>();
  for (const item of items) groups.set(item.group, [...(groups.get(item.group) ?? []), item]);
  return [...groups.entries()].map(([group, list]) => ({ group, items: list }));
};
