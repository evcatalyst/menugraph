// Ask handler for the Worker. Same request and response shape as the Netlify function.
// Secret and model values are read from bindings by name. This file never logs them.

const JSON_HEADERS = {
  "Access-Control-Allow-Headers": "Content-Type, X-Menugraph-Ask-Secret, X-Menugraph-Ask-Secret-Hash",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json; charset=utf-8",
  "X-Robots-Tag": "noindex, nofollow",
};

const DEFAULT_ASK_SECRET_HASH = "8f388ed94f5ff3d417b9b3f897bf9fc4d56a2d0dd6778905d8440a938558d30a";
const rateBuckets = new Map();

function cleanValue(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function json(status, payload, extraHeaders = {}) {
  return new Response(status === 204 ? null : JSON.stringify(payload), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders },
  });
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(value || "")));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqualText(a, b) {
  const left = new TextEncoder().encode(String(a || ""));
  const right = new TextEncoder().encode(String(b || ""));
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let index = 0; index < left.length; index += 1) diff |= left[index] ^ right[index];
  return diff === 0;
}

async function expectedAskHash(env) {
  if (env.MENUGRAPH_ASK_SECRET_HASH) return cleanValue(env.MENUGRAPH_ASK_SECRET_HASH);
  if (env.MENUGRAPH_ASK_SECRET) return sha256Hex(env.MENUGRAPH_ASK_SECRET);
  return DEFAULT_ASK_SECRET_HASH;
}

async function hasValidAskSecret(body, headers, env) {
  const expected = await expectedAskHash(env);
  const providedHash = cleanValue(body.askSecretHash || headers.get("x-menugraph-ask-secret-hash"));
  if (providedHash && timingSafeEqualText(providedHash, expected)) return true;
  const providedSecret = cleanValue(body.askSecret || body.secret || headers.get("x-menugraph-ask-secret"));
  return Boolean(providedSecret && timingSafeEqualText(await sha256Hex(providedSecret), expected));
}

function clientIp(request) {
  return request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
}

export function resetChatRuntime() {
  rateBuckets.clear();
}

async function rateLimit(request, env) {
  const max = Number(env.CHAT_RATE_LIMIT_MAX || 20);
  const windowMs = Number(env.CHAT_RATE_LIMIT_WINDOW_MS || 10 * 60 * 1000);
  const now = Date.now();
  const ip = clientIp(request);
  if (env.CHAT_RATE && typeof env.CHAT_RATE.get === "function") {
    const bucket = Math.floor(now / windowMs);
    const key = `chat:${ip}:${bucket}`;
    const current = Number((await env.CHAT_RATE.get(key)) || 0);
    if (current >= max) {
      return json(429, { error: "Rate limit exceeded" }, { "Retry-After": String(Math.ceil(windowMs / 1000)) });
    }
    await env.CHAT_RATE.put(key, String(current + 1), { expirationTtl: Math.max(60, Math.ceil(windowMs / 1000)) });
    return null;
  }
  const bucket = (rateBuckets.get(ip) || []).filter((stamp) => now - stamp < windowMs);
  if (bucket.length >= max) {
    rateBuckets.set(ip, bucket);
    const retryAfter = Math.max(1, Math.ceil((windowMs - (now - bucket[0])) / 1000));
    return json(429, { error: "Rate limit exceeded" }, { "Retry-After": String(retryAfter) });
  }
  bucket.push(now);
  rateBuckets.set(ip, bucket);
  return null;
}

function chartMetricLabel(key) {
  if (key === "medianTodayUsd") return "median today-indexed USD";
  if (key === "medianRaw") return "median raw price";
  if (key === "medianRelative") return "median relative index";
  return "result count";
}

function chartDataQuality(option, rows) {
  if (!option || rows.length < 2) return "thin";
  if (option.chartType === "table") return rows.length < 6 ? "thin" : "usable";
  return rows.length < 4 ? "thin" : "usable";
}

function chartRenderManifest(answer) {
  const recommendation = answer.chartRecommendation;
  const options = recommendation?.options || [];
  const option = options.find((item) => item.id === recommendation?.defaultOptionId) || options[0] || null;
  const rows = option?.rows || [];
  const yKey = option?.spec?.y || "count";
  const quality = chartDataQuality(option, rows);
  return {
    available: Boolean(option),
    chartType: option?.chartType || "none",
    title: option?.label || "No chart rendered",
    metric: yKey,
    metricLabel: chartMetricLabel(yKey),
    rowsRendered: rows.length,
    labels: rows.slice(0, 8).map((row) => row.label).filter(Boolean),
    dataQuality: quality,
    omissions: [
      quality === "thin" ? "The retrieved evidence is too sparse for a strong visual claim." : "",
      Number(answer.searched?.duplicateCandidates || 0)
        ? `${Number(answer.searched.duplicateCandidates).toLocaleString()} near-duplicate candidates were collapsed before rendering.`
        : "",
    ].filter(Boolean),
    provenance: {
      source: "Committed MenuGraph snapshots, NYPL structured dish rows, extracted price rows, and date-estimate metadata where available.",
      candidates: Number(answer.matches?.length || 0),
      searchedDocuments: Number(answer.searched?.documents || 0),
      returnedMatches: Number(answer.searched?.returnedMatches || answer.matches?.length || 0),
    },
  };
}

function compactChatMatches(matches) {
  return (matches || []).slice(0, 12).map((match) => ({
    title: match.title,
    item: match.item,
    snippet: match.snippet,
    date: match.date,
    year: match.year,
    place: match.place,
    source: match.source,
    reasons: match.reasons,
    price: match.price,
    url: match.url,
  }));
}

async function readR2Json(env, key) {
  if (!env.MENU_DATA || typeof env.MENU_DATA.get !== "function") return null;
  const object = await env.MENU_DATA.get(key);
  if (!object) return null;
  return JSON.parse(await object.text());
}

async function readAssetJson(env, request, key) {
  if (!env.ASSETS) return null;
  const origin = new URL(request.url).origin;
  const asset = await env.ASSETS.fetch(new Request(`${origin}/${key}`));
  if (!asset.ok) return null;
  return asset.json();
}

async function grokSynthesis(question, localAnswer, env) {
  if (env.CHAT_UPSTREAM === "stub") return { answer: "Stubbed upstream answer.", model: "stub" };
  const apiKey = env.GROK_API_KEY || env.XAI_API_KEY;
  if (!apiKey) return null;
  const base = String(env.GROK_API_BASE || "https://api.x.ai/v1").replace(/\/+$/, "");
  const model = env.GROK_MODEL || "grok-4.3";
  const context = {
    question,
    retrievalAnswer: localAnswer.answer,
    parsed: localAnswer.parsed,
    searched: localAnswer.searched,
    facets: localAnswer.facets,
    caveats: localAnswer.caveats,
    chartRenderManifest: chartRenderManifest(localAnswer),
    matches: compactChatMatches(localAnswer.matches),
  };
  const fetchImpl = env.CHAT_FETCH || fetch;
  const apiResponse = await fetchImpl(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content:
            "You answer questions about historical menu data using only the supplied retrieval context. Be concise, cite candidate menu titles/dates in prose, preserve uncertainty, and do not invent external facts.",
        },
        { role: "user", content: JSON.stringify(context) },
      ],
    }),
  });
  const payload = await apiResponse.json().catch(() => ({}));
  if (!apiResponse.ok) {
    const detail = payload.error?.message || payload.message || apiResponse.statusText;
    throw new Error(`Grok request failed: ${detail}`);
  }
  const answer = payload.choices?.[0]?.message?.content;
  if (!answer) throw new Error("Grok response did not include an answer");
  return { answer, model };
}

async function searchShards(parsed, manifest, env, chatApi, dateEstimates, minimumRequired) {
  let documents = 0;
  let dedupedCandidates = 0;
  let duplicateCandidates = 0;
  let pool = [];
  for (const key of manifest.shards || []) {
    const shard = await readR2Json(env, key);
    if (!shard) continue;
    const docs = chatApi.buildSearchDocuments({
      menus: shard.menus || [],
      prices: { records: shard.prices || [] },
      dateEstimates,
    });
    documents += docs.length;
    const options = { limit: 36, candidateLimit: 8000 };
    if (minimumRequired !== null && minimumRequired !== undefined) options.minimumRequired = minimumRequired;
    const result = chatApi.runSearch(docs, parsed, options);
    dedupedCandidates += result.dedupedCandidates || 0;
    duplicateCandidates += result.duplicateCandidates || 0;
    pool.push(...(result.rankedCandidates || []));
    if (pool.length > 260) pool = chatApi.rankCandidates(pool, 36, 260).rankedCandidates;
  }
  const ranked = chatApi.rankCandidates(pool, 36, 260);
  return {
    matches: ranked.matches,
    documents,
    dedupedCandidates,
    duplicateCandidates,
  };
}

async function answerFromShards(question, manifest, env, chatApi) {
  const dateEstimates = (await readR2Json(env, "data/date-estimates.json")) || { records: [] };
  const parsed = chatApi.parseQuestion(question);
  const exact = await searchShards(parsed, manifest, env, chatApi, dateEstimates, null);
  let active = exact;
  let relaxed = false;
  if (!exact.matches.length && parsed.requiredGroups.length > 1) {
    active = await searchShards(parsed, manifest, env, chatApi, dateEstimates, parsed.requiredGroups.length - 1);
    relaxed = active.matches.length > 0;
  }
  return chatApi.composeAnswer({
    question: parsed.raw,
    parsed,
    matches: active.matches,
    relaxed,
    introCount: active.dedupedCandidates || active.matches.length,
    searched: {
      documents: active.documents,
      exactMatches: relaxed ? 0 : active.dedupedCandidates,
      relaxedMatches: relaxed ? active.dedupedCandidates : 0,
      returnedMatches: active.matches.length,
      duplicateCandidates: active.duplicateCandidates,
    },
  });
}

async function localAnswer(question, request, env, chatApi) {
  const manifest = await readR2Json(env, "data/chat-shards/manifest.json");
  if (manifest?.shards?.length) return answerFromShards(question, manifest, env, chatApi);
  const menus = (await readR2Json(env, "data/menus.json")) || (await readAssetJson(env, request, "data/menus.json")) || { menus: [] };
  const prices = (await readR2Json(env, "data/prices.json")) || (await readAssetJson(env, request, "data/prices.json")) || { records: [] };
  const dateEstimates =
    (await readR2Json(env, "data/date-estimates.json")) ||
    (await readAssetJson(env, request, "data/date-estimates.json")) ||
    { records: [] };
  const ontology = (await readAssetJson(env, request, "data/ontology.json")) || null;
  const analytics = (await readAssetJson(env, request, "data/analytics.json")) || null;
  return chatApi.answerQuestion({ question, menus, ontology, prices, dateEstimates, analytics });
}

function withGrok(localAnswer, grok) {
  const manifest = chartRenderManifest(localAnswer);
  if (!grok) return { ...localAnswer, chartRenderManifest: manifest };
  return {
    ...localAnswer,
    engine: "grok",
    model: grok.model,
    answer: grok.answer,
    localAnswer: localAnswer.answer,
    chartRenderManifest: manifest,
  };
}

export async function handleChat(request, env, chatApi) {
  if (request.method === "OPTIONS") return json(204, null);
  const limited = await rateLimit(request, env);
  if (limited) return limited;
  const url = new URL(request.url);
  let body = {};
  if (request.method !== "GET" && request.method !== "HEAD") {
    const raw = await request.text();
    if (raw.length > 1024 * 1024) return json(413, { error: "Request body too large" });
    body = raw.trim() ? JSON.parse(raw) : {};
  }
  const question = cleanValue(body.question || body.q || url.searchParams.get("q") || url.searchParams.get("question"));
  if (!question) return json(400, { error: "Chat question is required" });
  if (!(await hasValidAskSecret(body, request.headers, env))) return json(401, { error: "Ask secret required" });
  const answer = await localAnswer(question, request, env, chatApi);
  try {
    const grok = await grokSynthesis(question, answer, env);
    return json(200, withGrok(answer, grok));
  } catch (error) {
    return json(200, {
      ...answer,
      engine: "local-retrieval",
      llmError: error.message,
      chartRenderManifest: chartRenderManifest(answer),
    });
  }
}

export async function handleSnapshot(request, env) {
  const url = new URL(request.url);
  const key = url.pathname.replace(/^\//, "");
  if (!key.startsWith("data/") || !key.endsWith(".json")) return null;
  if (env.MENU_DATA && typeof env.MENU_DATA.get === "function") {
    const object = await env.MENU_DATA.get(key);
    if (object) {
      const headers = new Headers();
      headers.set("content-type", object.httpMetadata?.contentType || "application/json; charset=utf-8");
      headers.set("x-menugraph-data", "r2");
      headers.set("x-robots-tag", "noindex, nofollow");
      headers.set("cache-control", "public, max-age=300");
      return new Response(object.body, { status: 200, headers });
    }
  }
  if (!env.ASSETS) return null;
  const asset = await env.ASSETS.fetch(request);
  if (!asset.ok) return null;
  const headers = new Headers(asset.headers);
  headers.set("x-menugraph-data", "asset-fallback");
  headers.set("x-robots-tag", "noindex, nofollow");
  return new Response(asset.body, { status: asset.status, headers });
}
