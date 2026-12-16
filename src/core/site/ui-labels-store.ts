import type { MySql2Database } from "drizzle-orm/mysql2";
import { patchExtra, readExtra } from "./extra.ts";
import { changedLabels, labelsFromStored, type UiLabels } from "./ui-labels.ts";

type Db = MySql2Database<Record<string, unknown>>;

export const getUiLabels = async (db: Db, tenantId: string): Promise<UiLabels> => labelsFromStored((await readExtra(db, tenantId)).uiLabels);

export const saveUiLabels = (db: Db, tenantId: string, labels: UiLabels) => patchExtra(db, tenantId, "uiLabels", changedLabels(labels));
