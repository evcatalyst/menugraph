#!/usr/bin/env node
// Upload docs/data JSON and chat shards to an R2 bucket whose name starts with menugraph-qa.
// Refuses every other bucket name, including meeting-docs.

const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const bucket = process.argv[2] || "menugraph-qa";
if (!/^menugraph-qa($|-)/.test(bucket)) {
  console.error(`Refusing bucket ${bucket}. Only menugraph-qa* is allowed.`);
  process.exit(1);
}

function walk(dir, prefix) {
  const files = [];
  if (!fs.existsSync(dir)) return files;
  for (const name of fs.readdirSync(dir)) {
    const abs = path.join(dir, name);
    const rel = prefix ? `${prefix}/${name}` : name;
    const stat = fs.statSync(abs);
    if (stat.isDirectory()) files.push(...walk(abs, rel));
    else if (name.endsWith(".json")) files.push({ abs, key: rel.split(path.sep).join("/") });
  }
  return files;
}

const jobs = [
  ...walk(path.join(root, "docs", "data"), "data"),
  ...walk(path.join(root, ".cache", "chat-shards"), "data/chat-shards"),
];

if (!jobs.length) {
  console.error("No JSON snapshots to upload.");
  process.exit(1);
}

let failed = 0;
for (const job of jobs) {
  const destination = `${bucket}/${job.key}`;
  const result = spawnSync(
    "npx",
    ["--yes", "wrangler@4", "r2", "object", "put", destination, "--file", job.abs, "--remote", "--content-type", "application/json"],
    { cwd: root, stdio: "inherit" }
  );
  if (result.status !== 0) {
    failed += 1;
    console.error(`Upload failed for ${destination}`);
    break;
  }
}

console.log(`Uploaded ${jobs.length - failed} of ${jobs.length} objects to ${bucket}.`);
process.exit(failed ? 1 : 0);
