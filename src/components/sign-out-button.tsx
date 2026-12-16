"use client";
import { useRouter } from "next/navigation";
import { authClient } from "@/core/auth/client";

export function SignOutButton({ className = "text-sm text-neutral-600 underline hover:text-neutral-900" }: { className?: string }) {
  const router = useRouter();
  const out = async () => {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  };
  return (
    <button type="button" onClick={out} className={className}>
      Sign out
    </button>
  );
}
