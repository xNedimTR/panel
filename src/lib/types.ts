export interface SessionUser {
  id: number;
  name: string;
  username: string;
  email: string;
  role: "admin" | "employee";
  roleLabel?: string;
  department: string;
}

export interface Player {
  id: number;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  ipAddress: string;
  iban: string;
  bankName: string;
  balance: number;
  totalDeposited: number;
  totalWithdrawn: number;
  totalWagered: number;
  totalWon: number;
  betCount: number;
  winChance: number;
  riskLevel: string;
  status: string;
  note: string;
  lastActiveAt: string;
  createdAt: string;
}

export interface Game {
  id: number;
  name: string;
  category: string;
  provider: string;
  rtp: number;
  winChance: number;
  minBet: number;
  maxBet: number;
  volatility: string;
  isActive: boolean;
  totalRounds: number;
  totalWagered: number;
  totalPaidOut: number;
  color: string;
}

export interface Group {
  id: number;
  name: string;
  code: string;
  commissionRate: number;
  dailyLimit: number;
  depositQuota: number;
  weight: number;
  status: string;
}

export interface BankAccount {
  id: number;
  groupId: number;
  bankName: string;
  iban: string;
  holderName: string;
  limitAmount: number;
  collected: number;
  addedBy: string;
  status: string;
  isActive: boolean;
  groupName?: string;
}

export interface Brand {
  id: number;
  name: string;
  slug: string;
  depositCommission: number;
  withdrawCommission: number;
  webhookUrl: string;
  apiKey: string;
  apiSecret: string;
  cashBalance: number;
  isActive: boolean;
  txCount?: number;
  logCount?: number;
  errorCount?: number;
  lastWebhookStatus?: string;
}

export interface GlobalPlayerProfile {
  globalId: string;
  primaryPlayerId: number;
  ipAddress: string;
  lastUsedName: string;
  ipNames: string[];
  sameNameAccounts: string[];
  usernames: string[];
  sites: string[];
  ibans: string[];
  totalDeposit: number;
  totalWithdrawal: number;
  riskScore: number;
  riskLevel: "low" | "medium" | "high";
  riskReasons: string[];
  isBlacklisted: boolean;
  transactions: {
    id: number;
    orderId: string;
    date: string;
    brandName: string;
    type: "YATIRIM" | "ÇEKİM";
    amount: number;
    status: string;
    groupName: string | null;
  }[];
}

export interface BlacklistEntry {
  id: number;
  ruleType: string;
  value: string;
  playerName: string;
  reason: string;
  addedBy: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: number;
  actor: string;
  actorRole: string;
  action: string;
  target: string;
  details: string;
  ipAddress: string;
  createdAt: string;
}

export interface CashLogEntry {
  id: number;
  targetType: string;
  targetName: string;
  oldBalance: number;
  diff: number;
  newBalance: number;
  actor: string;
  reason: string;
  createdAt: string;
}

export interface DepositRow {
  id: number;
  orderId: string;
  playerId: number;
  brandId: number;
  groupId: number | null;
  bankAccountId: number | null;
  amount: number;
  method: string;
  senderBank: string;
  customerIp: string;
  status: string;
  rejectReason: string;
  isManual: boolean;
  assignedAt: string | null;
  processedBy: string | null;
  processedAt: string | null;
  note: string;
  createdAt: string;
  playerUsername: string;
  playerName: string;
  playerBalance: number;
  playerIban: string;
  brandName: string;
  groupName: string | null;
  groupCommission: number;
  accountBank: string | null;
  accountIban: string | null;
  accountHolder: string | null;
}

export interface WithdrawalRow {
  id: number;
  orderId: string;
  playerId: number;
  brandId: number;
  groupId: number | null;
  amount: number;
  customerIban: string;
  customerBank: string;
  customerIp: string;
  status: string;
  rejectReason: string;
  returnedFromGroup: string;
  dekontAttached: boolean;
  dekontRef: string;
  dekontFileName: string;
  dekontAddedBy: string | null;
  dekontAddedAt: string | null;
  assignedAt: string | null;
  processedBy: string | null;
  processedAt: string | null;
  note: string;
  createdAt: string;
  playerUsername: string;
  playerName: string;
  brandName: string;
  groupName: string | null;
}

export interface Bet {
  id: number;
  playerId: number;
  gameId: number;
  amount: number;
  multiplier: number;
  outcome: "win" | "loss";
  payout: number;
  effectiveChance: number;
  createdAt: string;
  playerUsername?: string;
  gameName?: string;
}

export interface Reconciliation {
  id: number;
  date: string;
  depositTotal: number;
  withdrawalTotal: number;
  expectedPool: number;
  countedPool: number;
  difference: number;
  status: string;
  createdBy: string;
  note: string;
  createdAt: string;
}

export interface StaffMember {
  id: number;
  name: string;
  username: string;
  email: string;
  role: string;
  department: string;
  groupId: number | null;
  status: string;
  lastLoginIp: string;
  lastLoginAt: string | null;
  createdAt: string;
  groupName?: string;
}

export interface PoolGroup {
  id: number;
  name: string;
  code: string;
  commissionRate: number;
  dailyLimit: number;
  depositQuota: number;
  weight: number;
  status: string;
  personnel: string[];
  totalQuota: number;
  usedQuota: number;
  remainingQuota: number;
  paidWithdrawals: number;
  pendingWithdrawals: number;
  todayVolume: number;
  approved: number;
  total: number;
  successRate: number;
  cash: number;
}

export interface PoolAccount {
  id: number;
  groupId: number;
  bankName: string;
  iban: string;
  holderName: string;
  limitAmount: number;
  collected: number;
  addedBy: string;
  status: string;
  isActive: boolean;
  groupName: string;
}

export interface BrandLock {
  id: number;
  brandId: number;
  groupId: number;
  priority: number;
  status: string;
  brandName: string;
  groupName: string;
}

export interface DistributionRule {
  id: number;
  ruleId: string;
  type: string;
  brandScope: string;
  groupId: number | null;
  weightShare: string;
  minAmount: number;
  maxAmount: number;
  status: string;
  groupName: string;
}
