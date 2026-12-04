// As 5 notícias mais importantes do dia: títulos dos feeds RSS públicos de jornais portugueses e internacionais,
// escolhidos e resumidos pela IA (só a partir do título e da descrição do feed; não inventa factos).
// Nenhum dado pessoal sai do job aqui.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { config } from "../config.js";
import type { NewsItem } from "../types.js";

export const FEEDS: { source: string; url: string }[] = [
  { source: "RTP", url: "https://www.rtp.pt/noticias/rss" },
  { source: "Público", url: "https://feeds.feedburner.com/PublicoRSS" },
  { source: "Observador", url: "https://observador.pt/feed/" },
  { source: "Google Notícias", url: "https://news.google.com/rss?hl=pt-PT&gl=PT&ceid=PT:pt-150" },
  { source: "BBC", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
];

export type FeedItem = { source: string; title: string; description: string; link: string; date?: string };

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

const tag = (block: string, name: string) => {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? decode(m[1]) : "";
};

/** Lê os itens de um feed RSS. */
export function parseFeed(xml: string, source: string): FeedItem[] {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].flatMap(([block]) => {
    let title = tag(block, "title");
    const link = tag(block, "link").replace(/\s/g, "");
    if (!title || !/^https:\/\//.test(link)) return [];
    let src = source;
    // O Google Notícias junta o jornal ao título: "… - Público".
    if (source === "Google Notícias") {
      const m = title.match(/^(.*) - ([^-]{2,40})$/);
      if (m) [title, src] = [m[1].trim(), m[2].trim()];
    }
    const pub = tag(block, "pubDate");
    const t = pub ? Date.parse(pub) : NaN;
    return [{ source: src, title: title.slice(0, 220), description: tag(block, "description").slice(0, 300), link, ...(isNaN(t) ? {} : { date: new Date(t).toISOString() }) }];
  });
}

async function getFeed(url: string): Promise<string> {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(10_000), headers: { "user-agent": "daily-hub (RSS)" } });
      if (res.ok) return await res.text();
      if (res.status < 500) throw new Error(`HTTP ${res.status}`);
    } catch (e) {
      if (i === 2 || /HTTP 4/.test((e as Error).message)) throw e;
    }
    await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
  }
  throw new Error("indisponível");
}

const Pick = z.object({
  items: z.array(
    z.object({
      ref: z.string().describe("O ref da notícia escolhida"),
      title: z.string().describe("Título curto em português europeu, máx. 90 caracteres, factual"),
      summary: z.string().describe("Uma frase com o essencial, só com o que está no título e na descrição; não inventes factos"),
    }),
  ).describe("As 5 notícias mais importantes do dia, por ordem, sem repetir o mesmo acontecimento"),
});

/** Últimas ~24 h dos feeds; a IA escolhe as 5 mais importantes. Sem IA: as primeiras do Google Notícias / RTP. */
export async function fetchNews(): Promise<NewsItem[]> {
  const results = await Promise.allSettled(FEEDS.map(async (f) => parseFeed(await getFeed(f.url), f.source).slice(0, 25)));
  results.forEach((r, i) => r.status === "rejected" && console.warn(`[notícias] ${FEEDS[i].source}: ${(r.reason as Error).message}`));
  const since = Date.now() - 30 * 3600e3;
  const all = results
    .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .filter((x) => !x.date || Date.parse(x.date) >= since);
  if (!all.length) throw new Error("nenhum feed respondeu");

  const fallback = () =>
    all.slice(0, 5).map((x) => ({ title: x.title, summary: x.description.slice(0, 200), source: x.source, link: x.link }));
  if (!config.anthropicKey) return fallback();

  const refs = new Map(all.map((x, i) => [`n${i}`, x]));
  try {
    const client = new Anthropic({ apiKey: config.anthropicKey });
    const res = await client.beta.messages.parse({
      model: config.model,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(Pick) },
      system:
        "Escolhes as 5 notícias mais importantes do dia para um leitor em Portugal: primeiro o que tem mais impacto " +
        "(política nacional, economia, saúde pública, segurança, grandes acontecimentos internacionais), depois o resto. " +
        "Evita desporto, celebridades, opinião, conteúdo patrocinado e notícias repetidas entre jornais. " +
        "Escreve em português europeu, tom neutro, usando só a informação dada.",
      messages: [{ role: "user", content: JSON.stringify([...refs].map(([ref, x]) => ({ ref, fonte: x.source, titulo: x.title, descricao: x.description }))) }],
    });
    const picked = (res.parsed_output?.items ?? []).flatMap((p) => {
      const x = refs.get(p.ref);
      return x ? [{ title: p.title.slice(0, 140), summary: p.summary.slice(0, 300), source: x.source, link: x.link }] : [];
    });
    if (picked.length) return picked.slice(0, 5);
  } catch (err) {
    console.error("[notícias] IA falhou:", (err as Error).message);
  }
  return fallback();
}
