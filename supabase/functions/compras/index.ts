// Lista de compras para a Michele (página lista.html), sem conta: só com o token da lista.
// O token está em app_config (shopping_token) e só dá acesso a esta lista.
// Deploy: supabase functions deploy compras --no-verify-jwt
//
// GET  ?t=<token>                                   → { items }
// POST ?t=<token> { op: "add", text, section }      → { item }
// POST ?t=<token> { op: "toggle", id }              → { ok }
// POST ?t=<token> { op: "clear" }                   → { ok }  (apaga os já comprados)
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const SECTIONS = ["frescos", "talho", "laticinios", "padaria", "mercearia", "congelados", "bebidas", "casa", "higiene", "farmacia", "outros"];
const CORS = {
  "Access-Control-Allow-Origin": "https://possn.github.io",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
};
const json = (v: unknown, status = 200) => Response.json(v, { status, headers: CORS });

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  const { data } = await sb.from("app_config").select("key,value").in("key", ["shopping_token", "owner_user_id"]);
  const cfg = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  const t = new URL(req.url).searchParams.get("t") ?? "";
  if (!cfg.shopping_token || !cfg.owner_user_id || !safeEqual(t, cfg.shopping_token)) return json({ error: "Ligação inválida" }, 401);
  const owner = cfg.owner_user_id;
  const since = new Date(Date.now() - 12 * 3600e3).toISOString();

  if (req.method === "GET") {
    const { data: items, error } = await sb
      .from("shopping_items").select("id,text,section,added_by,done_at,created_at").eq("user_id", owner)
      .or(`done_at.is.null,done_at.gt.${since}`).order("created_at").limit(300);
    return error ? json({ error: "Erro" }, 500) : json({ items });
  }
  if (req.method !== "POST") return json({ error: "Método" }, 405);

  let body: { op?: string; text?: string; section?: string; id?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "JSON inválido" }, 400);
  }
  if (body.op === "add") {
    const text = String(body.text ?? "").trim().slice(0, 120);
    if (!text) return json({ error: "Vazio" }, 400);
    const section = SECTIONS.includes(String(body.section)) ? String(body.section) : "outros";
    const { data: item, error } = await sb
      .from("shopping_items").insert({ user_id: owner, text, section, added_by: "M" })
      .select("id,text,section,added_by,done_at,created_at").single();
    return error ? json({ error: "Erro" }, 500) : json({ item });
  }
  if (body.op === "toggle" && body.id) {
    const { data: cur } = await sb.from("shopping_items").select("done_at").eq("user_id", owner).eq("id", body.id).maybeSingle();
    if (!cur) return json({ error: "Não existe" }, 404);
    const { error } = await sb.from("shopping_items").update({ done_at: cur.done_at ? null : new Date().toISOString() })
      .eq("user_id", owner).eq("id", body.id);
    return error ? json({ error: "Erro" }, 500) : json({ ok: true });
  }
  if (body.op === "clear") {
    const { error } = await sb.from("shopping_items").delete().eq("user_id", owner).not("done_at", "is", null);
    return error ? json({ error: "Erro" }, 500) : json({ ok: true });
  }
  return json({ error: "Operação desconhecida" }, 400);
});
