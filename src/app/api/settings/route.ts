import { NextResponse } from "next/server";
import { adjustPool, getPoolBalance, getPoolTarget, setSetting } from "@/lib/server";

export async function GET() {
  return NextResponse.json({
    poolBalance: await getPoolBalance(),
    poolTarget: await getPoolTarget(),
  });
}

// body: { poolDelta?: number, poolTarget?: number }
export async function PATCH(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }
  if (typeof body.poolDelta === "number" && body.poolDelta !== 0) {
    const next = await adjustPool(body.poolDelta);
    if (next < 0) {
      await adjustPool(-body.poolDelta);
      return NextResponse.json(
        { error: "Havuz bakiyesi eksiye düşemez." },
        { status: 400 }
      );
    }
  }
  if (typeof body.poolTarget === "number" && body.poolTarget > 0) {
    await setSetting("pool_target", String(body.poolTarget));
  }
  return NextResponse.json({
    poolBalance: await getPoolBalance(),
    poolTarget: await getPoolTarget(),
  });
}
