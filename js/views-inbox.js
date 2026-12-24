/**
 * AfterJob Inbox — master-detail review workspace
 */
(function (global) {
  "use strict";

  const MOCK_REVIEWS = [
    { id: "r1", author: "Marcus T.", rating: 2, text: "Waited longer than expected for the AC repair. Communication could have been better.", date: "12 min ago", status: "pending", source: "Google" },
    { id: "r2", author: "Priya S.", rating: 5, text: "Excellent cleaning and exam. The team was thorough and friendly.", date: "1h ago", status: "draft", source: "Google" },
    { id: "r3", author: "James K.", rating: 4, text: "Solid roof inspection. Explained everything clearly. Would book again.", date: "3h ago", status: "approved", source: "Google" },
    { id: "r4", author: "Elena R.", rating: 1, text: "Very disappointed with the facial treatment results.", date: "Yesterday", status: "pending", source: "Google" },
    { id: "r5", author: "Chris L.", rating: 5, text: "Brake service done right. Fair price and on time.", date: "2d ago", status: "replied", source: "Google" },
  ];

  const DRAFTS = {
    r1: "Hi Marcus, thank you for sharing this. I’m sorry the AC repair experience fell short. I’d like to make it right — please reply or call so we can resolve this directly. We value your feedback.",
    r2: "Hi Priya, thank you so much for the kind words! We’re glad the cleaning and exam met your expectations. Looking forward to seeing you again.",
    r4: "Hi Elena, I’m truly sorry the facial treatment didn’t meet your expectations. Please contact us so we can understand what went wrong and make it right.",
  };

  let selectedId = "r1";
  let filter = "all";
  let offlineAi = false;
  let rateLimited = false;
  let googleConnected = true;
  let trialExpired = false;

  function getReviews() {
    let list = [...MOCK_REVIEWS];
    if (filter === "pending") list = list.filter((r) => r.status === "pending" || r.status === "draft");
    if (filter === "low") list = list.filter((r) => r.rating <= 3);
    if (filter === "replied") list = list.filter((r) => r.status === "replied" || r.status === "approved");
    return list;
  }

  function render(root, ctx = {}) {
    googleConnected = ctx.googleConnected !== false;
    trialExpired = !!ctx.trialExpired;
    offlineAi = !!ctx.offlineAi;

    const reviews = getReviews();
    const selected = MOCK_REVIEWS.find((r) => r.id === selectedId) || reviews[0];

    root.innerHTML = `
      ${!googleConnected ? `<div class="banner banner-danger" role="alert">Google disconnected. Reviews are read-only. Reconnect in Settings to reply or simulate.</div>` : ""}
      ${trialExpired ? `<div class="banner banner-warning" role="alert">Trial expired. You can read reviews. Approve, regenerate, and mark-replied are disabled — <a href="#/app/settings/billing">upgrade to continue</a>.</div>` : ""}
      <div class="inbox-layout">
        <div class="inbox-list">
          <div class="inbox-list-header">
            <div class="flex items-center justify-between">
              <h2 style="font-size:1rem">Inbox</h2>
              <span class="chip ${googleConnected ? "chip-live" : "chip-disconnected"} chip-dot">${googleConnected ? "Live" : "Disconnected"}</span>
            </div>
            <div class="segmented" id="inbox-filter" role="tablist">
              <div class="segmented-indicator"></div>
              <button type="button" class="segmented-btn active" data-value="all" aria-selected="true">All</button>
              <button type="button" class="segmented-btn" data-value="pending" aria-selected="false">Needs action</button>
              <button type="button" class="segmented-btn" data-value="low" aria-selected="false">≤3★</button>
              <button type="button" class="segmented-btn" data-value="replied" aria-selected="false">Done</button>
            </div>
          </div>
          <div class="inbox-items" role="listbox" aria-label="Reviews">
            ${reviews.length === 0 ? `<div class="empty-state"><p>No reviews match this filter.</p></div>` : reviews.map((r) => `
              <div class="inbox-item ${r.id === selected?.id ? "selected" : ""}" role="option" aria-selected="${r.id === selected?.id}" data-id="${r.id}" tabindex="0">
                <div style="flex:1;min-width:0">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-medium text-sm truncate">${AJUI.escapeHtml(r.author)}</span>
                    ${AJUI.ratingChip(r.rating)}
                  </div>
                  <p class="text-xs text-tertiary truncate mt-1">${AJUI.escapeHtml(r.text)}</p>
                  <div class="flex items-center gap-2 mt-1">
                    <span class="text-xs text-muted mono">${r.date}</span>
                    <span class="chip chip-${r.status === "pending" || r.status === "draft" ? "pending" : r.status === "approved" || r.status === "replied" ? "approved" : "draft"}" style="height:18px;padding:0 6px">${r.status}</span>
                  </div>
                </div>
              </div>
            `).join("")}
          </div>
        </div>
        <div class="inbox-detail">
          ${selected ? renderDetail(selected) : `<div class="empty-state"><h3>Select a review</h3><p>Choose a review from the list to view and reply.</p></div>`}
        </div>
      </div>
    `;

    wire(root);
  }

  function renderDetail(r) {
    const draft = DRAFTS[r.id] || "Thank you for your feedback. We appreciate you taking the time to share your experience.";
    const canAct = googleConnected && !trialExpired;
    const aiBadge = offlineAi
      ? `<span class="chip chip-fallback">Draft (offline template)</span>`
      : `<span class="chip chip-draft">Workers AI</span>`;

    return `
      <div class="inbox-detail-header">
        <div class="flex items-center justify-between">
          <div>
            <div class="font-semibold" style="font-size:1.0625rem">${AJUI.escapeHtml(r.author)}</div>
            <div class="flex items-center gap-2 mt-1">
              ${AJUI.starsHtml(r.rating)}
              <span class="text-xs text-muted mono">${r.source} · ${r.date}</span>
            </div>
          </div>
          <span class="chip chip-${r.status === "pending" || r.status === "draft" ? "pending" : "approved"}">${r.status}</span>
        </div>
      </div>
      <div class="inbox-detail-body">
        <p style="line-height:1.6;font-size:0.9375rem">${AJUI.escapeHtml(r.text)}</p>
      </div>
      <div class="inbox-composer">
        <div class="flex items-center justify-between mb-2">
          <div class="flex items-center gap-2 text-xs text-tertiary">
            AI suggestion ${aiBadge}
            ${rateLimited ? `<span class="chip chip-trial">15/min rate limit</span>` : ""}
          </div>
        </div>
        <textarea class="textarea mb-3" id="reply-body" ${!canAct ? "disabled" : ""} rows="4">${AJUI.escapeHtml(draft)}</textarea>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="btn btn-primary btn-sm" id="btn-approve" ${!canAct ? "disabled" : ""}>Approve</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-copy" ${!googleConnected ? "" : ""}>Copy reply</button>
          <button type="button" class="btn btn-ghost btn-sm" id="btn-regen" ${!canAct ? "disabled" : ""}>Regenerate</button>
          <button type="button" class="btn btn-ghost btn-sm" id="btn-mark" ${!canAct ? "disabled" : ""}>Mark replied</button>
        </div>
        <p class="text-xs text-tertiary mt-2">Human approval required. Nothing auto-posts. ${!googleConnected ? "Copy-reply fallback active." : ""}</p>
      </div>
    `;
  }

  function wire(root) {
    const filterEl = root.querySelector("#inbox-filter");
    if (filterEl) {
      AJUI.initSegmented(filterEl);
      filterEl.addEventListener("segment-change", (e) => {
        filter = e.detail.value;
        render(root, { googleConnected, trialExpired, offlineAi });
      });
    }

    root.querySelectorAll(".inbox-item").forEach((item) => {
      item.addEventListener("click", () => {
        selectedId = item.dataset.id;
        render(root, { googleConnected, trialExpired, offlineAi });
      });
      item.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectedId = item.dataset.id;
          render(root, { googleConnected, trialExpired, offlineAi });
        }
      });
    });

    root.querySelector("#btn-approve")?.addEventListener("click", () => {
      if (trialExpired) {
        AJUI.toast("Trial expired", { detail: "Upgrade to approve replies." });
        AJRouter.navigate("/app/settings/billing");
        return;
      }
      AJUI.toast("Reply approved", { detail: "Queued for posting · human-approved" });
      const r = MOCK_REVIEWS.find((x) => x.id === selectedId);
      if (r) r.status = "approved";
      render(root, { googleConnected, trialExpired, offlineAi });
    });

    root.querySelector("#btn-copy")?.addEventListener("click", async () => {
      const text = root.querySelector("#reply-body")?.value || "";
      try {
        await navigator.clipboard.writeText(text);
        AJUI.toast("Copied to clipboard", { detail: "Paste into Google Business Profile if API posting is unavailable." });
      } catch {
        AJUI.toast("Copy failed", { detail: "Select the text and copy manually." });
      }
    });

    root.querySelector("#btn-regen")?.addEventListener("click", () => {
      if (trialExpired) return;
      AJUI.toast(offlineAi ? "Using offline template" : "Regenerating with Workers AI…");
      // simulate
      setTimeout(() => {
        const ta = root.querySelector("#reply-body");
        if (ta) ta.value = ta.value + " (revised)";
      }, 400);
    });

    root.querySelector("#btn-mark")?.addEventListener("click", () => {
      if (trialExpired) return;
      const r = MOCK_REVIEWS.find((x) => x.id === selectedId);
      if (r) r.status = "replied";
      AJUI.toast("Marked as replied");
      render(root, { googleConnected, trialExpired, offlineAi });
    });
  }

  function setFlags(flags) {
    if ("offlineAi" in flags) offlineAi = flags.offlineAi;
    if ("rateLimited" in flags) rateLimited = flags.rateLimited;
    if ("googleConnected" in flags) googleConnected = flags.googleConnected;
    if ("trialExpired" in flags) trialExpired = flags.trialExpired;
  }

  global.AJInbox = { render, setFlags, MOCK_REVIEWS };
})(typeof window !== "undefined" ? window : globalThis);
