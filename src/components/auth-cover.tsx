import type { ReactNode } from "react";

/** The split sign-in layout: a brand panel on desktop widths, the form on the right. The panel is decoration only. */
export function AuthCover({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(28rem,34rem)]">
      <aside aria-hidden="true" className="relative hidden items-center justify-center overflow-hidden bg-(--accent) lg:flex">
        <span className="absolute -start-24 -top-24 h-96 w-96 rounded-full bg-(--accent-fg)/10" />
        <span className="absolute -bottom-32 -end-16 h-112 w-112 rounded-full bg-(--accent-fg)/10" />
        <span className="relative text-6xl font-bold tracking-tight text-(--accent-fg)">WaallooW</span>
      </aside>
      <div className="flex items-center justify-center bg-(--background) p-6">
        <div className="flex w-full max-w-sm flex-col gap-6">{children}</div>
      </div>
    </main>
  );
}
