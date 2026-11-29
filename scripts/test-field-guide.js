const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..");
const guide = require(path.join(root, "docs/field-guide/model.js"));
const pageJs = fs.readFileSync(path.join(root, "docs/field-guide/field-guide.js"), "utf8");
const pageHtml = fs.readFileSync(path.join(root, "docs/field-guide/index.html"), "utf8");
const prices = JSON.parse(fs.readFileSync(path.join(root, "docs/field-guide/price-examples.json"), "utf8"));
const navigator = JSON.parse(fs.readFileSync(path.join(root, "docs/data/product-evidence/navigator_data.json"), "utf8"));

const donorMenu = {
  title: "Revere House, Daily Menu",
  city: "Boston",
  year: 1851,
  sourceKey: "nypl",
  itemUrl: "https://digitalcollections.nypl.org/items/example",
  topDishes: ["Oysters"],
  rights: "CC0/Public Domain dataset; image rights follow NYPL Digital Collections item metadata",
  matchCount: 0,
  donor: "NYPL crowdsourcing contributors",
};

assert.strictEqual(guide.placeOf(donorMenu), "Boston");
assert.strictEqual(guide.placeOf({ city: "(boston)" }), "Boston");
assert.strictEqual(guide.placeOf({ country: "unknown" }), "Unknown");
assert.strictEqual(guide.whatIsThere({ topDishes: [] }), "No transcript text available for this page.");
assert.ok(!guide.goodToKnow(donorMenu).toLowerCase().includes("donor"));
assert.ok(!guide.goodToKnow(donorMenu).includes("crowdsourcing"));
assert.strictEqual(guide.sourceLine(donorMenu), "Open in NYPL Digital Collections");
assert.strictEqual(guide.sourceLine({ sourceKey: "cia" }), "Open in CIA Digital Collections");

const oysters = guide.parseQuestion("oysters and champagne in New York before 1920");
assert.strictEqual(oysters.yearMax, 1919);
assert.deepStrictEqual(oysters.places, ["new york"]);
assert.ok(oysters.required.includes("oysters"));
assert.ok(oysters.required.includes("champagne"));
assert.strictEqual(oysters.wantsPrice, false);

const stew = guide.parseQuestion("beef or steak dishes that are stew with carrots and potatoes, no mushrooms");
assert.ok(stew.excluded.includes("mushrooms"));
assert.ok(!stew.required.includes("mushrooms"));
assert.deepStrictEqual(stew.alternatives, ["beef", "steak"]);
assert.ok(stew.required.includes("stew"));
assert.ok(stew.required.includes("carrots"));
assert.ok(stew.required.includes("potatoes"));

const lobster = guide.parseQuestion("lobster prices in Boston and New York");
assert.deepStrictEqual(lobster.places, ["new york", "boston"]);
assert.strictEqual(lobster.wantsPrice, true);

const menus = [
  { id: "ny", title: "Oyster house", city: "New York", year: 1900, topDishes: ["Oysters", "Champagne"] },
  { id: "oyster-only", title: "Oyster bar", city: "New York", year: 1890, topDishes: ["Oysters"] },
  { id: "late", title: "Oyster house", city: "New York", year: 1930, topDishes: ["Oysters", "Champagne"] },
  { id: "boston", title: "Lobster house", city: "Boston", year: 1890, topDishes: ["Lobster"] },
  { id: "shroom", title: "Stew house", city: "Boston", year: 1880, topDishes: ["Beef stew", "Mushrooms", "Carrots", "Potatoes"] },
];
const found = guide.searchMenus(menus, "oysters and champagne in New York before 1920");
assert.deepStrictEqual(found.matches.map((row) => row.menu.id), ["ny"]);
const priced = guide.searchMenus(menus, "lobster prices in Boston and New York");
assert.deepStrictEqual(priced.matches.map((row) => row.menu.id), ["boston"]);
assert.ok(priced.parsed.wantsPrice);
const dated = guide.filterMenus(
  [{ city: "Boston", year: 1889, title: "Dinner" }, { city: "(boston)", title: "Undated" }],
  { place: "Boston", yearMin: 1850, yearMax: 1900 },
);
assert.strictEqual(dated.length, 1);

assert.strictEqual(guide.priceReading({ todayUsd: null, rawPrice: "0.30", relativeIndex: null }, "today"), "not safely indexed");
assert.strictEqual(guide.priceReading({ relativeIndex: null }, "relative"), "not safely indexed");
assert.ok(guide.todayBand({ todayUsd: 10 }).includes("today-USD"));
assert.ok(!guide.todayBand({ todayUsd: 10 }).startsWith("about 10 "));

const oreo = navigator.products.find((row) => row.id === "oreo_original_chocolate_sandwich_cookies");
const sugar = guide.termIndex(oreo).find((row) => row.term === "sugar");
assert.ok(sugar.years.includes(1960));
assert.ok(sugar.years.includes(1993));
assert.ok(guide.proofSentence(oreo.versions.find((row) => row.year === 1912)).includes("publishable gap"));
assert.ok(guide.proofSentence(oreo.versions.find((row) => row.year === 1960)).includes("cannot support a recipe claim"));
assert.strictEqual(prices.rows.length, 89);
assert.ok(pageHtml.includes("field-guide.js"));
assert.ok(pageJs.includes("partial label candidate, not a verified formulation claim"));
assert.ok(pageJs.includes("not evidence of absence"));
assert.ok(!pageJs.includes("donor"));
assert.ok(!pageJs.includes("source_targets"));
assert.ok(!pageJs.includes("menugraph-qa"));

console.log("field guide model tests passed");
