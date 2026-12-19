import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const kobo = (name: string) => bigint(name, { mode: "number" });
const day = (name: string) => date(name, { mode: "string" });
const tstz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const users = pgTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("emailVerified", { mode: "date" }),
  image: text("image"),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);

export const sessions = pgTable("sessions", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: text("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);

const owner = () =>
  text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

export const profiles = pgTable("profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  salaryKobo: kobo("salary_kobo").notNull().default(0),
  saveRatePct: integer("save_rate_pct").notNull().default(30),
  openingSavingsKobo: kobo("opening_savings_kobo").notNull().default(0),
  timezone: text("timezone").notNull().default("Africa/Lagos"),
  emailReminders: boolean("email_reminders").notNull().default(true),
  lastRandomCheckAt: tstz("last_random_check_at"),
  payDayFrom: integer("pay_day_from").notNull().default(20),
  payDayTo: integer("pay_day_to").notNull().default(25),
  rentMode: text("rent_mode", { enum: ["none", "yearly", "monthly"] }).notNull().default("none"),
  rentAmountKobo: kobo("rent_amount_kobo").notNull().default(0),
  rentNextDue: day("rent_next_due"),
  openingRentKobo: kobo("opening_rent_kobo").notNull().default(0),
  /** Blur amounts until the PIN is typed. */
  hideAmounts: boolean("hide_amounts").notNull().default(false),
  /** scrypt hash of the PIN; never the PIN itself. */
  amountPinHash: text("amount_pin_hash"),
  /** After signing in with an email code, a forgotten PIN can be turned off until this time. */
  pinResetUntil: tstz("pin_reset_until"),
});

export const salaryReceipts = pgTable(
  "salary_receipts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    month: text("month").notNull(),
    receivedOn: day("received_on").notNull(),
  },
  (t) => [uniqueIndex("salary_receipts_user_month").on(t.userId, t.month)],
);

export const loans = pgTable(
  "loans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    name: text("name").notNull(),
    monthlyKobo: kobo("monthly_kobo").notNull(),
    balanceKobo: kobo("balance_kobo").notNull().default(0),
    firstMonth: text("first_month").notNull(),
    lastMonth: text("last_month").notNull(),
    totalPayments: integer("total_payments"),
    dueDay: integer("due_day"),
    cleared: boolean("cleared").notNull().default(false),
    clearedMonth: text("cleared_month"),
    payoffKobo: kobo("payoff_kobo"),
    createdAt: tstz("created_at").notNull().defaultNow(),
  },
  (t) => [index("loans_user").on(t.userId)],
);

export const borrowed = pgTable(
  "borrowed",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    name: text("name").notNull(),
    amountKobo: kobo("amount_kobo").notNull(),
    dueMonth: text("due_month").notNull(),
    paid: boolean("paid").notNull().default(false),
    createdAt: tstz("created_at").notNull().defaultNow(),
  },
  (t) => [index("borrowed_user").on(t.userId)],
);

export const owedToMe = pgTable(
  "owed_to_me",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    name: text("name").notNull(),
    amountKobo: kobo("amount_kobo").notNull(),
    lentOn: day("lent_on"),
    promisedOn: day("promised_on"),
    received: boolean("received").notNull().default(false),
    receivedMonth: text("received_month"),
    createdAt: tstz("created_at").notNull().defaultNow(),
  },
  (t) => [index("owed_user").on(t.userId)],
);

export const fixedCosts = pgTable(
  "fixed_costs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    name: text("name").notNull(),
    amountKobo: kobo("amount_kobo").notNull(),
    kind: text("kind", { enum: ["work", "food", "light", "utilities"] }).notNull(),
    /** First month this amount applies (YYYY-MM). Empty means "since the start". */
    fromMonth: text("from_month"),
    /** Last month this amount applies. Empty means "still going". */
    toMonth: text("to_month"),
  },
  (t) => [index("fixed_costs_user").on(t.userId)],
);

export const plans = pgTable(
  "plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    name: text("name").notNull(),
    amountKobo: kobo("amount_kobo").notNull(),
    month: text("month").notNull(),
  },
  (t) => [index("plans_user").on(t.userId)],
);

export const extraIncome = pgTable(
  "extra_income",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    name: text("name").notNull(),
    amountKobo: kobo("amount_kobo").notNull(),
    month: text("month").notNull(),
    kind: text("kind", { enum: ["bonus", "medical", "leave", "other"] }).notNull().default("other"),
  },
  (t) => [index("extra_income_user").on(t.userId)],
);

export const savingsDeposits = pgTable(
  "savings_deposits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    pot: text("pot", { enum: ["savings", "rent", "ahead"] }).notNull().default("savings"),
    month: text("month").notNull(),
    amountKobo: kobo("amount_kobo").notNull(),
    status: text("status", { enum: ["accepted", "moved"] }).notNull().default("accepted"),
    movedOn: day("moved_on"),
    note: text("note"),
    verified: text("verified", { enum: ["none", "passed", "flagged"] }).notNull().default("none"),
    verifiedOn: day("verified_on"),
    bankBalanceSeenKobo: kobo("bank_balance_seen_kobo"),
    isAdhoc: boolean("is_adhoc").notNull().default(false),
    createdAt: tstz("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("savings_deposits_monthly")
      .on(t.userId, t.pot, t.month)
      .where(sql`${t.isAdhoc} = false`),
    index("savings_deposits_user").on(t.userId),
  ],
);

export const savingsWithdrawals = pgTable(
  "savings_withdrawals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    pot: text("pot", { enum: ["savings", "rent", "ahead"] }).notNull().default("savings"),
    amountKobo: kobo("amount_kobo").notNull(),
    takenOn: day("taken_on").notNull(),
    reason: text("reason").notNull(),
    addToMonthIncome: boolean("add_to_month_income").notNull().default(true),
    verified: text("verified", { enum: ["none", "passed", "flagged"] }).notNull().default("none"),
    verifiedOn: day("verified_on"),
    amountSeenKobo: kobo("amount_seen_kobo"),
    bankBalanceSeenKobo: kobo("bank_balance_seen_kobo"),
    createdAt: tstz("created_at").notNull().defaultNow(),
  },
  (t) => [index("savings_withdrawals_user").on(t.userId)],
);

export const savingsChecks = pgTable(
  "savings_checks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    createdAt: tstz("created_at").notNull().defaultNow(),
    dueBy: tstz("due_by").notNull(),
    reminded: boolean("reminded").notNull().default(false),
    status: text("status", { enum: ["open", "passed", "flagged", "overdue"] }).notNull().default("open"),
    method: text("method", { enum: ["screenshot", "statement"] }),
    expectedKobo: kobo("expected_kobo").notNull(),
    bankBalanceSeenKobo: kobo("bank_balance_seen_kobo"),
    completedAt: tstz("completed_at"),
    note: text("note"),
  },
  (t) => [index("savings_checks_user").on(t.userId)],
);

export const spending = pgTable(
  "spending",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    month: text("month").notNull(),
    spentOn: day("spent_on").notNull(),
    amountKobo: kobo("amount_kobo").notNull(),
    note: text("note").notNull(),
    createdAt: tstz("created_at").notNull().defaultNow(),
  },
  (t) => [index("spending_user_month").on(t.userId, t.month)],
);

export const emailLog = pgTable(
  "email_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    kind: text("kind").notNull(),
    refId: text("ref_id").notNull(),
    sentOn: day("sent_on").notNull(),
  },
  (t) => [uniqueIndex("email_log_once").on(t.userId, t.kind, t.refId, t.sentOn)],
);

export const signInRequests = pgTable(
  "sign_in_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    createdAt: tstz("created_at").notNull().defaultNow(),
  },
  (t) => [index("sign_in_requests_email").on(t.email, t.createdAt)],
);

export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: tstz("updated_at").notNull().defaultNow(),
});

export const signInAttempts = pgTable(
  "sign_in_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    createdAt: tstz("created_at").notNull().defaultNow(),
  },
  (t) => [index("sign_in_attempts_email").on(t.email, t.createdAt)],
);

export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: tstz("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("push_subscriptions_endpoint").on(t.endpoint), index("push_subscriptions_user").on(t.userId)],
);

/** Salary from a month onwards, so a pay change doesn't rewrite months that have passed. */
export const salaryHistory = pgTable(
  "salary_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: owner(),
    fromMonth: text("from_month").notNull(),
    salaryKobo: kobo("salary_kobo").notNull(),
  },
  (t) => [uniqueIndex("salary_history_month").on(t.userId, t.fromMonth)],
);
