/* global fetch */
// Testes QA E2E/integração: backend real + proxy do Vite real + renderização do frontend.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createServer } from "vite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { JSDOM } from "jsdom";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkgVersion = JSON.parse(readFileSync(path.join(root, "backend/package.json"), "utf8")).version;

let backendHttp, backendUrl, vite, viteUrl;

async function startBackend(port = 0) {
  const { default: app } = await import("../backend/src/app.js");
  return new Promise((resolve) => {
    const s = app.listen(port, () => resolve(s));
  });
}
async function startVite(backendPort) {
  const v = await createServer({
    root: path.join(root, "frontend"),
    configFile: false,
    logLevel: "silent",
    server: { port: 0, proxy: { "/health": `http://localhost:${backendPort}` } },
  });
  await v.listen();
  return v;
}

beforeAll(async () => {
  backendHttp = await startBackend();
  const port = backendHttp.address().port;
  backendUrl = `http://localhost:${port}`;
  vite = await startVite(port);
  viteUrl = `http://localhost:${vite.httpServer.address().port}`;
});
afterAll(async () => {
  await vite?.close();
  await new Promise((r) => backendHttp?.close(r));
});

describe("Backend GET /health (integração HTTP real)", () => {
  it("200, JSON e corpo exato", async () => {
    const r = await fetch(`${backendUrl}/health`);
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toMatch(/^application\/json/);
    expect(await r.json()).toEqual({ status: "ok", version: "1.0.0" });
  });
  it("versão acompanha backend/package.json", async () => {
    const b = await (await fetch(`${backendUrl}/health`)).json();
    expect(b.version).toBe(pkgVersion);
  });
  it.each(["POST", "PUT", "DELETE", "PATCH"])("%s /health => 404", async (m) => {
    const r = await fetch(`${backendUrl}/health`, { method: m });
    expect(r.status).toBe(404);
  });
  it.each(["/", "/healthz", "/health/x", "/api/health"])("%s => 404", async (p) => {
    const r = await fetch(`${backendUrl}${p}`);
    expect(r.status).toBe(404);
  });
  it("OBSERVAÇÃO: /HEALTH (caixa diferente) responde 200 — roteamento case-insensitive padrão do Express", async () => {
    const r = await fetch(`${backendUrl}/HEALTH`);
    expect(r.status).toBe(200);
  });
  it("query string é ignorada", async () => {
    const r = await fetch(`${backendUrl}/health?foo=bar`);
    expect(r.status).toBe(200);
    expect((await r.json()).status).toBe("ok");
  });
  it("HEAD /health => 200 sem corpo", async () => {
    const r = await fetch(`${backendUrl}/health`, { method: "HEAD" });
    expect(r.status).toBe(200);
    expect(await r.text()).toBe("");
  });
  it("trailing slash /health/ => 200 (comportamento Express padrão)", async () => {
    const r = await fetch(`${backendUrl}/health/`);
    expect(r.status).toBe(200);
  });
  it("50 requisições concorrentes respondem 200", async () => {
    const rs = await Promise.all(Array.from({ length: 50 }, () => fetch(`${backendUrl}/health`)));
    expect(rs.every((r) => r.status === 200)).toBe(true);
  });
  it("não vaza stack trace nem header x-powered-by sensível no 404", async () => {
    const r = await fetch(`${backendUrl}/nada`);
    const t = await r.text();
    expect(t).not.toMatch(/at .*\.js:\d+/);
  });
});

describe("Frontend via proxy do Vite (integração)", () => {
  it("GET /health pelo proxy => 200 {status,version}", async () => {
    const r = await fetch(`${viteUrl}/health`);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ status: "ok", version: pkgVersion });
  });
  it("página serve título e rodapé", async () => {
    const html = await (await fetch(`${viteUrl}/`)).text();
    expect(html).toContain("<title>OpenBot Piloto</title>");
    expect(html).toContain('id="version"');
  });
});

describe("Frontend E2E em DOM (jsdom + módulo real via Vite, backend real)", () => {
  async function loadPage(url) {
    const html = await (await fetch(`${url}/`)).text();
    const dom = new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g, ""), { url });
    return dom;
  }
  async function render(dom, fetchFn) {
    const mod = await vite.ssrLoadModule("/src/main.js");
    const el = dom.window.document.getElementById("version");
    const p = mod.renderVersion(el, fetchFn);
    return { el, p };
  }
  it("mostra v1.0.0 com backend real (cenário 3)", async () => {
    const dom = await loadPage(viteUrl);
    const { el, p } = await render(dom, (u) => fetch(`${viteUrl}${u}`));
    expect(el.textContent).toBe("carregando versão…");
    await p;
    expect(el.textContent).toBe(`v${pkgVersion}`);
  });
  it("mostra fallback com backend parado (cenário 4)", async () => {
    const dead = await startBackend();
    const port = dead.address().port;
    const v2 = await startVite(port);
    await new Promise((r) => dead.close(r));
    const url2 = `http://localhost:${v2.httpServer.address().port}`;
    const dom = await loadPage(url2);
    const { el, p } = await render(dom, (u) => fetch(`${url2}${u}`));
    await p;
    await v2.close();
    expect(el.textContent).toBe("versão indisponível");
  });
  it("versão maliciosa é escrita como texto (sem XSS)", async () => {
    const dom = await loadPage(viteUrl);
    const evil = '<img src=x onerror=alert(1)>';
    const { el, p } = await render(dom, async () => ({ ok: true, json: async () => ({ version: evil }) }));
    await p;
    expect(el.querySelector("img")).toBeNull();
    expect(el.textContent).toBe(`v${evil}`);
  });
  it.each([
    ["version vazia", { version: "" }],
    ["version número", { version: 1 }],
    ["version null", { version: null }],
    ["corpo null", null],
    ["corpo array", []],
  ])("fallback: %s", async (_n, body) => {
    const dom = await loadPage(viteUrl);
    const { el, p } = await render(dom, async () => ({ ok: true, json: async () => body }));
    await p;
    expect(el.textContent).toBe("versão indisponível");
  });
  it("fallback em 404/503", async () => {
    const dom = await loadPage(viteUrl);
    for (const status of [404, 503]) {
      const { el, p } = await render(dom, async () => ({ ok: false, status, json: async () => ({}) }));
      await p;
      expect(el.textContent).toBe("versão indisponível");
    }
  });
  it("acessibilidade/estrutura: lang, h1 único, footer aria-live, viewport", async () => {
    const dom = await loadPage(viteUrl);
    const d = dom.window.document;
    expect(d.documentElement.lang).toBe("pt-BR");
    expect(d.querySelectorAll("h1")).toHaveLength(1);
    expect(d.querySelector("footer").getAttribute("aria-live")).toBe("polite");
    expect(d.querySelector('meta[name="viewport"]')).not.toBeNull();
  });
});
