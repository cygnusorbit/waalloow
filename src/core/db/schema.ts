import { bigint, boolean, index, int, json, longtext, mysqlEnum, mysqlTable, primaryKey, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

const id = () => varchar("id", { length: 36 });
const tenantId = () => varchar("tenant_id", { length: 36 }).notNull();
const workspaceId = () => varchar("workspace_id", { length: 36 }).notNull();
const createdAt = () => timestamp("created_at", { mode: "date" }).notNull().defaultNow();

export const tenants = mysqlTable("tenants", {
  id: id().primaryKey(),
  type: mysqlEnum("type", ["platform", "direct", "enterprise", "white_label"]).notNull(),
  status: mysqlEnum("status", ["active", "suspended", "terminated"]).notNull().default("active"),
  name: varchar("name", { length: 191 }).notNull(),
  parentId: varchar("parent_id", { length: 36 }),
  createdAt: createdAt(),
});

export const tenantDomains = mysqlTable(
  "tenant_domains",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    host: varchar("host", { length: 253 }).notNull(),
    verifiedAt: timestamp("verified_at", { mode: "date" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("tenant_domains_host_uq").on(t.host), index("tenant_domains_tenant_idx").on(t.tenantId)],
);

export const workspaces = mysqlTable(
  "workspaces",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    name: varchar("name", { length: 191 }).notNull(),
    /** The person whose own workspace this is. Their plan decides whether Team features are on. */
    ownerUserId: varchar("owner_user_id", { length: 191 }),
    /** Set to the person's id on their own personal workspace (one per person, kept by the unique key); empty on workspaces they created later. */
    personalFor: varchar("personal_for", { length: 191 }),
    createdAt: createdAt(),
  },
  (t) => [index("workspaces_tenant_idx").on(t.tenantId), index("workspaces_owner_idx").on(t.tenantId, t.ownerUserId), uniqueIndex("workspaces_personal_uq").on(t.tenantId, t.personalFor)],
);

export const tenantSettings = mysqlTable("tenant_settings", {
  tenantId: varchar("tenant_id", { length: 36 }).primaryKey(),
  businessName: varchar("business_name", { length: 191 }),
  legalName: varchar("legal_name", { length: 191 }),
  contactEmail: varchar("contact_email", { length: 191 }),
  country: varchar("country", { length: 2 }),
  region: varchar("region", { length: 100 }),
  taxId: varchar("tax_id", { length: 64 }),
  currency: varchar("currency", { length: 3 }),
  timezone: varchar("timezone", { length: 64 }),
  language: varchar("language", { length: 16 }),
  taxMode: mysqlEnum("tax_mode", ["inclusive", "exclusive"]),
  invoicePrefix: varchar("invoice_prefix", { length: 16 }),
  extra: json("extra"),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().onUpdateNow(),
});

export const tenantContracts = mysqlTable(
  "tenant_contracts",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    startsAt: timestamp("starts_at", { mode: "date" }),
    renewsAt: timestamp("renews_at", { mode: "date" }),
    termMonths: int("term_months"),
    limitOverrides: json("limit_overrides"),
    notes: varchar("notes", { length: 2000 }),
    createdAt: createdAt(),
  },
  (t) => [index("tenant_contracts_tenant_idx").on(t.tenantId)],
);

export const auditLog = mysqlTable(
  "audit_log",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    actorId: varchar("actor_id", { length: 36 }).notNull(),
    impersonatorId: varchar("impersonator_id", { length: 36 }),
    action: varchar("action", { length: 100 }).notNull(),
    target: varchar("target", { length: 191 }),
    detail: json("detail"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_log_tenant_idx").on(t.tenantId, t.createdAt)],
);

export const menuOrder = mysqlTable(
  "menu_order",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    surface: mysqlEnum("surface", ["app", "tenant", "admin"]).notNull(),
    parentKey: varchar("parent_key", { length: 100 }).notNull().default(""),
    itemKey: varchar("item_key", { length: 100 }).notNull(),
    position: int("position").notNull(),
  },
  (t) => [uniqueIndex("menu_order_uq").on(t.tenantId, t.surface, t.parentKey, t.itemKey)],
);

/* ---------------------------------------------------------------------------
 * Auth (Better Auth: core + admin + two-factor plugins). Column names follow
 * Better Auth's expected model so the Drizzle adapter works without mapping.
 * ------------------------------------------------------------------------- */
export const user = mysqlTable("user", {
  id: varchar("id", { length: 191 }).primaryKey(),
  name: varchar("name", { length: 191 }).notNull(),
  email: varchar("email", { length: 191 }).notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: varchar("role", { length: 50 }).default("user"),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires", { mode: "date" }),
  twoFactorEnabled: boolean("two_factor_enabled").default(false),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().onUpdateNow(),
});

export const session = mysqlTable(
  "session",
  {
    id: varchar("id", { length: 191 }).primaryKey(),
    expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
    token: varchar("token", { length: 191 }).notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: varchar("user_id", { length: 191 }).notNull(),
    impersonatedBy: varchar("impersonated_by", { length: 191 }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().onUpdateNow(),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = mysqlTable(
  "account",
  {
    id: varchar("id", { length: 191 }).primaryKey(),
    accountId: varchar("account_id", { length: 191 }).notNull(),
    providerId: varchar("provider_id", { length: 191 }).notNull(),
    userId: varchar("user_id", { length: 191 }).notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { mode: "date" }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { mode: "date" }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().onUpdateNow(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = mysqlTable(
  "verification",
  {
    id: varchar("id", { length: 191 }).primaryKey(),
    identifier: varchar("identifier", { length: 191 }).notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().onUpdateNow(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

export const twoFactor = mysqlTable(
  "two_factor",
  {
    id: varchar("id", { length: 191 }).primaryKey(),
    secret: text("secret").notNull(),
    backupCodes: text("backup_codes").notNull(),
    userId: varchar("user_id", { length: 191 }).notNull(),
    verified: boolean("verified").default(true),
    failedVerificationCount: int("failed_verification_count").default(0),
    lockedUntil: timestamp("locked_until", { mode: "date" }),
  },
  (t) => [index("two_factor_user_idx").on(t.userId)],
);

/** Which tenant(s) a user belongs to, and with what role inside that tenant. */
export const tenantUsers = mysqlTable(
  "tenant_users",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    userId: varchar("user_id", { length: 191 }).notNull(),
    role: mysqlEnum("role", ["owner", "admin", "staff", "member"]).notNull().default("member"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("tenant_users_uq").on(t.tenantId, t.userId), index("tenant_users_user_idx").on(t.userId)],
);

/* ---------------------------------------------------------------------------
 * Plans and entitlements
 * ------------------------------------------------------------------------- */
export const plans = mysqlTable("plans", {
  id: id().primaryKey(),
  key: varchar("key", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 191 }).notNull(),
  status: mysqlEnum("status", ["active", "hidden", "retired"]).notNull().default("active"),
  sortOrder: int("sort_order").notNull().default(0),
  /** List price in the currency's minor unit (cents). 0 means free. */
  priceAmount: int("price_amount").notNull().default(0),
  priceCurrency: varchar("price_currency", { length: 3 }).notNull().default("USD"),
  /** How often a paid plan renews. */
  billingInterval: mysqlEnum("billing_interval", ["month", "year", "one_time"]).notNull().default("month"),
  createdAt: createdAt(),
});

/** What a plan unlocks: a module key ("bs") or a feature key ("bs.video_export"), with an optional numeric limit. */
export const planEntitlements = mysqlTable(
  "plan_entitlements",
  {
    id: id().primaryKey(),
    planId: varchar("plan_id", { length: 36 }).notNull(),
    key: varchar("key", { length: 100 }).notNull(),
    limitValue: int("limit_value"),
    /** Days of access counted from purchase. Empty means no end. */
    durationDays: int("duration_days"),
  },
  (t) => [uniqueIndex("plan_entitlements_uq").on(t.planId, t.key)],
);

export const tenantSubscriptions = mysqlTable(
  "tenant_subscriptions",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    planId: varchar("plan_id", { length: 36 }).notNull(),
    status: mysqlEnum("status", ["trialing", "active", "past_due", "canceled", "expired"]).notNull(),
    currentPeriodEnd: timestamp("current_period_end", { mode: "date" }),
    createdAt: createdAt(),
  },
  (t) => [index("tenant_subscriptions_tenant_idx").on(t.tenantId)],
);

/** A customer's own plan. The tenant's plan above decides which modules exist; this decides what one person gets. */
export const userSubscriptions = mysqlTable(
  "user_subscriptions",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    userId: varchar("user_id", { length: 191 }).notNull(),
    planId: varchar("plan_id", { length: 36 }).notNull(),
    status: mysqlEnum("status", ["active", "past_due", "canceled", "expired"]).notNull().default("active"),
    source: mysqlEnum("source", ["manual", "stripe"]).notNull(),
    /** The provider's customer id, used to open the card-management page. */
    customerRef: varchar("customer_ref", { length: 191 }),
    /** Set when a renewal payment failed: the customer keeps the plan until this time. */
    graceUntil: timestamp("grace_until", { mode: "date" }),
    /** The payment provider's subscription id, used to match renewals and cancellations. */
    externalId: varchar("external_id", { length: 191 }),
    currentPeriodEnd: timestamp("current_period_end", { mode: "date" }),
    createdAt: createdAt(),
  },
  (t) => [index("user_subscriptions_user_idx").on(t.tenantId, t.userId), index("user_subscriptions_ext_idx").on(t.tenantId, t.externalId)],
);

/** Discount codes (Refunds and coupons). `value` is a whole percent, or an amount in minor units when kind is fixed. */
export const coupons = mysqlTable(
  "coupons",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    code: varchar("code", { length: 40 }).notNull(),
    kind: mysqlEnum("kind", ["percent", "fixed"]).notNull(),
    value: int("value").notNull(),
    currency: varchar("currency", { length: 3 }),
    maxUses: int("max_uses"),
    used: int("used").notNull().default(0),
    expiresAt: timestamp("expires_at", { mode: "date" }),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("coupons_code_uq").on(t.tenantId, t.code)],
);

/** One row per AI call (generation, loop video, assistant answer). `cost` is in minor units of `currency`; failed calls cost 0. */
export const aiUsage = mysqlTable(
  "ai_usage",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    module: varchar("module", { length: 40 }).notNull(),
    action: varchar("action", { length: 20 }).notNull(),
    provider: varchar("provider", { length: 40 }).notNull(),
    status: mysqlEnum("status", ["ok", "failed"]).notNull(),
    cost: int("cost").notNull().default(0),
    currency: varchar("currency", { length: 3 }).notNull().default("USD"),
    createdAt: createdAt(),
  },
  (t) => [index("ai_usage_tenant_time_idx").on(t.tenantId, t.createdAt)],
);

/** Addresses that must not be emailed: bounced, complained, or added by hand. Marketing skips every row; transactional mail skips bounce and complaint. */
export const emailSuppressions = mysqlTable(
  "email_suppressions",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    email: varchar("email", { length: 191 }).notNull(),
    reason: mysqlEnum("reason", ["bounce", "complaint", "manual"]).notNull(),
    note: varchar("note", { length: 191 }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("email_suppressions_uq").on(t.tenantId, t.email)],
);

/** Old address to new address (SEO and redirects). `fromPath` starts with a slash and has no query. */
export const redirects = mysqlTable(
  "redirects",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    fromPath: varchar("from_path", { length: 255 }).notNull(),
    toUrl: varchar("to_url", { length: 500 }).notNull(),
    permanent: boolean("permanent").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("redirects_from_uq").on(t.tenantId, t.fromPath)],
);

/** Outgoing webhook endpoints. The signing secret is stored encrypted and shown once, when the endpoint is added. */
export const webhookEndpoints = mysqlTable(
  "webhook_endpoints",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    url: varchar("url", { length: 500 }).notNull(),
    events: varchar("events", { length: 300 }).notNull(),
    secret: text("secret").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("webhook_endpoints_tenant_idx").on(t.tenantId)],
);

/** One row per event per endpoint: the delivery log and the retry queue in one. */
export const webhookDeliveries = mysqlTable(
  "webhook_deliveries",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    endpointId: varchar("endpoint_id", { length: 36 }).notNull(),
    event: varchar("event", { length: 60 }).notNull(),
    payload: text("payload").notNull(),
    status: mysqlEnum("status", ["pending", "ok", "failed"]).notNull().default("pending"),
    attempts: int("attempts").notNull().default(0),
    nextAttemptAt: timestamp("next_attempt_at", { mode: "date" }).notNull().defaultNow(),
    lastStatus: int("last_status"),
    lastError: varchar("last_error", { length: 191 }),
    createdAt: createdAt(),
  },
  (t) => [index("webhook_deliveries_due_idx").on(t.status, t.nextAttemptAt), index("webhook_deliveries_tenant_idx").on(t.tenantId, t.createdAt)],
);

/** API keys. Only a hash is stored; the key itself is shown once. Owned by a tenant or workspace (plan 3a item 13). */
export const apiKeys = mysqlTable(
  "api_keys",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    ownerType: mysqlEnum("owner_type", ["tenant", "workspace"]).notNull().default("tenant"),
    ownerId: varchar("owner_id", { length: 36 }).notNull(),
    name: varchar("name", { length: 80 }).notNull(),
    prefix: varchar("prefix", { length: 12 }).notNull(),
    keyHash: varchar("key_hash", { length: 64 }).notNull(),
    scopes: varchar("scopes", { length: 200 }).notNull(),
    revokedAt: timestamp("revoked_at", { mode: "date" }),
    lastUsedAt: timestamp("last_used_at", { mode: "date" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("api_keys_hash_uq").on(t.keyHash), index("api_keys_tenant_idx").on(t.tenantId)],
);

/** Background jobs for the job queue (run by the runner route or "Run now"). */
export const jobs = mysqlTable(
  "jobs",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    type: varchar("type", { length: 40 }).notNull(),
    payload: text("payload"),
    status: mysqlEnum("status", ["queued", "running", "done", "failed", "cancelled"]).notNull().default("queued"),
    tries: int("tries").notNull().default(0),
    maxTries: int("max_tries").notNull().default(3),
    runAfter: timestamp("run_after", { mode: "date" }).notNull().defaultNow(),
    lastError: varchar("last_error", { length: 191 }),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().onUpdateNow(),
  },
  (t) => [index("jobs_due_idx").on(t.status, t.runAfter), index("jobs_tenant_idx").on(t.tenantId, t.createdAt)],
);

/** Master/parent switch per tenant and module. A missing row means "follow the plan". */
export const tenantModules = mysqlTable(
  "tenant_modules",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    moduleKey: varchar("module_key", { length: 64 }).notNull(),
    enabled: boolean("enabled").notNull(),
  },
  (t) => [uniqueIndex("tenant_modules_uq").on(t.tenantId, t.moduleKey)],
);

/** Per-tenant config by namespace ("theme", "email", "ghl"). Secrets are stored encrypted. */
export const tenantConfig = mysqlTable(
  "tenant_config",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    namespace: varchar("namespace", { length: 64 }).notNull(),
    value: text("value").notNull(),
    encrypted: boolean("encrypted").notNull().default(false),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().onUpdateNow(),
  },
  (t) => [uniqueIndex("tenant_config_uq").on(t.tenantId, t.namespace)],
);

/** Fixed-window counters behind the rate limits (src/core/ratelimit). `bucket` is a hash of the key, never an email or an address. */
export const rateLimits = mysqlTable(
  "rate_limits",
  {
    tenantId: tenantId(),
    bucket: varchar("bucket", { length: 64 }).notNull(),
    windowStart: bigint("window_start", { mode: "number" }).notNull(),
    hits: int("hits").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.tenantId, t.bucket, t.windowStart] })],
);

/** Backdrop wizard answers waiting for the emailed link to be opened (src/modules/backscreen/pending-start.ts). Keyed by a hash of the address; deleted when used or after 24 hours. */
export const bsPendingStarts = mysqlTable(
  "bs_pending_starts",
  {
    tenantId: tenantId(),
    emailHash: varchar("email_hash", { length: 64 }).notNull(),
    siteUrl: varchar("site_url", { length: 255 }),
    brandName: varchar("brand_name", { length: 80 }).notNull(),
    brandColor: varchar("brand_color", { length: 7 }).notNull(),
    style: varchar("style", { length: 40 }).notNull(),
    logoB64: longtext("logo_b64"),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.tenantId, t.emailHash] })],
);

/* ---------------------------------------------------------------------------
 * Payments (section 7a): gateway adapter per tenant, prices per currency,
 * orders, payments, invoices, one credits ledger, webhook idempotency.
 * Amounts are integers in the currency's minor unit.
 * ------------------------------------------------------------------------- */
export const paymentGateways = mysqlTable(
  "payment_gateways",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    provider: varchar("provider", { length: 32 }).notNull(),
    mode: mysqlEnum("mode", ["test", "live"]).notNull().default("test"),
    configEnc: text("config_enc"),
    enabled: boolean("enabled").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("payment_gateways_tenant_idx").on(t.tenantId)],
);

export const prices = mysqlTable(
  "prices",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    planId: varchar("plan_id", { length: 36 }),
    currency: varchar("currency", { length: 3 }).notNull(),
    amount: int("amount").notNull(),
    interval: mysqlEnum("interval", ["one_time", "month", "year"]).notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("prices_tenant_idx").on(t.tenantId, t.planId)],
);

export const orders = mysqlTable(
  "orders",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    userId: varchar("user_id", { length: 191 }).notNull(),
    status: mysqlEnum("status", ["pending", "paid", "failed", "refunded", "canceled"]).notNull().default("pending"),
    /** Coupon applied at checkout and the amount it took off (minor units). */
    couponCode: varchar("coupon_code", { length: 40 }),
    discount: int("discount").notNull().default(0),
    /** What the order buys: one backdrop, or a pack of credits (then `credits` says how many). */
    kind: mysqlEnum("kind", ["backdrop", "credits"]).notNull().default("backdrop"),
    credits: int("credits"),
    currency: varchar("currency", { length: 3 }).notNull(),
    subtotal: int("subtotal").notNull(),
    tax: int("tax").notNull().default(0),
    total: int("total").notNull(),
    taxMode: mysqlEnum("tax_mode", ["inclusive", "exclusive"]).notNull().default("exclusive"),
    idempotencyKey: varchar("idempotency_key", { length: 128 }),
    createdAt: createdAt(),
  },
  (t) => [index("orders_tenant_idx").on(t.tenantId, t.createdAt), uniqueIndex("orders_idem_uq").on(t.tenantId, t.idempotencyKey)],
);

export const payments = mysqlTable(
  "payments",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    orderId: varchar("order_id", { length: 36 }).notNull(),
    gatewayId: varchar("gateway_id", { length: 36 }),
    provider: varchar("provider", { length: 32 }).notNull(),
    providerRef: varchar("provider_ref", { length: 191 }),
    /** The provider's reference for the money itself (Stripe payment intent). A refund needs it. */
    paymentRef: varchar("payment_ref", { length: 191 }),
    method: varchar("method", { length: 32 }),
    status: mysqlEnum("status", ["pending", "succeeded", "failed", "refunded"]).notNull().default("pending"),
    amount: int("amount").notNull(),
    currency: varchar("currency", { length: 3 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("payments_order_idx").on(t.orderId), uniqueIndex("payments_ref_uq").on(t.provider, t.providerRef)],
);

export const invoices = mysqlTable(
  "invoices",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    orderId: varchar("order_id", { length: 36 }).notNull(),
    number: varchar("number", { length: 64 }).notNull(),
    /** Running number inside the tenant. The invoice number is the prefix plus this. */
    seq: int("seq").notNull().default(0),
    status: mysqlEnum("status", ["draft", "issued", "void"]).notNull().default("issued"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("invoices_number_uq").on(t.tenantId, t.number), uniqueIndex("invoices_order_uq").on(t.tenantId, t.orderId), uniqueIndex("invoices_seq_uq").on(t.tenantId, t.seq)],
);

/** Append-only. Balance = sum(delta). The idempotency key makes retries and double webhooks harmless. */
export const creditLedger = mysqlTable(
  "credit_ledger",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    userId: varchar("user_id", { length: 191 }).notNull(),
    delta: int("delta").notNull(),
    reason: varchar("reason", { length: 64 }).notNull(),
    refType: varchar("ref_type", { length: 32 }),
    refId: varchar("ref_id", { length: 64 }),
    idempotencyKey: varchar("idempotency_key", { length: 128 }).notNull(),
    /** The module whose plan credits this row belongs to (for example "backscreen"); empty = the shared pool, which also holds bought credits. */
    module: varchar("module", { length: 32 }),
    /** When plan credits given by this row lapse; empty = never (bought credits). */
    expiresAt: timestamp("expires_at", { mode: "date" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("credit_ledger_idem_uq").on(t.tenantId, t.idempotencyKey), index("credit_ledger_user_idx").on(t.tenantId, t.userId)],
);

export const webhookEvents = mysqlTable(
  "webhook_events",
  {
    id: id().primaryKey(),
    provider: varchar("provider", { length: 32 }).notNull(),
    eventId: varchar("event_id", { length: 191 }).notNull(),
    receivedAt: createdAt(),
  },
  (t) => [uniqueIndex("webhook_events_uq").on(t.provider, t.eventId)],
);

/* ---------------------------------------------------------------------------
 * Email opt-in (consent record kept per tenant and address)
 * ------------------------------------------------------------------------- */
export const emailOptins = mysqlTable(
  "email_optins",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    email: varchar("email", { length: 191 }).notNull(),
    userId: varchar("user_id", { length: 191 }),
    source: varchar("source", { length: 64 }).notNull(),
    consentText: varchar("consent_text", { length: 500 }).notNull(),
    /** Double opt-in: set when the person proves they own the address (clicks the emailed link). Marketing only goes to confirmed rows. */
    confirmedAt: timestamp("confirmed_at", { mode: "date" }),
    optedOutAt: timestamp("opted_out_at", { mode: "date" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("email_optins_uq").on(t.tenantId, t.email)],
);

/* ---------------------------------------------------------------------------
 * Mailing lists (plan section 8, "Lists and tags"). A subscriber can be on several lists; every tenant has one default list ("Main list").
 * ------------------------------------------------------------------------- */
export const mailingLists = mysqlTable(
  "mailing_lists",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    name: varchar("name", { length: 80 }).notNull(),
    description: varchar("description", { length: 300 }).notNull().default(""),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("mailing_lists_name_uq").on(t.tenantId, t.name)],
);

export const mailingListMembers = mysqlTable(
  "mailing_list_members",
  {
    tenantId: tenantId(),
    listId: varchar("list_id", { length: 36 }).notNull(),
    optinId: varchar("optin_id", { length: 36 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.listId, t.optinId] }), index("mailing_list_members_optin_idx").on(t.optinId)],
);

/* Pages built with the page builder (Puck). `data` is Puck's JSON document. */
export const sitePages = mysqlTable(
  "site_pages",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    slug: varchar("slug", { length: 100 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    data: json("data").notNull(),
    published: boolean("published").notNull().default(false),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().onUpdateNow(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("site_pages_uq").on(t.tenantId, t.slug)],
);

/* ---------------------------------------------------------------------------
 * Backdrop module (tables start with bs_)
 * ------------------------------------------------------------------------- */
export const bsProjects = mysqlTable(
  "bs_projects",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    userId: varchar("user_id", { length: 191 }).notNull(),
    brandName: varchar("brand_name", { length: 80 }).notNull(),
    brandColor: varchar("brand_color", { length: 7 }).notNull(),
    style: varchar("style", { length: 32 }).notNull(),
    status: mysqlEnum("status", ["draft", "sample_ready", "awaiting_payment", "purchased"]).notNull().default("draft"),
    orderId: varchar("order_id", { length: 36 }),
    createdAt: createdAt(),
  },
  (t) => [index("bs_projects_user_idx").on(t.tenantId, t.userId, t.createdAt)],
);

/** The backdrop library: room pictures the Master uploads for the free backdrop flow (plan 3b.2 difference 45). The pictures live in file storage under backdrops/<id>/. wall_* is where the logo goes, in thousandths of the picture. */
export const bsBackdrops = mysqlTable(
  "bs_backdrops",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    name: varchar("name", { length: 80 }).notNull(),
    enabled: boolean("enabled").notNull().default(true),
    wallX: int("wall_x").notNull(),
    wallY: int("wall_y").notNull(),
    wallW: int("wall_w").notNull(),
    wallH: int("wall_h").notNull(),
    position: int("position").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("bs_backdrops_tenant_idx").on(t.tenantId, t.enabled, t.position)],
);

/* ---------------------------------------------------------------------------
 * Stage 5: engagement and inbound webhooks
 * ------------------------------------------------------------------------- */
/** An upgrade notification: who sees which message (one or more variants), when, and how often. Shown as a banner in the customer area. */
export const notificationRules = mysqlTable(
  "notification_rules",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    name: varchar("name", { length: 80 }).notNull(),
    audience: mysqlEnum("audience", ["all", "free", "paid"]).notNull().default("free"),
    trigger: mysqlEnum("trigger", ["always", "credits_low", "new_signup"]).notNull().default("always"),
    /** credits_low: balance at or under this. new_signup: account is at most this many days old. */
    triggerValue: int("trigger_value").notNull().default(0),
    /** JSON list of { key, text, ctaLabel, href }. Two or more variants make an A/B test. */
    variants: text("variants").notNull(),
    frequencyHours: int("frequency_hours").notNull().default(24),
    startsAt: timestamp("starts_at", { mode: "date" }),
    endsAt: timestamp("ends_at", { mode: "date" }),
    enabled: boolean("enabled").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("notification_rules_tenant_idx").on(t.tenantId, t.enabled)],
);

/** Views, clicks and dismissals per rule and variant. The person is stored as a hash. */
export const notificationEvents = mysqlTable(
  "notification_events",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    ruleId: varchar("rule_id", { length: 36 }).notNull(),
    variantKey: varchar("variant_key", { length: 20 }).notNull(),
    event: mysqlEnum("event", ["view", "click", "dismiss"]).notNull(),
    subject: varchar("subject", { length: 64 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("notification_events_rule_idx").on(t.tenantId, t.ruleId, t.createdAt), index("notification_events_subject_idx").on(t.tenantId, t.ruleId, t.subject, t.event)],
);

/** Every inbound GoHighLevel webhook, once per webhook id, so a repeat is ignored. */
export const ghlInboundEvents = mysqlTable(
  "ghl_inbound_events",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    webhookId: varchar("webhook_id", { length: 100 }).notNull(),
    type: varchar("type", { length: 60 }).notNull(),
    result: varchar("result", { length: 60 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("ghl_inbound_uq").on(t.tenantId, t.webhookId), index("ghl_inbound_tenant_idx").on(t.tenantId, t.createdAt)],
);

/** Who is in a workspace, with a workspace role (owner, admin, member, viewer). */
export const workspaceMembers = mysqlTable(
  "workspace_members",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    workspaceId: varchar("workspace_id", { length: 36 }).notNull(),
    userId: varchar("user_id", { length: 191 }).notNull(),
    role: mysqlEnum("role", ["owner", "admin", "member", "viewer"]).notNull().default("member"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("workspace_members_uq").on(t.workspaceId, t.userId), index("workspace_members_user_idx").on(t.tenantId, t.userId)],
);

/** The Shared library of a workspace: backdrops a member chose to share with everyone in it (plan 14a, Team group). */
export const workspaceLibrary = mysqlTable(
  "workspace_library",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    workspaceId: varchar("workspace_id", { length: 36 }).notNull(),
    sharedBy: varchar("shared_by", { length: 191 }).notNull(),
    projectId: varchar("project_id", { length: 36 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("workspace_library_uq").on(t.workspaceId, t.projectId), index("workspace_library_ws_idx").on(t.tenantId, t.workspaceId, t.createdAt)],
);

/** A link that shows one backdrop's free sample to anyone who has it. Only a hash of the token is stored, so the link is shown once. */
export const shareLinks = mysqlTable(
  "share_links",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    projectId: varchar("project_id", { length: 36 }).notNull(),
    createdBy: varchar("created_by", { length: 191 }).notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { mode: "date" }),
    revokedAt: timestamp("revoked_at", { mode: "date" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("share_links_token_uq").on(t.tokenHash), index("share_links_project_idx").on(t.tenantId, t.projectId, t.createdAt)],
);

/** Manual invoices the platform sends to a White Label or Enterprise tenant. tenantId is the billed tenant. The Master marks them paid. */
export const tenantInvoices = mysqlTable(
  "tenant_invoices",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    number: varchar("number", { length: 32 }).notNull(),
    description: varchar("description", { length: 300 }).notNull(),
    amount: int("amount").notNull(),
    currency: varchar("currency", { length: 3 }).notNull(),
    dueAt: timestamp("due_at", { mode: "date" }),
    status: mysqlEnum("status", ["issued", "paid", "void"]).notNull().default("issued"),
    paidAt: timestamp("paid_at", { mode: "date" }),
    paidNote: varchar("paid_note", { length: 200 }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("tenant_invoices_number_uq").on(t.number), index("tenant_invoices_tenant_idx").on(t.tenantId, t.createdAt)],
);

/** An invite link for one email address. Only a hash of the link's token is stored. */
export const workspaceInvites = mysqlTable(
  "workspace_invites",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    workspaceId: varchar("workspace_id", { length: 36 }).notNull(),
    email: varchar("email", { length: 191 }).notNull(),
    role: mysqlEnum("role", ["admin", "member", "viewer"]).notNull().default("member"),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    invitedBy: varchar("invited_by", { length: 191 }).notNull(),
    expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
    acceptedAt: timestamp("accepted_at", { mode: "date" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("workspace_invites_token_uq").on(t.tokenHash), index("workspace_invites_ws_idx").on(t.tenantId, t.workspaceId)],
);

/** One brand kit per workspace: logo, colour, approved styles and locked rules, kept as JSON. */
export const workspaceBrandKits = mysqlTable(
  "workspace_brand_kits",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    workspaceId: varchar("workspace_id", { length: 36 }).notNull(),
    data: text("data").notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().onUpdateNow(),
  },
  (t) => [uniqueIndex("workspace_brand_kits_uq").on(t.workspaceId)],
);

/** Staff admin roles on /admin (editor, support, finance). The Master is separate and needs no row. */
export const staffMembers = mysqlTable(
  "staff_members",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    userId: varchar("user_id", { length: 191 }).notNull(),
    role: mysqlEnum("role", ["editor", "support", "finance"]).notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("staff_members_uq").on(t.tenantId, t.userId)],
);

/** What each staff role may do on each admin page (none, view, manage). A role with no rows follows the built-in defaults. Master only. */
export const rolePermissions = mysqlTable(
  "role_permissions",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    role: mysqlEnum("role", ["editor", "support", "finance"]).notNull(),
    itemKey: varchar("item_key", { length: 64 }).notNull(),
    level: mysqlEnum("level", ["none", "view", "manage"]).notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("role_permissions_uq").on(t.tenantId, t.role, t.itemKey)],
);

/* ---------------------------------------------------------------------------
 * Stage 7: CreativeStudio batch A
 * ------------------------------------------------------------------------- */
/** One file in My Files: an upload or a result of a tool. A result points at its source through parent_id (each edit is a new version). */
export const csAssets = mysqlTable(
  "cs_assets",
  {
    id: id().primaryKey(),
    tenantId: tenantId(),
    workspaceId: workspaceId(),
    userId: varchar("user_id", { length: 191 }).notNull(),
    kind: mysqlEnum("kind", ["upload", "generated"]).notNull(),
    tool: varchar("tool", { length: 32 }),
    name: varchar("name", { length: 120 }).notNull(),
    parentId: varchar("parent_id", { length: 36 }),
    mime: varchar("mime", { length: 64 }).notNull(),
    width: int("width"),
    height: int("height"),
    bytes: int("bytes").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("cs_assets_ws_idx").on(t.tenantId, t.workspaceId, t.createdAt), index("cs_assets_user_idx").on(t.tenantId, t.userId)],
);
