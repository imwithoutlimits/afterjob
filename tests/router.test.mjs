import assert from "node:assert";
import fs from "node:fs";

// Load router with minimal browser globals.
globalThis.window = { addEventListener() {}, scrollTo() {} };
globalThis.location = { hash: "#/reset-password?token=abc123" };
globalThis.document = { getElementById: () => ({ innerHTML: "" }) };
const src = fs.readFileSync(new URL("../js/router.js", import.meta.url), "utf8");
eval(src.replace("const AJRouter", "globalThis.AJRouter"));

let seen = null;
AJRouter.register("reset-password", () => { seen = "reset"; return { html: "reset", mount() {} }; });
AJRouter.register("", () => ({ html: "home", mount() {} }));
assert.equal(AJRouter.currentPath(), "reset-password");
AJRouter.render();
assert.equal(seen, "reset", "reset route with token query must match, not 404");
assert.equal(new URLSearchParams(location.hash.split("?")[1]).get("token"), "abc123");
location.hash = "#/login";
assert.equal(AJRouter.currentPath(), "login");
console.log("router tests passed");
