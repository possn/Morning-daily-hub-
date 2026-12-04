import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseSpoken } from "../../web/src/voz.js";

const today = "2026-12-04"; // sexta-feira

test("tarefa com data falada", () => {
  assert.deepEqual(parseSpoken("Amanhã ligar ao seguro", today), { kind: "task", title: "Ligar ao seguro", due: "2026-12-05", priority: "media" });
  assert.deepEqual(parseSpoken("lembra-me de marcar o dentista na segunda-feira", today), { kind: "task", title: "Marcar o dentista", due: "2026-12-07", priority: "media" });
  assert.deepEqual(parseSpoken("pagar o IUC até dia 20, urgente", today), { kind: "task", title: "Pagar o IUC", due: "2026-12-20", priority: "alta" });
  assert.deepEqual(parseSpoken("renovar cartão dia 3 de janeiro", today), { kind: "task", title: "Renovar cartão", due: "2027-01-03", priority: "media" });
  assert.deepEqual(parseSpoken("sexta levar o carro à revisão", today), { kind: "task", title: "Levar o carro à revisão", due: "2026-12-11", priority: "media" });
  assert.deepEqual(parseSpoken("responder à escola", today), { kind: "task", title: "Responder à escola", due: undefined, priority: "media" });
});

test("compras por voz", () => {
  assert.deepEqual(parseSpoken("Comprar leite, pão e ovos", today), { kind: "shop", items: ["Leite", "Pão", "Ovos"] });
  assert.deepEqual(parseSpoken("põe na lista de compras um detergente mais papel higiénico", today), { kind: "shop", items: ["Detergente", "Papel higiénico"] });
});

test("vazio não cria nada", () => {
  assert.equal(parseSpoken("  ", today), null);
  assert.equal(parseSpoken("amanhã", today), null);
});

test("cópias na função são iguais às da app", () => {
  for (const f of ["voz.ts", "shopping.ts"]) {
    assert.equal(readFileSync(new URL(`../../supabase/functions/nova-tarefa/${f}`, import.meta.url), "utf8"), readFileSync(new URL(`../../web/src/${f}`, import.meta.url), "utf8"));
  }
});
