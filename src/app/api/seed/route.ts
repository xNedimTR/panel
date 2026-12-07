import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  staff,
  players,
  games,
  bets,
  reconciliations,
  brands,
  groups,
  bankAccounts,
  deposits,
  withdrawals,
  distributionRules,
  blacklist,
  auditLogs,
  cashLogs,
  webhookLogs,
} from "@/db/schema";
import { setSetting } from "@/lib/server";

function daysAgo(days: number, hour = 12, min = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, min, 0, 0);
  return d;
}
function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 3600000);
}
function rnd(min: number, max: number): number {
  return Math.floor(min + Math.random() * (max - min));
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
function oid(prefix: string, ts: number, hex: string) {
  return `tx-${prefix}-${ts}-${hex}`;
}

export async function POST() {
  // Mevcut hesapların grup bağlantılarını departman adına göre yeniden kur
  const existingGroups = await db.select().from(groups);
  for (const g of existingGroups) {
    await db
      .update(staff)
      .set({ groupId: g.id })
      .where(sql`lower(${staff.department}) = lower(${g.name})`);
  }

  const existingStaff = await db.select({ id: staff.id }).from(staff).limit(1);
  if (existingStaff.length > 0) {
    await db.update(staff).set({ username: "kurucu" }).where(eq(staff.email, "admin@betpanel.com"));
    await db.update(staff).set({ username: "elif" }).where(eq(staff.email, "finans@betpanel.com"));
    await db.update(staff).set({ username: "can" }).where(eq(staff.email, "destek@betpanel.com"));
  }
  if (existingStaff.length === 0) {
    await db.insert(staff).values([
      {
        name: "Deniz Yılmaz",
        username: "kurucu",
        email: "admin@betpanel.com",
        password: "admin123",
        role: "admin",
        department: "Kurucu",
      },
      {
        name: "Elif Şahin",
        username: "elif",
        email: "finans@betpanel.com",
        password: "finans123",
        role: "employee",
        department: "Finans",
      },
      {
        name: "Can Öztürk",
        username: "can",
        email: "destek@betpanel.com",
        password: "destek123",
        role: "employee",
        department: "Finans / Canlı Destek",
      },
    ]);
  }

  const existingBrand = await db.select().from(brands).limit(1);
  if (existingBrand.length > 0) {
    await db
      .update(brands)
      .set({ name: "diamond", slug: "diamond" })
      .where(eq(brands.id, existingBrand[0].id));
    await setSetting("pool_balance", "482000");
    await setSetting("pool_target", "750000");
    return NextResponse.json({ seeded: false, message: "Veri zaten mevcut." });
  }

  const brandRows = await db
    .insert(brands)
    .values([
      {
        name: "diamond",
        slug: "diamond",
        depositCommission: 3.5,
        withdrawCommission: 1.0,
        webhookUrl: "https://api.diamond.com/primevpay/webhook",
        apiKey: "pv_live_a83kd92m1x",
        apiSecret: "sec_9fj2kd8s1m20xk3",
      },
      {
        name: "asd",
        slug: "asd",
        depositCommission: 3.5,
        withdrawCommission: 1.0,
        webhookUrl: "https://api.asd.com/primevpay/webhook",
        apiKey: "pv_live_b72kd91m4z",
        apiSecret: "sec_7gj2kd8s1m20xk9",
      },
      {
        name: "7 / 24 Fast Ödeme Sistemi",
        slug: "fast-odeme",
        depositCommission: 1.0,
        withdrawCommission: 1.0,
        webhookUrl: "https://api.fastodeme.com/primevpay/webhook",
        apiKey: "pv_live_c61kd82m7w",
        apiSecret: "sec_5gj2kd8s1m20xk1",
      },
    ])
    .returning();
  const brandId = brandRows[0].id;

  const groupRows = await db
    .insert(groups)
    .values([
      { name: "test", code: "test", commissionRate: 1.5, depositQuota: 60000, dailyLimit: 250000, weight: 10 },
      { name: "ahmet a", code: "ahmet-a", commissionRate: 1.8, depositQuota: 0, dailyLimit: 200000, weight: 70 },
      { name: "Alparslan Group", code: "alparslan", commissionRate: 2.0, depositQuota: 100000, dailyLimit: 400000, weight: 20 },
      { name: "Alfa grup", code: "alfa", commissionRate: 1.6, depositQuota: 250000, dailyLimit: 500000, weight: 50 },
      { name: "Lancer Group", code: "lancer", commissionRate: 2.0, depositQuota: 100000, dailyLimit: 300000, weight: 50 },
      { name: "Lancer Gruop", code: "lancer-2", commissionRate: 1.9, depositQuota: 100000, dailyLimit: 300000, weight: 50, status: "paused" },
    ])
    .returning();
  const gTest = groupRows[0];
  const gAhmet = groupRows[1];
  const gLancer = groupRows[4];

  await db.insert(staff).values([
    { name: "test", username: "test", email: "test@primevpay.internal", password: "test12345", role: "worker", department: "test", groupId: gTest.id, lastLoginIp: "5.229.9.96" },
    { name: "aaa", username: "aaa", email: "aaa@primevpay.internal", password: "aaa12345", role: "worker", department: "test", groupId: gTest.id, lastLoginIp: "5.46.199.122" },
    { name: "Lancer", username: "Lancer", email: "Lancer@worker.internal", password: "lancer123", role: "worker", department: "Lancer Group", groupId: gLancer.id, lastLoginIp: "37.154.42.104" },
    { name: "Elsabbah", username: "Elsabbah", email: "Elsabbah@primevpay.internal", password: "elsabbah1", role: "worker", department: "Alfa grup", groupId: groupRows[3].id, status: "passive", lastLoginIp: "37.154.96.88" },
    { name: "ilk", username: "ilk", email: "ilk@worker.internal", password: "ilk12345", role: "worker", department: "Alfa grup", groupId: groupRows[3].id, lastLoginIp: "127.0.0.1" },
    { name: "fast", username: "fast", email: "fast@partner.internal", password: "fast1234", role: "merchant", department: "7 / 24 Fast Ödeme Sistemi", lastLoginIp: "127.0.0.1" },
    { name: "asd", username: "asd", email: "asd@partner.internal", password: "asd12345", role: "merchant", department: "asd", lastLoginIp: "95.70.247.207" },
    { name: "Ahmet Yılmaz", username: "admin_ahmet", email: "ahmet@primevpay.internal", password: "super1234", role: "superadmin", department: "Merkez", lastLoginIp: "88.223.167.232" },
  ]);

  const accRows = await db
    .insert(bankAccounts)
    .values([
      {
        groupId: gTest.id,
        bankName: "test",
        iban: "TR330006100519786457841326",
        holderName: "test test",
        limitAmount: 250000,
        addedBy: "—",
        status: "closed",
        isActive: false,
      },
      {
        groupId: gTest.id,
        bankName: "Yapı Kredi",
        iban: "TR890002906684457959640332",
        holderName: "ALFA",
        limitAmount: 246000,
        addedBy: "test",
      },
      {
        groupId: groupRows[3].id,
        bankName: "Akbank",
        iban: "TR820004600002888001025212",
        holderName: "METE YILMAZ",
        limitAmount: 10001000,
        addedBy: "Elsabbah",
      },
      {
        groupId: groupRows[3].id,
        bankName: "Garanti BBVA",
        iban: "TR730004600002888001023919",
        holderName: "METE YILMAZ",
        limitAmount: 10001000,
        addedBy: "Elsabbah",
      },
      {
        groupId: gLancer.id,
        bankName: "DenizBank",
        iban: "TR260013400002708361400001",
        holderName: "AHMET BAHÇA",
        limitAmount: 251000,
        addedBy: "Lancer",
      },
    ])
    .returning();

  const gameRows = await db
    .insert(games)
    .values([
      { name: "Gates of Olympus", category: "Slot", provider: "Pragmatic Play", rtp: 96.5, winChance: 38, minBet: 20, maxBet: 25000, volatility: "high", color: "#f59e0b" },
      { name: "Sweet Bonanza", category: "Slot", provider: "Pragmatic Play", rtp: 96.4, winChance: 41, color: "#ec4899" },
      { name: "Lightning Roulette", category: "Rulet", provider: "Evolution", rtp: 97.3, winChance: 46, color: "#38bdf8" },
      { name: "Blackjack VIP", category: "Blackjack", provider: "Evolution", rtp: 99.4, winChance: 48, volatility: "low", color: "#34d399" },
      { name: "Crash X", category: "Crash", provider: "Spribe", rtp: 97.0, winChance: 44, volatility: "high", color: "#f43f5e" },
      { name: "Lightning Baccarat", category: "Canlı Casino", provider: "Evolution", rtp: 98.9, winChance: 49, volatility: "low", color: "#8b5cf6" },
    ])
    .returning();

  const playerDefs = [
    { username: "apokaratr", fullName: "Alparslan kara", ip: "194.31.150.179", iban: "TR330006100519786457841326", bank: "İş Bankası", winChance: 52, status: "vip" },
    { username: "deniz", fullName: "deniz Denizli", ip: "31.142.84.91", iban: "TR330006100519781122334455", bank: "Ziraat", winChance: 45, status: "active" },
    { username: "SupportTeknik", fullName: "Support Teknik", ip: "194.31.150.179", iban: "TR330006100519786412345678", bank: "Ziraat", winChance: 47, status: "active" },
    { username: "MisafirYatirimci", fullName: "Misafir Yatırımcı", ip: "194.31.150.179", iban: "TR330006100519781234567890", bank: "Ziraat", winChance: 44, status: "active" },
    { username: "yusufyazici", fullName: "Yusuf yazıcı", ip: "95.70.247.207", iban: "TR330006100519786400112233", bank: "Ziraat", winChance: 45, status: "active" },
    { username: "savasgurkan", fullName: "Savaş Gürkan", ip: "95.70.233.154", iban: "TR350011100000000112233445", bank: "İş Bankası", winChance: 38, status: "active" },
    { username: "ilkOdeme", fullName: "İlk ödeme", ip: "95.70.233.154", iban: "TR330006100519786400998877", bank: "Ziraat", winChance: 55, status: "vip" },
    { username: "ahmetyildiz", fullName: "ahmet yıldız", ip: "95.70.247.207", iban: "TR330006100519786411223344", bank: "Ziraat", winChance: 45, status: "active" },
    { username: "osmancan", fullName: "Osman Can", ip: "149.86.143.152", iban: "TR620006200011096112233445", bank: "Garanti BBVA", winChance: 40, status: "active" },
    { username: "keremaslan", fullName: "Kerem Aslan", ip: "78.160.12.44", iban: "TR640006400000123456789012", bank: "Garanti BBVA", winChance: 48, status: "active" },
    { username: "zeynepy", fullName: "Zeynep Yıldırım", ip: "88.225.10.19", iban: "TR110001001234567890123456", bank: "İş Bankası", winChance: 45, status: "active" },
    { username: "muratkaya34", fullName: "Murat Kaya", ip: "176.40.22.8", iban: "TR460004600123456789012345", bank: "Ziraat", winChance: 46, status: "active" },
    { username: "selindemir", fullName: "Selin Demirtaş", ip: "85.102.44.91", iban: "TR220004600123456789099999", bank: "Akbank", winChance: 44, status: "active" },
    { username: "buraksen", fullName: "Burak Şen", ip: "185.12.33.19", iban: "TR550004600001122334455667", bank: "Akbank", winChance: 42, status: "active" },
    { username: "hakancelik", fullName: "Hakan Çelik", ip: "91.93.14.22", iban: "TR770006200001122334455668", bank: "Garanti BBVA", winChance: 45, status: "active" },
    { username: "cerenaktas", fullName: "Ceren Aktaş", ip: "212.156.88.14", iban: "TR880002900001122334455669", bank: "Yapı Kredi", winChance: 45, status: "active" },
    { username: "savas2", fullName: "Savaş Gürkan", ip: "176.88.14.20", iban: "TR990011100000000112233499", bank: "İş Bankası", winChance: 35, status: "active" },
  ];

  const playerRows = await db
    .insert(players)
    .values(
      playerDefs.map((p) => ({
        username: p.username,
        fullName: p.fullName,
        email: `${p.username}@ornek.com`,
        phone: `05${rnd(30, 55)}${rnd(10000000, 99999999)}`,
        ipAddress: p.ip,
        iban: p.iban,
        bankName: p.bank,
        winChance: p.winChance,
        status: p.status,
        balance: rnd(500, 25000),
        totalDeposited: rnd(5000, 80000),
        totalWithdrawn: rnd(0, 30000),
        totalWagered: rnd(10000, 120000),
        totalWon: rnd(5000, 90000),
        betCount: rnd(40, 400),
        createdAt: daysAgo(rnd(20, 200)),
        lastActiveAt: hoursAgo(rnd(1, 40)),
      }))
    )
    .returning();

  const p = (uname: string) => playerRows.find((x) => x.username === uname)!;
  const accOf = (gid: number) => accRows.find((a) => a.groupId === gid)!;

  await db.insert(deposits).values([
    {
      orderId: oid("dp", 1796478787693, "1acb8d"),
      playerId: p("apokaratr").id,
      brandId,
      groupId: gTest.id,
      bankAccountId: accRows[0].id,
      amount: 500,
      senderBank: "İş Bankası",
      customerIp: p("apokaratr").ipAddress,
      status: "PAYMENT_NOTIFIED",
      assignedAt: hoursAgo(27),
      createdAt: hoursAgo(27),
    },
    {
      orderId: oid("dp", 1796478787701, "2bc91a"),
      playerId: p("keremaslan").id,
      brandId,
      groupId: gTest.id,
      bankAccountId: accRows[1].id,
      amount: 2500,
      senderBank: "Garanti BBVA",
      customerIp: p("keremaslan").ipAddress,
      status: "PAYMENT_NOTIFIED",
      assignedAt: hoursAgo(1),
      createdAt: hoursAgo(1),
    },
    {
      orderId: oid("dp", 1796478787702, "3de42b"),
      playerId: p("zeynepy").id,
      brandId,
      groupId: gAhmet.id,
      bankAccountId: accRows[2].id,
      amount: 7500,
      senderBank: "İş Bankası",
      customerIp: p("zeynepy").ipAddress,
      status: "PAYMENT_NOTIFIED",
      assignedAt: hoursAgo(0.5),
      createdAt: hoursAgo(0.5),
    },
    {
      orderId: oid("dp", 1796478787703, "4ef53c"),
      playerId: p("muratkaya34").id,
      brandId,
      groupId: groupRows[3].id,
      bankAccountId: accRows[2].id,
      amount: 12000,
      senderBank: "Ziraat",
      customerIp: p("muratkaya34").ipAddress,
      status: "PAYMENT_NOTIFIED",
      assignedAt: hoursAgo(0.3),
      createdAt: hoursAgo(0.3),
    },
    {
      orderId: oid("dp", 1796478787704, "5fa64d"),
      playerId: p("selindemir").id,
      brandId,
      groupId: gLancer.id,
      bankAccountId: accRows[4].id,
      amount: 4000,
      senderBank: "Akbank",
      customerIp: p("selindemir").ipAddress,
      status: "PAYMENT_NOTIFIED",
      assignedAt: hoursAgo(0.1),
      createdAt: hoursAgo(0.1),
    },
    {
      orderId: oid("dp", 1792623422295, "98ccee"),
      playerId: p("deniz").id,
      brandId,
      groupId: gTest.id,
      bankAccountId: accOf(gTest.id).id,
      amount: 500,
      senderBank: "Ziraat",
      customerIp: p("deniz").ipAddress,
      status: "APPROVED",
      processedBy: "Elif Şahin",
      processedAt: hoursAgo(1),
      createdAt: daysAgo(14, 1, 57),
    },
    {
      orderId: oid("dp", 1792613773624, "8eb9e2"),
      playerId: p("SupportTeknik").id,
      brandId,
      groupId: gTest.id,
      bankAccountId: accOf(gTest.id).id,
      amount: 1000,
      senderBank: "Ziraat",
      customerIp: p("SupportTeknik").ipAddress,
      status: "APPROVED",
      processedBy: "Can Öztürk",
      processedAt: hoursAgo(20),
      createdAt: daysAgo(15, 23, 16),
    },
    {
      orderId: oid("dp", 1792493786113, "803f1d"),
      playerId: p("MisafirYatirimci").id,
      brandId,
      groupId: gTest.id,
      bankAccountId: accOf(gTest.id).id,
      amount: 1000,
      senderBank: "Ziraat",
      customerIp: p("MisafirYatirimci").ipAddress,
      status: "APPROVED",
      processedBy: "Elif Şahin",
      processedAt: daysAgo(16, 14, 4),
      createdAt: daysAgo(16, 13, 56),
    },
    {
      orderId: oid("dp", 1792493571123, "d84e6f"),
      playerId: p("SupportTeknik").id,
      brandId,
      groupId: gTest.id,
      bankAccountId: accOf(gTest.id).id,
      amount: 1000,
      senderBank: "Ziraat",
      customerIp: p("SupportTeknik").ipAddress,
      status: "APPROVED",
      processedBy: "Elif Şahin",
      processedAt: daysAgo(16, 14, 4),
      createdAt: daysAgo(16, 13, 52),
    },
    {
      orderId: oid("dp", 1792601018960, "ab7bd2"),
      playerId: p("yusufyazici").id,
      brandId,
      groupId: gTest.id,
      bankAccountId: accOf(gTest.id).id,
      amount: 1000,
      senderBank: "Ziraat",
      customerIp: p("yusufyazici").ipAddress,
      status: "REJECTED",
      rejectReason: "Dekont tutarı ile beyan edilen tutar uyuşmuyor.",
      processedBy: "Elif Şahin",
      processedAt: daysAgo(15, 19, 36),
      createdAt: daysAgo(15, 19, 43),
    },
    {
      orderId: oid("dp", 1792585939230, "5a85b3"),
      playerId: p("SupportTeknik").id,
      brandId,
      groupId: gTest.id,
      bankAccountId: accOf(gTest.id).id,
      amount: 1000,
      senderBank: "Ziraat",
      customerIp: p("SupportTeknik").ipAddress,
      status: "REJECTED",
      rejectReason: "Gönderen adı üye kaydı ile eşleşmiyor.",
      processedBy: "Can Öztürk",
      processedAt: daysAgo(15, 19, 36),
      createdAt: daysAgo(15, 15, 32),
    },
  ]);

  await db.insert(withdrawals).values([
    {
      orderId: oid("man", 1795018628, "a1"),
      playerId: p("savasgurkan").id,
      brandId,
      amount: 100000,
      customerIban: p("savasgurkan").iban,
      customerBank: p("savasgurkan").bankName,
      customerIp: p("savasgurkan").ipAddress,
      status: "PENDING_ADMIN_DISPATCH",
      returnedFromGroup: "Lancer Group",
      createdAt: daysAgo(18, 19, 17),
    },
    {
      orderId: oid("man", 1795017324, "a3"),
      playerId: p("ilkOdeme").id,
      brandId,
      amount: 2000,
      customerIban: p("ilkOdeme").iban,
      customerBank: p("ilkOdeme").bankName,
      customerIp: p("ilkOdeme").ipAddress,
      status: "PENDING_ADMIN_DISPATCH",
      returnedFromGroup: "Lancer Group",
      createdAt: daysAgo(18, 18, 55),
    },
    {
      orderId: oid("wd", 1796580101, "c1"),
      playerId: p("buraksen").id,
      brandId,
      amount: 15000,
      customerIban: p("buraksen").iban,
      customerBank: p("buraksen").bankName,
      customerIp: p("buraksen").ipAddress,
      status: "PENDING_ADMIN_DISPATCH",
      createdAt: hoursAgo(2),
    },
    {
      orderId: oid("wd", 1796580102, "c2"),
      playerId: p("hakancelik").id,
      brandId,
      amount: 8500,
      customerIban: p("hakancelik").iban,
      customerBank: p("hakancelik").bankName,
      customerIp: p("hakancelik").ipAddress,
      status: "PENDING_ADMIN_DISPATCH",
      createdAt: hoursAgo(1),
    },
    {
      orderId: oid("wd", 1796580103, "c3"),
      playerId: p("cerenaktas").id,
      brandId,
      amount: 22000,
      customerIban: p("cerenaktas").iban,
      customerBank: p("cerenaktas").bankName,
      customerIp: p("cerenaktas").ipAddress,
      status: "PENDING_ADMIN_DISPATCH",
      createdAt: hoursAgo(0.4),
    },
    {
      orderId: oid("man", 1792540759, "b1"),
      playerId: p("ahmetyildiz").id,
      brandId,
      groupId: gAhmet.id,
      amount: 1000,
      customerIban: p("ahmetyildiz").iban,
      customerBank: p("ahmetyildiz").bankName,
      customerIp: p("ahmetyildiz").ipAddress,
      status: "ASSIGNED_TO_GROUP",
      assignedAt: daysAgo(15, 2, 59),
      createdAt: daysAgo(15, 2, 59),
    },
    {
      orderId: oid("man", 1792500449, "b2"),
      playerId: p("osmancan").id,
      brandId,
      groupId: gTest.id,
      amount: 2500,
      customerIban: p("osmancan").iban,
      customerBank: p("osmancan").bankName,
      customerIp: p("osmancan").ipAddress,
      status: "ASSIGNED_TO_GROUP",
      assignedAt: daysAgo(16, 15, 47),
      createdAt: daysAgo(16, 15, 47),
    },
    {
      orderId: oid("wd", 1792700225026, "558902"),
      playerId: p("SupportTeknik").id,
      brandId,
      groupId: gTest.id,
      amount: 5000,
      customerIban: p("SupportTeknik").iban,
      customerBank: p("SupportTeknik").bankName,
      customerIp: p("SupportTeknik").ipAddress,
      status: "APPROVED",
      dekontAttached: true,
      dekontRef: "DK-77821",
      dekontFileName: "dekont-77821.pdf",
      dekontAddedBy: "Elif Şahin",
      dekontAddedAt: daysAgo(14, 23, 10),
      processedBy: "Elif Şahin",
      processedAt: daysAgo(14, 23, 18),
      assignedAt: daysAgo(14, 23, 17),
      createdAt: daysAgo(14, 23, 17),
    },
  ]);

  const betValues = [];
  for (let i = 0; i < 80; i++) {
    const pl = pick(playerRows);
    const g = pick(gameRows);
    const amount = pick([50, 100, 250, 500, 1000]);
    const eff = Math.min(97, Math.max(2, g.winChance * (pl.winChance / 45)));
    const win = Math.random() * 100 < eff;
    const baseMult = g.rtp / g.winChance;
    const mult = win ? Math.max(1.05, Math.round(baseMult * (0.6 + Math.random() * 1.1) * 100) / 100) : 0;
    betValues.push({
      playerId: pl.id,
      gameId: g.id,
      amount,
      multiplier: mult,
      outcome: win ? "win" : "loss",
      payout: win ? Math.round(amount * mult) : 0,
      effectiveChance: Math.round(eff * 10) / 10,
      createdAt: daysAgo(rnd(0, 6), rnd(0, 23), rnd(0, 59)),
    });
  }
  await db.insert(bets).values(betValues);

  await db.insert(reconciliations).values([
    {
      date: daysAgo(1, 23, 59),
      depositTotal: 125000,
      withdrawalTotal: 78000,
      expectedPool: 482000,
      countedPool: 482000,
      difference: 0,
      status: "matched",
      createdBy: "Elif Şahin",
      note: "Kasa sayımı birebir uyuştu.",
      createdAt: daysAgo(1, 23, 59),
    },
    {
      date: daysAgo(2, 23, 59),
      depositTotal: 98000,
      withdrawalTotal: 64000,
      expectedPool: 435000,
      countedPool: 433250,
      difference: -1750,
      status: "discrepancy",
      createdBy: "Can Öztürk",
      note: "Fark araştırıldı, dekont kaydı düzeltildi.",
      createdAt: daysAgo(2, 23, 59),
    },
  ]);

  await setSetting("pool_balance", "482000");
  await setSetting("pool_target", "750000");

  await db.insert(distributionRules).values([
    {
      ruleId: `rr-${Date.now()}`,
      type: "PERCENTAGE_SPLIT",
      brandScope: "Tüm Siteler",
      weightShare: "Yüzdelik Matris",
      minAmount: 0,
      maxAmount: 100000,
      status: "active",
    },
  ]);

  await db.insert(blacklist).values([
    {
      ruleType: "IP",
      value: "194.36.27.125",
      playerName: "Support Teknik",
      reason: "Şüpheli oyuncu ve çapraz site aktivitesi (Üye: Support Teknik / IP: 194.36.27.125)",
      addedBy: "kurucu",
    },
    {
      ruleType: "IBAN",
      value: "TR330006100519786457841326",
      playerName: "Alparslan kara",
      reason: "Mükerrer dekont bildirimi (Üye: Alparslan kara)",
      addedBy: "kurucu",
    },
  ]);

  await db.insert(auditLogs).values([
    {
      actor: "Deniz Yılmaz (kurucu)",
      actorRole: "admin",
      action: "KARA_LISTE_EKLE",
      target: "194.36.27.125",
      details: "Şüpheli çapraz site aktivitesi nedeniyle engellendi.",
      ipAddress: "88.233.167.232",
    },
    {
      actor: "Elif Şahin",
      actorRole: "employee",
      action: "CEKIM_ONAY",
      target: "tx-wd-1792700225026-558902",
      details: "5.000,00 ₺ çekim dekont (DK-77821) ile onaylandı.",
      ipAddress: "85.105.134.241",
    },
  ]);

  await db.insert(cashLogs).values([
    {
      targetType: "group",
      targetName: "test (Grup Kasası)",
      oldBalance: 55000,
      diff: 5000,
      newBalance: 60000,
      actor: "Deniz Yılmaz",
      reason: "Gün sonu mutabakat: Bu kasanın kasası ₺55.000,00 kadardı, şu anda ₺60.000,00",
    },
  ]);

  await db.insert(webhookLogs).values([
    {
      brandId,
      endpoint: "https://api.diamond.com/primevpay/webhook",
      status: "success",
      httpCode: 200,
      message: "İlk webhook bağlantısı doğrulandı.",
    },
  ]);

  return NextResponse.json({ seeded: true });
}
