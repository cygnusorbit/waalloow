import { MagicLinkForm } from "@/components/magic-link-form";
import { StartEmailBox } from "@/components/start-wizard";
import { PageHeader } from "@/components/ui/page-header";
import type { SiteData } from "@/core/pages/site-data-shape";

/**
 * The sign-up form and the start wizard as page-builder parts. The forms are the app's own, so the builder edits only the words around them.
 * The consent wording and the privacy and terms links come from Platform settings through the live site data.
 */
export function SignUpFormPart({ data, title, description, mailingListId }: { data: SiteData | null; title: string; description: string; mailingListId?: string }) {
  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6 px-6 py-12">
      <PageHeader title={title} description={description || undefined} />
      <MagicLinkForm mode="signup" optinText={data?.consentText} mailingListId={mailingListId} />
    </section>
  );
}

export function StartWizardPart({ title, mailingListId }: { title: string; mailingListId?: string }) {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-col gap-6 px-6 py-12">
      <PageHeader title={title} />
      <StartEmailBox mailingListId={mailingListId} />
    </section>
  );
}
