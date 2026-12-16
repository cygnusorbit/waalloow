import type { ReactNode } from "react";

export type IconName =
  | "home" | "users" | "cart" | "mail" | "bell" | "file" | "grid" | "plug" | "settings" | "image"
  | "sparkles" | "card" | "user" | "help" | "chevron" | "menu" | "dollar" | "bolt" | "building"
  | "cpu" | "check" | "palette";

/** Our own small line icons (24 x 24 grid, drawn with the current text colour). */
const PATHS: Record<IconName, ReactNode> = {
  home: (<><path d="M4 11.5 12 4l8 7.5" /><path d="M6 10v9h12v-9" /><path d="M10 19v-5h4v5" /></>),
  users: (<><circle cx="9" cy="8" r="3.25" /><path d="M3.5 19c.5-3 2.7-4.75 5.5-4.75s5 1.75 5.5 4.75" /><circle cx="17" cy="9" r="2.5" /><path d="M16.5 14.4c2.4 0 3.9 1.4 4.3 3.6" /></>),
  cart: (<><path d="M4 5h2l2 10h9.5l1.5-7H7" /><circle cx="9.5" cy="19" r="1.25" /><circle cx="16.5" cy="19" r="1.25" /></>),
  mail: (<><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="m4 7 8 6 8-6" /></>),
  bell: (<><path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 1.5h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></>),
  file: (<><path d="M7 3.5h6.5L18 8v12.5H7z" /><path d="M13.5 3.5V8H18" /><path d="M9.5 12.5h6M9.5 16h6" /></>),
  grid: (<><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></>),
  plug: (<><path d="M9 3.5v5M15 3.5v5" /><path d="M6.5 8.5h11v3.5a5.5 5.5 0 0 1-11 0z" /><path d="M12 17.5v3" /></>),
  settings: (<><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>),
  image: (<><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><circle cx="9" cy="10" r="1.75" /><path d="m4 17 5-4.5 4 3.5 3-2.5 4.5 3.5" /></>),
  sparkles: (<><path d="M12 3.5 13.8 9l5.7 1.9-5.7 1.9L12 18.5l-1.8-5.7L4.5 10.9 10.2 9z" /><path d="M19 16.5v3M17.5 18h3" /></>),
  card: (<><rect x="3.5" y="6" width="17" height="12" rx="2" /><path d="M3.5 10.5h17M7 15h3" /></>),
  user: (<><circle cx="12" cy="8.5" r="3.5" /><path d="M5 19.5c.6-3.6 3.4-5.5 7-5.5s6.4 1.9 7 5.5" /></>),
  help: (<><circle cx="12" cy="12" r="8.5" /><path d="M9.7 9.7a2.4 2.4 0 1 1 3.4 2.2c-.7.4-1.1.9-1.1 1.8" /><path d="M12 16.6v.1" /></>),
  chevron: <path d="m9 6 6 6-6 6" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  dollar: (<><path d="M12 4v16" /><path d="M16 8.2c-.6-1.2-2-1.9-4-1.9-2.3 0-3.9 1-3.9 2.7 0 4 8 1.9 8 6 0 1.7-1.7 2.8-4.1 2.8-2.1 0-3.6-.8-4.2-2.2" /></>),
  bolt: <path d="M13 3.5 6 13.5h5l-1 7 7-10h-5z" />,
  building: (<><path d="M5 20.5V5.5h9v15" /><path d="M14 10.5h5v10" /><path d="M8.5 9h2M8.5 12.5h2M8.5 16h2" /></>),
  cpu: (<><rect x="7" y="7" width="10" height="10" rx="2" /><path d="M10 3.5v3M14 3.5v3M10 17.5v3M14 17.5v3M3.5 10h3M3.5 14h3M17.5 10h3M17.5 14h3" /></>),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  palette: (<><path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-1 1.5-2-.5-1 0-2.5 1.5-2.5h2a3.5 3.5 0 0 0 3.5-3.5C20.5 7 16.7 3.5 12 3.5z" /><circle cx="8" cy="11" r="1" /><circle cx="11" cy="7.5" r="1" /><circle cx="15.5" cy="8.5" r="1" /></>),
};

export function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {PATHS[name]}
    </svg>
  );
}
