/* ============================================================
   AfterJob — Simulated AI draft generation (PRD §6.4)
   ------------------------------------------------------------
   This is a rule-based stand-in for the Claude/OpenAI call so the
   prototype runs with zero backend and zero API keys. It follows
   the same system-prompt rules as production:
     - positive reviews  → thank + invite return
     - ≤3 stars          → acknowledge, take ownership, invite an
                           offline phone call; NEVER invent refunds,
                           discounts or legal admissions
     - under ~120 words, signed with the company name
   Swap point for production is marked in DECISIONS.md.
   ============================================================ */

const AJDrafts = (() => {
  "use strict";

  /* keyword → human phrase, so drafts feel specific to the job */
  const ISSUE_WORDS = [
    ["air conditioner", "cooling"],
    ["a/c", "cooling"],
    [" ac ", "cooling"],
    ["ac quit", "cooling"],
    ["furnace", "furnace"],
    ["heater", "heating"],
    ["heating", "heating"],
    ["water heater", "water heater"],
    ["pipe", "piping"],
    ["burst pipe", "piping"],
    ["drain", "drain"],
    ["toilet", "toilet"],
    ["leak", "leak"],
    ["thermostat", "thermostat"],
    ["capacitor", "capacitor"],
    ["compressor", "compressor"],
    ["main line", "main line"],
    ["blower", "blower motor"],
    ["diagnostic", "diagnostic"],
    ["estimate", "estimate"],
    ["quote", "quote"],
    ["schedule", "scheduling"],
    ["appointment", "scheduling"],
    ["window", "arrival window"],
    ["late", "arrival"],
    ["cleanup", "cleanup"],
    ["mess", "cleanup"],
    ["mud", "cleanup"],
    ["cleanup could", "cleanup"],
  ];

  function first(author) {
    const base = (author || "").split("&")[0].trim().split(/\s+/)[0] || "";
    return /^[A-Za-z]+$/.test(base) ? base : "";
  }

  function detectIssue(text) {
    const t = " " + (text || "").toLowerCase() + " ";
    for (const [k, label] of ISSUE_WORDS) {
      if (t.includes(k)) return label;
    }
    return null;
  }

  function pick(arr, n) {
    return arr[Math.abs(n || 0) % arr.length];
  }

  const POS_OPEN = [
    (f) => (f ? `Thank you for the kind words, ${f}!` : "Thank you for the kind words!"),
    (f) => (f ? `We really appreciate you taking the time to write this, ${f}.` : "We really appreciate you taking the time to write this."),
    (f) => (f ? `Thanks for the review, ${f} — it means a lot to our crew.` : "Thanks for the review — it means a lot to our crew."),
  ];
  const POS_MID = [
    (issue) => (issue ? `We're glad we could get the ${issue} back in working order for you.` : "We're glad everything went smoothly from start to finish."),
    (issue) => (issue ? `Getting the ${issue} sorted quickly is exactly the service we aim for.` : "Doing the job right the first time is the standard we hold ourselves to."),
    (issue) => (issue ? `We're happy the ${issue} is behind you and everything is running like it should.` : "We're happy everything is running like it should again."),
  ];
  const POS_CLOSE = [
    () => "If you ever need us again, you know where to find us.",
    () => "We'll be ready when the next job comes around.",
    () => "Thanks for trusting us with your home.",
  ];

  const NEG_OPEN = [
    (f) => (f ? `${f}, we're sorry this experience fell short.` : "We're sorry this experience fell short."),
    (f) => (f ? `Thank you for the honest feedback, ${f} — and we're sorry it came to this.` : "Thank you for the honest feedback — and we're sorry it came to this."),
    (f) => (f ? `${f}, thank you for telling us what went wrong.` : "Thank you for telling us what went wrong."),
  ];
  const NEG_OWN = [
    () => "This is not the standard we hold ourselves to, and we take it seriously.",
    () => "We own this experience, and we're reviewing what happened on our end.",
    () => "That's not how we want any job to go, and we hear you.",
  ];
  const NEG_ISSUE = [
    (issue) => (issue ? `The ${issue} trouble you described concerns us, and we want to look into it properly.` : "We want to look into what happened properly."),
    (issue) => (issue ? `We'd like to understand exactly what happened with the ${issue} and set it right.` : "We'd like to understand exactly what happened and set it right."),
    (issue) => (issue ? `Your note about the ${issue} is going to the right people today.` : "Your note is going to the right people today."),
  ];
  const NEUTRAL_OPEN = [
    (f) => (f ? `Thank you for the honest feedback, ${f}.` : "Thank you for the honest feedback."),
    (f) => (f ? `We appreciate the balanced review, ${f}.` : "We appreciate the balanced review."),
  ];

  function phoneLine(phone) {
    return phone
      ? `Please call us at ${phone} so we can make this right with you directly.`
      : "Please give us a call so we can make this right with you directly.";
  }

  function signoff(company) {
    return `— The team at ${company || "us"}`;
  }

  function wordCount(s) {
    return s.trim().split(/\s+/).length;
  }

  /* Build a draft for a review. variant changes wording on Regenerate. */
  function generate(review, variant = 0) {
    const st = AJStore.state;
    const u = st.user || {};
    const company = u.company || AJStore.DEMO_COMPANY;
    const phone = (u.phone || "").trim();
    const f = first(review.author);
    const issue = detectIssue(review.text);
    let parts = [];

    if (review.rating >= 4) {
      parts = [
        pick(POS_OPEN, variant)(f),
        pick(POS_MID, variant)(issue),
        pick(POS_CLOSE, variant + 1)(),
        signoff(company),
      ];
    } else if (review.rating === 3) {
      parts = [
        pick(NEUTRAL_OPEN, variant)(f),
        pick(NEG_OWN, variant)(),
        pick(NEG_ISSUE, variant)(issue),
        phoneLine(phone),
        signoff(company),
      ];
    } else {
      parts = [
        pick(NEG_OPEN, variant)(f),
        pick(NEG_OWN, variant)(),
        pick(NEG_ISSUE, variant + 1)(issue),
        phoneLine(phone),
        signoff(company),
      ];
    }

    /* If the owner saved an example reply they like, use their voice
       verbatim (PRD §6.9 "AI Voice" — optional example good reply). */
    const example = (st.settings.aiVoiceExample || "").trim();
    if (example) return example;

    const draft = parts.join(" ").replace(/\s+/g, " ").trim();
    /* Guardrail: hard cap so a long voice example can't blow the limit
       in production-parity demos. Cut at the last full sentence. */
    if (wordCount(draft) > 120) {
      let cut = draft.slice(0, 720);
      const lastDot = cut.lastIndexOf(". ");
      if (lastDot > 200) cut = cut.slice(0, lastDot + 1);
      return cut.trim();
    }
    return draft;
  }

  /* Short preview used in alerts and push-style toasts (PRD §6.7:
     first ~120–160 characters of the draft, two lines max). */
  function previewForToast(review, max = 140) {
    const base = (review.aiDraft && review.aiDraft.trim()) || generate(review);
    if (base.length <= max) return base;
    const cut = base.slice(0, max);
    const sp = cut.lastIndexOf(" ");
    return (sp > 60 ? cut.slice(0, sp) : cut) + "…";
  }

  return { generate, previewForToast, detectIssue };
})();
