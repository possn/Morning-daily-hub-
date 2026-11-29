import { defineConfig } from "vite";

// base relativa: funciona em https://<user>.github.io/<repo>/ e em qualquer outro alojamento.
// Duas páginas: a app (index.html) e a lista de compras partilhada (lista.html).
export default defineConfig({
  base: "./",
  build: { rollupOptions: { input: { main: "index.html", lista: "lista.html" } } },
});
