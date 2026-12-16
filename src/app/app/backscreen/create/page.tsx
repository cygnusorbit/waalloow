import { CreateBackdropForm } from "@/components/create-backdrop-form";
import { requireCustomer } from "@/core/auth/request-context";
import { activeBrandKit } from "@/core/workspaces/current";
import { PageHeader } from "@/components/ui/page-header";

export default async function CreatePage() {
  const { session, tenant, db } = await requireCustomer();
  const { kit } = await activeBrandKit(db, tenant.id, session.user.id);
  return (
    <div className="space-y-6">
      <PageHeader title="Create a backdrop" description="Tell us about your brand and we will make a free watermarked sample you can look at before you buy." />
      <CreateBackdropForm kit={{ brandName: kit.brandName, brandColor: kit.brandColor, hasLogo: kit.hasLogo, lockColor: kit.lockColor, allowedStyles: kit.lockStyles ? kit.approvedStyles : [] }} />
    </div>
  );
}
