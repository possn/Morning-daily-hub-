// Interpreta uma frase ditada ("amanhã ligar ao seguro", "comprar leite, pão e ovos").
// Sem IA: regras simples em português. Cópia idêntica em supabase/functions/nova-tarefa/voz.ts.

export type Spoken =
  | { kind: "task"; title: string; due?: string; priority: "alta" | "media" }
  | { kind: "shop"; items: string[] };

const WEEK = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

// \b do JavaScript só conhece ASCII ("amanhã", "cartão" falhavam): limites de palavra com letras acentuadas.
const W = (src: string) => new RegExp(`(?<![\\p{L}\\d])(?:${src})(?![\\p{L}\\d])`, "iu");

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function tidy(s: string): string {
  const t = s
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, "")
    .replace(/^(de|a|que|para|e)\s+/i, "")
    .replace(/\s+(de|a|para|e|no|na)$/i, "")
    .trim();
  return t ? t[0].toUpperCase() + t.slice(1) : "";
}

const SHOP = /^\s*(?:(?:p[oô]r|p[oõ]e|adiciona(?:r)?|acrescenta(?:r)?)\s+(?:n?a\s+)?lista(?:\s+de\s+compras)?|lista\s+de\s+compras|compras|comprar|compra)\s*[:,-]?\s*/i;
const LEAD = /^\s*(?:(?:nova|criar|cria|adiciona(?:r)?)\s+(?:uma\s+)?tarefa|tarefa|lembra-?me(?:\s+de)?|lembrar(?:-me)?(?:\s+de)?|n[aã]o\s+esquecer(?:\s+de)?|tenho\s+de|tenho\s+que)\s*[:,-]?\s*/i;

/** `today` em yyyy-mm-dd (hora de Lisboa). */
export function parseSpoken(input: string, today: string): Spoken | null {
  let text = input.replace(/\s+/g, " ").trim();
  if (!text) return null;

  if (SHOP.test(text)) {
    const rest = text.replace(SHOP, "");
    const items = rest
      .split(/\s*(?:,|;|\s+e\s+|\s+mais\s+)\s*/i)
      .map((x) => tidy(x.replace(/^(?:um|uma|uns|umas|o|a|os|as)\s+/i, "")))
      .filter(Boolean)
      .map((x) => x.slice(0, 120));
    if (items.length) return { kind: "shop", items };
  }

  text = text.replace(LEAD, "");
  let priority: "alta" | "media" = "media";
  text = text.replace(W(String.raw`[,\s]*(?:[eé]\s+)?(?:urgente|important[ií]ssimo|importante|prioridade\s+alta)`), () => {
    priority = "alta";
    return " ";
  });

  let due: string | undefined;
  const dow = new Date(`${today}T12:00:00Z`).getUTCDay();
  const rules: [RegExp, (m: RegExpMatchArray) => string | undefined][] = [
    [W(String.raw`(?:para\s+|at[eé]\s+)?depois\s+de\s+amanh[aã]`), () => addDays(today, 2)],
    [W(String.raw`(?:para\s+|at[eé]\s+)?amanh[aã]`), () => addDays(today, 1)],
    [W(String.raw`(?:para\s+|at[eé]\s+)?hoje`), () => today],
    [W(String.raw`(?:para\s+|at[eé]\s+)?(?:a\s+)?pr[oó]xima\s+semana`), () => addDays(today, ((8 - dow) % 7) || 7)],
    [
      W(String.raw`(?:para\s+|at[eé]\s+)?(?:n[oa]\s+|est[ae]\s+|pr[oó]xim[oa]\s+)?(segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo)(?:-feira|\s+feira)?`),
      (m) => {
        const target = WEEK.findIndex((w) => fold(w) === fold(m[1]));
        const n = (target - dow + 7) % 7 || 7;
        return addDays(today, n);
      },
    ],
    [
      W(String.raw`(?:para\s+|at[eé]\s+)?(?:o\s+)?dia\s+(\d{1,2})(?:\s+de\s+(\p{L}+))?`),
      (m) => {
        const day = Number(m[1]);
        if (day < 1 || day > 31) return undefined;
        const [y, mo] = today.split("-").map(Number);
        let month = m[2] ? MONTHS.findIndex((x) => fold(x) === fold(m[2])) + 1 : mo;
        if (month === 0) month = mo;
        let year = y;
        const iso = (yy: number, mm: number) => `${yy}-${String(mm).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        if (iso(year, month) < today) {
          if (m[2]) year += 1;
          else if (++month > 12) (month = 1), (year += 1);
        }
        return iso(year, month);
      },
    ],
  ];
  for (const [re, fn] of rules) {
    const m = text.match(re);
    if (!m) continue;
    const d = fn(m);
    if (!d) continue;
    due = d;
    text = text.replace(re, " ");
    break;
  }

  const title = tidy(text).slice(0, 300);
  if (!title) return null;
  return { kind: "task", title, due, priority };
}
