import { TwoFactorForm } from "@/components/two-factor-form";
import { AuthCover } from "@/components/auth-cover";

export const metadata = { title: "Two-factor · WaallooW" };

export default function TwoFactorPage() {
  return (
    <AuthCover>
      <h1 className="text-2xl font-semibold">Two-factor check</h1>
      <TwoFactorForm />
    </AuthCover>
  );
}
