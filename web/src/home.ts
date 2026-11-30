// Prazos da casa e jantares da semana (tipos e regras simples, sem rede).
export type Deadline = { id: string; title: string; due: string; every_months: number };
export type Meal = { day: string; text: string };

export const REPEAT: { months: number; label: string }[] = [
  { months: 0, label: "Uma vez" },
  { months: 1, label: "Mensal" },
  { months: 6, label: "Semestral" },
  { months: 12, label: "Anual" },
  { months: 24, label: "A cada 2 anos" },
];

/** Próxima data de um prazo que se repete (mantém o dia do mês quando existe). */
export function nextDue(due: string, months: number): string {
  const [y, m, d] = due.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, last));
  return t.toISOString().slice(0, 10);
}

export function daysUntil(due: string, today: string): number {
  return Math.round((Date.parse(`${due}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 864e5);
}

/** Ícone pelo nome (só para ajudar a ler a lista). */
export function deadlineIcon(title: string): string {
  if (/seguro/i.test(title)) return "🛡️";
  if (/iuc|inspe[cç]|revis[aã]o|pneu|carro|selo/i.test(title)) return "🚗";
  if (/irs|finan[cç]as|imposto|imi/i.test(title)) return "🧾";
  if (/vacina|consulta|dentista|pediatra|m[eé]dic|an[aá]lises/i.test(title)) return "🩺";
  if (/cart[aã]o de cidad|passaporte|carta de condu|documento/i.test(title)) return "🪪";
  if (/escola|matr[ií]cula|propina/i.test(title)) return "🎒";
  if (/renda|condom[ií]nio|luz|[aá]gua|g[aá]s|internet|fatura/i.test(title)) return "🏠";
  return "📌";
}
