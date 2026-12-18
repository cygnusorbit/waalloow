import type { MySql2Database } from "drizzle-orm/mysql2";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";

type Db = MySql2Database<Record<string, unknown>>;

export class OpsError extends Error {}

/** Switches a feature can read. Every flag is on until the Master turns it off. */
export const KNOWN_FLAGS = {
  loop_videos: "Loop videos (Backdrop)",
  setup_assistant: "Setup assistant (Backdrop)",
} as const;
export type FlagKey = keyof typeof KNOWN_FLAGS;
export const FLAG_KEYS = Object.keys(KNOWN_FLAGS) as FlagKey[];

/** The free samples a person may make in a day when their plan sets no number of its own. */
export const DEFAULT_FREE_TRIES = 5;
export const MAX_MESSAGE = 300;

export type Ops = {
  /** A flag missing here is on. */
  flags: Partial<Record<FlagKey, boolean>>;
  maintenance: { on: boolean; message: string };
  /** Free samples and drafts older than this many days are deleted by the job queue. 0 keeps everything. */
  retentionDays: number;
  freeTries: number;
  /** When on, staff (editor, support, finance) must have two-factor sign-in before they can open an admin page. Off until the Master turns it on. */
  staffTwoFactor: boolean;
};

export const DEFAULT_OPS: Ops = { flags: {}, maintenance: { on: false, message: "" }, retentionDays: 0, freeTries: DEFAULT_FREE_TRIES, staffTwoFactor: false };

export const MAINTENANCE_DEFAULT_MESSAGE = "We are doing some maintenance. Please check back soon.";

const NAMESPACE = "ops";

export const getOps = async (db: Db, tenantId: string, key: Buffer): Promise<Ops> => {
  const s = (await getTenantConfig<Partial<Ops>>(db, tenantId, NAMESPACE, key)) ?? {};
  return {
    flags: s.flags ?? {},
    maintenance: { on: Boolean(s.maintenance?.on), message: s.maintenance?.message ?? "" },
    retentionDays: Number.isInteger(s.retentionDays) ? (s.retentionDays as number) : DEFAULT_OPS.retentionDays,
    freeTries: Number.isInteger(s.freeTries) && (s.freeTries as number) > 0 ? (s.freeTries as number) : DEFAULT_FREE_TRIES,
    staffTwoFactor: s.staffTwoFactor === true,
  };
};

/** Reads then writes the whole record, so saving one form never wipes the others. */
const update = async (db: Db, tenantId: string, key: Buffer, change: (o: Ops) => Ops) => setTenantConfig(db, tenantId, NAMESPACE, change(await getOps(db, tenantId, key)), key);

export const isFlagOn = async (db: Db, tenantId: string, flag: FlagKey, key: Buffer): Promise<boolean> => (await getOps(db, tenantId, key)).flags[flag] !== false;

/** The flags form sends "on" for every flag that stays on. */
export const saveFlags = (db: Db, tenantId: string, on: Record<string, boolean>, key: Buffer) =>
  update(db, tenantId, key, (o) => ({ ...o, flags: Object.fromEntries(FLAG_KEYS.map((k) => [k, on[k] !== false])) }));

export const saveMaintenance = async (db: Db, tenantId: string, input: { on: boolean; message: string }, key: Buffer) => {
  const message = input.message.replace(/\s+/g, " ").trim();
  if (message.length > MAX_MESSAGE) throw new OpsError(`The maintenance message can be up to ${MAX_MESSAGE} characters.`);
  await update(db, tenantId, key, (o) => ({ ...o, maintenance: { on: input.on, message } }));
};

const wholeNumber = (text: string, label: string, min: number, max: number): number => {
  const t = text.trim();
  if (!/^\d{1,5}$/.test(t)) throw new OpsError(`${label} must be a whole number.`);
  const n = Number(t);
  if (n < min || n > max) throw new OpsError(`${label} must be between ${min} and ${max}.`);
  return n;
};

export const validateOperations = (raw: { retentionDays: string; freeTries: string }) => ({
  retentionDays: wholeNumber(raw.retentionDays || "0", "Backdrop retention (days)", 0, 3650),
  freeTries: wholeNumber(raw.freeTries || String(DEFAULT_FREE_TRIES), "Free tries per day", 1, 1000),
});

export const saveOperations = (db: Db, tenantId: string, v: { retentionDays: number; freeTries: number }, key: Buffer) => update(db, tenantId, key, (o) => ({ ...o, ...v }));

export const saveStaffTwoFactor = (db: Db, tenantId: string, required: boolean, key: Buffer) => update(db, tenantId, key, (o) => ({ ...o, staffTwoFactor: required }));

/** The line customers see while maintenance is on; null when it is off. */
export const maintenanceNotice = async (db: Db, tenantId: string, key: Buffer): Promise<string | null> => {
  const { maintenance } = await getOps(db, tenantId, key);
  return maintenance.on ? maintenance.message || MAINTENANCE_DEFAULT_MESSAGE : null;
};
