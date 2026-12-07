import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  players,
  deposits,
  withdrawals,
  brands,
  groups,
  blacklist,
} from "@/db/schema";

export async function GET() {
  const [allPlayers, allDeps, allWds, allBrands, allGroups, allBlacklist] =
    await Promise.all([
      db.select().from(players),
      db.select().from(deposits),
      db.select().from(withdrawals),
      db.select().from(brands),
      db.select().from(groups),
      db.select().from(blacklist),
    ]);

  const brandMap = new Map(allBrands.map((b) => [b.id, b.name]));
  const groupMap = new Map(allGroups.map((g) => [g.id, g.name]));
  const blockedSet = new Set(
    allBlacklist.map((b) => `${b.ruleType}:${b.value.toLowerCase()}`)
  );

  // Build maps for same-IP and same-Name detection
  const byIp = new Map<string, typeof allPlayers>();
  const byName = new Map<string, typeof allPlayers>();

  for (const pl of allPlayers) {
    const ip = (pl.ipAddress || "").trim();
    if (ip && ip !== "manuel") {
      byIp.set(ip, [...(byIp.get(ip) ?? []), pl]);
    }
    const nameKey = pl.fullName.trim().toLowerCase();
    if (nameKey) {
      byName.set(nameKey, [...(byName.get(nameKey) ?? []), pl]);
    }
  }

  // Group profiles by IP (if IP exists and isn't empty/manuel) or fallback to player ID
  // Wait: user wants registered members shown with their IP, registered site, deposit/withdrawal,
  // and risk based on whether another user has that same name OR another account shares that IP!
  const profiles = allPlayers.map((pl) => {
    const ip = (pl.ipAddress || "").trim() || "—";
    const ipPeers = ip !== "—" && ip !== "manuel" ? (byIp.get(ip) ?? [pl]) : [pl];
    const namePeers = byName.get(pl.fullName.trim().toLowerCase()) ?? [pl];

    const ipNames = Array.from(new Set(ipPeers.map((x) => x.fullName)));
    const usernames = Array.from(
      new Set([...ipPeers.map((x) => x.username), ...namePeers.map((x) => x.username)])
    );
    const sameNameAccounts = namePeers
      .filter((x) => x.id !== pl.id)
      .map((x) => `@${x.username} (${x.ipAddress || "IP yok"})`);

    const relatedPlayerIds = new Set([
      pl.id,
      ...ipPeers.map((x) => x.id),
      ...namePeers.map((x) => x.id),
    ]);

    const playerDeps = allDeps.filter((d) => relatedPlayerIds.has(d.playerId));
    const playerWds = allWds.filter((w) => relatedPlayerIds.has(w.playerId));

    const sites = Array.from(
      new Set([
        ...playerDeps.map((d) => brandMap.get(d.brandId) ?? "diamond"),
        ...playerWds.map((w) => brandMap.get(w.brandId) ?? "diamond"),
      ])
    );
    if (sites.length === 0 && allBrands[0]) sites.push(allBrands[0].name);

    const ibans = Array.from(
      new Set([
        pl.iban,
        ...ipPeers.map((x) => x.iban),
        ...playerWds.map((w) => w.customerIban),
      ].filter(Boolean))
    );

    const totalDeposit = playerDeps
      .filter((d) => d.status === "APPROVED")
      .reduce((s, d) => s + d.amount, 0);
    const totalWithdrawal = playerWds
      .filter((w) => w.status === "APPROVED")
      .reduce((s, w) => s + w.amount, 0);

    const rejectedCount =
      playerDeps.filter((d) => d.status === "REJECTED").length +
      playerWds.filter((w) => w.status === "REJECTED").length;

    const isBlacklisted =
      blockedSet.has(`IP:${ip.toLowerCase()}`) ||
      blockedSet.has(`USERNAME:${pl.username.toLowerCase()}`) ||
      blockedSet.has(`USER_ID:${pl.fullName.toLowerCase()}`) ||
      ibans.some((ib) => blockedSet.has(`IBAN:${ib.toLowerCase()}`));

    // Risk score calculation directly based on user's criteria:
    // 1. Same name used by another user
    // 2. Same IP used by multiple accounts / names
    // 3. Multi-site usage, rejected transactions, blacklist
    let riskScore = 0;
    const riskReasons: string[] = [];

    if (ipPeers.length > 1) {
      const pts = 20 + (ipPeers.length - 1) * 10;
      riskScore += pts;
      riskReasons.push(`Aynı IP üzerinden ${ipPeers.length} hesap açılmış`);
    }
    if (ipNames.length > 1) {
      riskScore += 15;
      riskReasons.push(`Aynı IP'de ${ipNames.length} farklı isim kullanılmış`);
    }
    if (namePeers.length > 1) {
      riskScore += 30;
      riskReasons.push(`"${pl.fullName}" ismiyle ${namePeers.length} farklı kullanıcı var`);
    }
    if (sites.length > 1) {
      riskScore += 15;
      riskReasons.push(`${sites.length} farklı sitede işlem`);
    }
    if (rejectedCount > 0) {
      riskScore += rejectedCount * 10;
      riskReasons.push(`${rejectedCount} adet reddedilen işlem`);
    }
    if (isBlacklisted) {
      riskScore = Math.max(riskScore, 80);
      riskReasons.push("Kara listede kayıtlı");
    }
    riskScore = Math.min(100, riskScore);

    const riskLevel: "low" | "medium" | "high" =
      riskScore >= 50 ? "high" : riskScore >= 25 ? "medium" : "low";

    const transactions = [
      ...playerDeps.map((d) => ({
        id: d.id,
        orderId: d.orderId,
        date: d.createdAt.toISOString(),
        brandName: brandMap.get(d.brandId) ?? "diamond",
        type: "YATIRIM" as const,
        amount: d.amount,
        status: d.status,
        groupName: d.groupId ? (groupMap.get(d.groupId) ?? null) : null,
      })),
      ...playerWds.map((w) => ({
        id: w.id + 100000,
        orderId: w.orderId,
        date: w.createdAt.toISOString(),
        brandName: brandMap.get(w.brandId) ?? "diamond",
        type: "ÇEKİM" as const,
        amount: w.amount,
        status: w.status,
        groupName: w.groupId ? (groupMap.get(w.groupId) ?? null) : null,
      })),
    ].sort((a, b) => +new Date(b.date) - +new Date(a.date));

    const codeNum = 33000 + ((pl.id * 9473) % 66000);
    return {
      globalId: `PLY-${codeNum}`,
      primaryPlayerId: pl.id,
      ipAddress: ip,
      lastUsedName: pl.fullName,
      ipNames,
      sameNameAccounts,
      usernames,
      sites,
      ibans,
      totalDeposit,
      totalWithdrawal,
      riskScore,
      riskLevel,
      riskReasons,
      isBlacklisted,
      transactions,
    };
  });

  const totalApprovedDep = allDeps
    .filter((d) => d.status === "APPROVED")
    .reduce((s, d) => s + d.amount, 0);
  const totalApprovedWd = allWds
    .filter((w) => w.status === "APPROVED")
    .reduce((s, w) => s + w.amount, 0);

  return NextResponse.json({
    profiles,
    stats: {
      totalPlayers: profiles.length,
      highRisk: profiles.filter((p) => p.riskLevel === "high" || p.riskScore >= 50).length,
      multiSite: profiles.filter((p) => p.sites.length > 1).length,
      netProfit: totalApprovedDep - totalApprovedWd,
    },
  });
}
