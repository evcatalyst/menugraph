# MenuGraph status

Branch `grokbuild/menugraph-1128` from `main` at `7f1d698` (public-path scrub). Checkout is `evcatalyst/menugraph`. PhilGraph checkouts were measured read-only and were not modified.

## Disk gate

Owner budget, treated as given: 136 GB free at planning time, 120 GB reserved for PhilGraph, about 16 GB left for this packet. Stop if free space or MenuGraph usable space is below 8 GB.

Usable space = current free space − max(0, 120 GiB − current PhilGraph usage). 120 GiB is 120 × 2^30, matching `df -g` 1G-blocks. If PhilGraph usage is already at least 120 GiB, usable space is current free space alone.

### Initial gate (before npm ci)

`df -h` on `/dev/disk3s5` (`/System/Volumes/Data`): Size 460Gi, Used 306Gi, Avail 130Gi, Capacity 71%.

`df -g`: 1G-blocks 460, Used 306, Available 130.

`df -k`: 1024-blocks 482797652, Used 321366688, Available 136833872.

Exact free space: 136833872 KiB = 130.496 GiB.

PhilGraph `du -sk` (read-only):

| Path | KiB |
| --- | ---: |
| Development/philgraph | 1169212 |
| Development/philgraph-rebuild | 720144 |
| Development/philgraph-rebuild-data | 5109508 |
| Total | 6998864 |

PhilGraph usage 6.675 GiB. Reserved remaining 113.325 GiB. Usable 17.171 GiB.

Decision: continue. Free space and usable space were both above 8 GB.

### After npm ci (2026-11-28)

`df -h`: Size 460Gi, Used 311Gi, Avail 124Gi, Capacity 72%.

`df -g`: 1G-blocks 460, Used 310, Available 124.

`df -k`: 1024-blocks 482797652, Used 325733204, Available 130370204.

Exact free space: 130370204 KiB = 124.328 GiB.

PhilGraph `du -sk` again:

| Path | KiB |
| --- | ---: |
| Development/philgraph | 1169212 |
| Development/philgraph-rebuild | 720112 |
| Development/philgraph-rebuild-data | 7528228 |
| Total | 9417552 |

PhilGraph usage 8.981 GiB. Reserved remaining 111.019 GiB. Usable 13.309 GiB. Still above 8 GB.

| Piece | Size |
| --- | --- |
| Checkout | 1057252 KiB (1.008 GiB) |
| `.cache/` | not created yet |
| `node_modules/` | 17612 KiB (17.2 MiB) |
| Playwright browser cache (`~/Library/Caches/ms-playwright`, shared on this Mac) | 1555280 KiB (1.483 GiB) |

## Scorecard

| Loop | npm test | wrangler dry-run | staging HTTP | 390 px | 1280 px | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | not run | not run | not deployed | | | disk gate passed |
| 1 | `test:cf` and `test-chat-utils` passed. Full `npm test` waits until the snapshot rewrite finishes. | passed. Worker 66.01 KiB gzip 16.91 KiB. Assets 157 files, 11,680,682 bytes. Binding `MENU_DATA` bucket `menugraph-qa`. No route. | not deployed | local wrangler dev passed | local wrangler dev passed | external archive images blocked in the smoke test |
| 2 | Full `npm test` exit 0 after the third rebuild (15.37s), including the Netlify chat tests and `test:cf`. | same dry-run as loop 1 | not deployed | local wrangler dev passed | local wrangler dev passed | snapshots rebuilt; `prices.json` stays uncommitted |
| 3 | not re-run this loop | deploy succeeded. Worker 66.01 KiB gzip 16.91 KiB. Assets 157 files. Binding `MENU_DATA`. No route. | `https://menugraph-qa.canalandcountry.workers.dev` | home, record count, ask gate, no horizontal overflow | same, plus price and ontology panels | external images aborted. Browser showed 23,732 menus, 6,156 transcripts, and 288,265 prices. Ask local retrieval returned 200. |

## Staging

Worker name planned: `menugraph-qa` on `workers.dev`. No custom domain, route, or DNS change.

URL: `https://menugraph-qa.canalandcountry.workers.dev`

Deployed from this branch to the Canal account (`menugraph-qa`, workers.dev, version `0248a7b0-f88b-4f7a-881b-7feb9b5935ca`). No route and no custom domain. `robots.txt` is `Disallow: /` and responses send `X-Robots-Tag: noindex`.

Logged-in Cloudflare session includes that Canal account. The Worker config names only that account.

## R2

Bucket `menugraph-qa` on the Canal account. No production bucket. `meeting-docs` is not used. Upload finished at 2026-11-28T20:23:52Z: 311 JSON objects, including `data/prices.json` (278,635,685 bytes) and 238 chat shards plus `data/chat-shards/manifest.json`. `prices.json` is not committed.

Paths planned:

- `data/menus.json`, `data/prices.json`, `data/matches.json`, and the other `docs/data/**/*.json` snapshots
- `data/chat-shards/manifest.json` and `data/chat-shards/shard-NNN.json` for Ask retrieval

## Stop

Second rebuild received SIGTERM at about transcript 1,875 / 6,170. MenuGraph usable space had fallen below 8 GiB, so the crawl is stopped and is not being restarted.

Stop measurement, while the process was still alive:

| Item | Value |
| --- | --- |
| `df -h` | Avail 106Gi, Used 320Gi, Size 460Gi, Capacity 76% |
| `df -k` available | 111,272,872 KiB = 106.118 GiB |
| PhilGraph `du -sk` | 18,665,444 KiB = 17.801 GiB |
| Reserved remaining | 102.199 GiB |
| MenuGraph usable | 3.919 GiB |

Usable space = free space − max(0, 120 GiB − PhilGraph usage). Free space itself was still above 8 GiB. The stop is the usable-space rule.

After the MenuGraph node process was stopped, a later reading was higher and still close to the line: `df -h` Avail 110Gi, `df -g` Available 110, `df -k` available 115,531,052 KiB = 110.177 GiB. PhilGraph `du -sk` 19,632,496 KiB = 18.723 GiB. Usable 8.900 GiB. PhilGraph's data directory was still growing between the two readings. The crawl stayed stopped until a later check was back above 8 GiB.

## Resume

Owner said to keep going. Fresh reading before the third run:

| Item | Value |
| --- | --- |
| `df -h` | Avail 92Gi, Used 342Gi, Size 460Gi, Capacity 79% |
| `df -g` | Available 92 |
| `df -k` available | 96,945,356 KiB = 92.452 GiB |
| PhilGraph `du -sk` | 40,396,220 KiB = 38.524 GiB |
| Reserved remaining | 81.476 GiB |
| MenuGraph usable | 10.976 GiB |

Free space and usable space are both above 8 GiB. The third run reuses the NYPL cache and the 1,987 cached CIA transcripts. The disk watcher still stops the build if usable space or free space falls below 8 GiB.

Checkout 1.2 GiB. `.cache/` 192 MiB, of which `.cache/cia-transcripts` is 10 MiB (1,987 text files). `node_modules/` 17 MiB.

## Rebuild progress

First run started 2026-11-28T16:47:44Z and exited 1 at 2026-11-28T17:24:26Z.

| Step | State |
| --- | --- |
| `prepare:nypl` | done. `.cache/nypl` is 181 MiB. |
| Menu merge | done. Wrote 23,732 menus. NYPL 17,562. CIA 6,170. |
| Matches | done. 3,901 matched menu evidence sets. |
| CIA transcript ontology | done. 6,155 transcript records. |
| Prices | fetched 6,170 / 6,170 transcripts, then crashed. |
| Date estimates, `build:graph` | not run. |

Failure: `RangeError: Maximum call stack size exceeded` in `summarizePrices` (`Math.min(...years)` / `Math.max(...years)`) after the full price-row list was built. Fixed by scanning years in a loop. A 150,000-row unit check passes. Transcripts are now cached under ignored `.cache/cia-transcripts` so the price pass does not download them a second time. A second run started at 2026-11-28T17:26:43Z, reused the NYPL cache, and was stopped during the transcript pass (about 1,875 / 6,170, with 1,987 transcript files cached). It is not running now.

Starting manifest: 23,558 menus (NYPL 17,547, CIA 6,011). Metadata diff so far: menus +174, NYPL +15, CIA +159. Snapshots were still uncommitted at this point.

## Disk during the rebuild

`df -h`: Size 460Gi, Used 316Gi, Avail 119Gi, Capacity 73%.

`df -k` available: 124,440,260 KiB = 118.672 GiB.

PhilGraph `du -sk` total 14,765,032 KiB = 14.080 GiB. Reserved remaining 105.920 GiB. MenuGraph usable 12.752 GiB. Above the 8 GB stop.

## Starting manifest

Committed `docs/data/graph/manifest.json` before this run: 23558 menus (NYPL 17547, CIA 6011).

## CIA certificate

Verified TLS to `ciadigitalcollections.culinary.edu` fails with `ERR_TLS_CERT_ALTNAME_INVALID` (certificate is `*.contentdm.oclc.org`). The owner said to ignore that CIA certificate failure for this rebuild. The existing CONTENTdm client already sets `rejectUnauthorized: false` for that host only. NYPL, reference CPI, Cloudflare, and other hosts keep normal certificate checks.

`/robots.txt` on that host returns 200. It disallows search pages (`/digital/search/` and collection search paths) and sets `Crawl-Delay: 1`. This rebuild uses the weekly workflow's API client (`dmwebservices` and `singleitem`), not those disallowed search paths, and it does not insert the crawl delay, matching `.github/workflows/sync-data.yml`.

## Blockers

None. The snapshot rebuild finished. `docs/data/prices.json` is 278,635,685 bytes, above GitHub's 100 MB file limit, so that file stays in the working tree and goes to R2 `menugraph-qa` only. The other refreshed `docs/data` JSON files are committed on this branch.

## Rebuild finished

Third run started 2026-11-28T19:40:21Z and exited 0 at 2026-11-28T20:07:53Z. It reused the NYPL cache and the CIA transcript cache. `npm test` then exited 0.

| Item | Start | Rebuilt | Diff |
| --- | ---: | ---: | ---: |
| Menus | 23558 | 23732 | +174 |
| NYPL menus | 17547 | 17562 | +15 |
| CIA menus | 6011 | 6170 | +159 |
| Price records | 29471 | 288265 | +258794 |
| NYPL price rows (`sourceKey` nypl) | 24831 | 24833 | +2 |
| CIA OCR price rows (`sourceKey` none) | 4640 | 263432 | +258792 |
| Ontology transcript records | | 6156 | |
| Date estimates | | 2308 | |
| Core nodes | 5182 | 5051 | −131 |
| Core edges | 9786 | 9730 | −56 |
| Date evidence | 2108 | 2308 | +200 |
| Matches | 5923 | 6066 | +143 |
| Overlay menus with prices | 343 | 343 | 0 |
| Overlay menus with date evidence | 2108 | 2308 | +200 |
| Overlay menus with matches | 3809 | 3901 | +92 |
| Overlay menus with dishes | 17513 | 17514 | +1 |
| Indexed price observations | 1953 | 1953 | 0 |

`priceObservationsIndexed` stayed at 1953 and overlay `withPrices` stayed at 343. Those are the existing graph sample caps. The full price file is the 288,265-row snapshot.

Graph manifest `generatedAt` is 2026-11-28T20:07:50.641Z. Matched menu evidence sets written by the menu merge: 3,901. Date estimates: 2,308, of which 1,237 estimated unknowns are plottable.

`prices.json` is 278,635,685 bytes. `menus.json` is 35,296,496 bytes. Neither is a Worker static asset. Only `prices.json` exceeds GitHub's 100 MB limit.

### Disk after the rebuild (before shards)

`df -h` on `/System/Volumes/Data`: Size 460Gi, Used 342Gi, Avail 92Gi, Capacity 79%.

`df -g`: Used 341, Available 92.

`df -k` available: 96,666,556 KiB = 92.184 GiB.

PhilGraph `du -sk` (read-only): philgraph 1,169,448; philgraph-rebuild 720,980; philgraph-rebuild-data 38,505,932. Total 40,396,360 KiB = 38.524 GiB. Reserved remaining 81.476 GiB. MenuGraph usable 10.708 GiB. Above 8 GiB.

Checkout 1,538,324 KiB (1.467 GiB). `.cache/` 220,752 KiB (216 MiB). `node_modules/` 17,616 KiB.

## Staging QA

Worker: `https://menugraph-qa.canalandcountry.workers.dev` (version `0248a7b0-f88b-4f7a-881b-7feb9b5935ca`). `workers.dev` only.

Checked:

- `GET /robots.txt` returns `User-agent: *` / `Disallow: /` and `X-Robots-Tag: noindex`.
- `GET /` returns the shell with `noindex`.
- `POST /api/chat` without the ask secret returns 401 `{"error":"Ask secret required"}`.
- `GET /data/menus.json`, `prices.json`, `ontology.json`, `date-estimates.json`, `analytics.json`, `matches.json`, `graph/manifest.json`, and `chat-shards/manifest.json` return 200 with `x-menugraph-data: r2`. Menu object is 35,296,496 bytes. Price object is 278,635,685 bytes.
- Chat manifest: 238 shards, 23,732 menus, 288,265 prices, 0 orphans, 100 menus per shard. Largest shard file is 4,924,109 bytes.
- Playwright at 390×844 and 1280×800, with external images aborted: heading MenuGraph, record line `NYPL What's on the Menu?: 17,562 / CIA Menu Collection: 6,170`, 23,732 record cards, price status `288,265 PRICES`, ontology `6156 TEXT`, no horizontal overflow. `/chat/` redirects to `/?askMenuGraph=1` and shows the Ask region and Enter button. Screenshots: `COLLAB/qa/staging-home-390.png`, `staging-home-1280.png`, `staging-chat-390.png`.
- `POST /api/chat` with the ask secret and question `oysters in Boston` returned 200 in 95 seconds. Engine `local-retrieval` (no Grok key is configured). It searched 451,659 documents, found 9,153 oyster candidates, and returned 36 matches. A Boston menu is in the top three (`City Council, Dinner At Faneuil Hall`, 1865).

Ask reads every shard in one request, so a question takes about 95 seconds. Grok synthesis stays off until a later `wrangler secret put`. That command was not run.

### Disk at the end of staging

`df -h` on `/System/Volumes/Data`: Size 460Gi, Used 342Gi, Avail 92Gi, Capacity 79%.

`df -g`: Used 342, Available 91.

`df -k` available: 96,376,996 KiB = 91.912 GiB.

PhilGraph `du -sk` (read-only): total 40,396,360 KiB = 38.524 GiB. Reserved remaining 81.476 GiB. MenuGraph usable 10.436 GiB.

Checkout 1,853,692 KiB (1.768 GiB). `.cache/` 527,504 KiB (515 MiB), of which chat shards are 306,752 KiB, NYPL cache 185,800 KiB, and CIA transcripts 34,952 KiB. `node_modules/` 17,616 KiB.

## Assumptions that do not choose a production deploy

Recorded in `COLLAB/QUESTIONS.md`. Staging stays on `workers.dev`. Pages and Netlify stay as they are.

## Field guide (local, 2026-11-29)

`docs/field-guide/` is a parallel page for the six screens in `COLLAB/UI-FIELD-GUIDE.md`: archive, ask, prices, trail, story, and proof. The home page links to it. Ask stays behind the existing per-session secret and searches the committed menu snapshot in the browser. It does not call the staging worker. Prices use `docs/field-guide/price-examples.json`, not `prices.json`. Story and proof read the ingredient navigator snapshot. Package images stay off the page. A partial-label term is a candidate. Staging `menugraph-qa` was not redeployed, so this page is on the branch only.
