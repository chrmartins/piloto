import { describe, it, expect, beforeEach } from "vitest";
import html from "../index.html?raw";
import { renderVersion } from "../src/main.js";

const ok = (body) => async () => ({ ok: true, json: async () => body });

describe("página", () => {
  beforeEach(() => {
    document.documentElement.innerHTML = html.replace(/<script[\s\S]*?<\/script>/g, "");
  });

  it("tem o título OpenBot Piloto", () => {
    expect(document.querySelector("h1").textContent).toBe("OpenBot Piloto");
  });

  it("mostra a versão no sucesso", async () => {
    const el = document.getElementById("version");
    await renderVersion(el, ok({ status: "ok", version: "1.0.0" }));
    expect(el.textContent).toContain("v1.0.0");
  });

  it("mostra loading enquanto aguarda", async () => {
    const el = document.getElementById("version");
    const p = renderVersion(el, () => new Promise(() => {}));
    expect(el.textContent).toBe("carregando versão…");
    void p;
  });

  it("mostra fallback em erro de rede", async () => {
    const el = document.getElementById("version");
    await renderVersion(el, async () => { throw new Error("offline"); });
    expect(el.textContent).toBe("versão indisponível");
  });

  it("mostra fallback em status não 2xx", async () => {
    const el = document.getElementById("version");
    await renderVersion(el, async () => ({ ok: false, status: 500, json: async () => ({}) }));
    expect(el.textContent).toBe("versão indisponível");
  });

  it("mostra fallback com JSON inválido ou sem versão", async () => {
    const el = document.getElementById("version");
    await renderVersion(el, async () => ({ ok: true, json: async () => { throw new SyntaxError("x"); } }));
    expect(el.textContent).toBe("versão indisponível");
    await renderVersion(el, ok({ status: "ok" }));
    expect(el.textContent).toBe("versão indisponível");
  });
});
