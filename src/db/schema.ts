import {
  pgTable,
  serial,
  text,
  integer,
  doublePrecision,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";

// ---- Personel (kurucu, süper admin, site yöneticisi, operasyon çalışanı) ----
export const staff = pgTable("staff", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  username: text("username").notNull().default(""),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  // admin (Kurucu) | superadmin (Süper Admin) | merchant (Site/Merchant) | worker (Operasyon)
  role: text("role").notNull().default("worker"),
  department: text("department").notNull().default("Operasyon"),
  groupId: integer("group_id"),
  status: text("status").notNull().default("active"),
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  recoveryCode: text("recovery_code").notNull().default(""),
  lastLoginIp: text("last_login_ip").notNull().default(""),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const players = pgTable("players", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull().default(""),
  ipAddress: text("ip_address").notNull().default(""),
  iban: text("iban").notNull().default(""),
  bankName: text("bank_name").notNull().default(""),
  balance: integer("balance").notNull().default(0),
  totalDeposited: integer("total_deposited").notNull().default(0),
  totalWithdrawn: integer("total_withdrawn").notNull().default(0),
  totalWagered: integer("total_wagered").notNull().default(0),
  totalWon: integer("total_won").notNull().default(0),
  betCount: integer("bet_count").notNull().default(0),
  winChance: doublePrecision("win_chance").notNull().default(45),
  riskLevel: text("risk_level").notNull().default("medium"),
  status: text("status").notNull().default("active"),
  note: text("note").notNull().default(""),
  lastActiveAt: timestamp("last_active_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const games = pgTable("games", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  provider: text("provider").notNull(),
  rtp: doublePrecision("rtp").notNull().default(96),
  winChance: doublePrecision("win_chance").notNull().default(40),
  minBet: integer("min_bet").notNull().default(10),
  maxBet: integer("max_bet").notNull().default(10000),
  volatility: text("volatility").notNull().default("medium"),
  isActive: boolean("is_active").notNull().default(true),
  totalRounds: integer("total_rounds").notNull().default(0),
  totalWagered: integer("total_wagered").notNull().default(0),
  totalPaidOut: integer("total_paid_out").notNull().default(0),
  color: text("color").notNull().default("#14d99a"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---- Siteler / Markalar ----
export const brands = pgTable("brands", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  depositCommission: doublePrecision("deposit_commission").notNull().default(3.5),
  withdrawCommission: doublePrecision("withdraw_commission").notNull().default(1.0),
  webhookUrl: text("webhook_url").notNull().default(""),
  apiKey: text("api_key").notNull().default(""),
  apiSecret: text("api_secret").notNull().default(""),
  cashBalance: integer("cash_balance").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---- Alt Gruplar / Havuzlar ----
export const groups = pgTable("groups", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  code: text("code").notNull(),
  commissionRate: doublePrecision("commission_rate").notNull().default(1.5),
  dailyLimit: integer("daily_limit").notNull().default(500000),
  depositQuota: integer("deposit_quota").notNull().default(200000),
  weight: integer("weight").notNull().default(100),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---- IBAN hesapları ----
export const bankAccounts = pgTable("bank_accounts", {
  id: serial("id").primaryKey(),
  groupId: integer("group_id")
    .notNull()
    .references(() => groups.id),
  bankName: text("bank_name").notNull(),
  iban: text("iban").notNull(),
  holderName: text("holder_name").notNull(),
  limitAmount: integer("limit_amount").notNull().default(250000),
  collected: integer("collected").notNull().default(0),
  addedBy: text("added_by").notNull().default(""),
  status: text("status").notNull().default("active"),
  isActive: boolean("is_active").notNull().default(true),
});

// ---- Marka kilidi ----
export const brandLocks = pgTable("brand_locks", {
  id: serial("id").primaryKey(),
  brandId: integer("brand_id")
    .notNull()
    .references(() => brands.id),
  groupId: integer("group_id")
    .notNull()
    .references(() => groups.id),
  priority: integer("priority").notNull().default(1),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---- Dağıtım kuralları ----
export const distributionRules = pgTable("distribution_rules", {
  id: serial("id").primaryKey(),
  ruleId: text("rule_id").notNull().unique(),
  type: text("type").notNull().default("PERCENTAGE_SPLIT"),
  brandScope: text("brand_scope").notNull().default("Tüm Siteler"),
  groupId: integer("group_id"),
  weightShare: text("weight_share").notNull().default("Yüzdelik Matris"),
  minAmount: integer("min_amount").notNull().default(0),
  maxAmount: integer("max_amount").notNull().default(100000),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---- Kara Liste ----
export const blacklist = pgTable("blacklist", {
  id: serial("id").primaryKey(),
  ruleType: text("rule_type").notNull(), // IP | IBAN | USERNAME | USER_ID | PHONE
  value: text("value").notNull(),
  playerName: text("player_name").notNull().default(""),
  reason: text("reason").notNull().default(""),
  addedBy: text("added_by").notNull().default("kurucu"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---- Denetim Günlüğü ----
export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  actor: text("actor").notNull(),
  actorRole: text("actor_role").notNull().default("admin"),
  action: text("action").notNull(),
  target: text("target").notNull().default(""),
  details: text("details").notNull().default(""),
  ipAddress: text("ip_address").notNull().default("127.0.0.1"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---- Kasa Düzeltme & Mutabakat Logları ----
export const cashLogs = pgTable("cash_logs", {
  id: serial("id").primaryKey(),
  targetType: text("target_type").notNull().default("group"), // group | brand
  targetName: text("target_name").notNull(),
  oldBalance: integer("old_balance").notNull().default(0),
  diff: integer("diff").notNull().default(0),
  newBalance: integer("new_balance").notNull().default(0),
  actor: text("actor").notNull().default("kurucu"),
  reason: text("reason").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---- Webhook / API Logları ----
export const webhookLogs = pgTable("webhook_logs", {
  id: serial("id").primaryKey(),
  brandId: integer("brand_id")
    .notNull()
    .references(() => brands.id),
  endpoint: text("endpoint").notNull(),
  status: text("status").notNull().default("success"), // success | error | pending
  httpCode: integer("http_code").notNull().default(200),
  message: text("message").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const deposits = pgTable("deposits", {
  id: serial("id").primaryKey(),
  orderId: text("order_id").notNull().unique(),
  playerId: integer("player_id")
    .notNull()
    .references(() => players.id),
  brandId: integer("brand_id")
    .notNull()
    .references(() => brands.id),
  groupId: integer("group_id").references(() => groups.id),
  bankAccountId: integer("bank_account_id").references(() => bankAccounts.id),
  amount: integer("amount").notNull(),
  method: text("method").notNull().default("Havale/EFT"),
  senderBank: text("sender_bank").notNull().default(""),
  customerIp: text("customer_ip").notNull().default(""),
  status: text("status").notNull().default("PAYMENT_NOTIFIED"),
  rejectReason: text("reject_reason").notNull().default(""),
  isManual: boolean("is_manual").notNull().default(false),
  assignedAt: timestamp("assigned_at"),
  processedBy: text("processed_by"),
  processedAt: timestamp("processed_at"),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const withdrawals = pgTable("withdrawals", {
  id: serial("id").primaryKey(),
  orderId: text("order_id").notNull().unique(),
  playerId: integer("player_id")
    .notNull()
    .references(() => players.id),
  brandId: integer("brand_id")
    .notNull()
    .references(() => brands.id),
  groupId: integer("group_id").references(() => groups.id),
  amount: integer("amount").notNull(),
  customerIban: text("customer_iban").notNull().default(""),
  customerBank: text("customer_bank").notNull().default(""),
  customerIp: text("customer_ip").notNull().default(""),
  status: text("status").notNull().default("PENDING_ADMIN_DISPATCH"),
  rejectReason: text("reject_reason").notNull().default(""),
  returnedFromGroup: text("returned_from_group").notNull().default(""),
  dekontAttached: boolean("dekont_attached").notNull().default(false),
  dekontRef: text("dekont_ref").notNull().default(""),
  dekontFileName: text("dekont_file_name").notNull().default(""),
  dekontAddedBy: text("dekont_added_by"),
  dekontAddedAt: timestamp("dekont_added_at"),
  assignedAt: timestamp("assigned_at"),
  processedBy: text("processed_by"),
  processedAt: timestamp("processed_at"),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const passwordResets = pgTable("password_resets", {
  id: serial("id").primaryKey(),
  identifier: text("identifier").notNull(),
  note: text("note").notNull().default(""),
  status: text("status").notNull().default("open"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const bets = pgTable("bets", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id")
    .notNull()
    .references(() => players.id),
  gameId: integer("game_id")
    .notNull()
    .references(() => games.id),
  amount: integer("amount").notNull(),
  multiplier: doublePrecision("multiplier").notNull().default(0),
  outcome: text("outcome").notNull(),
  payout: integer("payout").notNull().default(0),
  effectiveChance: doublePrecision("effective_chance").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const reconciliations = pgTable("reconciliations", {
  id: serial("id").primaryKey(),
  date: timestamp("date").defaultNow().notNull(),
  depositTotal: integer("deposit_total").notNull().default(0),
  withdrawalTotal: integer("withdrawal_total").notNull().default(0),
  expectedPool: integer("expected_pool").notNull().default(0),
  countedPool: integer("counted_pool").notNull().default(0),
  difference: integer("difference").notNull().default(0),
  status: text("status").notNull().default("open"),
  createdBy: text("created_by").notNull().default(""),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
