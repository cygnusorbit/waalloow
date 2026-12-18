import { ITEM_AREAS, STAFF_ROLES, type Area, type StaffRole } from "./roles.ts";

/** What a staff role may do on one admin page: nothing, look, or look and change. */
export type Level = "none" | "view" | "manage";
export const LEVELS: readonly Level[] = ["none", "view", "manage"];
const RANK: Record<Level, number> = { none: 0, view: 1, manage: 2 };
export const isLevel = (s: string): s is Level => s in RANK;

/** The pages the Roles and permissions grid controls. Security is left out: every staff role may open it to set up two-factor. */
export const PERMISSION_KEYS: string[] = Object.keys(ITEM_AREAS).filter((k) => k !== "admin.security");

export type PermissionRow = { role: string; itemKey: string; level: string };
/** A role that has saved rows is read from them; a role with none follows the built-in defaults. */
export type Grid = Map<string, Map<string, Level>>;

/** Today's rights (plan 3a item 7): a role manages the pages of its own area, except support, which only looks. */
export const defaultLevel = (role: StaffRole, key: string): Level => {
  const areas: readonly Area[] = STAFF_ROLES[role].areas;
  if (!(ITEM_AREAS[key] ?? []).some((a) => areas.includes(a))) return "none";
  return role === "support" ? "view" : "manage";
};

export const buildGrid = (rows: PermissionRow[]): Grid => {
  const grid: Grid = new Map();
  for (const r of rows) {
    if (!isLevel(r.level)) continue;
    const m = grid.get(r.role) ?? new Map<string, Level>();
    m.set(r.itemKey, r.level);
    grid.set(r.role, m);
  }
  return grid;
};

export const levelOf = (grid: Grid, role: StaffRole | null, key: string): Level => {
  if (!role) return "none";
  if (key === "admin.security") return "view";
  const saved = grid.get(role);
  if (saved) return saved.get(key) ?? "none";
  return defaultLevel(role, key);
};

const atLeast = (have: Level, need: Level) => RANK[have] >= RANK[need];

export const canOpenItem = (grid: Grid, role: StaffRole | null, key: string): boolean => atLeast(levelOf(grid, role, key), "view");

/** `target` is a page key like "admin.pages", or an area ("content", "support", "finance") meaning any page of that area. */
export const allows = (grid: Grid, role: StaffRole | null, target: string | readonly string[], need: Level): boolean => {
  const targets = typeof target === "string" ? [target] : target;
  return targets.some((t) => {
    const keys = t.startsWith("admin.") ? [t] : PERMISSION_KEYS.filter((k) => (ITEM_AREAS[k] ?? []).includes(t as Area));
    return keys.some((k) => atLeast(levelOf(grid, role, k), need));
  });
};

/** The rows to store for one role from the form: every page gets a row, so the saved role no longer follows the defaults. */
export const rowsForRole = (role: StaffRole, levels: Record<string, Level>): PermissionRow[] =>
  PERMISSION_KEYS.map((itemKey) => ({ role, itemKey, level: levels[itemKey] ?? "none" }));

/** Form switches: "manage" implies "view". */
export const levelFromSwitches = (view: boolean, manage: boolean): Level => (manage ? "manage" : view ? "view" : "none");
