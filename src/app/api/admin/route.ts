import { admin, origin } from "@/lib/auth";
import { check, db, fail } from "@/lib/db";
import { z } from "zod";
export async function GET() {
  try {
    await admin();
    return Response.json({
      issuers: check(await db().from("issuers").select("*")),
      audit: check(
        await db()
          .from("audit_logs")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100),
      ),
    });
  } catch (e) {
    return fail(e);
  }
}
export async function POST(req: Request) {
  try {
    origin(req);
    const s = await admin();
    const data = z
      .object({
        wallet: z
          .string()
          .regex(/^0x[0-9a-fA-F]{40}$/)
          .transform((v) => v.toLowerCase()),
        name: z.string().trim().min(2).max(100),
        active: z.boolean(),
      })
      .parse(await req.json());
    return Response.json({
      issuer: check(
        await db()
          .from("issuers")
          .upsert({ ...data, updated_by: s.wallet })
          .select()
          .single(),
      ),
    });
  } catch (e) {
    return fail(e);
  }
}
