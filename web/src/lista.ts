// Página da lista de compras para a Michele: sem conta, só com a ligação (token no #).
import "./styles.css";
import { sectionOf, shopCard, type ShopItem } from "./shopping";

const FN = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/compras`;
const app = document.getElementById("app")!;

function token(): string {
  const h = location.hash.slice(1);
  try {
    if (h) localStorage.setItem("dh:lista", h);
    return h || localStorage.getItem("dh:lista") || "";
  } catch {
    return h;
  }
}
const T = token();
let items: ShopItem[] = [];
let msg = "";

async function call(method: "GET" | "POST", body?: unknown) {
  const r = await fetch(`${FN}?t=${encodeURIComponent(T)}`, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Error(r.status === 401 ? "Ligação inválida. Pede uma nova ao Pedro." : "Sem ligação. Tenta de novo.");
  return r.json();
}

function render() {
  app.innerHTML = `
    <main class="wrap lista">
      <header class="lista-head"><p class="eyebrow">Daily Hub</p><h1>Compras</h1></header>
      ${shopCard(items, "M", msg)}
      <p class="muted small center">Toca num item para o riscar. A lista é a mesma do Pedro.</p>
    </main>`;
}

async function load() {
  try {
    items = (await call("GET")).items ?? [];
    msg = "";
  } catch (e) {
    msg = (e as Error).message;
  }
  render();
}

app.addEventListener("click", async (ev) => {
  const t = (ev.target as HTMLElement).closest<HTMLElement>("[data-shop],[data-action]");
  if (!t) return;
  try {
    if (t.dataset.shop) {
      const id = t.dataset.shop;
      items = items.map((i) => (i.id === id ? { ...i, done_at: i.done_at ? null : new Date().toISOString() } : i));
      render();
      await call("POST", { op: "toggle", id });
    } else if (t.dataset.action === "shop-clear") {
      items = items.filter((i) => !i.done_at);
      render();
      await call("POST", { op: "clear" });
    }
  } catch (e) {
    msg = (e as Error).message;
    render();
  }
});

app.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const form = ev.target as HTMLFormElement;
  const text = String(new FormData(form).get("text") ?? "").trim();
  if (!text) return;
  try {
    const { item } = await call("POST", { op: "add", text, section: sectionOf(text) });
    items = [...items, item];
    msg = "";
  } catch (e) {
    msg = (e as Error).message;
  }
  render();
  document.querySelector<HTMLInputElement>('form[data-form="shop"] input')?.focus();
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") void load();
});

if (!T) app.innerHTML = `<main class="wrap lista"><p class="empty">Abre a ligação que o Pedro partilhou.</p></main>`;
else void load();
