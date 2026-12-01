import { fail } from "@/lib/db";
import { origin, session } from "@/lib/auth";
import { kindOf, listRows, createRecord } from "@/lib/records";
type Ctx = { params: Promise<{ kind: string }> };
export async function GET(req: Request, c: Ctx) {
  try {
    const kind = kindOf((await c.params).kind);
    const mode = new URL(req.url).searchParams.get("scope") || "public";
    const s = mode === "public" ? null : await session();
    return Response.json(
      { rows: await listRows(kind, mode, s?.wallet) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return fail(e);
  }
}
export async function POST(req: Request, c: Ctx) {
  try {
    origin(req);
    const s = (await session())!;
    return Response.json(
      {
        row: await createRecord(
          kindOf((await c.params).kind),
          await req.json(),
          s.wallet,
        ),
      },
      { status: 201 },
    );
  } catch (e) {
    return fail(e);
  }
}
