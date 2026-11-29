(() => {
  const guide = window.MenuGraphFieldGuide;
  const ASK_HASH = "8f388ed94f5ff3d417b9b3f897bf9fc4d56a2d0dd6778905d8440a938558d30a";
  const ASK_KEY = "menugraph:ask-secret-hash:v1";
  const TRAIL_KEY = "menugraph:field-guide-trail";
  const QUESTIONS = [
    "beef or steak dishes that are stew with carrots and potatoes, no mushrooms",
    "oysters and champagne in New York before 1920",
    "lobster prices in Boston and New York",
  ];
  const SCREENS = [
    ["explorer", "Archive", "Place and time"],
    ["ask", "Ask", "Place and time answer"],
    ["prices", "Prices", "What it cost"],
    ["trail", "Trail", "This trail"],
    ["story", "Story", "One product"],
    ["proof", "Proof", "Year by year"],
  ];

  const state = {
    screen: "explorer",
    menus: [],
    priceRows: [],
    navigator: null,
    ready: false,
    error: "",
    explorer: { place: "Boston", food: "", source: "all", yearMin: "1850", yearMax: "1900", openId: "" },
    ask: { unlocked: false, error: "", question: "", decade: "", place: "" },
    price: { dish: "lobster", scale: "today", includeLow: false, currency: "all" },
    trail: { query: "Boston", name: "Boston", index: 0, atEnd: false, deck: [], saved: [] },
    story: { productId: "oreo_original_chocolate_sandwich_cookies", term: "", year: "" },
    proof: { productId: "oreo_original_chocolate_sandwich_cookies", term: "", year: "1912", compareYear: "" },
  };

  const screenEl = document.getElementById("screen");
  const titleEl = document.getElementById("screen-title");
  const leadEl = document.getElementById("lead");
  const navEl = document.getElementById("experiences");
  let swipe = null;

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[char]));
  }

  function products() {
    return state.navigator?.products || [];
  }

  function productById(id) {
    return products().find((row) => row.id === id) || products()[0] || null;
  }

  function evidenceState(version) {
    if (version?.status === "gap_publishable") return "Publishable gap";
    if (version?.status === "usable_photo") return "Needs OCR";
    if (version?.status === "label_text_candidate") return "Review ready";
    return "Needs photo";
  }

  function versionHasTerm(version, term) {
    if (!term) return false;
    return (version?.label_extract?.legible_terms || []).some((row) => guide.termKey(row) === guide.termKey(term));
  }

  function evidenceFor(product, version) {
    const ids = new Set(version?.evidence_ids || []);
    return (product?.evidence || []).filter((row) => ids.has(row.id));
  }

  function sourceAnchor(url, label) {
    if (!url) return esc(label);
    return `<a href="${esc(url)}" target="_blank" rel="noreferrer">${esc(label)}</a>`;
  }

  function whenLine(menu) {
    const date = guide.clean(menu?.date);
    const year = guide.yearOf(menu);
    const confidence = guide.clean(menu?.dateConfidence);
    const parts = [];
    if (date) parts.push(date);
    else if (year) parts.push(String(year));
    else parts.push("Year not recorded");
    if (/^[A-D]$/i.test(confidence)) parts.push(`estimate ${confidence.toUpperCase()}`);
    return parts.join(" · ");
  }

  function menuCard(menu) {
    return `<article class="card">
      <h2>${esc(menu.title || menu.restaurant || "Menu")}</h2>
      <dl>
        <div><dt>When</dt><dd>${esc(whenLine(menu))}</dd></div>
        <div><dt>Where</dt><dd>${esc(guide.placeOf(menu))}</dd></div>
        <div><dt>What is there</dt><dd>${esc(guide.whatIsThere(menu))}</dd></div>
        <div><dt>Good to know</dt><dd>${esc(guide.goodToKnow(menu))}</dd></div>
        <div><dt>Source</dt><dd>${sourceAnchor(guide.sourceUrl(menu), guide.sourceLine(menu))}</dd></div>
      </dl>
    </article>`;
  }

  function takeGroups(groups, cap) {
    const out = [];
    let left = cap;
    for (const group of groups) {
      if (!left) break;
      const rows = group.rows.slice(0, left);
      left -= rows.length;
      out.push({ place: group.place, rows });
    }
    return out;
  }

  function termRail(product, scope, selected) {
    const terms = guide.termIndex(product);
    if (!terms.length) return `<p class="note">No partial-label terms are recorded for this product.</p>`;
    const buttons = terms.map((row) => {
      const pressed = guide.termKey(selected) === guide.termKey(row.term);
      return `<button type="button" data-action="term" data-scope="${esc(scope)}" data-term="${esc(row.term)}" aria-pressed="${pressed ? "true" : "false"}">${esc(row.term)} <small>${esc(row.years.join(", "))}</small></button>`;
    }).join("");
    return `<div class="terms" aria-label="Partial label terms">${buttons}</div>
      <p class="note">That is a partial label candidate, not a verified formulation claim, and silence in other years is not evidence of absence.</p>`;
  }

  function receipt(evidence, version) {
    const cleared = evidence.image_display_policy === "embed_rights_cleared" && (evidence.public_image_url || evidence.thumbnail_url);
    const image = cleared ? `<img alt="" src="${esc(evidence.public_image_url || evidence.thumbnail_url)}">` : "";
    const href = evidence.url || evidence.source_photo_url || "";
    const basis = version?.photo_quality?.date_basis || evidence.date_basis_state || "";
    const rights = evidence.rights || evidence.rights_status || "Rights follow the source page.";
    return `<p>${image}<strong>${esc(evidence.title || "Source")}</strong> ${esc(evidence.source || "")}. ${esc(basis)}. ${esc(rights)}. ${sourceAnchor(href, "Open source")}</p>`;
  }

  function vintageCard(product, version) {
    const observed = guide.clean(version?.label_extract?.observed_text);
    const what = observed || guide.clean(version?.ingredient_summary) || "No transcript text available for this page.";
    const where = guide.clean(version?.photo_quality?.role) || guide.clean(version?.package_context) || "Package record";
    const boundary = guide.clean(product?.claim_boundary);
    const blocker = guide.clean(version?.gap_resolution?.cannot_say) || guide.clean(version?.photo_quality?.blocker);
    const good = [boundary, blocker, "A partial label is a candidate, not a verified formulation."].filter(Boolean).join(" ");
    const evidence = evidenceFor(product, version);
    const sources = evidence.length
      ? evidence.map((row) => receipt(row, version)).join("")
      : `<p>No source receipt is attached to this vintage.</p>`;
    return `<article class="card" id="vintage-${esc(version.id)}">
      <h2>${esc(version.label || version.year)}</h2>
      <dl>
        <div><dt>When</dt><dd>${esc(version.year || "Year not recorded")}${version.photo_quality?.date_basis ? `. ${esc(version.photo_quality.date_basis)}` : ""}</dd></div>
        <div><dt>Where</dt><dd>${esc(where)}</dd></div>
        <div><dt>What is there</dt><dd>${esc(what)}</dd></div>
        <div><dt>Good to know</dt><dd>${esc(good)}</dd></div>
        <div><dt>Source</dt><dd>${sources}</dd></div>
      </dl>
    </article>`;
  }

  function proofCard(product, version) {
    const observed = guide.clean(version?.label_extract?.observed_text);
    const what = observed
      ? `Candidate text: ${observed}`
      : guide.clean(version?.ingredient_summary) || "No readable panel is attached.";
    const facets = version?.facet_summary || [];
    const locked = version?.status !== "manual_verified";
    const lanes = facets.length
      ? `${locked ? "Facet lanes stay locked until the panel is readable and the text is corrected" : "Facet lanes open"}: ${facets.join(", ")}.`
      : "Facet lanes stay locked until the panel is readable and the text is corrected.";
    const next = guide.clean(version?.next_step);
    const good = [
      lanes,
      next,
      "The package front is context and does not count as the ingredient panel.",
      "Nothing on this card is a formulation.",
    ].filter(Boolean).join(" ");
    const evidence = evidenceFor(product, version);
    const sources = evidence.length
      ? evidence.map((row) => receipt(row, version)).join("")
      : `<p>No source receipt is attached to this year.</p>`;
    return `<article class="card">
      <h2>${esc(version.year)} · ${esc(evidenceState(version))}</h2>
      <dl>
        <div><dt>When</dt><dd>${esc(version.label || version.year)}</dd></div>
        <div><dt>Where</dt><dd>${esc(guide.clean(version?.photo_quality?.role) || "Source place not recorded")}</dd></div>
        <div><dt>What is there</dt><dd>${esc(what)}</dd></div>
        <div><dt>Good to know</dt><dd>${esc(good)}</dd></div>
        <div><dt>Source</dt><dd>${sources}<p class="note">JSON, CSV, and Markdown for this product stay with the record. This page does not export them.</p></dd></div>
      </dl>
    </article>`;
  }

  function yearStrip(product, scope, selectedYear, selectedTerm) {
    const buttons = (product?.versions || []).map((version) => {
      const selected = String(version.year) === String(selectedYear);
      const lit = versionHasTerm(version, selectedTerm);
      return `<button type="button" class="${lit ? "is-selected" : ""}" data-action="year" data-scope="${esc(scope)}" data-year="${esc(version.year)}" aria-pressed="${selected ? "true" : "false"}">${esc(version.year)} ${esc(evidenceState(version))}</button>`;
    }).join("");
    return `<div class="years" aria-label="Years 1912 to 2026">${buttons}</div>
      <p class="note">Years without a record on this product are omitted. A missing year is a proof gap, not evidence of absence.</p>`;
  }

  function productOptions(selected) {
    return products().map((row) => `<option value="${esc(row.id)}" ${row.id === selected ? "selected" : ""}>${esc(row.name || row.id)}</option>`).join("");
  }

  function renderNav() {
    navEl.innerHTML = SCREENS.map(([id, label]) => {
      const current = id === state.screen ? "true" : "false";
      return `<button type="button" data-action="screen" data-screen="${id}" aria-current="${current === "true" ? "page" : "false"}">${label}</button>`;
    }).join("");
  }

  function renderExplorer() {
    const query = state.explorer;
    const matches = guide.filterMenus(state.menus, query);
    const groups = takeGroups(guide.groupByPlaceThenDate(matches), 36);
    const shown = groups.reduce((sum, group) => sum + group.rows.length, 0);
    const open = matches.find((menu) => menu.id === query.openId) || null;
    const rows = groups.map((group) => {
      const buttons = group.rows.map((menu) => `<button type="button" class="row" data-action="open-menu" data-menu-id="${esc(menu.id)}"><strong>${esc(menu.title || "Menu")}</strong><small>${esc(whenLine(menu))} · ${esc(guide.sourceLine(menu))}</small></button>`).join("");
      return `<section class="group"><h2>${esc(group.place)}</h2>${buttons}</section>`;
    }).join("");
    leadEl.textContent = guide.explorerSentence(matches, query);
    return `<form id="explorer-form" class="controls">
        <label><span>When</span><input name="yearMin" inputmode="numeric" value="${esc(query.yearMin)}" aria-label="From year"><input name="yearMax" inputmode="numeric" value="${esc(query.yearMax)}" aria-label="To year"></label>
        <label><span>Where</span><input name="place" value="${esc(query.place)}" aria-label="Place"></label>
        <label><span>What is there</span><input name="food" value="${esc(query.food)}" aria-label="Food term"></label>
        <label><span>Source</span><select name="source" aria-label="Source">
          <option value="all" ${query.source === "all" ? "selected" : ""}>All</option>
          <option value="nypl" ${query.source === "nypl" ? "selected" : ""}>NYPL</option>
          <option value="cia" ${query.source === "cia" ? "selected" : ""}>CIA</option>
          <option value="matched" ${query.source === "matched" ? "selected" : ""}>Matched</option>
        </select></label>
        <button type="submit">Scan</button>
      </form>
      ${open ? menuCard(open) : `<p class="note">Select a menu.</p>`}
      <p class="note">Showing ${shown} of ${matches.length}. Narrow When, Where, or What is there to see more.</p>
      ${rows || `<p class="note">No menus in this slice.</p>`}`;
  }

  function askResult() {
    const found = guide.searchMenus(state.menus, state.ask.question);
    let matches = found.matches;
    if (state.ask.decade) {
      matches = matches.filter((row) => {
        const year = guide.yearOf(row.menu);
        return year && `${Math.floor(year / 10) * 10}s` === state.ask.decade;
      });
    }
    if (state.ask.place) {
      matches = matches.filter((row) => guide.placeOf(row.menu).toLowerCase().includes(state.ask.place));
    }
    return { parsed: found.parsed, matches, total: found.matches.length };
  }

  function priceChart(parsed) {
    const text = state.ask.question.toLowerCase();
    const dish = text.includes("oyster") ? "oyster" : text.includes("lobster") ? "lobster" : "";
    let rows = state.priceRows.filter((row) => row.confidence !== "low" && (!dish || row.dish === dish));
    if (parsed.places?.length) {
      rows = rows.filter((row) => parsed.places.some((place) => String(row.place || "").toLowerCase().includes(place)));
    }
    const groups = guide.groupPrices(rows);
    const max = Math.max(...groups.map((group) => group.rows.length), 1);
    const buttons = groups.map((group) => {
      const indexed = group.rows.map((row) => Number(row.todayUsd)).filter((value) => Number.isFinite(value));
      const span = indexed.length ? `${Math.min(...indexed).toFixed(0)}–${Math.max(...indexed).toFixed(0)}` : "not safely indexed";
      const height = Math.max(8, Math.round((group.rows.length / max) * 72));
      const place = group.place.toLowerCase();
      return `<button type="button" data-action="ask-place" data-place="${esc(place)}" aria-pressed="${state.ask.place === place ? "true" : "false"}"><i style="height:${height}px"></i><span>${esc(group.place)} ${esc(span)}</span></button>`;
    }).join("");
    return `<div class="chart" aria-label="Place price comparison">${buttons || `<p class="note">No indexed price marks for this question.</p>`}</div>`;
  }

  function decadeChart(matches) {
    const counts = guide.decadeCounts(matches);
    const max = Math.max(...counts.map((row) => row[1]), 1);
    const buttons = counts.map(([decade, count]) => {
      const height = Math.max(8, Math.round((count / max) * 72));
      return `<button type="button" data-action="ask-decade" data-decade="${esc(decade)}" aria-pressed="${state.ask.decade === decade ? "true" : "false"}"><i style="height:${height}px"></i><span>${esc(decade)} ${count}</span></button>`;
    }).join("");
    return `<div class="chart" aria-label="Counts by decade">${buttons}</div>`;
  }

  function renderAsk() {
    if (!state.ask.unlocked) {
      leadEl.textContent = "Ask is locked for this session.";
      return `<form id="ask-gate" class="gate">
        <label><span>Shared secret</span><input name="secret" type="password" autocomplete="off" aria-label="Shared secret"></label>
        <button type="submit">Unlock</button>
        ${state.ask.error ? `<p class="note">${esc(state.ask.error)}</p>` : ""}
      </form>`;
    }
    if (!state.ask.question) {
      leadEl.textContent = "Pick one question.";
      return `<div class="actions">${QUESTIONS.map((question) => `<button type="button" data-action="ask-question" data-question="${esc(question)}">${esc(question)}</button>`).join("")}</div>`;
    }
    const result = askResult();
    const slice = result.matches.slice(0, 24);
    const groups = guide.groupByPlaceThenDate(slice.map((row) => row.menu));
    leadEl.textContent = guide.answerSentence(state.ask.question, result.matches);
    const chart = result.parsed.wantsPrice ? priceChart(result.parsed) : decadeChart(result.total ? guide.searchMenus(state.menus, state.ask.question).matches : []);
    const cards = groups.map((group) => `<section class="group"><h2>${esc(group.place)}</h2>${group.rows.map(menuCard).join("")}</section>`).join("");
    return `${chart}
      <p class="note"><button type="button" data-action="ask-clear">Another question</button></p>
      ${cards || `<p class="note">No menus in this slice.</p>`}`;
  }

  function visiblePrices() {
    return state.priceRows.filter((row) => {
      if (row.dish !== state.price.dish) return false;
      if (!state.price.includeLow && row.confidence === "low") return false;
      if (state.price.currency !== "all" && row.currency !== state.price.currency) return false;
      return true;
    });
  }

  function renderPrices() {
    const rows = visiblePrices();
    const groups = guide.groupPrices(rows);
    leadEl.textContent = guide.priceSentence(state.price.dish, state.price.scale, rows);
    const scales = [
      ["today", "Indexed to today"],
      ["raw", "As printed"],
      ["relative", "As local value"],
    ];
    const scaleButtons = scales.map(([id, label]) => `<button type="button" data-action="scale" data-scale="${id}" aria-pressed="${state.price.scale === id ? "true" : "false"}">${label}</button>`).join("");
    const dishes = ["lobster", "oyster"].map((dish) => `<button type="button" data-action="dish" data-dish="${dish}" aria-pressed="${state.price.dish === dish ? "true" : "false"}">${dish === "oyster" ? "Oyster" : "Lobster"}</button>`).join("");
    const cards = groups.map((group) => {
      const marks = group.rows.map((row) => {
        const reading = guide.priceReading(row, state.price.scale);
        const sourceName = row.sourceKey === "nypl" ? "Open in NYPL Digital Collections" : "Open in CIA Digital Collections";
        return `<article class="card">
          <h2>${esc(row.item)}</h2>
          <dl>
            <div><dt>When</dt><dd>${esc(row.year || "Year not recorded")}</dd></div>
            <div><dt>Where</dt><dd>${esc(row.place)}</dd></div>
            <div><dt>What is there</dt><dd>${esc(row.item)}. Printed ${esc(guide.priceReading(row, "raw"))}.</dd></div>
            <div><dt>Good to know</dt><dd>${esc(reading)}. Confidence ${esc(row.confidence)}. Candidate from the price snapshot, not a verified index.</dd></div>
            <div><dt>Source</dt><dd>${esc(row.menuTitle)}. ${sourceAnchor(row.sourceUrl, sourceName)}</dd></div>
          </dl>
        </article>`;
      }).join("");
      return `<section class="group"><h2>${esc(group.place)}</h2>${marks}</section>`;
    }).join("");
    return `<div class="scales">${dishes}${scaleButtons}
        <button type="button" data-action="confidence" aria-pressed="${state.price.includeLow ? "true" : "false"}">${state.price.includeLow ? "Hide low confidence" : "Show low confidence"}</button>
        <label><span>Currency</span><select id="price-currency" aria-label="Currency">
          ${["all", "USD", "GBP", "FRF"].map((currency) => `<option value="${currency}" ${state.price.currency === currency ? "selected" : ""}>${currency === "all" ? "All currencies" : currency}</option>`).join("")}
        </select></label>
      </div>
      <p class="note">Low-confidence marks stay out until that facet is chosen. A mark that cannot be indexed stays in its place and year.</p>
      ${cards || `<p class="note">No marks on this scale.</p>`}`;
  }

  function buildDeck(query) {
    const text = guide.clean(query).toLowerCase();
    const decade = text.match(/\b((?:1[89]|20)\d0)s\b/);
    const words = text.replace(/\b(?:1[89]|20)\d0s\b/g, " ").split(/[^a-z]+/).filter((word) => word.length > 2);
    const rows = [];
    for (const menu of state.menus) {
      const year = guide.yearOf(menu);
      if (decade) {
        const start = Number(decade[1]);
        if (!year || year < start || year > start + 9) continue;
      }
      const hay = [menu.title, menu.restaurant, guide.placeOf(menu), ...(menu.topDishes || [])].join(" ").toLowerCase();
      if (words.length && !words.every((word) => hay.includes(word))) continue;
      rows.push(menu);
    }
    rows.sort((a, b) => (guide.yearOf(a) || 9999) - (guide.yearOf(b) || 9999) || guide.clean(a.title).localeCompare(guide.clean(b.title)));
    return rows.slice(0, 60);
  }

  function savedGroups() {
    const groups = new Map();
    const rows = [...state.trail.saved].sort((a, b) => guide.clean(a.place).localeCompare(guide.clean(b.place)) || (a.year || 0) - (b.year || 0));
    for (const row of rows) {
      const place = row.place || "Unknown";
      if (!groups.has(place)) groups.set(place, []);
      groups.get(place).push(row);
    }
    return [...groups.entries()];
  }

  function renderTrail() {
    const menu = state.trail.deck[state.trail.index] || null;
    if (state.trail.atEnd) leadEl.textContent = "This deck is finished. Search for a place, a dish, or a decade.";
    else if (!menu) leadEl.textContent = "Search for a place, a dish, or a decade.";
    else leadEl.textContent = `${guide.placeOf(menu)} in ${guide.yearOf(menu) || "an unrecorded year"}.`;
    const saved = savedGroups().map(([place, rows]) => {
      const lines = rows.map((row) => `<p><strong>${esc(row.title)}</strong> ${esc(row.year || "Year not recorded")} · ${esc(row.kind === "source" ? "Source saved" : "Card saved")}</p>`).join("");
      return `<section class="group"><h2>${esc(place)}</h2>${lines}</section>`;
    }).join("");
    const savedCard = menu && state.trail.saved.some((row) => row.id === menu.id && row.kind === "card");
    return `<form id="trail-form" class="controls">
        <label><span>Search</span><input id="trail-search" name="query" value="${esc(state.trail.query)}" aria-label="Search the trail"></label>
        <button type="submit">Search</button>
        <label><span>Trail name</span><input id="trail-name" name="name" value="${esc(state.trail.name)}" aria-label="Trail name"></label>
      </form>
      ${menu ? menuCard(menu).replace(`class="card"`, `class="card trail-card"`) : `<article class="card trail-card"><h2>No card in hand</h2><p>Search for a place, a dish, or a decade.</p></article>`}
      <div class="actions">
        <button type="button" data-action="trail-prev">Previous card</button>
        <button type="button" data-action="trail-next">Next card</button>
        <button type="button" data-action="trail-save" aria-label="Save this card" aria-pressed="${savedCard ? "true" : "false"}">Save this card</button>
        <button type="button" data-action="trail-source">Save source</button>
      </div>
      <p class="note">${state.trail.deck.length ? `Card ${Math.min(state.trail.index + 1, state.trail.deck.length)} of ${state.trail.deck.length}.` : "The deck is empty."} Swipe the card left for the next one and right for the previous one.</p>
      <section id="saved"><h2>${esc(state.trail.name || "This trail")}</h2>${saved || `<p class="note">Nothing saved on this trail yet.</p>`}</section>`;
  }

  function renderStory() {
    const product = productById(state.story.productId);
    if (!product) {
      leadEl.textContent = "No product story is loaded.";
      return `<p class="note">The product snapshot did not load.</p>`;
    }
    state.story.productId = product.id;
    leadEl.textContent = guide.clean(product.story_thesis) || guide.clean(product.summary) || product.name;
    const versions = (product.versions || []).filter((version) => !state.story.term || versionHasTerm(version, state.story.term));
    const selected = (product.versions || []).find((version) => String(version.year) === String(state.story.year));
    const gap = state.story.term && selected && !versionHasTerm(selected, state.story.term)
      ? `<p class="note">${esc(selected.year)} does not print ${esc(state.story.term)}. That silence is a gap, not evidence of absence.</p>`
      : "";
    return `<label class="controls"><span>Product</span><select id="story-product" aria-label="Product">${productOptions(product.id)}</select></label>
      <p id="claim-gate" class="gate">No formulation claim without manual verification. ${esc(product.claim_boundary || "")}</p>
      ${termRail(product, "story", state.story.term)}
      ${yearStrip(product, "story", state.story.year, state.story.term)}
      ${gap}
      ${versions.map((version) => vintageCard(product, version)).join("")}`;
  }

  function renderProof() {
    const product = productById(state.proof.productId);
    if (!product) {
      leadEl.textContent = "No product is loaded for review.";
      return `<p class="note">The product snapshot did not load.</p>`;
    }
    state.proof.productId = product.id;
    const versions = product.versions || [];
    const current = versions.find((version) => String(version.year) === String(state.proof.year)) || versions[0];
    const compare = versions.find((version) => String(version.year) === String(state.proof.compareYear) && version !== current) || null;
    leadEl.textContent = current ? guide.proofSentence(current) : "Select a year.";
    const options = [`<option value="">No second year</option>`].concat(versions.map((version) => `<option value="${esc(version.year)}" ${String(version.year) === String(state.proof.compareYear) ? "selected" : ""}>${esc(version.year)} ${esc(evidenceState(version))}</option>`));
    return `<label class="controls"><span>Product</span><select id="proof-product" aria-label="Product">${productOptions(product.id)}</select></label>
      <p id="claim-gate" class="gate">No formulation claim without manual verification. ${esc(product.claim_boundary || "")}</p>
      ${yearStrip(product, "proof", current?.year || "", state.proof.term)}
      ${termRail(product, "proof", state.proof.term)}
      <label class="controls"><span>Compare</span><select id="proof-compare" aria-label="Compare year">${options.join("")}</select></label>
      <div class="compare ${compare ? "is-two" : ""}">
        ${current ? proofCard(product, current) : ""}
        ${compare ? proofCard(product, compare) : ""}
      </div>`;
  }

  function render() {
    renderNav();
    const current = SCREENS.find((row) => row[0] === state.screen) || SCREENS[0];
    titleEl.textContent = current[2];
    if (!state.ready) {
      leadEl.textContent = state.error || "Loading the archive snapshot in this browser.";
      screenEl.innerHTML = state.error ? `<p class="note">${esc(state.error)}</p>` : `<p class="note">Loading the archive snapshot in this browser.</p>`;
      return;
    }
    if (state.screen === "story") titleEl.textContent = productById(state.story.productId)?.name || current[2];
    const views = {
      explorer: renderExplorer,
      ask: renderAsk,
      prices: renderPrices,
      trail: renderTrail,
      story: renderStory,
      proof: renderProof,
    };
    screenEl.innerHTML = (views[state.screen] || renderExplorer)();
  }

  function show(screen) {
    state.screen = screen;
    const next = `#${screen}`;
    if (location.hash !== next) history.replaceState(null, "", next);
    render();
  }

  function persistTrail() {
    try {
      localStorage.setItem(TRAIL_KEY, JSON.stringify({
        name: state.trail.name,
        query: state.trail.query,
        saved: state.trail.saved,
      }));
    } catch (error) {
      // Private mode can block storage. The trail still works in memory.
    }
  }

  function loadTrail() {
    try {
      const saved = JSON.parse(localStorage.getItem(TRAIL_KEY) || "{}");
      if (saved.name) state.trail.name = saved.name;
      if (saved.query) state.trail.query = saved.query;
      if (Array.isArray(saved.saved)) state.trail.saved = saved.saved;
    } catch (error) {
      state.trail.saved = [];
    }
  }

  function stepTrail(delta) {
    if (!state.trail.deck.length) {
      state.trail.atEnd = true;
      render();
      document.getElementById("trail-search")?.focus();
      return;
    }
    const next = state.trail.index + delta;
    if (next >= state.trail.deck.length) {
      state.trail.atEnd = true;
      render();
      document.getElementById("trail-search")?.focus();
      return;
    }
    if (next < 0) return;
    state.trail.index = next;
    state.trail.atEnd = false;
    render();
  }

  function saveTrail(kind) {
    const menu = state.trail.deck[state.trail.index];
    if (!menu) return;
    const index = state.trail.saved.findIndex((row) => row.id === menu.id && row.kind === kind);
    if (index >= 0) state.trail.saved.splice(index, 1);
    else {
      state.trail.saved.push({
        id: menu.id,
        kind,
        title: menu.title || menu.restaurant || "Menu",
        place: guide.placeOf(menu),
        year: guide.yearOf(menu),
        source: guide.sourceLine(menu),
      });
    }
    persistTrail();
    render();
  }

  async function sha256Hex(value) {
    const bytes = new TextEncoder().encode(String(value || ""));
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  async function unlock(secret) {
    let hash = "";
    try {
      hash = await sha256Hex(secret);
    } catch (error) {
      state.ask.error = "This browser cannot verify the shared secret.";
      state.ask.unlocked = false;
      render();
      return;
    }
    if (hash !== ASK_HASH) {
      state.ask.error = "Shared secret did not match.";
      state.ask.unlocked = false;
      render();
      return;
    }
    state.ask.error = "";
    state.ask.unlocked = true;
    try {
      sessionStorage.setItem(ASK_KEY, hash);
    } catch (error) {
      // The in-memory unlock still stands.
    }
    render();
  }

  function onClick(event) {
    const button = event.target.closest("button");
    if (!button || !button.dataset.action) return;
    const action = button.dataset.action;
    if (action === "screen") show(button.dataset.screen);
    if (action === "open-menu") {
      state.explorer.openId = button.dataset.menuId || "";
      render();
    }
    if (action === "ask-question") {
      state.ask.question = button.dataset.question || "";
      state.ask.decade = "";
      state.ask.place = "";
      render();
    }
    if (action === "ask-clear") {
      state.ask.question = "";
      state.ask.decade = "";
      state.ask.place = "";
      render();
    }
    if (action === "ask-decade") {
      state.ask.decade = state.ask.decade === button.dataset.decade ? "" : button.dataset.decade;
      render();
    }
    if (action === "ask-place") {
      state.ask.place = state.ask.place === button.dataset.place ? "" : button.dataset.place;
      render();
    }
    if (action === "scale") {
      state.price.scale = button.dataset.scale || "today";
      render();
    }
    if (action === "dish") {
      state.price.dish = button.dataset.dish || "lobster";
      render();
    }
    if (action === "confidence") {
      state.price.includeLow = !state.price.includeLow;
      render();
    }
    if (action === "term") {
      const bucket = button.dataset.scope === "proof" ? state.proof : state.story;
      bucket.term = guide.termKey(bucket.term) === guide.termKey(button.dataset.term) ? "" : button.dataset.term;
      render();
    }
    if (action === "year") {
      const bucket = button.dataset.scope === "proof" ? state.proof : state.story;
      bucket.year = button.dataset.year || "";
      render();
    }
    if (action === "trail-next") stepTrail(1);
    if (action === "trail-prev") stepTrail(-1);
    if (action === "trail-save") saveTrail("card");
    if (action === "trail-source") saveTrail("source");
  }

  function onSubmit(event) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (form.id === "ask-gate") {
      event.preventDefault();
      const secret = String(new FormData(form).get("secret") || "");
      form.reset();
      unlock(secret);
    }
    if (form.id === "explorer-form") {
      event.preventDefault();
      const data = new FormData(form);
      state.explorer.place = String(data.get("place") || "");
      state.explorer.food = String(data.get("food") || "");
      state.explorer.yearMin = String(data.get("yearMin") || "");
      state.explorer.yearMax = String(data.get("yearMax") || "");
      state.explorer.source = String(data.get("source") || "all");
      state.explorer.openId = "";
      render();
    }
    if (form.id === "trail-form") {
      event.preventDefault();
      state.trail.query = String(new FormData(form).get("query") || "");
      state.trail.deck = buildDeck(state.trail.query);
      state.trail.index = 0;
      state.trail.atEnd = false;
      persistTrail();
      render();
    }
  }

  function onChange(event) {
    const target = event.target;
    if (target.id === "price-currency") {
      state.price.currency = target.value;
      render();
    }
    if (target.id === "story-product") {
      state.story.productId = target.value;
      state.story.term = "";
      state.story.year = "";
      render();
    }
    if (target.id === "proof-product") {
      state.proof.productId = target.value;
      state.proof.term = "";
      state.proof.year = "";
      state.proof.compareYear = "";
      render();
    }
    if (target.id === "proof-compare") {
      state.proof.compareYear = target.value;
      render();
    }
  }

  function onInput(event) {
    if (event.target.id !== "trail-name") return;
    state.trail.name = event.target.value;
    const heading = document.querySelector("#saved h2");
    if (heading) heading.textContent = state.trail.name || "This trail";
    persistTrail();
  }

  function onPointerDown(event) {
    const card = event.target.closest(".trail-card");
    if (!card) return;
    swipe = { x: event.clientX, pointerId: event.pointerId };
    if (card.setPointerCapture) card.setPointerCapture(event.pointerId);
  }

  function onPointerUp(event) {
    if (!swipe || swipe.pointerId !== event.pointerId) return;
    const delta = event.clientX - swipe.x;
    swipe = null;
    if (delta <= -72) stepTrail(1);
    else if (delta >= 72) stepTrail(-1);
  }

  async function load() {
    const [menusPayload, pricePayload, navigatorPayload] = await Promise.all([
      fetch("../data/menus.json").then((response) => response.json()),
      fetch("./price-examples.json").then((response) => response.json()),
      fetch("../data/product-evidence/navigator_data.json").then((response) => response.json()),
    ]);
    state.menus = Array.isArray(menusPayload) ? menusPayload : menusPayload.menus || [];
    state.priceRows = pricePayload.rows || [];
    state.navigator = navigatorPayload;
    state.trail.deck = buildDeck(state.trail.query);
    state.ready = true;
  }

  try {
    state.ask.unlocked = sessionStorage.getItem(ASK_KEY) === ASK_HASH;
  } catch (error) {
    state.ask.unlocked = false;
  }
  loadTrail();
  const initial = location.hash.replace("#", "");
  if (SCREENS.some((row) => row[0] === initial)) state.screen = initial;
  document.body.addEventListener("click", onClick);
  document.body.addEventListener("submit", onSubmit);
  document.body.addEventListener("change", onChange);
  document.body.addEventListener("input", onInput);
  screenEl.addEventListener("pointerdown", onPointerDown);
  screenEl.addEventListener("pointerup", onPointerUp);
  window.addEventListener("hashchange", () => {
    const next = location.hash.replace("#", "");
    if (!SCREENS.some((row) => row[0] === next) || next === state.screen) return;
    state.screen = next;
    render();
  });
  render();
  load().then(render).catch((error) => {
    state.error = error?.message || "The archive snapshot did not load.";
    render();
  });
})();
