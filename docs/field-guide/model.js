(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MenuGraphFieldGuide = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const STOP = new Set(["with", "and", "that", "are", "the", "from", "before", "prices", "price", "this", "for", "into", "over", "than", "dishes", "dish", "menu", "menus"]);

  function clean(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function tidyPlace(value) {
    const stripped = clean(value).replace(/^\(+|\)+$/g, "");
    if (!stripped || /^unknown$/i.test(stripped)) return "";
    if (stripped === stripped.toLowerCase()) return stripped.replace(/\b[a-z]/g, (char) => char.toUpperCase());
    return stripped;
  }

  function placeOf(menu) {
    return tidyPlace(menu?.city) || tidyPlace(menu?.state) || tidyPlace(menu?.country) || "Unknown";
  }

  function yearOf(menu) {
    const year = Number(menu?.year);
    return Number.isFinite(year) && year > 0 ? year : null;
  }

  function sourceName(menu) {
    return menu?.sourceKey === "nypl" ? "NYPL" : "CIA";
  }

  function sourceLine(menu) {
    return menu?.sourceKey === "nypl" ? "Open in NYPL Digital Collections" : "Open in CIA Digital Collections";
  }

  function sourceUrl(menu) {
    return clean(menu?.itemUrl || menu?.url);
  }

  function whatIsThere(menu) {
    const dishes = Array.isArray(menu?.topDishes) ? menu.topDishes.map(clean).filter(Boolean) : [];
    if (!dishes.length) return "No transcript text available for this page.";
    return dishes.slice(0, 8).join(", ");
  }

  function goodToKnow(menu) {
    const parts = [];
    const rights = clean(menu?.rights);
    if (rights) parts.push(rights);
    const matches = Number(menu?.matchCount || 0);
    if (matches > 0) parts.push(`${matches} cross-source match${matches === 1 ? "" : "es"}`);
    if (!parts.length) parts.push("Collection page only. Package photos are not shown.");
    return parts.join(" ");
  }

  function haystack(menu) {
    return [menu?.title, menu?.restaurant, placeOf(menu), ...(menu?.topDishes || [])].join(" ").toLowerCase();
  }

  function filterMenus(menus, query = {}) {
    const place = clean(query.place).toLowerCase();
    const food = clean(query.food).toLowerCase();
    const source = query.source || "all";
    const yearMin = Number(query.yearMin || 0);
    const yearMax = Number(query.yearMax || 9999);
    return (menus || []).filter((menu) => {
      const year = yearOf(menu);
      const bounded = yearMin > 0 || (yearMax > 0 && yearMax < 9999);
      if (bounded && !year) return false;
      if (year && (year < yearMin || year > yearMax)) return false;
      if (place && !placeOf(menu).toLowerCase().includes(place)) return false;
      if (food && !haystack(menu).includes(food)) return false;
      if (source === "nypl" && menu.sourceKey !== "nypl") return false;
      if (source === "cia" && menu.sourceKey === "nypl") return false;
      if (source === "matched" && !(Number(menu.matchCount || 0) > 0)) return false;
      return true;
    });
  }

  function explorerSentence(menus, query = {}) {
    const count = (menus || []).length;
    const place = clean(query.place) || "the archive";
    const food = clean(query.food);
    const yearMin = query.yearMin || "the earliest year";
    const yearMax = query.yearMax || "the latest year";
    const dish = food ? ` mentioning ${food}` : "";
    if (count < 5) return `The evidence is thin: ${count} menu${count === 1 ? "" : "s"}${dish} in ${place} from ${yearMin} to ${yearMax}.`;
    return `${count.toLocaleString()} menus${dish} in ${place} from ${yearMin} to ${yearMax}.`;
  }

  function groupByPlaceThenDate(menus) {
    const groups = new Map();
    const yearKey = (menu) => yearOf(menu) || 9999;
    const sorted = [...(menus || [])].sort((a, b) => placeOf(a).localeCompare(placeOf(b)) || yearKey(a) - yearKey(b) || clean(a.title).localeCompare(clean(b.title)));
    for (const menu of sorted) {
      const place = placeOf(menu);
      if (!groups.has(place)) groups.set(place, []);
      groups.get(place).push(menu);
    }
    return [...groups.entries()].map(([place, rows]) => ({ place, rows }));
  }

  function placesIn(text) {
    const places = [];
    if (text.includes("new york")) places.push("new york");
    if (text.includes("boston")) places.push("boston");
    return places;
  }

  function parseQuestion(question) {
    const text = clean(question).toLowerCase();
    const before = text.match(/before\s+(\d{4})/);
    const yearMax = before ? Number(before[1]) - 1 : null;
    const noSplit = text.replace(/before\s+\d{4}/g, " ").split(/\bno\b/);
    const tokens = (value) => value.split(/[^a-z]+/).filter((word) => word.length > 2 && !STOP.has(word));
    const places = placesIn(text);
    let food = noSplit[0] || "";
    places.forEach((place) => {
      food = food.replace(place, " ");
    });
    const orMatch = food.match(/\b([a-z]{3,})\s+or\s+([a-z]{3,})\b/);
    const alternatives = orMatch ? [orMatch[1], orMatch[2]].filter((word) => !STOP.has(word)) : [];
    if (orMatch) food = food.replace(orMatch[0], " ");
    return {
      yearMax,
      required: tokens(food),
      alternatives,
      excluded: tokens(noSplit.slice(1).join(" ")),
      places,
      place: places[0] || "",
      wantsPrice: /\bprices?\b/.test(text),
    };
  }

  function mentions(text, word) {
    if (text.includes(word)) return true;
    if (word.endsWith("s") && word.length > 4 && text.includes(word.slice(0, -1))) return true;
    return false;
  }

  function searchMenus(menus, question) {
    const parsed = parseQuestion(question);
    const matches = [];
    for (const menu of menus || []) {
      const year = yearOf(menu);
      if (parsed.yearMax && year && year > parsed.yearMax) continue;
      const text = haystack(menu);
      const places = parsed.places || (parsed.place ? [parsed.place] : []);
      if (places.length) {
        const where = `${text} ${placeOf(menu).toLowerCase()}`;
        if (!places.some((place) => where.includes(place))) continue;
      }
      if (parsed.excluded.some((word) => mentions(text, word))) continue;
      if (parsed.alternatives?.length && !parsed.alternatives.some((word) => mentions(text, word))) continue;
      const hits = (parsed.required || []).filter((word) => mentions(text, word)).length;
      if (parsed.required.length && hits !== parsed.required.length) continue;
      matches.push({ menu, hits });
    }
    matches.sort((a, b) => b.hits - a.hits || (yearOf(a.menu) || 9999) - (yearOf(b.menu) || 9999));
    return { parsed, matches: matches.slice(0, 80) };
  }

  function answerSentence(question, matches) {
    const count = matches.length;
    if (count < 5) return `The evidence is thin: ${count} menu${count === 1 ? "" : "s"} match “${clean(question)}”.`;
    return `${count.toLocaleString()} menus match “${clean(question)}”, grouped by place and then by year.`;
  }

  function decadeCounts(matches) {
    const counts = new Map();
    for (const row of matches) {
      const year = yearOf(row.menu);
      const decade = year ? `${Math.floor(year / 10) * 10}s` : "Unknown";
      counts.set(decade, (counts.get(decade) || 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }

  function priceSentence(dish, scale, rows) {
    const label = dish === "oyster" ? "Oyster" : "Lobster";
    const scaleLabel = scale === "raw" ? "as printed" : scale === "relative" ? "as local value" : "indexed to today";
    const places = [...new Set(rows.map((row) => row.place))];
    return `${label} in the sample, ${scaleLabel}. Places in this scan: ${places.join(", ") || "none"}. These figures are candidates from the price snapshot, not a verified index.`;
  }

  function todayBand(row) {
    const value = Number(row?.todayUsd);
    if (row?.todayUsd == null || !Number.isFinite(value)) return "not safely indexed";
    const format = (amount) => amount.toLocaleString(undefined, { maximumFractionDigits: 2 });
    return `about ${format(value * 0.9)} to ${format(value * 1.1)} today-USD`;
  }

  function priceReading(row, scale) {
    if (scale === "raw") return clean(row.rawPrice) || (row.amount != null ? `${row.amount} ${row.currency || ""}`.trim() : "not printed");
    if (scale === "relative") return row.relativeIndex != null ? `local index ${row.relativeIndex}` : "not safely indexed";
    return todayBand(row);
  }

  function groupPrices(rows) {
    const groups = new Map();
    const sorted = [...rows].sort((a, b) => a.place.localeCompare(b.place) || (a.year || 0) - (b.year || 0));
    for (const row of sorted) {
      if (!groups.has(row.place)) groups.set(row.place, []);
      groups.get(row.place).push(row);
    }
    return [...groups.entries()].map(([place, items]) => ({ place, rows: items }));
  }

  function termKey(value) {
    return clean(value).toLowerCase();
  }

  function versionTerms(version) {
    return (version?.label_extract?.legible_terms || []).map(clean).filter(Boolean);
  }

  function termIndex(product) {
    const byKey = new Map();
    for (const version of product?.versions || []) {
      for (const term of versionTerms(version)) {
        const key = termKey(term);
        if (!byKey.has(key)) byKey.set(key, { term, years: [] });
        const row = byKey.get(key);
        if (!row.years.includes(version.year)) row.years.push(version.year);
      }
    }
    return [...byKey.values()].sort((a, b) => b.years.length - a.years.length || a.term.localeCompare(b.term));
  }

  function proofSentence(version) {
    const year = version?.year || "This";
    if (version?.status === "gap_publishable") return `The ${year} panel cannot support a claim yet. This year is a publishable gap.`;
    if (version?.status === "label_text_candidate") return `The ${year} text is still a candidate and cannot support a recipe claim.`;
    if (version?.status === "usable_photo") return `The ${year} page still needs a readable ingredient panel.`;
    return `The ${year} panel cannot support a claim yet.`;
  }

  return {
    clean,
    placeOf,
    yearOf,
    sourceName,
    sourceLine,
    sourceUrl,
    whatIsThere,
    goodToKnow,
    filterMenus,
    explorerSentence,
    groupByPlaceThenDate,
    parseQuestion,
    searchMenus,
    answerSentence,
    decadeCounts,
    priceSentence,
    priceReading,
    todayBand,
    groupPrices,
    termKey,
    termIndex,
    proofSentence,
  };
});
