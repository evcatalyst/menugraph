# Place and time: six field-guide screens

Six archetypes read the same archive. None of them gets a new screen beyond the one named here.

- The **archive explorer** scans menus by place and year and opens one collection card.
- The **ask questioner** asks one dish, place, date, or price question and reads the answer as grouped lines, not a chat log.
- The **price comparer** holds one dish across recorded places and years, on a single scale at a time.
- The **trail collector** keeps one card in hand, searches without leaving it, and fills a trail for a meal, a city, or a research question.
- The **story reader** reads one product’s history as a sequence of vintages.
- The **proof reviewer** walks one product year by year and says only whether a panel can support a claim yet.

Partial-label terms are candidates wherever a term rail appears. They are not verified formulations. A year that does not print a term is a gap, not proof the term was absent.

## Archive explorer

**Screen:** Place-and-time menu card

**Moves**

1. Lead with one plain sentence naming the slice by place and year. Retire the Time, Place, Type, Source, and Food chart lenses and the Menus Across Time canvas.
2. Regroup the existing controls for scanning. Year span and decade sit under When. Place sits under Where. Food-term search and ontology terms sit under What is there. CIA, NYPL, and Matched sit under Source. Menu type stays a quiet control, not a heading.
3. List matches as rows grouped by place, then date. Each row ends with a source line for CIA or NYPL and the collection date. Choosing a row still runs selectMenu and replaces the empty “Select a menu” state.
4. The opened card shows the collection page image with zoom, then When (source date and the A–C estimate), Where (city, state, country), What is there (the transcript, or “No transcript text available for this page.”), Good to know (rights and cross-source match count, not a donor), and Source as “Open in CIA Digital Collections” or “Open in NYPL Digital Collections.”
5. Put the partial-label term rail on this reader. A term button lists the years it is legible and highlights those menus. The note stays a partial label candidate, not a verified formulation claim. Silence in other years is a gap, not absence.
6. Every factual card, including date-estimate and match rows, ends with a source line. GitHub Pages search stays on the committed metadata snapshot. Live transcript search stays on the staging proxy only.

**What must stay true**

- No uncleared package photos on the card or the term rail.
- OCR and partial-label terms stay candidates, not verified formulations.
- No production hostname or DNS in the source line.
- No personal names, including a donor, on the card.
- GitHub Pages and the staging worker stay separate search paths.

## Ask questioner

**Screen:** Place-and-time answer

**Moves**

1. Keep the per-session gate in front of the sheet, and leave `/chat/` as a redirect to `?askMenuGraph=1`. The empty state offers only the three seeded questions: stew with carrots and potatoes and no mushrooms; oysters and champagne in New York before 1920; lobster prices in Boston and New York.
2. Lead with one plain sentence that answers the dish, place, date, or price question. Drop the chat transcript, the engine, model, and cost diagnostics, and the Adaptive Data Browser and Recommended visualization headings.
3. Group candidate menus by place, then by year or decade, as scannable lines labeled When, Where, What is there, and Good to know. Leave dish type in the sentence, not as a badge.
4. End every factual card with a source line naming the menu, collection, and year, and make the card open that candidate menu.
5. Show one chart with the groups: a place price comparison when the question is about price, otherwise counts by decade. Say in the sentence when the evidence is too thin, and let a bar open or filter the menus it cites.
6. When a result follows a partial label term into the story reader, keep the term rail. Selecting a term lists the vintages that print it, still as a partial label candidate. A missing year is a gap, not proof the term was absent.

**What must stay true**

- No uncleared package photos.
- Do not treat OCR or partial terms as verified formulations.
- No production hostname or DNS.
- No personal names.
- GitHub Pages and the staging worker stay separate.

## Price comparer

**Screen:** What it cost

**Moves**

1. Replace the log-year scatter with place groups: Boston, New York, other recorded places, and a separate unknown group. Sort the marks by year inside each place so lobster or steak can be scanned city against city.
2. Open with one plain sentence naming the dish and the scale, rewritten from the three Price Lens titles: indexed to today, as printed, or as local value. The Today USD, Raw, and Relative switch changes only that sentence and the figure on each mark.
3. Make every price mark a card. When is the year. Where is the recorded place. What is there is the printed dish plus raw price and currency. Good to know is the scale reading, confidence, and CPI note. Source is the menu title and collection. Click and Enter call selectMenu with that record’s menu id.
4. Today USD shows the low-to-high band, not one exact dollar. Relative shows the local index and adds no dollar sign when today-USD is missing. Raw shows the printed amount. A mark that cannot be indexed stays in its place-and-year group, labeled not safely indexed.
5. Keep low-confidence rows out until that confidence facet is chosen, and let currency facets narrow the groups. Leave menu type off the comparison. If it appears, put it only in the source line.
6. Put the partial-label term rail on the reader. Choosing a term follows the years where it is legible and filters marks the way a selected food term already prefixes the price title. Say candidate, not formulation. A silent year is a gap, not proof the term was absent.

**What must stay true**

- No uncleared package photos.
- Do not treat OCR or partial terms as verified formulations.
- No production hostname or DNS.
- No personal names.
- GitHub Pages and the staging worker stay separate.

## Trail collector

**Screen:** This trail

**Moves**

1. Replace the Deck, Search, and Lists tabs with one screen: the current card, a search field, and the trail being filled.
2. Open each card with one plain sentence of place and time, then quiet rows labeled When, Where, What is there, Good to know, and Source. Every factual card ends with a source line for the archive record.
3. Swipe left for the next card and right for the previous card. Keep the heart as its own button so a save is never a swipe. At the end of the deck, point back to search for a place, dish, or decade.
4. Leave search on the same screen. A place, dish, decade, or institution rebuilds the deck from matching menus, up to 60, and inserts institutional cards in that stack. Those cards stay metadata-first and rights-aware, and use a separate Save source action.
5. Name the trail under the card for a meal, a city, or a research question. Heart and Save source add the current card without leaving it. Group saved items by place, then by time, as a short list that can be scanned.
6. On a research-question trail, pin one term from the story reader’s partial-label term rail and show only the vintages where it is legible. Label the pin a partial label candidate. A year with no extract is a gap, not proof the term was absent.

**What must stay true**

- No uncleared package photos. Metadata-only and rights-limited records stay text plus an outbound source link.
- Do not treat OCR or partial terms as verified formulations.
- No production hostname and no DNS on this screen.
- No personal names.
- GitHub Pages serves the committed archive. The staging worker stays separate and is not called from this screen.

## Story reader

**Screen:** One-product history field guide

**Moves**

1. Open on one plain sentence from the product story thesis. Drop the Reader Story metric strip and the Reader, Proof, and Research mode bar from this page.
2. Under that sentence, a quiet year index groups vintages by era so the history can be scanned and jumped, instead of a status dashboard.
3. Each vintage is one card with quiet lines for When (year and date basis), Where (package, maker place, or source venue), What is there (ingredient text, package, maker, or price and weight, named as what the source shows), Good to know (claim boundary and the gap), and Source.
4. Keep the partial-label term rail on this page. Choosing a term follows it across the vintages that print it, and the card still calls it a candidate, not a verified formulation. Years that do not print it stay gaps, not evidence of absence.
5. Put the proof receipt on the card’s Source line: source title, link, date basis, and rights note. Show a package image only when the display policy is embed-rights-cleared; otherwise the card is link-only.
6. Leave collection queues, OCR scale, capture packets, and the corpus atlas off this page. Can-say, cannot-say, and publishable gaps stay inside Good to know, and the claim gate stays visible: no formulation claim without manual verification.

**What must stay true**

- No uncleared package photos. Embed only when rights are cleared; otherwise a source link only.
- Do not treat OCR extracts or partial-label terms as verified formulations.
- No production hostname or DNS.
- No personal names in source lines, maker lines, or receipts.
- GitHub Pages and the staging worker stay separate.

## Proof reviewer

**Screen:** Year-by-year panel walk

**Moves**

1. Open on one product, not the corpus dashboard. One plain sentence says whether the selected year’s panel can support a claim yet: still needs a photo, still an OCR lead, or text waiting to be corrected. It never reads as a recipe.
2. When is the 1912–2026 year strip. Each year is an evidence state — Needs Photo, Needs OCR, Review Ready, or a publishable gap — not an ingredient claim. Choosing a year brings that vintage’s photo queue and OCR leads forward. Compare Mode is a second year beside the first, the same walk.
3. Where and What is there group the photo queue by source place. Each row is a source link, a rights note, and a panel state. A picture appears only when rights are recorded clear; otherwise the card is a receipt. A package front stays context and does not count as the panel.
4. OCR leads sit on the same year card as candidate text, labeled that way. The partial-label term rail stays on the walk: pick a legible term and the years that print it light up. The term remains a candidate. Years that do not print it stay silent, and silence is a proof gap, not absence.
5. Good to know holds the locked facet lanes and this product’s review-queue next step. A lane stays locked until the panel is readable and the text is corrected. Events on the year stay evidence states. Nothing on the card is written as a formulation.
6. Every factual card ends with a Source line: title, where it lives, and the link. JSON, CSV, and Markdown exports sit under that line as this product’s packet, quiet, not a toolbar.

**What must stay true**

- No uncleared package photos. The gallery stays source links unless rights are recorded clear.
- OCR leads and partial-label terms stay candidates, never verified formulations. A missing list is a proof gap, not evidence of absence.
- No production hostname or DNS.
- No personal names.
- GitHub Pages and the staging worker stay separate.

## Shared visual system

Use the capitaldistrict.io field-guide voice on all six screens. Place and time are the axes: the first sentence names where and when, lists group by place and then by date, year, or decade, and the only charts are a place price comparison or counts by decade. The quiet labels are When, Where, What is there, Good to know, and Source. Every factual card ends with a source line. There is no admin-dashboard chrome: no metric strips, mode bars, lens canvases, corpus atlases, engine or cost readouts, or export toolbars. Partial-label terms are candidates. A silent year is a gap, not absence. A picture appears only when rights are cleared; otherwise the card is text and an outbound source link. GitHub Pages and the staging worker stay separate. No personal names, and no production hostname or DNS, appear on these screens.
