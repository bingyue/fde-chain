import { db, check, configured, fail } from "@/lib/db";
import { verifyCredential } from "@/lib/credentials";
export async function GET(req: Request) {
  try {
    if (!configured()) return Response.json({ owners: {} });
    const wallet = new URL(req.url).searchParams.get("wallet");
    if (wallet && !/^0x[0-9a-fA-F]{40}$/.test(wallet))
      return Response.json({ error: "钱包格式错误" }, { status: 400 });
    let query = db()
      .from("attestations")
      .select("uid,recipient,kind,level,entity_id")
      .in("kind", ["profile", "case"])
      .order("created_at", { ascending: false })
      .limit(100);
    if (wallet) query = query.eq("recipient", wallet.toLowerCase());
    const records = check(await query);
    const owners: Record<string, { level: number; cases: number }> = {};
    const seen = new Set<string>();
    for (let i = 0; i < records.length; i += 5) {
      const batch = records.slice(i, i + 5);
      const results = await Promise.all(
        batch.map(async (r) => ({ r, proof: await verifyCredential(r.uid) })),
      );
      for (const { r, proof } of results) {
        if (!proof.recognized) continue;
        const entry = owners[r.recipient] || { level: 0, cases: 0 };
        if (r.kind === "profile") entry.level = Math.max(entry.level, r.level);
        if (r.kind === "case" && !seen.has(r.entity_id)) {
          entry.cases++;
          seen.add(r.entity_id);
        }
        owners[r.recipient] = entry;
      }
    }
    return Response.json(
      { owners },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return fail(e);
  }
}
