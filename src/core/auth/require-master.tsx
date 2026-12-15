import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "../db/client.ts";
import { getAuth } from "./index.ts";
import { isMaster } from "./master.ts";

/** For server components in /admin: returns the signed-in Master or redirects to /login. */
export const requireMaster = async () => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
  if (!(await isMaster(getDb(), session.user.id))) redirect("/login?error=not-allowed");
  return session;
};
