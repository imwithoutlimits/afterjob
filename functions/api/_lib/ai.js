/* AfterJob — AI draft generation via Cloudflare Workers AI.
   The system prompt enforces the PRD §6.4 rules (the same rules
   the offline template engine in js/drafts.js follows):
   positive → thank + invite return; ≤3★ → acknowledge, own it,
   invite an offline call; never invent refunds/discounts/legal
   admissions; ≤120 words; signed with the company name; industry
   vocabulary (customer/patient/client, job/visit/appointment). */

export const DEFAULT_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

export function buildSystemPrompt(p) {
  const ind = p.industryLabel || "local service business";
  const noun = p.noun || "customer";
  const jobNoun = p.jobNoun || "job";
  const rules = [
    `You write public Google review replies for a single-location ${ind}.`,
    `Write ONE reply. Output only the reply text — no preamble, no quotes, no explanations.`,
    `Positive reviews (4-5★): thank ${noun} by first name if available, reference something specific they mentioned, invite them back.`,
    `Mixed reviews (3★): thank them for honest feedback, acknowledge the specific issue, invite an offline conversation.`,
    `Negative reviews (1-2★): acknowledge, take ownership without being defensive, invite them to call ${p.phone ? `at ${p.phone}` : "the business"} to make it right.`,
    `NEVER invent facts: no refunds, no discounts, no free services, no legal admissions, no promises you cannot keep.`,
    `NEVER be defensive, sarcastic or passive-aggressive. No emojis. No slang. Professional but warm.`,
    `Hard limit: under 120 words. Sign off with "— The team at ${p.company || "us"}".`,
    `Vocabulary: the people you serve are "${noun}s"; a unit of work is a "${jobNoun}".`,
  ];
  if (p.city) rules.push(`The business is in ${p.city}.`);
  if (p.voiceNotes) rules.push(`The owner's voice notes (follow them): ${p.voiceNotes}`);
  if (p.voiceExample) rules.push(`The owner saved this example reply as their preferred voice — match its style closely: ${p.voiceExample}`);
  return rules.join("\n");
}

export function buildUserPrompt(review) {
  const stars = `${review.rating} out of 5 stars`;
  return `Write the public reply to this ${stars} Google review.\n\nAuthor: ${review.author || "Google user"}\nReview: ${review.text || "(no text left)"}`;
}

function trimToWordCap(text, cap = 120) {
  const words = text.trim().split(/\s+/);
  if (words.length <= cap) return text.trim();
  return words.slice(0, cap).join(" ").replace(/[.,;!?]+$/, "") + ".";
}

export async function generateDraft(env, params) {
  const model = env.AI_MODEL || DEFAULT_MODEL;
  if (!env.AI) throw new Error("AI binding not configured");

  const response = await env.AI.run(model, {
    messages: [
      { role: "system", content: buildSystemPrompt(params) },
      { role: "user", content: buildUserPrompt(params.review) },
    ],
    max_tokens: 400,
    temperature: 0.6,
  });

  let text = "";
  if (typeof response === "string") text = response;
  else if (response && typeof response.response === "string") text = response.response;
  else if (response && Array.isArray(response.result)) text = response.result.map((m) => m.response || "").join("");
  else if (response && response.response && response.response[0]) text = response.response[0].response || "";
  text = String(text || "").trim();

  // strip wrapping quotes the model sometimes adds
  text = text.replace(/^["“”]+/, "").replace(/["“”]+$/, "").trim();
  if (!text) throw new Error("Empty AI response");
  return { draft: trimToWordCap(text), model };
}
