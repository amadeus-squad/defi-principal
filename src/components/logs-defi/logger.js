export const VERSION = "1.0.0";

const DEMO_FAILURES = {
  panier: { level: "CRITICAL", message: "Échec simulé du rendu du panier" },
  promise: { level: "ERROR", message: "Rejet simulé d’une promesse de paiement" },
  http: { level: "ERROR", component: "api", message: "Réponse HTTP en échec pendant la simulation" },
  network: { level: "CRITICAL", component: "api", message: "Serveur de simulation injoignable" },
};

export function normalizeApiBase(apiBase) {
  return String(apiBase || "/api").replace(/\/+$/, "");
}

export function recordDemoFailure(kind, apiBase, status) {
  const { level, component = kind, message } = DEMO_FAILURES[kind];
  const entry = {
    id: crypto.randomUUID().slice(0, 8),
    ts: new Date().toISOString(),
    level,
    component,
    message,
    route: "/logs",
    version: VERSION,
    status,
  };

  void fetch(`${normalizeApiBase(apiBase)}/log`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(entry),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
  }).catch(() => undefined);

  return entry;
}
