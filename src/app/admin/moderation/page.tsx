import { BlockedWordsForm } from "@/components/moderation-form";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { formatDate, getLocale } from "@/core/settings/locale";
import { getBlockedWords, listRefusals } from "@/core/moderation/moderation";

const REASONS: Record<string, string> = { "blocked-word": "Blocked word", "image-service": "Image service" };

export default async function ModerationPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [{ words, custom }, refused, locale] = await Promise.all([getBlockedWords(db, tenant.id, parseSecretsKey(process.env.SECRETS_KEY)), listRefusals(db, tenant.id), getLocale(db, tenant.id)]);
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Moderation</h1>
      <p className="max-w-xl text-sm text-neutral-600">Words customers type in CreativeStudio (pictures, posters, logos) are checked against this list before anything is made. A match is refused and costs nothing. The image services also refuse some requests on their own. The list catches names, not look-alike pictures.</p>
      <section className="space-y-3" aria-label="Blocked words">
        <h2 className="text-lg font-medium">Blocked words</h2>
        <BlockedWordsForm words={words} custom={custom} />
      </section>
      <section className="space-y-3" aria-label="Refused requests">
        <h2 className="text-lg font-medium">Refused requests</h2>
        <p className="text-sm text-neutral-600">Last 30 days: {refused.total} refused ({Object.entries(refused.byReason).map(([k, n]) => `${REASONS[k] ?? k} ${n}`).join(", ") || "none"}). The words a customer typed are not stored.</p>
        {refused.latest.length === 0 ? null : (
          <table className="w-full max-w-3xl text-start text-sm">
            <thead><tr className="border-b border-neutral-200 text-neutral-500"><th className="py-2 pe-4 font-medium">When</th><th className="py-2 pe-4 font-medium">Tool</th><th className="py-2 pe-4 font-medium">Reason</th><th className="py-2 font-medium">List entry</th></tr></thead>
            <tbody>
              {refused.latest.map((r) => (
                <tr key={r.id} className="border-b border-neutral-100"><td className="py-2 pe-4">{formatDate(r.when, locale)}</td><td className="py-2 pe-4">{r.tool}</td><td className="py-2 pe-4">{REASONS[r.reason] ?? r.reason}</td><td className="py-2">{r.entry}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
