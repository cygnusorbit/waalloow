import { eq } from "drizzle-orm";
import { DeleteAccountForm, ProfileForm, SignOutOthersForm, UnsubscribeForm } from "@/components/account-forms";
import { requireCustomer } from "@/core/auth/request-context";
import { emailOptins } from "@/core/db/schema";
import { scoped } from "@/core/db/scoped";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";

export const metadata = { title: "Account settings · WaallooW" };

export default async function AccountPage() {
  const { session, tenant, db } = await requireCustomer();
  const [optin] = await scoped(db, { tenantId: tenant.id }).select(emailOptins, eq(emailOptins.email, session.user.email.toLowerCase())).limit(1);
  const subscribed = Boolean(optin && optin.confirmedAt && !optin.optedOutAt);
  const h2 = "text-lg font-medium";
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Account settings" />
      <Tabs
        label="Account settings sections"
        items={[
          { label: "Profile", href: "#profile" },
          { label: "Login and 2FA", href: "#login" },
          { label: "Email and consent", href: "#email" },
          { label: "Export or delete data", href: "#data" },
        ]}
      />

      <section id="profile" className="space-y-3">
        <h2 className={h2}>Profile</h2>
        <ProfileForm name={session.user.name} email={session.user.email} />
      </section>

      <section id="login" className="space-y-3">
        <h2 className={h2}>Login and 2FA</h2>
        <p className="text-sm text-neutral-600">You sign in with a link we email you. Each link works once and expires after 15 minutes, so there is no password to keep. Two-factor sign-in is not offered for customer accounts.</p>
        <SignOutOthersForm />
      </section>

      <section id="email" className="space-y-3">
        <h2 className={h2}>Email and consent</h2>
        {subscribed ? (
          <>
            <p className="text-sm text-neutral-600">You get product news and offers. Account and delivery emails are always sent.</p>
            <UnsubscribeForm />
          </>
        ) : (
          <p className="text-sm text-neutral-600">You do not get marketing emails. Account and delivery emails are still sent.</p>
        )}
      </section>

      <section id="data" className="space-y-3">
        <h2 className={h2}>Export or delete data</h2>
        <p className="text-sm text-neutral-600">Download everything we keep about you here: your profile, backdrops, credits, orders and consent record. Images and videos are not in the file; you can download those from each backdrop.</p>
        <a href="/app/account/export" className="inline-block text-sm font-medium underline">Download my data (JSON)</a>
        <p className="pt-4 text-sm text-neutral-600">Deleting your account removes your backdrops, files, credits and sign-in for good. Orders and invoices stay because we must keep accounting records, and your email stays on our do-not-email list.</p>
        <DeleteAccountForm email={session.user.email} />
      </section>
    </div>
  );
}
