export const VERSION = "1.0.0";

// Capturé AVANT le wrapper de fetch, pour ne pas boucler à l'infini
let nativeFetch =
  typeof window !== "undefined" && typeof window.fetch === "function"
    ? window.fetch.bind(window)
    : fetch;

const newId = () => Math.random().toString(16).slice(2, 8);

let currentApiBase = "/api";
let handlersInstalled = false;

export function normalizeApiBase(apiBase) {
  return String(apiBase || "/api").replace(/\/+$/, "");
}

export function log(level, component, message, extra = {}) {
  const { apiBase, ...rest } = extra;
  const base = normalizeApiBase(apiBase || currentApiBase);
  const entry = {
    id: newId(),
    ts: new Date().toISOString(),
    level,
    component,
    message: String(message),
    route: typeof window !== "undefined" ? window.location.pathname : "",
    version: VERSION,
    userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
    ...rest,
  };
  const sendFetch =
    typeof window !== "undefined" &&
    !handlersInstalled &&
    typeof window.fetch === "function"
      ? window.fetch.bind(window)
      : nativeFetch;
  sendFetch(`${base}/log`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(entry),
    keepalive: true,
  }).catch(() => {});
  return entry; // l'id sert de référence « ERR-xxxxxx »
}

export function installLogHandlers(options = {}) {
  if (options.apiBase) {
    currentApiBase = normalizeApiBase(options.apiBase);
  }
  if (typeof window === "undefined" || handlersInstalled) return;
  handlersInstalled = true;
  nativeFetch = window.fetch.bind(window);

  window.addEventListener("error", (e) =>
    log("ERROR", "global", e.message, { stack: e.error?.stack })
  );
  window.addEventListener("unhandledrejection", (e) =>
    log("ERROR", "promise", e.reason?.message || e.reason, {
      stack: e.reason?.stack,
    })
  );

  window.fetch = async (...args) => {
    const requestId = newId();
    const url = typeof args[0] === "string" ? args[0] : args[0]?.url || "";
    const logEndpoint = `${currentApiBase}/log`;
    try {
      const res = await nativeFetch(...args);
      if (!res.ok && !url.startsWith(logEndpoint)) {
        log("ERROR", "api", `HTTP ${res.status} sur ${url}`, {
          status: res.status,
          requestId,
        });
      }
      return res;
    } catch (err) {
      log("CRITICAL", "api", `Réseau injoignable : ${url}`, {
        stack: err.stack,
        requestId,
      });
      throw err;
    }
  };
}
