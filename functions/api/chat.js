// Cloudflare Pages Function : POST /api/chat
// Rôle : reprendre exactement la logique de l'application (consignes + fiches + gabarits)
// et appeler Gemini avec une clé secrète qui reste côté serveur.
// L'application (public/index.html) n'est pas modifiée : elle appelle déjà /api/chat.

import CONTENT from "../../src/content.js";

const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
const reply = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: JSON_HEADERS });

// Même nettoyage que dans l'application
const clean = (s, n) =>
  String(s ?? "")
    .replace(/[\u0000-\u001f\u007f<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, n || 500);

const corpus = (c) => c.fiches.map((f) => "## " + f.t + "\n" + f.x).join("\n\n");

// Construit (consigne système, message utilisateur, limite de sortie) comme le fait l'application
function build(body) {
  const lang = body.lang === "en" ? "en" : "fr";
  const C = CONTENT[lang];
  const kind = body.kind;

  if (kind === "chat") {
    const q = clean(body.q);
    if (!q) return null;
    const hist = (Array.isArray(body.h) ? body.h : [])
      .slice(-6)
      .filter((m) => m && (m.r === "u" || m.r === "a"))
      .map((m) => ({ r: m.r, t: clean(m.t, 600) }));
    const h = hist.map((m) => (m.r === "u" ? C.roles[0] : C.roles[1]) + " : " + m.t).join("\n");
    return {
      system: C.rules + corpus(C),
      prompt: "<historique>\n" + h + "\n</historique>\n<question>" + q + "</question>\n\n" + C.ask,
      max: 2048,
    };
  }

  if (kind === "kit") {
    const th = clean(body.th, 200), pu = clean(body.pu, 200), du = clean(body.du, 200);
    if (!C.fiches.some((f) => f.t === th) || !C.publics.includes(pu) || !C.durees.includes(du)) return null;
    return {
      system: C.rules + corpus(C),
      prompt: C.kit.replace("{th}", () => th).replace("{pu}", () => pu).replace("{du}", () => du),
      max: 3072,
    };
  }

  if (kind === "visual") {
    const th = clean(body.th, 200), st = clean(body.st, 200), msg = clean(body.msg, 100);
    if (!C.fiches.some((f) => f.t === th) || !C.styles.includes(st)) return null;
    return {
      system: C.vrules + corpus(C),
      prompt: C.visual.replace("{th}", () => th).replace("{st}", () => st).replace("{msg}", () => msg || C.nomsg),
      max: 8192,
    };
  }

  return null;
}

export async function onRequestPost({ request, env }) {
  if (!env.GEMINI_API_KEY) return reply({ error: "not_configured" }, 503);

  // Protection simple : refuser les appels venant d'un autre site
  const origin = request.headers.get("Origin");
  if (origin) {
    try {
      if (new URL(origin).host !== new URL(request.url).host) return reply({ error: "forbidden" }, 403);
    } catch (e) {
      return reply({ error: "forbidden" }, 403);
    }
  }

  let body;
  try {
    const raw = await request.text();
    if (raw.length > 20000) return reply({ error: "too_large" }, 413);
    body = JSON.parse(raw);
  } catch (e) {
    return reply({ error: "bad_request" }, 400);
  }

  const built = build(body || {});
  if (!built) return reply({ error: "bad_request" }, 400);

  const model = (env.GEMINI_MODEL || "gemini-2.5-flash").trim();
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent";

  let r;
  try {
    r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: built.system }] },
        contents: [{ role: "user", parts: [{ text: built.prompt }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: built.max },
      }),
    });
  } catch (e) {
    return reply({ error: "upstream_unreachable" }, 502);
  }

  if (r.status === 429) return reply({ error: "rate_limited" }, 429);
  if (!r.ok) return reply({ error: "upstream_error", status: r.status }, 502);

  let data;
  try {
    data = await r.json();
  } catch (e) {
    return reply({ error: "upstream_error" }, 502);
  }

  const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
  const text = Array.isArray(parts) ? parts.map((p) => (p && typeof p.text === "string" ? p.text : "")).join("") : "";
  if (!text.trim()) return reply({ error: "empty_answer" }, 502);

  return reply({ text });
}

// Toute autre méthode que POST
export async function onRequest() {
  return reply({ error: "method_not_allowed" }, 405);
}

// DIAGNOSTIC TEMPORAIRE : GET /api/chat
export async function onRequestGet({ env }) {
  const out = {
    key_present: !!env.GEMINI_API_KEY,
    model: (env.GEMINI_MODEL || "gemini-2.5-flash").trim(),
  };
  if (!env.GEMINI_API_KEY) return reply(out);
  try {
    const r = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
        encodeURIComponent(out.model) + ":generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: "Dis bonjour" }] }],
          generationConfig: { maxOutputTokens: 50 },
        }),
      }
    );
    out.gemini_status = r.status;
    const d = await r.json().catch(() => ({}));
    out.gemini_message = d.error ? d.error.message : "ok";
  } catch (e) {
    out.gemini_message = "unreachable";
  }
  return reply(out);
}
