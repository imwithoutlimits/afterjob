/* CI helper — parses every Pages Function module (import = syntax check).
   The lib files only define functions/consts, so importing is side-effect free. */
import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";

const root = join(process.cwd(), "functions");

function walk(dir, out = []) {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, name.name);
    if (name.isDirectory()) walk(p, out);
    else if (name.name.endsWith(".js")) out.push(p);
  }
  return out;
}

const files = walk(root);
let failed = 0;
for (const f of files) {
  try {
    await import(pathToFileURL(f).href);
    console.log("ok  ", relative(process.cwd(), f));
  } catch (err) {
    failed++;
    console.error("FAIL", relative(process.cwd(), f), "-", err.message);
  }
}
if (failed > 0) {
  console.error(`${failed} function file(s) failed to import`);
  process.exit(1);
}
console.log(`All ${files.length} function modules parse cleanly.`);
