// Dias em que o Pedro e a Michele estão os dois de banco ao mesmo tempo (cópia igual em job/src e web/src).
// Horas em texto local "YYYY-MM-DDTHH:mm" para comparar sem fusos.
export type BancoLite = { date: string; who: "P" | "M"; kind: "dia" | "noite" | "24h" };
export type FamEvent = { title: string; start: string; end: string };
export type Conflict = { date: string; start: string; end: string; p: BancoLite["kind"]; m: BancoLite["kind"]; events: string[] };

function next(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Período do banco: dia 08–20, noite 20–08, 24 h 08–08. */
export function span(b: BancoLite): [string, string] {
  if (b.kind === "dia") return [`${b.date}T08:00`, `${b.date}T20:00`];
  if (b.kind === "noite") return [`${b.date}T20:00`, `${next(b.date)}T08:00`];
  return [`${b.date}T08:00`, `${next(b.date)}T08:00`];
}

const OWN = /michele|\bbanco\b/i;

export function findConflicts(bancos: BancoLite[], family: FamEvent[], from: string, to: string): Conflict[] {
  const out: Conflict[] = [];
  for (const p of bancos.filter((b) => b.who === "P")) {
    for (const m of bancos.filter((b) => b.who === "M")) {
      const [ps, pe] = span(p);
      const [ms, me] = span(m);
      const start = ps > ms ? ps : ms;
      const end = pe < me ? pe : me;
      if (start >= end) continue;
      const date = start.slice(0, 10);
      if (date < from || date > to || out.some((c) => c.date === date)) continue;
      const events = family
        .filter((e) => !OWN.test(e.title) && e.start < end && e.end > start)
        .map((e) => `${e.title.trim()} ${e.start.slice(11, 16)}`)
        .slice(0, 3);
      out.push({ date, start, end, p: p.kind, m: m.kind, events });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
