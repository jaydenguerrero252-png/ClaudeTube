import { getStore } from "@netlify/blobs";
export const config = { path: ["/api/*", "/_blob/*"] };
const MAX = 4.5 * 1048576;
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const code = s => new Response("", { status: s });
const ID = "([A-Za-z0-9_-]{8,64})";
export default async (req) => {
  const p = new URL(req.url).pathname, meta = getStore("clips"), vids = getStore("videos");
  let m;
  if (req.method === "GET" && p === "/api/clips") {
    const { blobs } = await meta.list();
    const rows = (await Promise.all(blobs.map(async b => ({ id: b.key, data: await meta.get(b.key, { type: "json" }) })))).filter(r => r.data);
    rows.sort((a, b) => b.data.createdAt - a.data.createdAt);
    return json(rows.slice(0, 100));
  }
  if (req.method === "POST" && p === "/api/assets") {
    const type = (req.headers.get("content-type") || "").split(";")[0];
    if (!/^video\/(mp4|webm|quicktime)$/.test(type)) return code(415);
    const buf = await req.arrayBuffer();
    if (buf.byteLength > MAX) return code(413);
    const id = crypto.randomUUID().replace(/-/g, "");
    await vids.set(id, buf, { metadata: { type } });
    return json({ id });
  }
  if ((m = p.match(new RegExp("^/api/clips/" + ID + "$")))) {
    const id = m[1];
    if (req.method === "PUT") {
      if (await meta.get(id)) return code(409);
      let d; try { d = await req.json(); } catch { return code(400); }
      if (!d || typeof d.assetId !== "string" || !(await vids.getMetadata(d.assetId))) return code(400);
      const s = (v, n) => String(v || "").slice(0, n);
      await meta.setJSON(id, { kind: d.kind === "short" ? "short" : "video", title: s(d.title, 100), desc: s(d.desc, 500), channel: s(d.channel, 30), ci: Math.max(0, Math.min(5, d.ci | 0)), owner: s(d.owner, 80), dur: Math.max(0, +d.dur || 0), thumb: /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]{0,70000}$/.test(d.thumb || "") ? d.thumb : "", createdAt: Date.now(), assetId: d.assetId });
      return json({ id });
    }
    if (req.method === "DELETE") {
      const d = await meta.get(id, { type: "json" });
      if (!d) return code(404);
      if (!d.owner || d.owner !== req.headers.get("x-owner")) return code(403);
      await meta.delete(id); await vids.delete(d.assetId);
      return json({ ok: true });
    }
  }
  if (req.method === "GET" && (m = p.match(new RegExp("^/(?:api/blob|_blob)/" + ID + "$")))) {
    const r = await vids.getWithMetadata(m[1], { type: "arrayBuffer" });
    if (!r) return code(404);
    const size = r.data.byteLength, rg = req.headers.get("range"), mm = rg && rg.match(/bytes=(\d*)-(\d*)/);
    const h = { "content-type": r.metadata.type, "accept-ranges": "bytes", "cache-control": "public, max-age=31536000, immutable" };
    if (mm) {
      const s = mm[1] ? +mm[1] : 0, e = mm[2] ? Math.min(+mm[2], size - 1) : size - 1;
      if (s > e || s >= size) return new Response("", { status: 416, headers: { "content-range": "bytes */" + size } });
      return new Response(r.data.slice(s, e + 1), { status: 206, headers: { ...h, "content-range": `bytes ${s}-${e}/${size}`, "content-length": String(e - s + 1) } });
    }
    return new Response(r.data, { headers: { ...h, "content-length": String(size) } });
  }
  return code(404);
};
