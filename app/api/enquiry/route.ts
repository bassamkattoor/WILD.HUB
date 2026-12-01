import { NextResponse, type NextRequest } from "next/server";
import { createHash } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";

// Website enquiry form posts here. Spam checks: allowed origins, honeypot field, size limits, 5 per hour per visitor.
const allowed = () => (process.env.ENQUIRY_ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
function cors(origin: string | null) {
  const ok = origin && allowed().includes(origin);
  return { "Access-Control-Allow-Origin": ok ? origin! : "null", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" };
}
export async function OPTIONS(req: NextRequest) { return new NextResponse(null, { status: 204, headers: cors(req.headers.get("origin")) }); }

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin"); const headers = cors(origin);
  if (!origin || !allowed().includes(origin)) return NextResponse.json({ ok: false }, { status: 403, headers });
  let body: Record<string, unknown> = {};
  const type = req.headers.get("content-type") || "";
  try { body = type.includes("json") ? await req.json() : Object.fromEntries((await req.formData()).entries()); } catch { return NextResponse.json({ ok: false }, { status: 400, headers }); }
  if (String(body.website || "").trim()) return NextResponse.json({ ok: true }, { headers }); // honeypot: bots fill hidden fields
  const s = (k: string, max = 200) => String(body[k] ?? "").trim().slice(0, max);
  if (!s("name") || !s("phone")) return NextResponse.json({ ok: false, error: "missing" }, { status: 400, headers });
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const key = "enq:" + createHash("sha256").update(ip + (process.env.SUPABASE_SERVICE_ROLE_KEY || "").slice(0, 8)).digest("hex").slice(0, 32);
  const db = createAdminClient();
  const { data: limited } = await db.rpc("rate_limited", { k: key, max_hits: 5, per: "1 hour" });
  if (limited) return NextResponse.json({ ok: false, error: "too_many" }, { status: 429, headers });
  const date = /^\d{4}-\d{2}-\d{2}$/.test(s("date")) ? s("date") : null;
  const { error } = await db.from("enquiries").insert({ name: s("name", 100), phone: s("phone", 30), email: s("email", 120), org: s("org", 120), event_type: s("type", 80),
    event_date: date, city: s("city", 120), guests: s("guests", 40), budget: s("budget", 60), needs: s("needs", 500), notes: s("msg", 1500), status: "New", source_hash: key });
  if (error) return NextResponse.json({ ok: false }, { status: 500, headers });
  return NextResponse.json({ ok: true }, { headers });
}
