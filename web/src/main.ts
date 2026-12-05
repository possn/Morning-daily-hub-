import "./styles.css";
import type { Brief, CalEvent, EmailItem, NewsItem, Reading, ReplyItem, TaskItem, Weather } from "./types";
import { parseSpoken } from "./voz";
import { readingSeen, addTask, callFn, clearCache, updateTask, enablePush, shortcutUrl, fetchSnapshot, isDemo, pushState, readCache, sb, syncPush, whoami, shopAdd, shopClear, shopList, shopToggle, shoppingUrl, deadlineAdd, deadlineDone, deadlineDelete, mealSet, type Snapshot } from "./data";
import { quoteOfDay } from "./stoic";
import { REPEAT, daysUntil, deadlineIcon, nextDue, type Deadline } from "./home";
import { shopCard, type ShopItem } from "./shopping";
import { findConflicts, type Conflict } from "./conflicts";
import { sunPhase, sunTimes } from "./sun";
import { ICON, pickHighlights, type Highlight } from "./highlights";

const app = document.getElementById("app")!;
const LOCALE = "pt-PT";

type View = "hoje" | "compras" | "calendario";
const state: {
  view: View;
  selected: string; // YYYY-MM-DD
  month: string; // YYYY-MM
  snap: Snapshot | null;
  loading: boolean;
  error: string | null;
  menu: boolean; // menu lateral aberto (no telemóvel)
  shop: ShopItem[] | null; // lista de compras (null = ainda não carregada)
  role: "owner" | "family"; // a Michele vê só a parte da família
  weather?: Weather; // tempo para a versão família (não lê o brief)
} = {
  view: (localStorageGet("dh:view") as View) || "hoje",
  selected: ymd(new Date()),
  month: ymd(new Date()).slice(0, 7),
  menu: false,
  shop: null,
  role: (localStorageGet("dh:role") as "owner" | "family") || "owner",
  snap: readCache(),
  loading: false,
  error: null,
};

// ---------- util ----------

function localStorageGet(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function localStorageSet(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
}
function ymd(d: Date): string {
  return d.toLocaleDateString("en-CA");
}
function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + n);
  return ymd(d);
}
const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const safeHref = (u?: string) => (u && /^(https?:|obsidian:|#)/.test(u) ? u : "#");
const time = (iso: string) => new Date(iso).toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit" });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
// Perspetiva: na versão família quem vê é a Michele («Tu» = Banco M).
const fam = () => state.role === "family";
const ME = (): "P" | "M" => (fam() ? "M" : "P");
const nameOf = (who: "P" | "M") => (who === ME() ? "Tu" : who === "P" ? "Pedro" : "Michele");

function allEvents(): CalEvent[] {
  const s = state.snap;
  if (!s) return [];
  return [...(s.brief?.events ?? []), ...s.outlook].sort((a, b) => a.start.localeCompare(b.start));
}

/** Eventos que tocam num dia local (inclui os que atravessam a meia-noite, como urgências). */
function eventsOn(date: string): CalEvent[] {
  const dayStart = new Date(`${date}T00:00:00`).getTime();
  const dayEnd = dayStart + 864e5;
  return allEvents().filter((e) => {
    if (e.allDay) return e.start.slice(0, 10) <= date && date < (e.end.slice(0, 10) || addDays(date, 1));
    const s = new Date(e.start).getTime();
    const en = new Date(e.end).getTime();
    return s < dayEnd && en > dayStart;
  });
}

const SOURCE_LABEL: Record<CalEvent["source"], string> = { google: "Pessoal", escala: "Escala", outlook: "Hospital" };

// ---------- componentes ----------

function header(brief: Brief | null, named = true): string {
  const now = new Date();
  const { rise, set } = sunTimes(now);
  const phase = sunPhase(now, rise, set);
  const h = now.getHours();
  const greet = h < 6 ? "Boa noite" : h < 13 ? "Bom dia" : h < 20 ? "Boa tarde" : "Boa noite";

  // Dia: o sol percorre o arco do nascer (esquerda) ao pôr (direita).
  // Noite: a lua faz o mesmo caminho, do pôr do sol até ao nascer seguinte.
  const R = 132, CX = 160, CY = 150;
  const night = phase === "noite";
  const DAY = 864e5;
  let from = rise, to = set;
  if (night) {
    if (now < rise) {
      from = sunTimes(new Date(now.getTime() - DAY)).set; // pôr do sol de ontem
      to = rise;
    } else {
      from = set;
      to = sunTimes(new Date(now.getTime() + DAY)).rise; // nascer de amanhã
    }
  }
  const t = Math.min(1, Math.max(0, (now.getTime() - from.getTime()) / (to.getTime() - from.getTime())));
  const ang = Math.PI * (1 - t);
  const sx = CX + R * Math.cos(ang);
  const sy = CY - R * Math.sin(ang);
  const dash = Math.PI * R; // comprimento do arco
  const hhmm = (d: Date) => d.toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit" });

  return `
    <header class="hero ${phase}">
      <svg class="sky" viewBox="0 0 320 172" aria-hidden="true">
        <defs>
          <radialGradient id="glow"><stop offset="0" stop-color="var(--sun)" stop-opacity=".55"/><stop offset="1" stop-color="var(--sun)" stop-opacity="0"/></radialGradient>
          <radialGradient id="luar"><stop offset="0" stop-color="#f4efe6" stop-opacity=".22"/><stop offset="1" stop-color="#f4efe6" stop-opacity="0"/></radialGradient>
        </defs>
        <path class="track" d="M${CX - R} ${CY} A${R} ${R} 0 0 1 ${CX + R} ${CY}" />
        <path class="trail" d="M${CX - R} ${CY} A${R} ${R} 0 0 1 ${CX + R} ${CY}"
          stroke-dasharray="${dash}" stroke-dashoffset="${dash * (1 - t)}" />
        <line class="horizon" x1="8" y1="${CY}" x2="312" y2="${CY}" />
        ${
          night
            ? `<mask id="crescente"><rect x="0" y="0" width="320" height="172" fill="#fff"/><circle cx="${sx + 6}" cy="${sy - 4}" r="10" fill="#000"/></mask>
               <circle cx="${sx}" cy="${sy}" r="30" fill="url(#luar)" /><circle class="moon" cx="${sx}" cy="${sy}" r="11" mask="url(#crescente)" />`
            : `<circle cx="${sx}" cy="${sy}" r="34" fill="url(#glow)" /><circle class="sun" cx="${sx}" cy="${sy}" r="13" />`
        }
        <text class="edge" x="${CX - R}" y="${CY + 18}" text-anchor="middle">${hhmm(from)}</text>
        <text class="edge" x="${CX + R}" y="${CY + 18}" text-anchor="middle">${hhmm(to)}</text>
        <text class="clock" x="${CX}" y="${CY - 22}" text-anchor="middle" aria-label="Hora atual">${hhmm(now)}</text>
      </svg>
      <p class="eyebrow">${esc(cap(now.toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long" })))}</p>
      <h1>${greet}${named ? `, ${fam() ? "Michele" : "Pedro"}` : ""}</h1>
      ${weatherLine(brief?.weather ?? state.weather)}
      ${brief?.headline ? `<p class="headline">${esc(brief.headline)}</p>` : ""}
    </header>`;
}

// Tempo de hoje (ou de amanhã, ao fim do dia).
function weatherLine(w?: Weather): string {
  if (!w?.days?.length) return "";
  const today = ymd(new Date());
  const late = new Date().getHours() >= 19;
  const d = w.days.find((x) => x.date === (late ? addDays(today, 1) : today));
  if (!d) return "";
  return `<p class="weather">${late ? "Amanhã · " : ""}${d.emoji} ${d.tmax}° / ${d.tmin}°${d.rain >= 30 ? ` · chuva ${d.rain}%` : ""} · ${esc(w.place)}</p>`;
}

// Abre o Google Maps com o trajeto para o hospital (trânsito em tempo real, sem chaves nem morada guardada).
const HOSPITAL_ROUTE =
  "https://www.google.com/maps/dir/?api=1&destination=Hospital+Prof.+Doutor+Fernando+Fonseca,+Amadora&travelmode=driving";

function segmented(): string {
  return `
    <div class="segmented" role="tablist">
      <button role="tab" data-view="hoje" aria-selected="${state.view === "hoje"}">Hoje</button>
      <button role="tab" data-view="compras" aria-selected="${state.view === "compras"}">Compras${shopOpen() ? ` <span class="seg-n">${shopOpen()}</span>` : ""}</button>
      <button role="tab" data-view="calendario" aria-selected="${state.view === "calendario"}">Calendário</button>
    </div>`;
}

/** Versão família: o banco da Michele em destaque e o do Pedro numa linha. */
function familyDuty(): string {
  const today = ymd(new Date());
  const tomorrow = addDays(today, 1);
  const soon = bancos().filter((b) => b.date === today || b.date === tomorrow);
  const mine = soon.find((b) => b.who === "M" && b.date === today) ?? soon.find((b) => b.who === "M");
  const his = soon.filter((b) => b.who === "P");
  const hisLine = his.length
    ? `<p class="duty-mi"><i class="dot escala"></i>Pedro: ${his.map((b) => `${b.date === today ? "hoje" : "amanhã"} ${KIND[b.kind]}`).join(", ")}</p>`
    : "";
  if (!mine) return hisLine ? `<section class="card duty-mi-only">${hisLine}</section>` : "";
  const now = mine.date === today;
  return `
    <section class="card duty ${now ? "is-now" : ""}">
      <div class="duty-icon" aria-hidden="true">✚</div>
      <div>
        <p class="duty-when">${now ? "Hoje" : "Amanhã"} · Banco</p>
        <p class="duty-title">${esc(mine.place || "Banco")}</p>
        <p class="muted">${mine.kind === "24h" ? "24 horas" : `${cap(mine.kind)} · 12 horas`}</p>
        ${hisLine}
      </div>
    </section>`;
}

function dutyBanner(): string {
  if (fam()) return familyDuty();
  const today = ymd(new Date());
  const tomorrow = addDays(today, 1);
  const duty = allEvents().filter((e) => e.source === "escala");
  const now = duty.find((e) => eventsOn(today).includes(e));
  const next = !now && duty.find((e) => e.start.slice(0, 10) === tomorrow);
  const e = now || next;
  // Bancos da Michele hoje/amanhã.
  const mi = bancos().filter((b) => b.who === "M" && (b.date === today || b.date === tomorrow));
  const miLine = mi.length
    ? `<p class="duty-mi"><i class="dot mi"></i>Michele: ${mi.map((b) => `${b.date === today ? "hoje" : "amanhã"} ${KIND[b.kind]}${b.place ? ` (${esc(b.place)})` : ""}`).join(", ")}</p>`
    : "";
  if (!e) return miLine ? `<section class="card duty-mi-only">${miLine}</section>` : "";
  const when = now ? "Hoje" : "Amanhã";
  const b = parseBanco(e);
  return `
    <section class="card duty ${now ? "is-now" : ""}">
      <div class="duty-icon" aria-hidden="true">✚</div>
      <div>
        <p class="duty-when">${when} · Escala</p>
        <p class="duty-title">${esc(e.title)}</p>
        <p class="muted">${b ? `${b.kind === "24h" ? "24 horas" : `${cap(b.kind)} · 12 horas`}` : e.allDay ? "Dia inteiro" : `${time(e.start)} – ${time(e.end)}`}</p>
        ${miLine}
      </div>
    </section>`;
}

function weekStrip(): string {
  const today = ymd(new Date());
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  return `
    <div class="week" role="list">
      ${days
        .map((d) => {
          const ev = eventsOn(d);
          const dt = new Date(`${d}T12:00:00`);
          const dots = [...new Set(ev.map((e) => e.source))].map((s) => `<i class="dot ${s}"></i>`).join("") + (ev.some((e) => /^\s*banco\s+M\b/i.test(e.title)) ? `<i class="dot mi"></i>` : "");
          return `
          <button role="listitem" class="day ${d === state.selected ? "sel" : ""} ${d === today ? "today" : ""}" data-day="${d}">
            <span class="dow">${esc(dt.toLocaleDateString(LOCALE, { weekday: "narrow" }))}</span>
            <span class="num">${dt.getDate()}</span>
            <span class="dots">${dots}</span>
          </button>`;
        })
        .join("")}
    </div>`;
}

function agenda(date: string, title?: string): string {
  const ev = eventsOn(date);
  const dt = new Date(`${date}T12:00:00`);
  const label = title ?? cap(dt.toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long" }));
  const nowMs = Date.now();
  const maps = !fam() && date === ymd(new Date()) && showTraffic() ? `<a class="chip" href="${HOSPITAL_ROUTE}" target="_blank" rel="noopener">🚗 Trânsito</a>` : "";
  return `
    <section class="card">
      <div class="card-head"><h2>${esc(label)}</h2>${maps}</div>
      ${
        ev.length === 0
          ? `<p class="empty">Nada marcado. Dia livre.</p>`
          : `<ul class="timeline">${ev
              .map((e) => {
                const past = !e.allDay && new Date(e.end).getTime() < nowMs;
                const spans = !e.allDay && e.start.slice(0, 10) !== e.end.slice(0, 10);
                const t = e.allDay ? "Todo o dia" : spans && e.start.slice(0, 10) !== date ? `até ${time(e.end)}` : time(e.start);
                return `
                <li class="ev ${e.source} ${past ? "past" : ""}">
                  <span class="ev-time">${esc(t)}</span>
                  <span class="ev-bar"></span>
                  <span class="ev-body">
                    <span class="ev-title">${esc(e.title)}</span>
                    <span class="ev-meta">${esc(SOURCE_LABEL[e.source])}${e.location ? ` · ${esc(e.location)}` : ""}${
                      !e.allDay && !(spans && e.start.slice(0, 10) !== date) ? ` · até ${time(e.end)}` : ""
                    }</span>
                  </span>
                </li>`;
              })
              .join("")}</ul>`
      }
      ${dinnerLine(date)}
    </section>`;
}

function dinnerLine(date: string): string {
  const m = (state.snap?.meals ?? []).find((x) => x.day === date);
  return m ? `<p class="dinner">🍽️ Jantar: ${esc(m.text)}</p>` : "";
}

function summaryCard(b: Brief): string {
  if (!b.summary && b.focus.length === 0) return "";
  return `
    <section class="card">
      <h2>Resumo</h2>
      ${b.summary ? `<p class="summary">${esc(b.summary)}</p>` : ""}
      ${
        b.focus.length
          ? `<ol class="focus">${b.focus.map((f) => `<li>${esc(f)}</li>`).join("")}</ol>`
          : ""
      }
    </section>`;
}

const PRI: Record<EmailItem["priority"], string> = { alta: "Alta", media: "Média", baixa: "Baixa" };

const threadOf = (link: string) => link.match(/#[a-z]+\/([\w-]+)/i)?.[1] ?? "";
const dias = (n: number) => (n === 0 ? "hoje" : n === 1 ? "há 1 dia" : `há ${n} dias`);

// Um só cartão: os emails que pedem ação e, a seguir, os que esperam resposta (sem repetir conversas).
function emailsCard(emails: EmailItem[], toReply: ReplyItem[] = []): string {
  const replyById = new Map(toReply.map((r) => [r.id, r]));
  const shown = new Set<string>();
  const order = { alta: 0, media: 1, baixa: 2 } as const;
  const top = [...emails].sort((a, b) => order[a.priority] - order[b.priority]).map((m) => {
    const id = threadOf(m.link);
    const r = id ? replyById.get(id) : undefined;
    if (id) shown.add(id);
    return `
              <li>
                <a class="row" href="${esc(safeHref(m.link))}" target="_blank" rel="noopener">
                  <span class="pill ${m.priority}">${PRI[m.priority]}</span>
                  <span class="row-body">
                    <span class="row-title">${r?.starred ? "★ " : ""}${esc(m.subject)}</span>
                    <span class="row-sub">${esc(m.from)}</span>
                    <span class="row-note">${esc(m.action)}${m.why ? ` · ${esc(m.why)}` : ""}</span>
                  </span>
                  <span class="chev" aria-hidden="true">›</span>
                </a>
                ${m.task ? quickTask(`e:${m.id}`, m.task, m.due) : ""}
                ${r ? draftRow(r.id) : ""}
              </li>`;
  });
  const rest = toReply.filter((r) => !shown.has(r.id));
  const restHtml = rest.map(
    (m) => `
        <li>
          <a class="row" href="${esc(safeHref(m.link))}" target="_blank" rel="noopener">
            <span class="pill ${m.starred ? "alta" : "baixa"}">${m.starred ? "★" : dias(m.days).replace("há ", "")}</span>
            <span class="row-body">
              <span class="row-title">${esc(m.subject)}</span>
              <span class="row-sub">${esc(m.from)} · ${m.starred ? "com estrela" : `sem resposta ${dias(m.days)}`}</span>
            </span>
            <span class="chev" aria-hidden="true">›</span>
          </a>
          ${draftRow(m.id)}
        </li>`,
  );
  const total = emails.length + rest.length;
  // Só os 3 primeiros à vista (primeiro os que pedem ação, depois os que esperam resposta).
  const all = [...top, ...restHtml.map((h, i) => (i === 0 ? `<li class="subhead-li"><p class="subhead">À espera de resposta</p></li>${h}` : h))];
  const MAX = 3;
  const visible = emailsOpen ? all : all.slice(0, MAX);
  const hidden = all.length - MAX;
  return `
    <section class="card">
      <div class="card-head">
        <h2>Emails <span class="count">${total}</span></h2>
        <span class="mail-apps">
          <a class="link" href="https://mail.google.com/mail/u/0/" target="_blank" rel="noopener">Gmail</a>
          <a class="link" href="ms-outlook://">Outlook</a>
        </span>
      </div>
      ${total === 0 ? `<p class="empty">Caixa tranquila, nada precisa de ti.</p>` : `<ul class="list">${visible.join("")}</ul>`}
      ${hidden > 0 ? `<p class="act"><button class="link" data-action="mais-emails">${emailsOpen ? "Ver menos" : `Ver mais ${hidden}`}</button></p>` : ""}
    </section>`;
}
let emailsOpen = false;

// Estado dos rascunhos e ações nas tarefas (por id), só nesta sessão.
const draftState: Record<string, { busy?: boolean; msg?: string; link?: string; err?: boolean }> = {};
const taskBusy = new Set<string>();
let taskMsg = "";
let listening = false;

function draftRow(threadId: string): string {
  const st = draftState[threadId];
  if (st?.link) return `<p class="act ok">✓ Rascunho guardado. <a class="link" href="${esc(st.link)}" target="_blank" rel="noopener">Abrir no Gmail</a></p>`;
  if (st?.busy) return `<p class="act muted">A escrever o rascunho…</p>`;
  return `<p class="act"><button class="link" data-draft="${esc(threadId)}">✍️ Preparar rascunho de resposta</button>${
    st?.msg ? ` <span class="${st.err ? "err" : "muted"}">${esc(st.msg)}</span>` : ""
  }</p>`;
}

// ---------- tarefas criadas a partir de emails e leituras ----------
const quickDone = new Set<string>();
const shortDate = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString(LOCALE, { weekday: "short", day: "numeric", month: "short" }).replace(".", "");

function quickTask(key: string, title: string, due?: string, label = "Criar tarefa", showTitle = true): string {
  const exists = allTasks().some((t) => t.title.trim().toLowerCase() === title.trim().toLowerCase());
  if (quickDone.has(key) || exists) return `<p class="act ok">✓ Nas tarefas</p>`;
  return `<p class="act"><button class="link" data-qtask="${esc(key)}" data-title="${esc(title)}" data-due="${esc(due ?? "")}">＋ ${esc(label)}${showTitle ? `: ${esc(title)}` : ""}${
    due ? ` <span class="muted">· até ${esc(shortDate(due))}</span>` : ""
  }</button></p>`;
}

// Resumo estruturado de cada artigo, aberto/fechado por toque.
const readingOpen = new Set<string>();
function readingDetails(r: Reading): string {
  const d = r.details!;
  if (!readingOpen.has(r.pmid)) return `<p class="act"><button class="link" data-reading="${esc(r.pmid)}">📄 Ler resumo</button></p>`;
  const row = (k: string, v: string) => `<dt>${k}</dt><dd>${esc(v)}</dd>`;
  return `
    <dl class="rd">
      ${row("Pergunta", d.pergunta)}
      ${row("Desenho", d.desenho)}
      ${row("População", d.populacao)}
      ${row("Resultados", d.resultados)}
      ${row("Limitações", d.limitacoes)}
      ${row("Na prática", d.pratica)}
    </dl>
    <p class="act"><button class="link" data-reading="${esc(r.pmid)}">Fechar resumo</button> · <a class="link" href="${esc(safeHref(r.link))}" target="_blank" rel="noopener">Abrir no PubMed</a></p>`;
}

/** Leituras por ler: as da tabela (acumulam até serem marcadas) ou, sem ela, as do brief. */
const toRead = (): Reading[] => state.snap?.readings ?? state.snap?.brief?.readings ?? [];

function readingsCard(items: Reading[] | undefined): string {
  if (!items?.length) return "";
  return `
    <section class="card">
      <h2>Leituras por ler <span class="count">${items.length}</span></h2>
      <ul class="list">${items
        .map(
          (r) => `
        <li>
          <a class="row" href="${esc(safeHref(r.link))}" target="_blank" rel="noopener">
            <span class="row-body">
              <span class="row-title">${esc(r.title)}</span>
              <span class="row-sub">${esc(r.journal)} · ${esc(r.design)}</span>
              <span class="row-note">${esc(r.summary)}</span>
            </span>
            <span class="chev" aria-hidden="true">›</span>
          </a>
          ${r.details ? readingDetails(r) : ""}
          ${quickTask(`r:${r.pmid}`, `Ler: ${r.title.length > 110 ? `${r.title.slice(0, 107)}…` : r.title}`, undefined, "Guardar para ler", false)}
          <p class="act"><button class="link" data-action="lido" data-pmid="${esc(r.pmid)}">✓ Já li, tirar da lista</button></p>
        </li>`,
        )
        .join("")}</ul>
      <p class="muted small">Até 3 artigos novos por dia do PubMed, escolhidos e resumidos pela IA a partir do resumo publicado. Ficam aqui até os marcares como lidos. Confirma no artigo antes de mudar a prática.</p>
    </section>`;
}

function newsCard(items: NewsItem[] | undefined, at?: string): string {
  if (!items?.length) return "";
  return `
    <section class="card">
      <h2>📰 Notícias do dia <span class="count">${items.length}</span></h2>
      <ol class="list news">${items
        .map(
          (x) => `
        <li>
          <a class="row" href="${esc(safeHref(x.link))}" target="_blank" rel="noopener">
            <span class="row-body">
              <span class="row-title">${esc(x.title)}</span>
              ${x.summary ? `<span class="row-note">${esc(x.summary)}</span>` : ""}
              <span class="row-sub">${esc(x.source)}</span>
            </span>
            <span class="chev" aria-hidden="true">›</span>
          </a>
        </li>`,
        )
        .join("")}</ol>
      <p class="muted small">Escolhidas pela IA entre os títulos da RTP, Público, Observador, Google Notícias e BBC${at ? `, às ${esc(time(at))}` : ""}.</p>
    </section>`;
}

// ---------- trânsito até ao hospital ----------
// Só a ligação para o Google Maps, que já mostra o tempo com trânsito (sem chaves nem localização na app).

function showTraffic(): boolean {
  const day = new Date().getDay();
  const today = ymd(new Date());
  const hospitalToday = eventsOn(today).some((e) => e.source === "outlook" || e.source === "escala");
  return (day >= 1 && day <= 5 && new Date().getHours() < 20) || hospitalToday;
}

// ---------- destaques dos próximos dias ----------
function highlights(days = 7): Highlight[] {
  const today = ymd(new Date());
  const end14 = addDays(today, 14);
  const evs = allEvents()
    .map((e) => ({ title: e.title, start: e.start, allDay: e.allDay, calendar: e.calendar, date: e.allDay ? e.start.slice(0, 10) : ymd(new Date(e.start)), hospital: e.source === "outlook" }))
    .filter((e) => e.date >= today && e.date < end14 && !(!e.allDay && e.date === today && Date.parse(e.start) < Date.now() - 3600e3));
  const last = addDays(today, days);
  return pickHighlights(evs).filter((h) => h.date <= last);
}

function dayLabel(d: string): string {
  const today = ymd(new Date());
  if (d === today) return "Hoje";
  if (d === addDays(today, 1)) return "Amanhã";
  const dt = new Date(`${d}T12:00:00`);
  return `${cap(dt.toLocaleDateString(LOCALE, { weekday: "short" }).replace(".", "").slice(0, 3))} ${dt.getDate()}`;
}

function highlightsCard(): string {
  const list = highlights().slice(0, 6);
  if (!list.length) return "";
  const today = ymd(new Date());
  return `
    <section class="card highlights">
      <h2>Próximos dias</h2>
      <ul class="hl-list">${list
        .map(
          (h) => `
        <li class="hl ${h.kind}${h.date === today ? " is-today" : ""}">
          <span class="hl-ico" aria-hidden="true">${ICON[h.kind]}</span>
          <span class="hl-when">${esc(dayLabel(h.date))}${h.allDay ? "" : ` · ${esc(time(h.start))}`}</span>
          <span class="hl-title">${esc(h.title)}</span>
        </li>`,
        )
        .join("")}</ul>
    </section>`;
}

// ---------- escala do mês (bancos do Pedro e da Michele) ----------
// "Banco P ..." é o Pedro, "Banco M ..." a Michele. Noite e dia contam 12 h; "24h" ou sem indicação contam 24 h.
type Banco = { date: string; who: "P" | "M"; kind: "dia" | "noite" | "24h"; hours: number; place: string; title: string };

function parseBanco(e: CalEvent): Banco | null {
  const m = e.title.match(/^\s*banco\s+([PM])\b\s*(.*)$/i);
  if (!m) return null;
  const rest = m[2];
  const kind = /noite/i.test(rest) ? "noite" : /\bdia\b/i.test(rest) ? "dia" : "24h";
  const place = rest.replace(/\b(noite|dia|24\s*h)\b/gi, "").replace(/^[\s\-–·]+|[\s\-–·]+$/g, "").trim();
  const date = e.allDay ? e.start.slice(0, 10) : ymd(new Date(e.start));
  return { date, who: m[1].toUpperCase() as "P" | "M", kind, hours: kind === "24h" ? 24 : 12, place, title: e.title.trim() };
}

function bancos(): Banco[] {
  const seen = new Set<string>();
  return allEvents()
    .map(parseBanco)
    .filter((b): b is Banco => !!b && !seen.has(`${b.date}|${b.who}|${b.kind}`) && !!seen.add(`${b.date}|${b.who}|${b.kind}`))
    .sort((a, b) => a.date.localeCompare(b.date));
}

const KIND: Record<Banco["kind"], string> = { dia: "dia", noite: "noite", "24h": "24 h" };

function escalaCard(): string {
  const today = ymd(new Date());
  const month = today.slice(0, 7);
  const next = addDays(`${month}-28`, 7).slice(0, 7);
  const all = bancos();
  const block = (mm: string) => {
    const list = all.filter((b) => b.date.startsWith(mm));
    if (!list.length) return "";
    const sum = (who: "P" | "M") => {
      const l = list.filter((b) => b.who === who);
      const h = l.reduce((t, b) => t + b.hours, 0);
      const done = l.filter((b) => b.date < today).length;
      return { n: l.length, h, done };
    };
    const p = sum("P");
    const m = sum("M");
    const both = new Set(list.filter((b) => b.who === "P").map((b) => b.date).filter((d) => list.some((x) => x.who === "M" && x.date === d)));
    const nome = cap(new Date(`${mm}-15T12:00:00`).toLocaleDateString(LOCALE, { month: "long" }));
    const stat = (label: string, cls: string, x: { n: number; h: number; done: number }) =>
      `<div class="esc-stat ${cls}"><span class="esc-who">${label}</span><strong>${x.n}</strong> ${x.n === 1 ? "banco" : "bancos"} · ${x.h} h${
        mm === month && x.done ? `<span class="muted"> · ${x.done} ${x.done === 1 ? "feito" : "feitos"}</span>` : ""
      }</div>`;
    const days = list
      .filter((b) => mm !== month || b.date >= today)
      .map((b) => {
        const dt = new Date(`${b.date}T12:00:00`);
        const wd = dt.toLocaleDateString(LOCALE, { weekday: "short" }).replace(".", "").slice(0, 3);
        return `<li class="esc-day ${b.who === "P" ? "eu" : "mi"}${both.has(b.date) ? " both" : ""}">
          <span class="esc-date">${esc(wd)} ${dt.getDate()}</span>
          <span class="esc-chip">${nameOf(b.who)}</span>
          <span>${KIND[b.kind]}${b.place ? ` · ${esc(b.place)}` : ""}</span>
          ${both.has(b.date) && b.who === "P" ? `<span class="pill alta">ambos</span>` : ""}
        </li>`;
      })
      .join("");
    return `
      <h3 class="esc-month">${esc(nome)}</h3>
      <div class="esc-stats">${fam() ? stat("Tu", "mi", m) + stat("Pedro", "eu", p) : stat("Tu", "eu", p) + stat("Michele", "mi", m)}</div>
      ${days ? `<ul class="esc-days">${days}</ul>` : ""}`;
  };
  const body = block(month) + block(next);
  if (!body) return "";
  return `
    <section class="card">
      <h2>Escala</h2>
      ${body}
      <p class="muted small">Noite e dia contam 12 h; «24h» ou sem indicação, 24 h. Só conta o que o Atalho já enviou.</p>
    </section>`;
}

// ---------- conflitos: os dois de banco ao mesmo tempo ----------
const localHm = (iso: string) => {
  const d = new Date(iso);
  return `${ymd(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

function conflicts(days = 14): Conflict[] {
  const today = ymd(new Date());
  const family = allEvents()
    .filter((e) => !e.allDay && /fam[ií]l/i.test(e.calendar ?? ""))
    .map((e) => ({ title: e.title, start: localHm(e.start), end: localHm(e.end) }));
  return findConflicts(bancos(), family, today, addDays(today, days));
}

function conflictCard(): string {
  const list = conflicts(14);
  if (!list.length) return "";
  return `
    <section class="card alert">
      <p class="alert-title">⚠️ ${list.length === 1 ? "Os dois de banco" : `Os dois de banco em ${list.length} dias`}</p>
      <ul class="alert-list">${list
        .slice(0, 3)
        .map(
          (c) => `<li><b>${esc(dayLabel(c.date))}</b> · ${fam() ? `tu ${KIND[c.m]}, Pedro ${KIND[c.p]}` : `tu ${KIND[c.p]}, Michele ${KIND[c.m]}`} · ${esc(c.start.slice(11))}–${esc(c.end.slice(11))}${
            c.events.length ? `<span class="muted"> · ${esc(c.events.join(", "))}</span>` : ""
          }</li>`,
        )
        .join("")}</ul>
    </section>`;
}

// Secções secundárias recolhidas (abre-se com um toque); lembra-se do que está aberto.
const foldOpen = new Set<string>(JSON.parse(localStorageGet("dh:folds") ?? "[]") as string[]);
function fold(key: string, html: string): string {
  if (!html) return "";
  return html
    .replace(/<section class="card">\s*<h2>([\s\S]*?)<\/h2>/, `<details class="card fold" data-fold="${key}"${foldOpen.has(key) ? " open" : ""}><summary><h2>$1</h2></summary>`)
    .replace(/<\/section>\s*$/, "</details>");
}

// ---------- lista de compras ----------
const shopOpen = () => (state.shop ?? []).filter((i) => !i.done_at).length;
let shopMsg = "";
let shareMsg = "";

async function loadShop() {
  const items = await shopList();
  if (items) state.shop = items;
  else shopMsg = "Não consegui carregar a lista.";
  renderMain();
}

function shopView(): string {
  if (!state.shop) return `<section class="card"><p class="empty">${esc(shopMsg || "A carregar…")}</p></section>`;
  return `
    ${shopCard(state.shop, ME(), shopMsg)}
    ${fam() ? "" : mealsCard()}
    ${
      isDemo || fam()
        ? ""
        : `<section class="card share">
      <p>A Michele pode ver e acrescentar coisas à lista no telemóvel dela, sem conta.</p>
      <p class="act"><button class="primary" data-action="shop-share">Partilhar com a Michele</button></p>
      ${shareMsg ? `<p class="muted small">${esc(shareMsg)}</p>` : ""}
    </section>`
    }`;
}

// ---------- prazos da casa e da família ----------
let dlMsg = "";
const dlBusy = new Set<string>();

function whenLabel(days: number): string {
  if (days < 0) return days === -1 ? "passou ontem" : `passou há ${-days} dias`;
  if (days === 0) return "hoje";
  if (days === 1) return "amanhã";
  if (days > 60) return `em ${Math.round(days / 30.4)} meses`;
  return `em ${days} dias`;
}

function deadlineRow(d: Deadline, today: string, withDelete = false): string {
  const n = daysUntil(d.due, today);
  const date = new Date(`${d.due}T12:00:00`).toLocaleDateString(LOCALE, { day: "numeric", month: "short", ...(n > 300 ? { year: "numeric" } : {}) });
  const rep = REPEAT.find((r) => r.months === d.every_months)?.label ?? `De ${d.every_months} em ${d.every_months} meses`;
  return `
    <li class="dl ${n <= 7 ? "soon" : ""} ${n < 0 ? "late" : ""}">
      <span class="dl-ico" aria-hidden="true">${deadlineIcon(d.title)}</span>
      <span class="row-body">
        <span class="row-title">${esc(d.title)}</span>
        <span class="row-sub"><b>${esc(whenLabel(n))}</b> · ${esc(date)}${d.every_months ? ` · ${esc(rep.toLowerCase())}` : ""}</span>
      </span>
      <span class="task-acts">${
        dlBusy.has(d.id)
          ? `<span class="muted">…</span>`
          : `<button class="tbtn" data-dl="${esc(d.id)}" data-op="done" aria-label="Tratado">✓</button>${
              withDelete ? `<button class="tbtn" data-dl="${esc(d.id)}" data-op="del" aria-label="Apagar">✕</button>` : ""
            }`
      }</span>
    </li>`;
}

/** No Hoje: só o que vence nos próximos 30 dias (ou já passou). */
function deadlinesAlert(): string {
  const today = ymd(new Date());
  const list = (state.snap?.deadlines ?? []).filter((d) => daysUntil(d.due, today) <= 30).slice(0, 3);
  if (!list.length) return "";
  return `
    <section class="card">
      <h2>Prazos</h2>
      <ul class="list dl-list">${list.map((d) => deadlineRow(d, today)).join("")}</ul>
    </section>`;
}

/** No Calendário: todos, com o formulário para acrescentar. */
function deadlinesCard(): string {
  const today = ymd(new Date());
  const list = state.snap?.deadlines ?? [];
  return `
    <section class="card">
      <h2>Prazos da casa e da família</h2>
      <form class="dl-add" data-form="deadline" autocomplete="off">
        <input name="title" type="text" maxlength="120" placeholder="Ex.: Seguro do carro, IUC, vacina" aria-label="Prazo" required />
        <div class="dl-add-row">
          <input name="due" type="date" aria-label="Data" required />
          <select name="every" aria-label="Repete">${REPEAT.map((r) => `<option value="${r.months}"${r.months === 12 ? " selected" : ""}>${r.label}</option>`).join("")}</select>
          <button class="tbtn add" type="submit" aria-label="Adicionar">+</button>
        </div>
      </form>
      ${list.length ? `<ul class="list dl-list">${list.map((d) => deadlineRow(d, today, true)).join("")}</ul>` : `<p class="empty">Sem prazos. Acrescenta o primeiro acima.</p>`}
      <p class="muted small">Aparecem no Hoje 30 dias antes e na notificação da véspera 7 dias antes. Ao marcar ✓, os que se repetem passam para a data seguinte.</p>
      ${dlMsg ? `<p class="act err">${esc(dlMsg)}</p>` : ""}
    </section>`;
}

// ---------- jantares da semana ----------
let ingMsg = "";

function mealsCard(): string {
  const today = ymd(new Date());
  const meals = new Map((state.snap?.meals ?? []).map((m) => [m.day, m.text]));
  const bs = bancos();
  const rows = Array.from({ length: 7 }, (_, i) => addDays(today, i))
    .map((d) => {
      const dt = new Date(`${d}T12:00:00`);
      const wd = i18nDay(d, today) || cap(dt.toLocaleDateString(LOCALE, { weekday: "short" }).replace(".", "").slice(0, 3));
      const duty = bs
        .filter((b) => b.date === d && (b.kind !== "dia"))
        .map((b) => `<span class="meal-duty ${b.who === "P" ? "eu" : "mi"}">${nameOf(b.who) === "Tu" ? "tu" : nameOf(b.who)} ${KIND[b.kind]}</span>`)
        .join("");
      return `
      <li class="meal">
        <span class="meal-day">${esc(wd)}<small>${dt.getDate()}</small></span>
        <input data-meal="${d}" type="text" maxlength="120" value="${esc(meals.get(d) ?? "")}" placeholder="—" aria-label="Jantar de ${esc(wd)}" enterkeyhint="done" />
        ${duty ? `<span class="meal-duties">${duty}</span>` : ""}
      </li>`;
    })
    .join("");
  return `
    <section class="card">
      <h2>Jantares da semana</h2>
      <ul class="meals">${rows}</ul>
      <form class="task-add" data-form="ingredients" autocomplete="off">
        <input name="items" type="text" maxlength="300" placeholder="Ingredientes em falta (com vírgulas)" aria-label="Ingredientes" enterkeyhint="done" />
        <button class="tbtn add" type="submit" aria-label="Pôr na lista">+</button>
      </form>
      <p class="muted small">${ingMsg ? esc(ingMsg) : "Os dias com banco à noite ou de 24 h ficam marcados: bom para planear algo simples."}</p>
    </section>`;
}

function i18nDay(d: string, today: string): string {
  return d === today ? "Hoje" : d === addDays(today, 1) ? "Amanhã" : "";
}

// ---------- faixas do dia ----------
// A agenda vem sempre primeiro; o resto muda com a hora: à tarde as tarefas rápidas,
// ao fim do dia o que ficou por responder, ao fim de semana a vista pessoal.
type Faixa = "manha" | "tarde" | "fecho" | "fim-de-semana" | "vespera";

function faixaDoDia(d = new Date()): Faixa {
  const h = d.getHours();
  const dow = d.getDay();
  if (dow === 6 || (dow === 0 && h < 18)) return "fim-de-semana";
  if (dow === 0) return "vespera";
  if (h < 14) return "manha";
  if (h < 19) return "tarde";
  return "fecho";
}


// As tuas tarefas (guardadas na app) primeiro, por prazo; depois as do Notion/Obsidian vindas do brief.
function allTasks(): TaskItem[] {
  const own = [...(state.snap?.tasks ?? [])].sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999"));
  const other = (state.snap?.brief?.tasks ?? []).filter((t) => t.source !== "app");
  return [...own, ...other];
}

function tasksCard(tasks: TaskItem[]): string {
  const today = ymd(new Date());
  return `
    <section class="card">
      <h2>Tarefas <span class="count">${tasks.length}</span></h2>
      <form class="task-add" data-form="task" autocomplete="off">
        <input name="title" type="text" maxlength="300" placeholder="Nova tarefa…" aria-label="Nova tarefa" enterkeyhint="done" />
        <select name="when" aria-label="Quando">
          <option value="">Sem data</option>
          <option value="hoje">Hoje</option>
          <option value="amanha">Amanhã</option>
        </select>
        <button class="tbtn mic${listening ? " on" : ""}" type="button" data-action="voz" aria-label="Ditar tarefa">🎙️</button>
        <button class="tbtn add" type="submit" aria-label="Adicionar">+</button>
      </form>
      ${
        tasks.length === 0
          ? `<p class="empty">Tudo em dia.</p>`
          : `<ul class="list">${tasks
              .map((t) => {
                const overdue = t.due && t.due < today;
                const due = t.due
                  ? t.due === today
                    ? "Hoje"
                    : t.due === addDays(today, 1)
                      ? "Amanhã"
                      : new Date(`${t.due}T12:00:00`).toLocaleDateString(LOCALE, { day: "numeric", month: "short" })
                  : "";
                const inner = `
                  <span class="check ${t.priority}" aria-hidden="true"></span>
                  <span class="row-body">
                    <span class="row-title">${esc(t.title)}</span>
                    <span class="row-sub">${[
                      t.source === "notion" ? "Notion" : t.source === "obsidian" ? "Obsidian" : "",
                      t.context ? esc(t.context) : "",
                      due ? `<b class="${overdue ? "late" : ""}">${esc(due)}</b>` : "",
                    ].filter(Boolean).join(" · ")}</span>
                  </span>`;
                const acts =
                  t.source === "notion" || t.source === "app"
                    ? `<span class="task-acts">${
                        taskBusy.has(t.id)
                          ? `<span class="muted">…</span>`
                          : `<button class="tbtn" data-task="${esc(t.id)}" data-op="done" aria-label="Marcar como feita">✓</button><button class="tbtn" data-task="${esc(t.id)}" data-op="tomorrow" aria-label="Passar para amanhã">→</button>`
                      }</span>`
                    : "";
                return `<li class="task-li">${
                  t.link ? `<a class="row" href="${esc(safeHref(t.link))}" target="_blank" rel="noopener">${inner}</a>` : `<div class="row">${inner}</div>`
                }${acts}</li>`;
              })
              .join("")}</ul>`
      }
      ${taskMsg ? `<p class="act ${/^(A ouvir|🛒|Toca)/u.test(taskMsg) ? "muted" : "err"}">${esc(taskMsg)}</p>` : ""}
    </section>`;
}

function monthGrid(): string {
  const [y, m] = state.month.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const startOffset = (first.getDay() + 6) % 7; // semana começa à segunda
  const daysInMonth = new Date(y, m, 0).getDate();
  const today = ymd(new Date());
  const cells: string[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(`<span></span>`);
  for (let d = 1; d <= daysInMonth; d++) {
    const date = `${state.month}-${String(d).padStart(2, "0")}`;
    const ev = eventsOn(date);
    const duty = ev.some((e) => e.source === "escala");
    const dots = [...new Set(ev.map((e) => e.source))].slice(0, 3).map((s) => `<i class="dot ${s}"></i>`).join("") + (ev.some((e) => /^\s*banco\s+M\b/i.test(e.title)) ? `<i class="dot mi"></i>` : "");
    cells.push(`
      <button class="mday ${date === state.selected ? "sel" : ""} ${date === today ? "today" : ""} ${duty ? "has-duty" : ""}" data-day="${date}">
        <span class="num">${d}</span><span class="dots">${dots}</span>
      </button>`);
  }
  const wd = ["S", "T", "Q", "Q", "S", "S", "D"];
  return `
    <section class="card month">
      <div class="month-head">
        <button class="nav" data-month="-1" aria-label="Mês anterior">‹</button>
        <h2>${esc(cap(first.toLocaleDateString(LOCALE, { month: "long", year: "numeric" })))}</h2>
        <button class="nav" data-month="1" aria-label="Mês seguinte">›</button>
      </div>
      <div class="grid wd">${wd.map((d) => `<span>${d}</span>`).join("")}</div>
      <div class="grid">${cells.join("")}</div>
      <div class="legend">
        <span><i class="dot escala"></i>Escala</span>
        <span><i class="dot outlook"></i>Hospital</span>
        <span><i class="dot google"></i>Pessoal</span>
        <span><i class="dot mi"></i>Banco Michele</span>
      </div>
    </section>`;
}

let notifMsg = "";
let atalhoMsg = "";
function notifRow(): string {
  const st = pushState();
  if (st === "indisponivel") return "";
  if (st === "ligadas") return `<p class="muted">🔔 Notificação da manhã ligada${notifMsg ? ` · ${esc(notifMsg)}` : ""}</p>`;
  if (st === "bloqueadas") return `<p class="muted">Notificações bloqueadas: ativa em Definições › Notificações › Daily Hub.</p>`;
  return `<button class="primary notif" data-action="notif">🔔 Ativar notificação da manhã</button>${
    notifMsg ? `<p class="err">${esc(notifMsg)}</p>` : ""
  }`;
}

function footer(): string {
  const s = state.snap;
  const b = s?.brief;
  const bad = b ? Object.entries(b.sources).filter(([, v]) => v === "erro").map(([k]) => k) : [];
  const lastOutlook = s?.outlook.length ? "" : " · Hospital sem dados (Atalho ainda não correu?)";
  return `
    <footer class="foot">
      ${isDemo ? `<p class="demo">Modo demonstração: dados fictícios.</p>` : ""}
      ${state.error ? `<p class="err">Sem ligação: a mostrar a última versão guardada.</p>` : ""}
      ${bad.length ? `<p class="err">Falhou hoje: ${esc(bad.join(", "))}</p>` : ""}
      ${fam() ? "" : `<p class="muted">${
        b ? `Brief gerado às ${time(b.generatedAt)}${b.aiUsed ? "" : " (sem IA)"}${lastOutlook}` : "Ainda não há brief para hoje."
      }</p>
      ${notifRow()}`}
      ${!isDemo && !fam() ? `<button class="link" data-action="atalho">📋 Copiar ligação para o Atalho</button><button class="link" data-action="atalho-voz">🎙️ Copiar ligação do Atalho de voz</button>${atalhoMsg ? `<p class="muted">${esc(atalhoMsg)}</p>` : ""}` : ""}
      ${!isDemo ? `<button class="link" data-action="logout">Terminar sessão</button>` : ""}
    </footer>`;
}

// Menu lateral: gaveta no telemóvel (☰), coluna fixa no computador.
function sideMenu(): string {
  const b = state.snap?.brief;
  const n = (x?: unknown[]) => (x?.length ? `<span class="count">${x.length}</span>` : "");
  const item = (attrs: string, icon: string, label: string, extra = "", on = false) =>
    `<button class="side-item${on ? " on" : ""}" ${attrs}><span class="side-ico" aria-hidden="true">${icon}</span><span>${label}</span>${extra}</button>`;
  return `
    <div class="scrim" data-action="menu-fechar" ${state.menu ? "" : "hidden"}></div>
    <nav class="side${state.menu ? " open" : ""}" aria-label="Menu">
      <p class="side-brand">Daily Hub</p>
      ${item('data-view="hoje"', "☀️", "Hoje", "", state.view === "hoje")}
      ${item('data-view="compras"', "🛒", "Compras", shopOpen() ? `<span class="count">${shopOpen()}</span>` : "", state.view === "compras")}
      ${item('data-view="calendario"', "🗓️", "Calendário", "", state.view === "calendario")}
      <p class="side-sec">Secções</p>
      ${item('data-goto="agenda"', "🕘", "Agenda")}
      ${fam() ? "" : item('data-goto="emails"', "✉️", "Emails", n(b ? [...b.emails.map((m) => threadOf(m.link)), ...(b.toReply ?? []).map((r) => r.id)].filter((v, i, a) => !v || a.indexOf(v) === i) : undefined))}
      ${item('data-goto="tarefas"', "✅", "Tarefas", n(allTasks()))}
      ${item('data-goto="escala"', "🏥", "Escala")}
      ${fam() ? "" : item('data-goto="prazos"', "📌", "Prazos")}
      ${!fam() && b?.news?.length ? item('data-goto="noticias"', "📰", "Notícias") : ""}
      ${!fam() && toRead().length ? item('data-goto="leituras"', "📚", "Leituras", n(toRead())) : ""}
      ${!fam() && b?.summary ? item('data-goto="resumo"', "✨", "Resumo") : ""}
      ${
        isDemo
          ? ""
          : `<p class="side-sec">Definições</p>
      ${fam() || pushState() === "ligadas" || pushState() === "indisponivel" ? "" : item('data-action="notif"', "🔔", "Ativar notificação")}
      ${fam() ? "" : item('data-action="atalho"', "📋", "Copiar ligação do Atalho")}
      ${fam() ? "" : item('data-action="atalho-voz"', "🎙️", "Ligação do Atalho de voz")}
      ${item('data-action="logout"', "↪︎", "Terminar sessão")}`
      }
    </nav>`;
}

// ---------- ecrãs ----------

function renderMain() {
  const b = state.snap?.brief ?? null;
  const stale = b && b.date !== ymd(new Date());
  let body = "";
  if (state.view === "hoje") {
    const faixa = faixaDoDia();
    const hoje = ymd(new Date());
    // Ao fim do dia (e domingo à noite) o dia em foco passa a ser amanhã, a não ser que escolhas outro.
    const prepara = faixa === "fecho" || faixa === "vespera";
    const dia = prepara && state.selected === hoje ? addDays(hoje, 1) : state.selected;
    const titulo = dia === hoje ? "Hoje" : dia === addDays(hoje, 1) ? "Amanhã" : undefined;
    // O essencial à vista; o resto recolhido, a um toque.
    const sec = (k: string, html: string) => (html ? `<div class="sec" id="sec-${k}">${html}</div>` : "");
    const q = quoteOfDay(hoje);
    body = `
      <figure class="card quote">
        <blockquote>${esc(q.text)}</blockquote>
        <figcaption>${esc(q.author)} · <span>${esc(q.source)}</span></figcaption>
      </figure>
      ${dutyBanner()}
      ${conflictCard()}
      ${stale && !fam() ? `<p class="stale">A mostrar o brief de ${esc(b!.date)}. O de hoje ainda não foi gerado.</p>` : ""}
      ${weekStrip()}
      ${sec("agenda", agenda(dia, titulo))}
      ${fam() || !b ? "" : sec("noticias", fold("noticias", newsCard(b.news, b.generatedAt)))}
      ${sec("tarefas", tasksCard(allTasks()))}
      ${fam() ? "" : deadlinesAlert()}
      ${highlightsCard()}
      ${fam() ? "" : `${sec("resumo", b ? summaryCard(b) : "")}
      ${sec("emails", b ? emailsCard(b.emails, b.toReply) : "")}
      ${sec("leituras", fold("leituras", readingsCard(toRead())))}`}`;
  } else if (state.view === "compras") {
    body = `<div class="sec" id="sec-compras">${shopView()}</div>`;
  } else {
    body = `${monthGrid()}<div class="sec" id="sec-agenda">${agenda(state.selected)}</div><div class="sec" id="sec-escala">${escalaCard()}</div>${fam() ? "" : `<div class="sec" id="sec-prazos">${deadlinesCard()}</div>`}`;
  }
  document.body.classList.toggle("menu-open", state.menu);
  app.innerHTML = `
    ${sideMenu()}
    <button class="menu-btn" data-action="menu" aria-label="Abrir menu" aria-expanded="${state.menu}">
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
    </button>
    <main class="wrap ${state.loading ? "loading" : ""}">
      ${header(b)}
      ${segmented()}
      ${body}
      ${footer()}
    </main>`;
}


// ---------- segundo fator (código da app de autenticação) ----------
// A base de dados só entrega dados a sessões com segundo fator (aal2). Depois de verificado,
// o iPhone guarda a sessão: não volta a pedir o código a cada abertura.

async function needsSecondFactor(): Promise<boolean> {
  if (isDemo || !sb) return false;
  const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (data?.currentLevel === "aal2") return false;
  const f = await sb.auth.mfa.listFactors();
  const verified = f.data?.totp ?? [];
  if (verified.length) renderMfaChallenge(verified[0].id);
  else await renderMfaEnroll();
  return true;
}

function codeForm(id: string, msg: string): string {
  return `
    <form class="card form" id="${id}">
      <label>Código de 6 dígitos<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required /></label>
      <button class="primary" type="submit">Confirmar</button>
      ${msg ? `<p class="err">${esc(msg)}</p>` : ""}
    </form>`;
}

function onCode(formId: string, factorId: string, retry: (msg: string) => void) {
  const form = document.getElementById(formId) as HTMLFormElement;
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (!sb) return;
    const code = String(new FormData(form).get("code")).replace(/\s/g, "");
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code });
    if (error) retry("Código errado ou expirado. Tenta o código seguinte.");
    else void boot();
  };
}

function renderMfaChallenge(factorId: string, msg = "") {
  app.innerHTML = `
    <main class="wrap login">
      ${header(null)}
      <p class="headline center">Escreve o código da tua app de autenticação.</p>
      ${codeForm("mfa", msg)}
      <button class="link center" type="button" data-action="logout">Não és tu? Trocar de conta</button>
    </main>`;
  onCode("mfa", factorId, (m) => renderMfaChallenge(factorId, m));
}

async function renderMfaEnroll(msg = "") {
  if (!sb) return;
  // Limpa tentativas anteriores por concluir.
  const all = (await sb.auth.mfa.listFactors()).data?.all ?? [];
  for (const f of all) if (f.status !== "verified") await sb.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: "Daily Hub" });
  if (error || !data) {
    app.innerHTML = `<main class="wrap login">${header(null)}<p class="err center">Não consegui preparar o segundo fator. Fecha e abre a app.</p></main>`;
    return;
  }
  const secret = data.totp.secret;
  app.innerHTML = `
    <main class="wrap login">
      ${header(null)}
      <section class="card mfa">
        <h2>Ativar o segundo fator</h2>
        <p>Uma vez só. A partir daqui, para entrar é preciso a password <b>e</b> um código que muda a cada 30 segundos.</p>
        <ol class="mfa-steps">
          <li><a class="primary btn" href="${esc(data.totp.uri)}">Adicionar à app Palavras-passe</a><br/>
            <span class="muted">Se não abrir: app <b>Palavras-passe</b> → a tua conta → <i>Configurar código de verificação</i> → <i>Introduzir chave</i>, e cola esta chave:</span>
            <code class="secret" id="secret">${esc(secret)}</code>
            <button class="link" type="button" id="copy">Copiar chave</button></li>
          <li>Escreve aqui o código de 6 dígitos que aparece.</li>
        </ol>
        <img class="qr" src="${esc(data.totp.qr_code)}" alt="Código QR para outro dispositivo" width="160" height="160" />
      </section>
      ${codeForm("enroll", msg)}
      <button class="link center" type="button" data-action="logout">Não és tu? Trocar de conta</button>
    </main>`;
  document.getElementById("copy")!.onclick = () => navigator.clipboard?.writeText(secret).catch(() => {});
  onCode("enroll", data.id, (m) => {
    const p = document.querySelector("#enroll .err") ?? document.createElement("p");
    p.className = "err";
    p.textContent = m;
    document.getElementById("enroll")!.appendChild(p);
  });
}

function renderLogin(msg = "") {
  app.innerHTML = `
    <main class="wrap login">
      ${header(null, false)}
      <p class="headline center">Entra uma vez. A sessão fica guardada neste iPhone.</p>
      <form class="card form" id="login">
        <label>Email<input name="email" type="email" autocomplete="username" required /></label>
        <label>Password<input name="password" type="password" autocomplete="current-password" required /></label>
        <button class="primary" type="submit">Entrar</button>
        ${msg ? `<p class="err">${esc(msg)}</p>` : ""}
      </form>
    </main>`;
  const form = document.getElementById("login") as HTMLFormElement;
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (!sb) return;
    const fd = new FormData(form);
    const { error } = await sb.auth.signInWithPassword({
      email: String(fd.get("email")).trim(),
      password: String(fd.get("password")),
    });
    if (error) renderLogin("Email ou password errados.");
    else void boot();
  };
}

// ---------- eventos ----------

app.addEventListener("click", async (ev) => {
  const t = (ev.target as HTMLElement).closest<HTMLElement>("[data-view],[data-day],[data-month],[data-action],[data-goto],[data-draft],[data-task],[data-qtask],[data-reading],[data-shop],[data-dl]");
  if (!t) return;
  if (t.dataset.dl && state.snap) {
    const d = (state.snap.deadlines ?? []).find((x) => x.id === t.dataset.dl);
    if (!d) return;
    const del = t.dataset.op === "del";
    const next = !del && d.every_months ? nextDue(d.due, d.every_months) : null;
    dlBusy.add(d.id);
    renderMain();
    const ok = del ? await deadlineDelete(d.id) : await deadlineDone(d, next);
    dlBusy.delete(d.id);
    if (!ok) dlMsg = "Não consegui guardar.";
    else {
      dlMsg = "";
      state.snap.deadlines = (state.snap.deadlines ?? [])
        .flatMap((x) => (x.id !== d.id ? [x] : next ? [{ ...x, due: next }] : []))
        .sort((a, b) => a.due.localeCompare(b.due));
    }
    renderMain();
    return;
  }
  if (t.dataset.shop && state.shop) {
    const id = t.dataset.shop;
    const it = state.shop.find((i) => i.id === id);
    if (!it) return;
    const done = !it.done_at;
    state.shop = state.shop.map((i) => (i.id === id ? { ...i, done_at: done ? new Date().toISOString() : null } : i));
    renderMain();
    if (!(await shopToggle(id, done))) {
      shopMsg = "Não consegui guardar. Tenta de novo.";
      void loadShop();
    }
    return;
  }
  if (t.dataset.action === "shop-clear" && state.shop) {
    state.shop = state.shop.filter((i) => !i.done_at);
    renderMain();
    if (!(await shopClear())) shopMsg = "Não consegui limpar.";
    return;
  }
  if (t.dataset.action === "shop-share") {
    const url = await shoppingUrl();
    if (!url) shareMsg = "Não consegui obter a ligação. Fecha e abre a app.";
    else if (navigator.share) {
      try {
        await navigator.share({ title: "Lista de compras", url });
        shareMsg = "";
      } catch {
        /* cancelado */
      }
    } else {
      try {
        await navigator.clipboard.writeText(url);
        shareMsg = "Ligação copiada. Envia-a à Michele.";
      } catch {
        shareMsg = url;
      }
    }
    renderMain();
    return;
  }
  if (t.dataset.reading) {
    const id = t.dataset.reading;
    if (readingOpen.has(id)) readingOpen.delete(id);
    else readingOpen.add(id);
    renderMain();
    return;
  }
  if (t.dataset.qtask) {
    const key = t.dataset.qtask;
    t.setAttribute("disabled", "");
    const r = await addTask(t.dataset.title ?? "", t.dataset.due || undefined);
    if (typeof r === "string") taskMsg = r;
    else {
      quickDone.add(key);
      if (state.snap) state.snap.tasks = [...(state.snap.tasks ?? []), r];
    }
    renderMain();
    return;
  }
  if (t.dataset.draft) {
    const id = t.dataset.draft;
    draftState[id] = { busy: true };
    renderMain();
    const r = await callFn("draft-reply", { threadId: id });
    draftState[id] = r.ok ? { link: r.link } : { msg: r.error ?? "Não consegui.", err: true };
    renderMain();
    return;
  }
  if (t.dataset.task) {
    ev.preventDefault();
    const id = t.dataset.task;
    const op = t.dataset.op as "done" | "tomorrow";
    taskBusy.add(id);
    taskMsg = "";
    renderMain();
    const tomorrow = addDays(ymd(new Date()), 1);
    const apply = (list: TaskItem[]) =>
      op === "done" ? list.filter((x) => x.id !== id) : list.map((x) => (x.id === id ? { ...x, due: tomorrow } : x));
    if (id.startsWith("a:")) {
      const err = await updateTask(id, op, tomorrow);
      if (err) taskMsg = err;
      else if (state.snap) state.snap.tasks = apply(state.snap.tasks ?? []);
    } else {
      const r = await callFn("task-action", { id, action: op });
      const brief = state.snap?.brief;
      if (r.ok && brief) brief.tasks = apply(brief.tasks);
      else if (!r.ok) taskMsg = r.error ?? "Não consegui atualizar a tarefa.";
    }
    taskBusy.delete(id);
    renderMain();
    return;
  }
  const fromMenu = !!t.closest(".side");
  if (fromMenu) state.menu = false;
  if (t.dataset.action === "mais-emails") {
    emailsOpen = !emailsOpen;
  } else if (t.dataset.action === "menu") {
    state.menu = !state.menu;
  } else if (t.dataset.action === "menu-fechar") {
    state.menu = false;
  } else if (t.dataset.goto) {
    // Secções vivem no separador Hoje (a agenda também existe no Calendário).
    const k = t.dataset.goto;
    if (k === "escala" || k === "prazos") state.view = "calendario";
    else if (!(k === "agenda" && state.view === "calendario")) state.view = "hoje";
    if (k === "leituras" || k === "noticias") foldOpen.add(k);
    renderMain();
    const el = document.getElementById(`sec-${k}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  } else if (t.dataset.view) {
    state.view = t.dataset.view as View;
    localStorageSet("dh:view", state.view);
    if (state.view === "compras") void loadShop();
  } else if (t.dataset.day) {
    state.selected = t.dataset.day;
  } else if (t.dataset.month) {
    const [y, m] = state.month.split("-").map(Number);
    const d = new Date(y, m - 1 + Number(t.dataset.month), 1);
    state.month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  } else if (t.dataset.action === "lido" && t.dataset.pmid && state.snap) {
    const pmid = t.dataset.pmid;
    if (await readingSeen(pmid)) {
      const keep = (xs?: Reading[]) => xs?.filter((r) => r.pmid !== pmid);
      state.snap.readings = keep(state.snap.readings);
      if (state.snap.brief) state.snap.brief.readings = keep(state.snap.brief.readings);
    }
  } else if (t.dataset.action === "voz") {
    return startVoice();
  } else if (t.dataset.action === "atalho-voz") {
    const url = (await shortcutUrl())?.replace("/ingest-outlook?", "/nova-tarefa?");
    if (!url) atalhoMsg = "Não consegui obter a ligação. Fecha e abre a app.";
    else {
      try {
        await navigator.clipboard.writeText(url);
        atalhoMsg = "Copiada. Cola-a no passo «Obter conteúdo do URL» do Atalho «Nova tarefa».";
      } catch {
        atalhoMsg = url;
      }
    }
  } else if (t.dataset.action === "atalho") {
    const url = await shortcutUrl();
    if (!url) atalhoMsg = "Não consegui obter a ligação. Fecha e abre a app.";
    else {
      try {
        await navigator.clipboard.writeText(url);
        atalhoMsg = "Copiada. Cola-a no passo «Obter conteúdo do URL» do Atalho.";
      } catch {
        atalhoMsg = url;
      }
    }
  } else if (t.dataset.action === "notif") {
    notifMsg = (await enablePush()) ?? "";
  } else if (t.dataset.action === "logout") {
    clearCache();
    state.snap = null;
    state.role = "owner";
    try {
      localStorage.removeItem("dh:role");
    } catch {
      /* ignore */
    }
    await sb?.auth.signOut();
    renderLogin();
    return;
  }
  renderMain();
});

async function refresh() {
  state.loading = true;
  try {
    state.snap = await fetchSnapshot();
    state.error = null;
    const items = await shopList();
    if (items) state.shop = items;
  } catch (e) {
    state.error = (e as Error).message;
  } finally {
    state.loading = false;
    renderMain();
  }
}

// Ecrã de abertura: some depois do primeiro desenho (fica pelo menos ~0,9 s para não piscar).
function hideSplash() {
  const el = document.getElementById("splash");
  if (!el) return;
  const wait = Math.max(0, 900 - performance.now());
  setTimeout(() => {
    el.classList.add("out");
    setTimeout(() => el.remove(), 450);
  }, wait);
}

// ---------- ditar uma tarefa ----------
// Usa o reconhecimento de voz do Safari quando existe; senão abre o teclado, que tem o 🎙️ do ditado do iOS.
type Rec = { lang: string; interimResults: boolean; maxAlternatives: number; start(): void; stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null };

function taskInput(): HTMLInputElement | null {
  return document.querySelector<HTMLInputElement>('form[data-form="task"] input[name="title"]');
}

function startVoice() {
  const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
  if (!Ctor || listening) {
    taskMsg = Ctor ? "" : "Toca no 🎙️ do teclado e dita a tarefa.";
    renderMain();
    taskInput()?.focus();
    return;
  }
  const rec = new Ctor();
  rec.lang = "pt-PT";
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  let heard = "";
  rec.onresult = (e) => {
    heard = e.results[0]?.[0]?.transcript ?? "";
  };
  rec.onerror = (e) => {
    taskMsg = e.error === "not-allowed" || e.error === "service-not-allowed"
      ? "Sem acesso ao microfone. Toca no 🎙️ do teclado e dita a tarefa."
      : "Não ouvi nada. Tenta outra vez.";
  };
  rec.onend = () => {
    listening = false;
    void handleSpoken(heard);
  };
  listening = true;
  taskMsg = "A ouvir… diz, por exemplo, «amanhã ligar ao seguro».";
  renderMain();
  try {
    rec.start();
  } catch {
    listening = false;
    taskMsg = "Toca no 🎙️ do teclado e dita a tarefa.";
    renderMain();
    taskInput()?.focus();
  }
}

async function handleSpoken(heard: string) {
  const today = ymd(new Date());
  const p = heard ? parseSpoken(heard, today) : null;
  if (!p) {
    if (heard) taskMsg = `Não percebi «${heard}».`;
    renderMain();
    return;
  }
  if (p.kind === "shop") {
    const added = [];
    for (const x of p.items) {
      const it = await shopAdd(x);
      if (it) added.push(it);
    }
    if (state.shop) state.shop = [...state.shop, ...added];
    taskMsg = added.length ? `🛒 Na lista de compras: ${p.items.join(", ")}.` : "Não consegui guardar na lista de compras.";
  } else {
    const r = await addTask(p.title, p.due, p.priority);
    if (typeof r === "string") taskMsg = r;
    else {
      taskMsg = "";
      if (state.snap) state.snap.tasks = [...(state.snap.tasks ?? []), r];
    }
  }
  renderMain();
}

async function boot() {
  if (!isDemo && sb) {
    const { data } = await sb.auth.getSession();
    if (!data.session) {
      hideSplash();
      return renderLogin();
    }
    // Outra pessoa entrou neste telemóvel: nada do utilizador anterior fica à vista.
    const uid = data.session.user.id;
    if (localStorageGet("dh:uid") !== uid) {
      clearCache();
      state.snap = null;
      state.role = "owner";
      try {
        localStorage.removeItem("dh:role");
      } catch {
        /* ignore */
      }
      localStorageSet("dh:uid", uid);
    }
  }
  // Dono ou família (a Michele)? A família entra só com password; o dono precisa do código.
  let who = isDemo && new URLSearchParams(location.search).has("familia") ? { role: "family" as const, weather: undefined } : await whoami();
  if (who?.role !== "family" && (await needsSecondFactor())) return hideSplash();
  if (!who && !isDemo) who = await whoami();
  if (who) {
    state.role = who.role === "family" ? "family" : "owner";
    state.weather = who.weather ?? undefined;
    localStorageSet("dh:role", state.role);
  }
  // 1) pinta já com a cache (abertura instantânea); 2) atualiza da rede.
  renderMain();
  hideSplash();
  await refresh();
  void syncPush();
}

// Nova tarefa (Enter ou +).
app.addEventListener("submit", async (ev) => {
  const dlForm = (ev.target as HTMLElement).closest<HTMLFormElement>('form[data-form="deadline"]');
  if (dlForm) {
    ev.preventDefault();
    const fd = new FormData(dlForm);
    const d = await deadlineAdd(String(fd.get("title") ?? ""), String(fd.get("due") ?? ""), Number(fd.get("every") ?? 0));
    if (!d) dlMsg = "Escreve o prazo e escolhe a data.";
    else if (state.snap) {
      dlMsg = "";
      state.snap.deadlines = [...(state.snap.deadlines ?? []), d].sort((a, b) => a.due.localeCompare(b.due));
    }
    renderMain();
    return;
  }
  const ingForm = (ev.target as HTMLElement).closest<HTMLFormElement>('form[data-form="ingredients"]');
  if (ingForm) {
    ev.preventDefault();
    const parts = String(new FormData(ingForm).get("items") ?? "").split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean).slice(0, 30);
    let n = 0;
    for (const p of parts) {
      const it = await shopAdd(p);
      if (it) {
        state.shop = [...(state.shop ?? []), it];
        n++;
      }
    }
    ingMsg = n ? `${n} ${n === 1 ? "item foi" : "itens foram"} para a lista.` : parts.length ? "Não consegui guardar." : "";
    renderMain();
    return;
  }
  const shopForm = (ev.target as HTMLElement).closest<HTMLFormElement>('form[data-form="shop"]');
  if (shopForm) {
    ev.preventDefault();
    const it = await shopAdd(String(new FormData(shopForm).get("text") ?? ""));
    if (it) {
      state.shop = [...(state.shop ?? []), it];
      shopMsg = "";
    } else shopMsg = "Não consegui guardar.";
    renderMain();
    document.querySelector<HTMLInputElement>('form[data-form="shop"] input')?.focus();
    return;
  }
  const form = (ev.target as HTMLElement).closest<HTMLFormElement>('form[data-form="task"]');
  if (!form) return;
  ev.preventDefault();
  const fd = new FormData(form);
  const when = String(fd.get("when") ?? "");
  const today = ymd(new Date());
  const typed = String(fd.get("title") ?? "");
  // "amanhã ligar ao seguro" também funciona escrito: a data sai da frase se não escolheres outra.
  const p = parseSpoken(typed, today);
  const spoken = p?.kind === "task" ? p : null;
  const due = when === "hoje" ? today : when === "amanha" ? addDays(today, 1) : spoken?.due;
  const r = await addTask(spoken?.title ?? typed, due, spoken?.priority);
  if (typeof r === "string") taskMsg = r;
  else {
    taskMsg = "";
    if (state.snap) state.snap.tasks = [...(state.snap.tasks ?? []), r];
  }
  renderMain();
  document.querySelector<HTMLInputElement>('form[data-form="task"] input[name="title"]')?.focus();
});

// Jantares: guarda ao sair do campo (ou com Enter).
app.addEventListener("change", async (ev) => {
  const inp = ev.target as HTMLInputElement;
  const day = inp.dataset?.meal;
  if (!day || !state.snap) return;
  const text = inp.value.trim();
  const ok = await mealSet(day, text);
  if (ok) {
    const rest = (state.snap.meals ?? []).filter((m) => m.day !== day);
    state.snap.meals = text ? [...rest, { day, text }].sort((a, b) => a.day.localeCompare(b.day)) : rest;
    inp.classList.add("saved");
  } else inp.classList.add("err");
});
app.addEventListener("keydown", (ev) => {
  const inp = ev.target as HTMLInputElement;
  if (inp.dataset?.meal && ev.key === "Enter") inp.blur();
});

// Lembra-se das secções recolhidas que deixaste abertas.
app.addEventListener(
  "toggle",
  (ev) => {
    const d = ev.target as HTMLDetailsElement;
    const k = d.dataset?.fold;
    if (!k) return;
    if (d.open) foldOpen.add(k);
    else foldOpen.delete(k);
    localStorageSet("dh:folds", JSON.stringify([...foldOpen]));
  },
  true,
);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.menu) {
    state.menu = false;
    renderMain();
  }
});

// Ao voltar à app (iOS mantém PWAs suspensas), atualiza se passaram >5 min.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  const last = state.snap?.fetchedAt ? Date.parse(state.snap.fetchedAt) : 0;
  if (Date.now() - last > 5 * 60e3) {
    state.selected = ymd(new Date());
    void refresh();
  }
});

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

// O sol e o relógio avançam sozinhos enquanto a app está aberta.
setInterval(() => {
  const hero = document.querySelector(".hero");
  if (hero && document.visibilityState === "visible") hero.outerHTML = header(state.snap?.brief ?? null);
}, 30e3);

// Pede ao iOS para não apagar o armazenamento (mantém a sessão).
navigator.storage?.persist?.().catch(() => {});

void boot();
