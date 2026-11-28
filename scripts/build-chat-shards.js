#!/usr/bin/env node
// Split committed snapshots into Ask shards small enough for one Worker isolate.
// Output stays in ignored .cache/chat-shards and is uploaded to R2, not git.

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const dataDir = path.join(root, "docs", "data");
const outDir = path.join(root, ".cache", "chat-shards");
// 100 menus keeps the heaviest window under about 5,400 price rows.
// A 400-menu window on this corpus holds 13,518 price rows, which is too large
// to parse inside one Worker isolate after search documents are built.
const shardMenus = 100;

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(dataDir, name), "utf8"));
}

function priceId(record, index) {
  return String(record.id || `${record.menuUid || ""}:${record.menuId || ""}:${record.item || ""}:${index}`);
}

const menus = readJson("menus.json").menus || [];
const prices = readJson("prices.json").records || [];
const pricesByMenu = new Map();
prices.forEach((record, index) => {
  const id = priceId(record, index);
  record.__shardId = id;
  for (const key of [record.menuUid, record.menuId, record.sourceRecordId]) {
    if (key === undefined || key === null || key === "") continue;
    const text = String(key);
    if (!pricesByMenu.has(text)) pricesByMenu.set(text, []);
    pricesByMenu.get(text).push(record);
  }
});

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const shards = [];
const assigned = new Set();

function takePrices(menu) {
  const rows = [];
  for (const key of [menu.uid, menu.id, menu.sourceRecordId]) {
    if (key === undefined || key === null || key === "") continue;
    for (const record of pricesByMenu.get(String(key)) || []) {
      if (assigned.has(record.__shardId)) continue;
      assigned.add(record.__shardId);
      const copy = { ...record };
      delete copy.__shardId;
      rows.push(copy);
    }
  }
  return rows;
}

for (let index = 0; index < menus.length; index += shardMenus) {
  const slice = menus.slice(index, index + shardMenus);
  const shardPrices = slice.flatMap((menu) => takePrices(menu));
  const name = `shard-${String(shards.length).padStart(3, "0")}.json`;
  fs.writeFileSync(path.join(outDir, name), JSON.stringify({ menus: slice, prices: shardPrices }));
  shards.push(`data/chat-shards/${name}`);
}

const orphans = [];
prices.forEach((record) => {
  if (assigned.has(record.__shardId)) return;
  const copy = { ...record };
  delete copy.__shardId;
  orphans.push(copy);
});
if (orphans.length) {
  const name = `shard-${String(shards.length).padStart(3, "0")}.json`;
  fs.writeFileSync(path.join(outDir, name), JSON.stringify({ menus: [], prices: orphans }));
  shards.push(`data/chat-shards/${name}`);
}

const manifest = {
  version: 1,
  shardMenus,
  menus: menus.length,
  prices: prices.length,
  orphans: orphans.length,
  shards,
};
fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest));
console.log(`chat shards ${shards.length} menus ${menus.length} prices ${prices.length} orphans ${orphans.length}`);
