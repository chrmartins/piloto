const FALLBACK = "versão indisponível";

/**
 * Busca /health e escreve a versão no elemento.
 * Estados: loading (antes do fetch), sucesso ("v1.0.0") e erro/fallback.
 * @param {HTMLElement} el
 * @param {typeof fetch} [fetchFn]
 */
export async function renderVersion(el, fetchFn = fetch) {
  el.textContent = "carregando versão…";
  try {
    const res = await fetchFn("/health");
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    if (typeof data?.version !== "string" || data.version === "") {
      throw new Error("versão ausente");
    }
    el.textContent = `v${data.version}`;
  } catch {
    el.textContent = FALLBACK;
  }
}

const target = typeof document !== "undefined" && document.getElementById("version");
if (target) renderVersion(target);
