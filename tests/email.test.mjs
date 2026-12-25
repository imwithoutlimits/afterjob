import assert from "node:assert/strict";
const { sendPasswordResetEmail } = await import("./.build/email.mjs");

let seen;
await sendPasswordResetEmail(
  { RESEND_API_KEY: "re_test" },
  { to: "owner@example.test", name: "<Sam> Rivera", url: "https://useafterjob.app/reset-password?token=a&b" },
  async (url, opts) => {
    seen = { url, opts, body: JSON.parse(opts.body) };
    return new Response(JSON.stringify({ id: "email_1" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  },
);
assert.equal(seen.url, "https://api.resend.com/emails");
assert.equal(seen.opts.headers.Authorization, "Bearer re_test");
assert.equal(seen.body.from, "AfterJob <support@useafterjob.app>");
assert.equal(seen.body.reply_to, "support@useafterjob.app");
assert.deepEqual(seen.body.to, ["owner@example.test"]);
assert.match(seen.body.html, /Hi &lt;Sam&gt;,/);
assert.doesNotMatch(seen.body.html, /Hi <Sam>,/);
assert.match(seen.body.text, /expires in 1 hour and can be used once/);
assert.match(seen.body.text, /token=a&b/);

// Missing key fails closed with a clear error (health flag mirrors this).
await assert.rejects(
  () => sendPasswordResetEmail({}, { to: "a@b.test", url: "https://x.test" }),
  /RESEND_API_KEY/,
);

// Resend non-2xx surfaces as an error, never a silent success.
await assert.rejects(
  () => sendPasswordResetEmail(
    { RESEND_API_KEY: "re_test" },
    { to: "a@b.test", url: "https://x.test" },
    async () => new Response("nope", { status: 403 }),
  ),
  /Resend email failed \(403\)/,
);

console.log("email tests passed");
