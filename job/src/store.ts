import { createClient } from "@supabase/supabase-js";
import { config } from "./config.js";
import type { Brief, CalEvent, Reading, TaskItem, Weather } from "./types.js";
import { addDays, localDate } from "./time.js";
import { DUTY, PERSONAL, SPOUSE } from "./weekly.js";

export async function saveBrief(brief: Brief): Promise<void> {
  const { url, serviceKey, ownerUserId } = config.supabase;
  const missing = [!url && "SUPABASE_URL", !serviceKey && "SUPABASE_SERVICE_ROLE_KEY", !ownerUserId && "OWNER_USER_ID"].filter(Boolean);
  if (!url || !serviceKey || !ownerUserId) throw new Error(`Supabase não configurado: falta ${missing.join(", ")}`);
  const sb = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { error } = await sb
    .from("briefs")
    .upsert({ user_id: ownerUserId, brief_date: brief.date, payload: brief }, { onConflict: "user_id,brief_date" });
  if (error) throw new Error(`Supabase: ${error.code ?? "erro"}`);
}

/**
 * Eventos dos calendários pessoais do iPhone (Família, feriados, corridas) e bancos, de hoje a amanhã,
 * para a IA e o cabeçalho saberem que há banco. Os do calendário do hospital não vão para a IA.
 */
export async function fetchDeviceEvents(today: string): Promise<CalEvent[]> {
  const { url, serviceKey, ownerUserId } = config.supabase;
  if (!url || !serviceKey || !ownerUserId) return [];
  const sb = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data, error } = await sb
    .from("outlook_events")
    .select("uid,title,start_at,end_at,all_day,calendar")
    .eq("user_id", ownerUserId)
    .gte("end_at", new Date(Date.parse(`${today}T00:00:00Z`) - 864e5).toISOString())
    .lt("start_at", new Date(Date.parse(`${addDays(today, 2)}T00:00:00Z`) + 864e5).toISOString())
    .order("start_at")
    .limit(200);
  if (error) throw new Error(`Supabase: ${error.code ?? "erro"}`);
  return (data ?? []).flatMap((r) => {
    const title = String(r.title);
    const duty = DUTY.test(title);
    if (!duty && !SPOUSE.test(title) && !PERSONAL.test(String(r.calendar ?? ""))) return [];
    // Dia inteiro: datas locais com fim exclusivo, como no Google (o Atalho manda UTC e fim às 23:59:59).
    const span = r.all_day
      ? {
          start: `${localDate(new Date(r.start_at))}T00:00:00`,
          end: `${addDays(localDate(new Date(Math.max(Date.parse(r.end_at) - 1, Date.parse(r.start_at)))), 1)}T00:00:00`,
        }
      : { start: r.start_at as string, end: r.end_at as string };
    return [{ id: `o:${r.uid}`, source: duty ? ("escala" as const) : ("google" as const), title, ...span, allDay: !!r.all_day, calendar: r.calendar ?? undefined }];
  });
}

/** Tarefas por fazer guardadas na própria app (tabela tasks). */
export async function fetchAppTasks(): Promise<TaskItem[]> {
  const { url, serviceKey, ownerUserId } = config.supabase;
  if (!url || !serviceKey || !ownerUserId) return [];
  const sb = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data, error } = await sb
    .from("tasks")
    .select("id,title,due,priority")
    .eq("user_id", ownerUserId)
    .is("done_at", null)
    .order("due", { ascending: true, nullsFirst: false })
    .limit(100);
  if (error) throw new Error(`Supabase: ${error.code ?? "erro"}`);
  return (data ?? []).map((r) => ({
    id: `a:${r.id}`,
    source: "app" as const,
    title: r.title as string,
    due: (r.due as string | null) ?? undefined,
    priority: r.priority as TaskItem["priority"],
  }));
}

/**
 * Leituras acumuladas na tabela «readings»: uma vez por dia procura artigos novos no PubMed
 * (até 3, nunca os já mostrados) e junta-os aos que estão por ler. Saem da lista quando o Pedro
 * os marca como lidos na app (seen_at).
 */
export async function accumulateReadings(
  today: string,
  fetcher: (exclude: Set<string>, max: number) => Promise<Reading[]>,
  force = false,
): Promise<{ items: Reading[]; fresh: number }> {
  const { url, serviceKey, ownerUserId } = config.supabase;
  if (!url || !serviceKey || !ownerUserId) return { items: await fetcher(new Set(), 5), fresh: 0 };
  const sb = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: checked } = await sb.from("app_config").select("value").eq("key", "readings_checked").maybeSingle();
  let fresh = 0;
  if (force || checked?.value !== today) {
    const { data: known, error } = await sb.from("readings").select("pmid").eq("user_id", ownerUserId).limit(5000);
    if (error) throw new Error(`Supabase: ${error.code ?? "erro"}`);
    const items = await fetcher(new Set((known ?? []).map((r) => r.pmid as string)), 3);
    if (items.length) {
      const { error: insErr } = await sb
        .from("readings")
        .upsert(items.map((item) => ({ user_id: ownerUserId, pmid: item.pmid, item })), { onConflict: "user_id,pmid", ignoreDuplicates: true });
      if (insErr) throw new Error(`Supabase: ${insErr.code ?? "erro"}`);
    }
    fresh = items.length;
    await sb.from("app_config").upsert({ key: "readings_checked", value: today, updated_at: new Date().toISOString() });
  }
  const { data } = await sb
    .from("readings")
    .select("item")
    .eq("user_id", ownerUserId)
    .is("seen_at", null)
    .order("added_at", { ascending: false })
    .limit(20);
  return { items: (data ?? []).map((r) => r.item as Reading), fresh };
}

/** Se a previsão falhar, usa a do último brief (só os dias de hoje em diante). */
export async function lastWeather(today: string): Promise<Weather | undefined> {
  const { url, serviceKey, ownerUserId } = config.supabase;
  if (!url || !serviceKey || !ownerUserId) return undefined;
  const sb = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data } = await sb
    .from("briefs")
    .select("payload")
    .eq("user_id", ownerUserId)
    .not("payload->weather", "is", null)
    .order("brief_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  const w = (data?.payload as Brief | undefined)?.weather;
  const days = (w?.days ?? []).filter((d) => d.date >= today);
  return w && days.length ? { ...w, days } : undefined;
}
