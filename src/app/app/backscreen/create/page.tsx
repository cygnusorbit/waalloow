import { CreateBackdropForm } from "@/components/create-backdrop-form";
import { requireCustomer } from "@/core/auth/request-context";
import { activeBrandKit } from "@/core/workspaces/current";

export default async function CreatePage() {
  const { session, tenant, db } = await requireCustomer();
  const { kit } = await activeBrandKit(db, tenant.id, session.user.id);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Create a backdrop</h1>
      <p className="max-w-lg text-sm text-neutral-600">Tell us about your brand and we will make a free watermarked sample you can look at before you buy.</p>
      <CreateBackdropForm kit={{ brandName: kit.brandName, brandColor: kit.brandColor, hasLogo: kit.hasLogo, lockColor: kit.lockColor, allowedStyles: kit.lockStyles ? kit.approvedStyles : [] }} />
    </div>
  );
}
