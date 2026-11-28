# MenuGraph on Cloudflare (phases 1–2)

Build and staging packet. GitHub Pages (`/docs` on `main`) and the Netlify Ask function stay as they are. This branch does not change DNS, custom domains, production secrets, or a production bucket.

## What was built

A Worker named `menugraph-qa`.

- Static HTML, CSS, and JavaScript come from `.cf-assets`, a hardlink mirror of `docs/` produced by `npm run cf:assets`.
- `docs/data/**/*.json` is left out of that mirror. `menus.json` and `prices.json` are larger than the Worker static file limit. `GET /data/...json` reads the `MENU_DATA` R2 binding (bucket `menugraph-qa`, key = the URL path without the leading slash, for example `data/menus.json`). If the object is missing, the Worker falls back to an asset copy when one is present.
- `POST /api/chat` (plus `GET` and `OPTIONS`) matches the Netlify function: same question fields, ask-secret check, local retrieval, then Grok synthesis. The Grok key is read from the `XAI_API_KEY` or `GROK_API_KEY` binding by name. Nothing in this repo stores a key value.
- Ask retrieval on the full corpus uses `data/chat-shards/` in R2 so one isolate does not parse `menus.json` and `prices.json` at once. The response shape matches the Netlify function. Shard-local duplicate counts can differ slightly from a single in-memory search.
- Requests are limited to 20 per 10 minutes per `CF-Connecting-IP`. Without a `CHAT_RATE` KV binding the limit is per isolate. With that binding it is shared.
- Every response, including `robots.txt`, sends `X-Robots-Tag: noindex`. `robots.txt` disallows all crawlers.
- `workers_dev` is on for this staging name. `preview_urls` is off. There is no route and no custom domain. `wrangler.toml` sets the Canal account whose id starts with `3d66aba1` and no other account.

## Dry run

```bash
npm run cf:assets
npm run cf:dry-run
npm run test:cf
npm run test:cf:e2e
```

`test:cf` stubs the chat upstream. `test:cf:e2e` runs Playwright against `wrangler dev` on `127.0.0.1:8787` at 390 px and 1280 px, using tiny snapshot fixtures. External archive images are not downloaded during that smoke test.

## Staging

Deployed Worker: `https://menugraph-qa.canalandcountry.workers.dev`

No custom domain and no route. Responses send `X-Robots-Tag: noindex`. R2 keys and the QA scorecard are in `COLLAB/STATUS.md`. `prices.json` is in the `menugraph-qa` bucket only. It is not in git because the rebuilt file is larger than GitHub's file limit.

Create and fill the staging bucket only (this name is required by `scripts/upload-qa-snapshots.js`):

```bash
npx wrangler r2 bucket create menugraph-qa
npm run cf:shards
node scripts/upload-qa-snapshots.js menugraph-qa
npx wrangler deploy
```

Deploy only when the logged-in account id starts with `3d66aba1`. Do not attach a route.

## What a later production deploy would need

These stay with Platform Infra after a separate OK. They are not run from this packet.

1. A hostname. The plan question is still open: Canal `menus.canalandcountry.com`, a `capitaldistrict.io` host, or something else. No DNS is attached here.
2. Confirm the Canal account (id prefix `3d66aba1`) or name a different one before setting `account_id`. Do not hard-code another account in this file.
3. A production R2 bucket, separate from `menugraph-qa` and from `meeting-docs`, plus upload of `data/*.json` and `data/chat-shards/`.
4. `npx wrangler secret put XAI_API_KEY` (or `GROK_API_KEY`). Optional names: `GROK_MODEL`, `GROK_API_BASE`, `MENUGRAPH_ASK_SECRET_HASH`.
5. A production Worker name, a route, and DNS only after that OK. Turn off the staging `workers.dev` name when production replaces it.
6. Decide whether GitHub Pages should keep calling the current Netlify Ask host. This packet does not retire Pages or Netlify.

## Open questions

See `COLLAB/QUESTIONS.md`. This file does not answer them.

## Data rebuild

The snapshot rebuild follows `.github/workflows/sync-data.yml`: `npm run prepare:nypl`, `npm run build:data:full`, `npm run build:graph`. Counts against the starting manifest (23558 menus, 17547 NYPL / 6011 CIA) are recorded in `COLLAB/STATUS.md`.

The CIA CONTENTdm host fails verified TLS because its certificate is for `*.contentdm.oclc.org`. This run accepts that hostname mismatch for that host only, which is what the existing archive client already does. Other hosts keep normal certificate checks.
