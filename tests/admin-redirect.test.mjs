import assert from "node:assert";
import fs from "node:fs";

// Regression: admin.useafterjob.app/ must NOT server-redirect to a hash
// route. Fragments never reach the server, so / -> /#/app/admin loops
// forever in the browser ("Too many redirects"). The shell is served at /
// and js/app.js boot sets the hash client-side.
const worker = fs.readFileSync(new URL("../src/worker.ts", import.meta.url), "utf8");
assert.ok(
  !/admin\.useafterjob\.app"[\s\S]{0,200}Response\.redirect/.test(worker),
  "worker must not redirect admin host (hash redirect loops)",
);
const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
assert.ok(
  app.includes('location.hostname === "admin.useafterjob.app"') &&
    app.includes('location.hash = "#/app/admin"'),
  "client boot must route admin host to #/app/admin",
);
console.log("admin redirect tests passed");
