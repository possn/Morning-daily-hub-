// Lista de compras: secções e classificação automática pelo nome (sem IA).
export type ShopItem = { id: string; text: string; section: string; added_by: "P" | "M"; done_at: string | null; created_at: string };

export const SECTIONS: { key: string; label: string; icon: string; words: RegExp }[] = [
  { key: "frescos", label: "Fruta e legumes", icon: "🥬", words: /\b(fruta|ma[cç][aã]s?|banana|laranja|pera|uvas?|morango|kiwi|lim[aã]o|abacate|ananas|mel[aã]o|melancia|mirtilo|framboesa|tomate|alface|cebola|alho|batata|cenoura|courgette|curgete|pepino|piment[aã]o|br[oó]colos?|couve|espinafre|cogumelos?|legumes|salada|r[uú]cula|abóbora|ab[oó]bora|feij[aã]o verde|ervilhas? frescas|coentros|salsa|manjeric[aã]o|gengibre)/i },
  { key: "talho", label: "Talho e peixe", icon: "🥩", words: /\b(carne|frango|peru|porco|vaca|novilho|bife|febras?|costeletas?|picad[ao]|hamb[uú]rguer|salsichas?|fiambre|presunto|chouri[cç]o|bacon|peixe|salm[aã]o|bacalhau|pescada|dourada|robalo|atum fresco|camar[aã]o|polvo|lulas?)/i },
  { key: "laticinios", label: "Laticínios e ovos", icon: "🥛", words: /\b(leite|iogurtes?|queijo|manteiga|natas|requeij[aã]o|ovos?|kefir|mozzarella|ricota|skyr)/i },
  { key: "padaria", label: "Padaria", icon: "🥖", words: /\b(p[aã]o|p[aã]es|baguete|tostas?|croissant|bolos?|broa|wraps?|tortilhas?)/i },
  { key: "congelados", label: "Congelados", icon: "🧊", words: /\b(congelad|gelados?|douradinhos|pizza)/i },
  { key: "bebidas", label: "Bebidas", icon: "🧃", words: /\b([aá]gua|sumos?|vinho|cerveja|refrigerante|coca|caf[eé]|ch[aá]|bebida)/i },
  { key: "casa", label: "Casa e limpeza", icon: "🧽", words: /\b(detergente|lix[ií]via|sacos? do lixo|papel (de )?cozinha|papel higi[eé]nico|esponjas?|amaciador|guardanapos|pratos|limpa|pilhas|l[aâ]mpada|alum[ií]nio|pel[ií]cula|velas?)/i },
  { key: "higiene", label: "Higiene", icon: "🧴", words: /\b(champ[oô]|gel de banho|sabonete|pasta de dentes|escova|desodorizante|fraldas|toalhitas|cotonetes|creme|protetor solar|penso higi[eé]nico|tamp[oõ]es|l[aâ]minas)/i },
  { key: "farmacia", label: "Farmácia", icon: "💊", words: /\b(ben-?u-?ron|paracetamol|ibuprofeno|brufen|farm[aá]cia|xarope|soro|pensos?|term[oó]metro|vitamina|medicamento|comprimidos)/i },
  { key: "mercearia", label: "Mercearia", icon: "🥫", words: /\b(arroz|massa|esparguete|farinha|a[cç][uú]car|sal\b|azeite|[oó]leo|vinagre|atum|salsichas em lata|feij[aã]o|gr[aã]o|lentilhas|cereais|aveia|bolachas?|chocolate|compota|mel\b|molho|ketchup|maionese|mostarda|especiarias|caldo|frutos secos|nozes|am[eê]ndoas|conservas?|enlatad|tomate pelado|polpa)/i },
  { key: "outros", label: "Outros", icon: "🛒", words: /$^/ },
];

export function sectionOf(text: string): string {
  return SECTIONS.find((s) => s.words.test(text))?.key ?? "outros";
}

/** Agrupa por secção (na ordem de um supermercado) com os comprados no fim de cada uma. */
const ORDER = ["frescos", "padaria", "talho", "laticinios", "mercearia", "congelados", "bebidas", "casa", "higiene", "farmacia", "outros"];

export function grouped(items: ShopItem[]): { key: string; label: string; icon: string; items: ShopItem[] }[] {
  return [...SECTIONS].sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key)).map((s) => ({
    ...s,
    items: items
      .filter((i) => (SECTIONS.some((x) => x.key === i.section) ? i.section : "outros") === s.key)
      .sort((a, b) => Number(!!a.done_at) - Number(!!b.done_at) || a.created_at.localeCompare(b.created_at)),
  })).filter((g) => g.items.length);
}

const escH = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Cartão da lista (o mesmo na app e na página da Michele). `me` é quem está a ver. */
export function shopCard(items: ShopItem[], me: "P" | "M", msg = ""): string {
  const open = items.filter((i) => !i.done_at).length;
  const done = items.length - open;
  const other = me === "P" ? "Michele" : "Pedro";
  return `
    <section class="card shop">
      <h2>Lista de compras ${open ? `<span class="count">${open}</span>` : ""}</h2>
      <form class="task-add shop-add" data-form="shop" autocomplete="off">
        <input name="text" type="text" maxlength="120" placeholder="Adicionar (ex.: leite, pão)" aria-label="Adicionar à lista" enterkeyhint="done" />
        <button class="tbtn add" type="submit" aria-label="Adicionar">+</button>
      </form>
      ${
        items.length === 0
          ? `<p class="empty">Lista vazia.</p>`
          : grouped(items)
              .map(
                (g) => `
        <h3 class="shop-sec"><span aria-hidden="true">${g.icon}</span> ${escH(g.label)}</h3>
        <ul class="shop-list">${g.items
          .map(
            (i) => `
          <li><button class="shop-item${i.done_at ? " done" : ""}" data-shop="${escH(i.id)}" aria-pressed="${!!i.done_at}">
            <span class="box" aria-hidden="true"></span>
            <span class="shop-text">${escH(i.text)}</span>
            ${i.added_by !== me ? `<span class="by" title="Adicionado por ${other}">${other.charAt(0)}</span>` : ""}
          </button></li>`,
          )
          .join("")}</ul>`,
              )
              .join("")
      }
      ${done ? `<p class="act"><button class="link" data-action="shop-clear">Limpar comprados (${done})</button></p>` : ""}
      ${msg ? `<p class="act err">${escH(msg)}</p>` : ""}
    </section>`;
}
