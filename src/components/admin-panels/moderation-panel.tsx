import { BlockedWordsForm } from "@/components/moderation-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getBlockedWords } from "@/core/moderation/moderation";

/** The blocked-words list. Shown on Moderation and on Module settings. */
export async function ModerationPanel() {
  const { tenant } = await getRequestTenant();
  const { words, custom } = await getBlockedWords(getDb(), tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  return (
    <Card aria-label="Blocked words">
      <CardHeader title="Blocked words" subtitle="Words customers type in CreativeStudio are checked against this list before anything is made. A match is refused and costs nothing." />
      <CardBody className="pt-0"><BlockedWordsForm words={words} custom={custom} /></CardBody>
    </Card>
  );
}
