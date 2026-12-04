import { test } from "node:test";
import assert from "node:assert/strict";
import { designOf, parseArticles } from "./sources/readings.js";
import { composeEvening, deadlineLine } from "./evening.js";

test("lê artigos do XML do PubMed", () => {
  const xml = `<PubmedArticleSet><PubmedArticle><MedlineCitation><PMID Version="1">40000001</PMID><Article>
    <Journal><Title>Pediatric critical care medicine</Title><ISOAbbreviation>Pediatr Crit Care Med</ISOAbbreviation></Journal>
    <ArticleTitle>Conservative oxygen &amp; <i>children</i></ArticleTitle>
    <Abstract><AbstractText Label="OBJECTIVE">To test.</AbstractText><AbstractText Label="RESULTS">Lower mortality.</AbstractText></Abstract>
    <PublicationTypeList><PublicationType UI="D016449">Randomized Controlled Trial</PublicationType></PublicationTypeList>
  </Article></MedlineCitation></PubmedArticle></PubmedArticleSet>`;
  const [a] = parseArticles(xml);
  assert.equal(a.pmid, "40000001");
  assert.equal(a.title, "Conservative oxygen & children");
  assert.equal(a.journal, "Pediatr Crit Care Med");
  assert.equal(a.abstract, "OBJECTIVE: To test. RESULTS: Lower mortality.");
  assert.equal(designOf(a.types), "Ensaio aleatorizado");
});

test("fecho do dia junta escala, primeiro compromisso e tarefas", () => {
  const msg = composeEvening(
    "2026-11-24",
    [
      { title: "Banco P", start_at: "2026-11-25T09:00:00Z", all_day: false, calendar: "Family" },
      { title: "Banco M noite", start_at: "2026-11-25T00:00:00Z", all_day: true, calendar: "Family" },
      { title: "Reunião de serviço", start_at: "2026-11-25T14:00:00Z", all_day: false, calendar: "Calendário" },
      { title: "Jantar", start_at: "2026-11-25T20:00:00Z", all_day: false, calendar: "Family" },
    ],
    [],
    [
      { id: "a:1", source: "app", title: "x", due: "2026-11-24", priority: "media" },
      { id: "a:2", source: "app", title: "y", due: "2026-11-25", priority: "media" },
    ],
    [],
  );
  assert.equal(
    msg.body,
    "Amanhã: Banco P às 09:00. Primeiro compromisso às 14:00 (Reunião de serviço). ⚠️ Amanhã estão os dois de banco (Michele à noite): vê quem fica com os miúdos. Também: 🎉 Jantar às 20:00. Por fechar hoje: 1 tarefa. Para amanhã: 1 tarefa.",
  );
});

test("destaques ignoram rotinas e juntam feriados", async () => {
  const { pickHighlights } = await import("./highlights.js");
  const ev = (title: string, date: string, calendar = "Family", hospital = false) => ({ title, start: `${date}T10:00:00Z`, allDay: false, calendar, date, hospital });
  const out = pickHighlights([
    ev("Pai Natação", "2026-11-27"),
    ev("Pai Natação", "2026-12-04"),
    ev("Festa Natal SRVS", "2026-12-07"),
    ev("FERIADO", "2026-12-01", "Calendário", true),
    ev("Restauração da Independência", "2026-12-01", "Feriados de Portugal"),
    ev("projeto ped csp", "2026-11-26", "Calendário", true),
    ev("Banco P noite", "2026-11-26"),
    ev("🏔 6 Cascatas Trail Running", "2026-11-29", "Dorsal · Malte Runners"),
  ]);
  assert.deepEqual(out.map((h) => `${h.kind}:${h.title}`), [
    "reuniao:projeto ped csp",
    "prova:🏔 6 Cascatas Trail Running",
    "feriado:Restauração da Independência",
    "festa:Festa Natal SRVS",
  ]);
});

import { findConflicts } from "./conflicts.js";

test("conflitos: os dois de banco no mesmo período", () => {
  const c = findConflicts(
    [
      { date: "2026-12-05", who: "P", kind: "24h" },
      { date: "2026-12-05", who: "M", kind: "noite" },
      { date: "2026-12-07", who: "P", kind: "dia" },
      { date: "2026-12-07", who: "M", kind: "noite" },
    ],
    [
      { title: "Mafalda Inglês", start: "2026-12-05T21:00", end: "2026-12-05T22:00" },
      { title: "PL Michele", start: "2026-12-05T21:00", end: "2026-12-05T22:00" },
    ],
    "2026-12-01",
    "2026-12-31",
  );
  assert.equal(c.length, 1);
  assert.equal(c[0].date, "2026-12-05");
  assert.equal(c[0].start, "2026-12-05T20:00");
  assert.equal(c[0].end, "2026-12-06T08:00");
  assert.deepEqual(c[0].events, ["Mafalda Inglês 21:00"]);
});

test("conflitos: noite do Pedro e dia da Michele no dia seguinte não se sobrepõem", () => {
  const c = findConflicts([{ date: "2026-12-05", who: "P", kind: "noite" }, { date: "2026-12-06", who: "M", kind: "dia" }], [], "2026-12-01", "2026-12-31");
  assert.equal(c.length, 0);
});

test("prazos na notificação da véspera", () => {
  assert.equal(deadlineLine("2026-12-01", [{ title: "Seguro do carro", due: "2026-12-02" }, { title: "IUC", due: "2026-12-08" }]), "📌 Seguro do carro amanhã; IUC daqui a 7 dias.");
});

test("lê feeds RSS de notícias", async () => {
  const { parseFeed } = await import("./sources/news.js");
  const rss = `<rss><channel><item><title><![CDATA[Governo aprova &amp; orçamento]]></title><link>https://www.rtp.pt/noticias/x</link>
    <description><![CDATA[ <img src="a.jpg"/> Texto da notícia. ]]></description><pubDate>Fri, 04 Dec 2026 13:27:11 GMT</pubDate></item>
    <item><title>Sem ligação</title><link>javascript:x</link></item></channel></rss>`;
  assert.deepEqual(parseFeed(rss, "RTP"), [
    { source: "RTP", title: "Governo aprova & orçamento", description: "Texto da notícia.", link: "https://www.rtp.pt/noticias/x", date: "2026-12-04T13:27:11.000Z" },
  ]);
  const g = parseFeed(`<item><title>Demitiu-se responsável na APA - Público</title><link>https://news.google.com/rss/articles/abc</link></item>`, "Google Notícias");
  assert.equal(g[0].title, "Demitiu-se responsável na APA");
  assert.equal(g[0].source, "Público");
});
