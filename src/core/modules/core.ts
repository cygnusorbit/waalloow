import type { ModuleManifest } from "./types.ts";

/** Platform-level admin pages (not a sellable module). */
export const platformManifest: ModuleManifest = {
  key: "platform",
  name: "Platform",
  version: "0.1.0",
  tablePrefix: "",
  settingsTab: false,
  menu: [
    { key: "admin.dashboard", label: "Dashboard", href: "/admin", surface: "admin", group: "Overview", defaultPosition: 10 },
    { key: "admin.customers", label: "All customers", href: "/admin/customers", surface: "admin", group: "People", defaultPosition: 12 },
    { key: "admin.staff", label: "Staff and roles", href: "/admin/staff", surface: "admin", group: "People", defaultPosition: 13 },
    { key: "admin.orders", label: "Orders", href: "/admin/orders", surface: "admin", group: "Sales", defaultPosition: 20 },
    { key: "admin.pages", label: "Pages", href: "/admin/pages", surface: "admin", group: "Marketing", defaultPosition: 25 },
    { key: "admin.plans", label: "Plans", href: "/admin/plans", surface: "admin", group: "Sales", defaultPosition: 21 },
    { key: "admin.subscriptions", label: "Subscriptions", href: "/admin/subscriptions", surface: "admin", group: "Sales", defaultPosition: 22 },
    { key: "admin.refunds-coupons", label: "Refunds and coupons", href: "/admin/refunds-coupons", surface: "admin", group: "Sales", defaultPosition: 24 },
    { key: "admin.credits", label: "Credits", href: "/admin/credits", surface: "admin", group: "Sales", defaultPosition: 23 },
    { key: "admin.legal-pages", label: "Legal pages", href: "/admin/legal-pages", surface: "admin", group: "Marketing", defaultPosition: 43 },
    { key: "admin.seo", label: "SEO and redirects", href: "/admin/seo", surface: "admin", group: "Marketing", defaultPosition: 44 },
    { key: "admin.themes", label: "Themes", href: "/admin/themes", surface: "admin", group: "Marketing", defaultPosition: 42 },
    { key: "admin.notice", label: "Customer banner", href: "/admin/notice", surface: "admin", group: "Marketing", defaultPosition: 40 },
    { key: "admin.payments", label: "Payments", href: "/admin/payments", surface: "admin", group: "Sales", defaultPosition: 22 },
    { key: "admin.ghl", label: "GoHighLevel", href: "/admin/ghl", surface: "admin", group: "Marketing", defaultPosition: 35 },
    { key: "admin.smtp-sender", label: "SMTP and sender", href: "/admin/smtp-sender", surface: "admin", group: "Integrations", defaultPosition: 60 },
    { key: "admin.optins", label: "Email opt-ins", href: "/admin/optins", surface: "admin", group: "Marketing", defaultPosition: 30 },
    { key: "admin.platform-settings", label: "Platform settings", href: "/admin/platform-settings", surface: "admin", group: "System", defaultPosition: 70 },
    { key: "admin.menu-order", label: "Menu order", href: "/admin/menu-order", surface: "admin", group: "System", defaultPosition: 80 },
    { key: "admin.audit", label: "Audit log", href: "/admin/audit", surface: "admin", group: "System", defaultPosition: 90 },
    { key: "admin.security", label: "Security (2FA)", href: "/admin/security", surface: "admin", group: "System", defaultPosition: 100 },
  ],
};
