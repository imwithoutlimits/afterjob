import assert from "node:assert";
import { isAdminEmail, ADMIN_EMAIL } from "./.build/admin-auth.mjs";

assert.equal(isAdminEmail(ADMIN_EMAIL), true);
assert.equal(isAdminEmail("  Buildingsaasapps@Gmail.com "), true);
assert.equal(isAdminEmail("owner@example.com"), false);
assert.equal(isAdminEmail("buildingsaasapps@gmail.com.evil.com"), false);
assert.equal(isAdminEmail(""), false);
assert.equal(isAdminEmail(null), false);
assert.equal(isAdminEmail(undefined), false);
console.log("admin gate tests passed");
