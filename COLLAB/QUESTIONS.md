# Questions for ProgramOps

These are open. This packet does not answer them. Assumptions below only keep the work on a staging Worker. They do not choose a hostname, DNS cutover, or production bucket.

1. Hostname and account: Canal `menus.canalandcountry.com` (plan default), a `capitaldistrict.io` host, or something else?
2. Scope now: MenuGraph only, or fold mealbandit in later?
3. Confirm: do not enqueue through meeting-docs menu-image; build a separate workstream later instead?
4. May images be cached in R2, or should the UI keep linking to source URLs until a rights pass?
5. Pilot sample, if/when menu-ocr is approved: how many pages, and CIA vs NYPL vs product-evidence first?
6. OCR engine: keep civic auto, or force Vision or Tesseract?
7. Should the unpublished upstate.lol menu_ocr design share that later workstream, or stay a third queue?
8. When, if ever, to redirect `evcatalyst.github.io/menugraph` and retire Netlify?

## Assumptions used so this packet can continue

- Staging Worker is `menugraph-qa` on `workers.dev`, with `X-Robots-Tag: noindex`. No production route or custom domain is attached.
- Preferred later account is the Canal account whose id starts with `3d66aba1`. No other account id is hard-coded. A deploy happens only if the logged-in account matches that prefix.
- This packet is MenuGraph phases 1–2 plus the JSON/graph snapshot rebuild. Mealbandit is not added.
- The meeting-docs menu-image hook is not used, and no OCR job is enqueued.
- The UI keeps linking to source image URLs. This packet does not cache images.
- GitHub Pages and Netlify stay in place. Nothing is redirected or retired.
