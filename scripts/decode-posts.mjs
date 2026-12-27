#!/usr/bin/env node
import fs from "node:fs";
import zlib from "node:zlib";
const data = JSON.parse(fs.readFileSync("blog/posts-bundle.json","utf8"));
for (const [slug, b64] of Object.entries(data)) {
  const buf = zlib.gunzipSync(Buffer.from(b64, "base64"));
  fs.mkdirSync(`blog/${slug}`, {recursive:true});
  fs.writeFileSync(`blog/${slug}/index.html`, buf);
  console.log("wrote", slug, buf.length);
}
