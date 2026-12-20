/* GET /api/health — the frontend's live-mode probe. */

export async function onRequestGet({ env }) {
  return new Response(JSON.stringify({
    ok: true,
    live: true,
    model: env.AI_MODEL || "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
    billing: !!(env.CREEM_API_KEY && env.CREEM_PRODUCT_STARTER_MONTHLY),
    time: new Date().toISOString(),
  }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
