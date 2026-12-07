import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  deposits,
  withdrawals,
  players,
  brands,
  groups,
  bankAccounts,
} from "@/db/schema";

export async function listDeposits() {
  const rows = await db
    .select({
      id: deposits.id,
      orderId: deposits.orderId,
      playerId: deposits.playerId,
      brandId: deposits.brandId,
      groupId: deposits.groupId,
      bankAccountId: deposits.bankAccountId,
      amount: deposits.amount,
      method: deposits.method,
      senderBank: deposits.senderBank,
      customerIp: deposits.customerIp,
      status: deposits.status,
      rejectReason: deposits.rejectReason,
      isManual: deposits.isManual,
      assignedAt: deposits.assignedAt,
      processedBy: deposits.processedBy,
      processedAt: deposits.processedAt,
      note: deposits.note,
      createdAt: deposits.createdAt,
      playerUsername: players.username,
      playerName: players.fullName,
      playerBalance: players.balance,
      playerIban: players.iban,
      brandName: brands.name,
    })
    .from(deposits)
    .innerJoin(players, eq(deposits.playerId, players.id))
    .innerJoin(brands, eq(deposits.brandId, brands.id));

  const allGroups = await db.select().from(groups);
  const allAccounts = await db.select().from(bankAccounts);
  const gMap = new Map(allGroups.map((g) => [g.id, g]));
  const aMap = new Map(allAccounts.map((a) => [a.id, a]));

  return rows
    .map((r) => {
      const g = r.groupId ? gMap.get(r.groupId) : undefined;
      const a = r.bankAccountId ? aMap.get(r.bankAccountId) : undefined;
      return {
        ...r,
        groupName: g?.name ?? null,
        groupCommission: g ? Math.round(r.amount * (g.commissionRate / 100)) : 0,
        accountBank: a?.bankName ?? null,
        accountIban: a?.iban ?? null,
        accountHolder: a?.holderName ?? null,
      };
    })
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
}

export async function listWithdrawals() {
  const rows = await db
    .select({
      id: withdrawals.id,
      orderId: withdrawals.orderId,
      playerId: withdrawals.playerId,
      brandId: withdrawals.brandId,
      groupId: withdrawals.groupId,
      amount: withdrawals.amount,
      customerIban: withdrawals.customerIban,
      customerBank: withdrawals.customerBank,
      customerIp: withdrawals.customerIp,
      status: withdrawals.status,
      rejectReason: withdrawals.rejectReason,
      returnedFromGroup: withdrawals.returnedFromGroup,
      dekontAttached: withdrawals.dekontAttached,
      dekontRef: withdrawals.dekontRef,
      dekontFileName: withdrawals.dekontFileName,
      dekontAddedBy: withdrawals.dekontAddedBy,
      dekontAddedAt: withdrawals.dekontAddedAt,
      assignedAt: withdrawals.assignedAt,
      processedBy: withdrawals.processedBy,
      processedAt: withdrawals.processedAt,
      note: withdrawals.note,
      createdAt: withdrawals.createdAt,
      playerUsername: players.username,
      playerName: players.fullName,
      brandName: brands.name,
    })
    .from(withdrawals)
    .innerJoin(players, eq(withdrawals.playerId, players.id))
    .innerJoin(brands, eq(withdrawals.brandId, brands.id));

  const allGroups = await db.select().from(groups);
  const gMap = new Map(allGroups.map((g) => [g.id, g]));

  return rows
    .map((r) => ({
      ...r,
      groupName: r.groupId ? (gMap.get(r.groupId)?.name ?? null) : null,
    }))
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
}
