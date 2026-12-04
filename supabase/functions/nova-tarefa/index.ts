// Tarefas e compras por voz, a partir do Atalho do iPhone ("Ditar texto" → este endereço).
// Autenticação: o mesmo token do Atalho do calendário (app_config.ingest_token), em ?t=<token>.
// Deploy: supabase functions deploy nova-tarefa --no-verify-jwt
//
// POST ?t=<token>  corpo: texto simples, ou JSON { "text": "..." }
//   "amanhã ligar ao seguro"            → tarefa "Ligar ao seguro" para amanhã
//   "comprar leite, pão e ovos"         → 3 itens na lista de compras
// Resposta: texto curto para o Atalho mostrar ou dizer ("Tarefa criada: …").
// voz.ts e shopping.ts são cópias idênticas de web/src (o teste do job confirma).
import { createClient } from "jsr:@supabase/supabase-js@2";
import { parseSpoken } from "./voz.ts";
import { sectionOf } from "./shopping.ts";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const say = (text: string, status = 200) => new Response(text, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const WEEKDAY = new Intl.DateTimeFormat("pt-PT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

Deno.serve(async (req) => {
  if (req.method !== "POST") return say("Usa POST.", 405);
  const { data } = await sb.from("app_config").select("key,value").in("key", ["ingest_token", "owner_user_id"]);
  const cfg = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  const url = new URL(req.url);
  const t = url.searchParams.get("t") ?? (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!cfg.ingest_token || !cfg.owner_user_id || !safeEqual(t, cfg.ingest_token)) return say("Ligação inválida.", 401);
  const owner = cfg.owner_user_id as string;

  const raw = (await req.text()).slice(0, 2000);
  let text = raw;
  try {
    const j = JSON.parse(raw);
    if (j && typeof j.text === "string") text = j.text;
  } catch { /* texto simples */ }

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Lisbon" });
  const p = parseSpoken(text, today);
  if (!p) return say("Não percebi. Tenta outra vez.", 422);

  if (p.kind === "shop") {
    const rows = p.items.map((x) => ({ user_id: owner, text: x, section: sectionOf(x), added_by: "P" }));
    const { error } = await sb.from("shopping_items").insert(rows);
    if (error) return say("Não consegui guardar na lista de compras.", 500);
    return say(`Na lista de compras: ${p.items.join(", ")}.`);
  }

  const { error } = await sb.from("tasks").insert({ user_id: owner, title: p.title, due: p.due ?? null, priority: p.priority });
  if (error) return say("Não consegui guardar a tarefa.", 500);
  const when = !p.due ? "" : p.due === today ? ", para hoje" : `, para ${WEEKDAY.format(new Date(`${p.due}T12:00:00Z`))}`;
  return say(`Tarefa criada: ${p.title}${when}${p.priority === "alta" ? " (urgente)" : ""}.`);
});
