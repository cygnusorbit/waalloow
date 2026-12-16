import { TwoFactorForm } from "@/components/two-factor-form";
import { AuthCover } from "@/components/auth-cover";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Two-factor · WaallooW" };

export default function TwoFactorPage() {
  return (
    <AuthCover>
      <PageHeader title="Two-factor check" />
      <TwoFactorForm />
    </AuthCover>
  );
}
