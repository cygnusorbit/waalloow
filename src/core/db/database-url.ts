/** Fails with a message that says what to enter, instead of a bare ERR_INVALID_URL. */
const EXPECTED = "DATABASE_URL must be a full connection URL: mysql://USER:PASSWORD@HOST:3306/DB_NAME (URL-encode special characters in the password)";

export const assertDatabaseUrl = (value: string): void => {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${EXPECTED}. The value given is not a valid URL.`);
  }
  if (parsed.protocol !== "mysql:") {
    throw new Error(`${EXPECTED}. The value given does not start with mysql://.`);
  }
  if (!parsed.hostname) {
    throw new Error(`${EXPECTED}. The value given has no host.`);
  }
  if (!parsed.username) {
    throw new Error(`${EXPECTED}. The value given has no user name.`);
  }
  if (parsed.pathname.length <= 1) {
    throw new Error(`${EXPECTED}. The value given has no database name.`);
  }
};
