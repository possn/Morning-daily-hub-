import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Brief, CalEvent, Reading, TaskItem } from "./types";
import { demoBrief, demoOutlook } from "./demo";
import { sectionOf, type ShopItem } from "./shopping";
import type { Deadline, Meal } from "./home";

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isDemo = !URL_ || !KEY || new URLSearchParams(location.search).has("demo");

export const sb: SupabaseClient | null = isDemo
  ? null
  : createClient(URL_!, KEY!, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "dh-auth" } });

const CACHE_KEY = "dh:cache:v1";

export interface Snapshot {
  brief: Brief | null;
  outlook: CalEvent[];
  tasks?: TaskItem[]; // tarefas guardadas na própria app (por fazer)
  deadlines?: Deadline[]; // prazos da casa e da família
  meals?: Meal[]; // jantares planeados (desta semana em diante)
  readings?: Reading[]; // leituras por ler (ficam até serem marcadas como lidas)
  fetchedAt: string;
}

export function readCache(): Snapshot | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Snapshot) : null;
  } catch {
    return null;
  }
}

function writeCache(s: Snapshot) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(s));
  } catch {
    /* modo privado ou sem espaço: segue sem cache */
  }
}

export function clearCache() {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    /* ignore */
  }
}

// Eventos vindos do iPhone (Atalho): Outlook do hospital e Família do iCloud.
// Turnos de urgência ("Banco M", "Banco P dia", "Urgência", "SU", "Prevenção") contam como escala.
// "Banco P ..." é o Pedro, "Banco M ..." é a Michele (não conta como escala dele).
export const DUTY_RE = /^\s*banco\b(?!\s+M\b)|urg[eê]ncia|\bSU\b|preven[cç][aã]o/i;
// O Atalho guarda os eventos de dia inteiro em UTC e com fim às 23:59:59 do próprio dia.
// Normaliza para datas locais com fim exclusivo (dia seguinte às 00:00), como os do Google.
const localYmd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function allDaySpan(startIso: string, endIso: string): { start: string; end: string } {
  const first = localYmd(new Date(startIso));
  const lastMs = Math.max(Date.parse(endIso) - 1, Date.parse(startIso));
  const after = new Date(lastMs);
  after.setHours(12, 0, 0, 0);
  after.setDate(after.getDate() + 1);
  return { start: `${first}T00:00:00`, end: `${localYmd(after)}T00:00:00` };
}

export function deviceSource(title: string, calendar?: string | null): CalEvent["source"] {
  if (DUTY_RE.test(title)) return "escala";
  // Calendários pessoais do iPhone (Família, feriados, corridas…); o resto conta como hospital.
  if (/fam[ií]l|feriad|holiday|anivers|birthday|dorsal|runners/i.test(calendar ?? "")) return "google";
  return "outlook";
}

// ---------- notificações (Web Push) ----------
const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;

export function pushSupported(): boolean {
  return !isDemo && !!VAPID && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export function pushState(): "ligadas" | "bloqueadas" | "por-ativar" | "indisponivel" {
  if (!pushSupported()) return "indisponivel";
  if (Notification.permission === "granted") return "ligadas";
  if (Notification.permission === "denied") return "bloqueadas";
  return "por-ativar";
}

function b64uToBytes(s: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const bin = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// Pede autorização (tem de vir de um toque) e guarda a subscrição no Supabase.
export async function enablePush(): Promise<string | null> {
  if (!pushSupported() || !sb) return "Neste aparelho as notificações só funcionam com a app instalada no ecrã principal.";
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return "Sem autorização. Ativa em Definições › Notificações › Daily Hub.";
  return syncPush();
}

// Garante que a subscrição atual está guardada (o iOS pode renová-la).
export async function syncPush(): Promise<string | null> {
  if (!pushSupported() || !sb || Notification.permission !== "granted") return null;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(VAPID!) }));
    const j = sub.toJSON();
    const { data } = await sb.auth.getUser();
    if (!data.user || !j.endpoint || !j.keys) return "Sessão expirada.";
    const { error } = await sb
      .from("push_subscriptions")
      .upsert({ endpoint: j.endpoint, user_id: data.user.id, p256dh: j.keys.p256dh, auth: j.keys.auth });
    return error ? "Não consegui guardar a subscrição." : null;
  } catch {
    return "Não consegui ativar as notificações.";
  }
}

export async function fetchSnapshot(): Promise<Snapshot> {
  if (isDemo || !sb) {
    return { brief: demoBrief(), outlook: demoOutlook(), tasks: [...demoTasks], deadlines: demoDeadlines(), meals: [], fetchedAt: new Date().toISOString() };
  }
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  const monday = new Date(since);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const [b, o, t, dl, ml, rd] = await Promise.all([
    sb.from("briefs").select("payload").order("brief_date", { ascending: false }).limit(1).maybeSingle(),
    sb
      .from("outlook_events")
      .select("uid,title,start_at,end_at,all_day,location,calendar")
      .gte("end_at", since.toISOString())
      .order("start_at")
      .limit(500),
    sb.from("tasks").select("id,title,due,priority").is("done_at", null).order("due", { ascending: true, nullsFirst: false }).limit(200),
    sb.from("deadlines").select("id,title,due,every_months").order("due").limit(200),
    sb.from("meals").select("day,text").gte("day", monday.toLocaleDateString("en-CA")).order("day").limit(30),
    sb.from("readings").select("item").is("seen_at", null).order("added_at", { ascending: false }).limit(30),
  ]);
  if (b.error) throw b.error;
  if (o.error) throw o.error;
  const snap: Snapshot = {
    brief: (b.data?.payload as Brief) ?? null,
    outlook: (o.data ?? []).map((r) => ({
      id: `o:${r.uid}`,
      source: deviceSource(r.title, r.calendar),
      title: r.title,
      ...(r.all_day ? allDaySpan(r.start_at, r.end_at) : { start: r.start_at, end: r.end_at }),
      allDay: r.all_day,
      location: r.location ?? undefined,
      calendar: r.calendar ?? undefined,
    })),
    // Se a tabela ainda não existir, a app continua a funcionar sem tarefas próprias.
    tasks: t.error ? [] : (t.data ?? []).map(rowToTask),
    deadlines: dl.error ? [] : ((dl.data ?? []) as Deadline[]),
    meals: ml.error ? [] : ((ml.data ?? []) as Meal[]),
    // Sem a tabela, usa as leituras que vêm no brief.
    ...(rd.error ? {} : { readings: (rd.data ?? []).map((r) => r.item as Reading) }),
    fetchedAt: new Date().toISOString(),
  };
  writeCache(snap);
  return snap;
}

/** Marca uma leitura como lida: deixa de aparecer. */
export async function readingSeen(pmid: string): Promise<boolean> {
  if (isDemo || !sb) return true;
  const { error } = await sb.from("readings").update({ seen_at: new Date().toISOString() }).eq("pmid", pmid);
  return !error;
}

// Ligação do Atalho do iOS, já com o token (só para sessões com segundo fator).
export async function shortcutUrl(): Promise<string | null> {
  if (!sb) return null;
  const { data, error } = await sb.rpc("shortcut_url");
  return error || typeof data !== "string" ? null : data;
}

// ---------- ações (Notion, Gmail) através das funções do Supabase ----------
export async function callFn(name: "task-action" | "draft-reply", body: Record<string, string>): Promise<{ ok?: boolean; link?: string; error?: string }> {
  if (isDemo || !sb) return { ok: true, link: "https://mail.google.com/mail/u/0/#drafts" };
  const { data, error } = await sb.functions.invoke(name, { body });
  if (error) {
    // A mensagem útil vem no corpo da resposta.
    try {
      const ctx = (error as { context?: Response }).context;
      const j = ctx ? await ctx.json() : null;
      return { error: j?.error ?? error.message };
    } catch {
      return { error: error.message };
    }
  }
  return data as { ok?: boolean; link?: string; error?: string };
}

// ---------- tarefas da própria app ----------
type TaskRow = { id: string; title: string; due: string | null; priority: TaskItem["priority"] };
const rowToTask = (r: TaskRow): TaskItem => ({ id: `a:${r.id}`, source: "app", title: r.title, due: r.due ?? undefined, priority: r.priority });
const demoTasks: TaskItem[] = [];

export async function addTask(title: string, due?: string, priority: "alta" | "media" = "media"): Promise<TaskItem | string> {
  const clean = title.trim().slice(0, 300);
  if (!clean) return "Escreve a tarefa.";
  if (isDemo || !sb) {
    return { id: `a:demo-${Date.now()}`, source: "app", title: clean, due, priority };
  }
  const { data, error } = await sb.from("tasks").insert({ title: clean, due: due ?? null, priority }).select("id,title,due,priority").single();
  if (error) return "Não consegui guardar a tarefa.";
  return rowToTask(data as TaskRow);
}

export async function updateTask(id: string, op: "done" | "tomorrow", tomorrow: string): Promise<string | null> {
  const raw = id.slice(2);
  if (isDemo || !sb) return null;
  const patch = op === "done" ? { done_at: new Date().toISOString() } : { due: tomorrow };
  const { error } = await sb.from("tasks").update(patch).eq("id", raw);
  return error ? "Não consegui atualizar a tarefa." : null;
}

// ---------- lista de compras (dono, com segundo fator) ----------
const SHOP_COLS = "id,text,section,added_by,done_at,created_at";
let demoShop: ShopItem[] = [
  { id: "s1", text: "Leite", section: "laticinios", added_by: "M", done_at: null, created_at: new Date().toISOString() },
  { id: "s2", text: "Bananas", section: "frescos", added_by: "P", done_at: null, created_at: new Date().toISOString() },
  { id: "s3", text: "Pão", section: "padaria", added_by: "M", done_at: null, created_at: new Date().toISOString() },
];

// Quem está a usar: o Pedro (dono) ou a Michele (versão família, só o partilhado).
let familyOwner: string | null = null;
export async function whoami(): Promise<{ role: "owner" | "family"; weather?: Brief["weather"] } | null> {
  if (isDemo || !sb) return null;
  const { data, error } = await sb.rpc("whoami");
  if (error || !data) return null;
  const d = data as { role: string; owner?: string; weather?: Brief["weather"] };
  familyOwner = d.role === "family" ? d.owner ?? null : null;
  if (d.role !== "family" && d.role !== "owner") return null; // ainda sem segundo fator, ou conta desconhecida
  return { role: d.role, weather: d.weather ?? undefined };
}

export async function shopList(): Promise<ShopItem[] | null> {
  if (isDemo || !sb) return demoShop;
  const since = new Date(Date.now() - 12 * 3600e3).toISOString();
  const { data, error } = await sb.from("shopping_items").select(SHOP_COLS).or(`done_at.is.null,done_at.gt.${since}`).order("created_at").limit(300);
  return error ? null : (data as ShopItem[]);
}

export async function shopAdd(text: string): Promise<ShopItem | null> {
  const clean = text.trim().slice(0, 120);
  if (!clean) return null;
  const row = { text: clean, section: sectionOf(clean) };
  if (isDemo || !sb) {
    const it: ShopItem = { id: `d${Date.now()}`, ...row, added_by: "P", done_at: null, created_at: new Date().toISOString() };
    demoShop = [...demoShop, it];
    return it;
  }
  const ins = familyOwner ? { ...row, user_id: familyOwner, added_by: "M" } : row;
  const { data, error } = await sb.from("shopping_items").insert(ins).select(SHOP_COLS).single();
  return error ? null : (data as ShopItem);
}

export async function shopToggle(id: string, done: boolean): Promise<boolean> {
  if (isDemo || !sb) return true;
  const { error } = await sb.from("shopping_items").update({ done_at: done ? new Date().toISOString() : null }).eq("id", id);
  return !error;
}

export async function shopClear(): Promise<boolean> {
  if (isDemo || !sb) {
    demoShop = demoShop.filter((i) => !i.done_at);
    return true;
  }
  const { error } = await sb.from("shopping_items").delete().not("done_at", "is", null);
  return !error;
}

export async function shoppingUrl(): Promise<string | null> {
  if (!sb) return null;
  const { data, error } = await sb.rpc("shopping_url");
  return error || typeof data !== "string" ? null : data;
}

// ---------- prazos e jantares (dono, com segundo fator) ----------
function demoDeadlines(): Deadline[] {
  const d = (n: number) => {
    const x = new Date();
    x.setDate(x.getDate() + n);
    return x.toLocaleDateString("en-CA");
  };
  return [
    { id: "d1", title: "Seguro do carro", due: d(6), every_months: 12 },
    { id: "d2", title: "IUC", due: d(24), every_months: 12 },
    { id: "d3", title: "Vacina da Mafalda", due: d(80), every_months: 0 },
  ];
}

export async function deadlineAdd(title: string, due: string, every: number): Promise<Deadline | null> {
  const clean = title.trim().slice(0, 120);
  if (!clean || !/^\d{4}-\d{2}-\d{2}$/.test(due)) return null;
  if (isDemo || !sb) return { id: `d${Date.now()}`, title: clean, due, every_months: every };
  const { data, error } = await sb.from("deadlines").insert({ title: clean, due, every_months: every }).select("id,title,due,every_months").single();
  return error ? null : (data as Deadline);
}

/** Feito: se repete, passa para a próxima data; se não, sai da lista. */
export async function deadlineDone(d: Deadline, next: string | null): Promise<boolean> {
  if (isDemo || !sb) return true;
  const q = next ? sb.from("deadlines").update({ due: next }).eq("id", d.id) : sb.from("deadlines").delete().eq("id", d.id);
  const { error } = await q;
  return !error;
}

export async function deadlineDelete(id: string): Promise<boolean> {
  if (isDemo || !sb) return true;
  const { error } = await sb.from("deadlines").delete().eq("id", id);
  return !error;
}

export async function mealSet(day: string, text: string): Promise<boolean> {
  if (isDemo || !sb) return true;
  const clean = text.trim().slice(0, 120);
  const { error } = clean
    ? await sb.from("meals").upsert({ day, text: clean, updated_at: new Date().toISOString() }, { onConflict: "user_id,day" })
    : await sb.from("meals").delete().eq("day", day);
  return !error;
}
