/** One-line summary of a database error for server logs. Never includes SQL or parameters. */
export const describeDbError = (err: unknown): string => {
  const fields: Record<string, unknown> = typeof err === "object" && err !== null ? { ...err } : {};
  const parts: string[] = [];
  for (const key of ["code", "errno", "sqlState", "address", "port"]) {
    const value = fields[key];
    if (typeof value === "string" || typeof value === "number") parts.push(`${key}=${value}`);
  }
  const message = err instanceof Error ? err.message : String(err);
  parts.push(`message=${message.slice(0, 200)}`);
  return parts.join(" ");
};
