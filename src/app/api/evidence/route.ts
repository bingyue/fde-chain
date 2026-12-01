import { randomUUID } from "node:crypto";
import { z } from "zod";
import { origin, session } from "@/lib/auth";
import { db, check, hash, fail, HttpError } from "@/lib/db";
const allowed = [
  "application/pdf",
  "text/plain",
  "application/json",
  "image/png",
  "image/jpeg",
];
export async function POST(req: Request) {
  try {
    origin(req);
    const s = (await session())!;
    const length = Number(req.headers.get("content-length") || 0);
    if (length > 5 * 1024 * 1024) throw new HttpError(413, "文件上限 4 MB");
    const file = (await req.formData()).get("file");
    if (
      !(file instanceof File) ||
      file.size === 0 ||
      file.size > 4 * 1024 * 1024 ||
      !allowed.includes(file.type)
    )
      throw new HttpError(400, "请上传 4 MB 以内 PDF、TXT、JSON、PNG 或 JPEG");
    const bytes = Buffer.from(await file.arrayBuffer());
    const digest = hash(bytes);
    const id = randomUUID();
    const path = `${s.wallet}/${id}`;
    check(
      await db()
        .storage.from("evidence")
        .upload(path, bytes, { contentType: file.type, upsert: false }),
    );
    const result = await db()
      .from("evidence")
      .insert({
        id,
        owner: s.wallet,
        path,
        filename: file.name.slice(0, 200),
        hash: digest,
        size: file.size,
      })
      .select("id,hash,filename")
      .single();
    if (result.error) {
      await db().storage.from("evidence").remove([path]);
      check(result);
    }
    return Response.json({ evidence: result.data });
  } catch (e) {
    return fail(e);
  }
}
export async function GET(req: Request) {
  try {
    const s = (await session())!;
    const id = z.uuid().parse(new URL(req.url).searchParams.get("id"));
    const e = check(
      await db().from("evidence").select("*").eq("id", id).maybeSingle(),
    );
    if (!e || (!s.admin && e.owner !== s.wallet))
      throw new HttpError(404, "材料不存在或无权访问");
    const url = check(
      await db()
        .storage.from("evidence")
        .createSignedUrl(e.path, 60, { download: e.filename }),
    );
    return Response.json(
      { url: url.signedUrl, hash: e.hash },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return fail(e);
  }
}
