#!/usr/bin/env node
// Hardlink docs/ into .cf-assets. JSON snapshots stay out of the asset upload
// because menus.json and prices.json exceed the Worker static file limit.
// They are served from the MENU_DATA R2 binding. --with-fixtures writes tiny
// stand-ins so wrangler dev can answer /data/*.json before the bucket is filled.

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const src = path.join(root, "docs");
const dest = path.join(root, ".cf-assets");
const withFixtures = process.argv.includes("--with-fixtures");

function relPosix(rel) {
  return rel.split(path.sep).join("/");
}

function omitted(rel) {
  return rel.startsWith("data/") && rel.endsWith(".json");
}

function walk(rel) {
  const abs = path.join(src, rel);
  const stat = fs.statSync(abs);
  if (stat.isDirectory()) {
    fs.mkdirSync(path.join(dest, rel), { recursive: true });
    for (const name of fs.readdirSync(abs)) walk(path.join(rel, name));
    return;
  }
  if (omitted(relPosix(rel))) return;
  const target = path.join(dest, rel);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  try {
    fs.linkSync(abs, target);
  } catch (error) {
    if (error.code !== "EEXIST") fs.copyFileSync(abs, target);
  }
}

function walkSize(dir) {
  let total = 0;
  for (const name of fs.readdirSync(dir)) {
    const abs = path.join(dir, name);
    const stat = fs.statSync(abs);
    total += stat.isDirectory() ? walkSize(abs) : stat.size;
  }
  return total;
}

const fixtures = {
  "menus.json": {
    menus: [
      {
        id: "nypl:1",
        uid: "nypl:1",
        sourceKey: "nypl",
        sourceLabel: "NYPL What's on the Menu?",
        title: "Sample supper",
        year: 1901,
        date: "1901",
        decade: "1900s",
        city: "Boston",
        state: "Massachusetts",
        country: "United States",
        restaurant: "Sample",
        types: ["Dinner"],
        topDishes: ["Oysters"],
        itemUrl: "https://www.nypl.org/research/support/whats-on-the-menu",
        imageUrl: "",
      },
    ],
    summary: {
      total: 1,
      sources: [{ name: "NYPL What's on the Menu?", count: 1 }],
    },
  },
  "prices.json": { records: [] },
  "matches.json": { matches: {} },
  "ontology.json": { categories: {}, terms: [] },
  "date-estimates.json": { records: [] },
  "analytics.json": { summary: {}, topDishes: [] },
  "graph/manifest.json": { version: 1, summary: { menus: 1 } },
  "graph/source-capabilities.json": { sources: [] },
  "graph/core.json": { nodes: [], edges: [] },
  "graph/menu-overlays.json": { menus: [] },
  "graph/evidence-index.json": { records: [] },
};

fs.rmSync(dest, { recursive: true, force: true });
walk("");

if (withFixtures) {
  for (const [name, payload] of Object.entries(fixtures)) {
    const target = path.join(dest, "data", name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, JSON.stringify(payload));
  }
}

console.log(`cf assets ${withFixtures ? "with fixtures" : "without json snapshots"}: ${walkSize(dest)} bytes`);
