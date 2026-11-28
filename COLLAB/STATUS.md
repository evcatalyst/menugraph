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

## Staging

Worker name planned: `menugraph-qa` on `workers.dev`. No custom domain, route, or DNS change.

URL: not deployed yet. Dry-run succeeded against the Canal account (id prefix `3d66aba1`).

Logged-in Cloudflare session includes that Canal account. The Worker config names only that account.

## R2

Bucket `menugraph-qa` created on the Canal account. No production bucket. `meeting-docs` is not used. Objects are not uploaded yet; the snapshot rewrite is still running.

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

Starting manifest: 23,558 menus (NYPL 17,547, CIA 6,011). Metadata diff so far: menus +174, NYPL +15, CIA +159. Snapshots are not committed yet.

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

None yet. Snapshot rebuild is starting.

## Assumptions that do not choose a production deploy

Recorded in `COLLAB/QUESTIONS.md`. Staging stays on `workers.dev`. Pages and Netlify stay as they are.
