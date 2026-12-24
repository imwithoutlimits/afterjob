import type { Env } from "../auth";

export const DEFAULT_SMS_MODEL = "@cf/qwen/qwen3-30b-a3b-fp8";
export const DEFAULT_POST_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

export interface ChatMessage { role: "system" | "user" | "assistant"; content: string }

/** Workers AI returns different shapes per model family; accept them all. */
export function extractText(r: unknown): string {
  if (typeof r === "string") return r;
  const o = r as any;
  if (!o) return "";
  if (typeof o.response === "string") return o.response;
  if (typeof o.result?.response === "string") return o.result.response;
  const c = o.choices?.[0];
  if (typeof c?.message?.content === "string") return c.message.content;
  if (typeof c?.text === "string") return c.text;
  return "";
}

export async function runChat(
  env: Env, model: string, messages: ChatMessage[],
  opts: { maxTokens?: number; temperature?: number } = {},
): Promise<string> {
  if (!env.AI) throw new Error("ai-unavailable");
  const res = await env.AI.run(model as any, {
    messages, max_tokens: opts.maxTokens ?? 400, temperature: opts.temperature ?? 0.4,
  } as any);
  return extractText(res).trim();
}

/** Atomic per-business rate-limit claim (same table/pattern as src/ai.ts). */
export async function claimAiSlot(env: Env, businessId: string, model: string, now: number, limit = 15, windowMs = 60_000): Promise<boolean> {
  const r = await env.DB.prepare(
    `INSERT INTO ai_draft_log (business_id, model, created_at)
     SELECT ?, ?, ?
     WHERE (SELECT COUNT(*) FROM ai_draft_log WHERE business_id = ? AND created_at > ?) < ?`,
  ).bind(businessId, model, now, businessId, now - windowMs, limit).run();
  return !!r.meta.changes;
}
