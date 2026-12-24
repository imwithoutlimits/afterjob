import assert from "node:assert";
import { isAdminEmail, ADMIN_EMAIL } from "./.build/admin-auth.mjs";

assert.equal(isAdminEmail(ADMIN_EMAIL), true);
assert.equal(isAdminEmail("  Buildingsaasapps@Gmail.com "), true);
assert.equal(isAdminEmail("owner@example.com"), false);
assert.equal(isAdminEmail("buildingsaasapps@gmail.com.evil.com"), false);
assert.equal(isAdminEmail(""), false);
assert.equal(isAdminEmail(null), false);
assert.equal(isAdminEmail(undefined), false);
import { validAgencyGroupId } from "./.build/agency.mjs";
assert.equal(validAgencyGroupId("1234567890"), "1234567890");
assert.equal(validAgencyGroupId("12345 67890"), "1234567890");
assert.equal(validAgencyGroupId("123"), null);
assert.equal(validAgencyGroupId("12345678901"), null);
assert.equal(validAgencyGroupId("abcdefghij"), null);
assert.equal(validAgencyGroupId(""), null);
console.log("admin gate + agency id tests passed");
