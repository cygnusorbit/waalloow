import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Tenant-aware file storage. Every file lives under <root>/<tenantId>/..., and a key can never
 * climb out of its tenant's folder. Swap this for S3 or similar later behind the same interface.
 */
export type TenantStorage = {
  put(tenantId: string, key: string, data: Buffer): Promise<void>;
  get(tenantId: string, key: string): Promise<Buffer | null>;
  exists(tenantId: string, key: string): Promise<boolean>;
  /** Deletes a folder and everything in it (for example one backdrop). Nothing happens if it is not there. */
  removeFolder(tenantId: string, key: string): Promise<void>;
};

const SAFE_PART = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export const resolveStoragePath = (root: string, tenantId: string, key: string): string => {
  if (!SAFE_PART.test(tenantId)) throw new Error("Invalid tenant id for storage");
  const parts = key.split("/");
  if (parts.length === 0 || parts.some((p) => !SAFE_PART.test(p) || p === "." || p === "..")) {
    throw new Error("Invalid storage key");
  }
  const base = path.resolve(root, tenantId);
  const full = path.resolve(base, ...parts);
  if (!full.startsWith(base + path.sep)) throw new Error("Storage key escapes its tenant folder");
  return full;
};

export const createLocalStorage = (root: string): TenantStorage => ({
  async put(tenantId, key, data) {
    const file = resolveStoragePath(root, tenantId, key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, data);
  },
  async get(tenantId, key) {
    try {
      return await readFile(resolveStoragePath(root, tenantId, key));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw e;
    }
  },
  async exists(tenantId, key) {
    try {
      await stat(resolveStoragePath(root, tenantId, key));
      return true;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return false;
      throw e;
    }
  },
  async removeFolder(tenantId, key) {
    await rm(resolveStoragePath(root, tenantId, key), { recursive: true, force: true });
  },
});

let shared: TenantStorage | undefined;
export const getStorage = (): TenantStorage => (shared ??= createLocalStorage(process.env.STORAGE_DIR ?? path.resolve(process.cwd(), "storage")));
