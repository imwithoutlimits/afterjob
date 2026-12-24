/* ============================================================
   AfterJob — Inbox views: list + filters, review detail with
   composer, review-request page with QR (PRD §5.2, §5.5, §6.3, §6.8)
   ============================================================ */

const AJViewsInbox = (() => {
  "use strict";
  const { esc, icon, stars, relTime, fmtDate, avatar, statusPill, ratingBadge, platformBadge, truncate2, skeletonRows } = AJUI;

  let filter = "all";

  /* ---------- inbox list ---------- */

  const FILTERS = [
    { id: "all", label: "All" },
    { id: "needs-reply", label: "Needs reply" },
    { id: "replied", label: "Replied" },
    { id: "low", label: "1–3 stars" },
  ];

  function applyFilter(reviews) {
    if (filter === "needs-reply") return reviews.filter((r) => r.status === "needs-reply");
    if (filter === "replied") return reviews.filter((r) => r.status === "replied");
    if (filter === "low") return reviews.filter((r) => r.rating <= 3);
    return reviews;
  }

  function rowHtml(r) {
    return `
      <a class="review-row ${r.isRead ? "" : "is-unread"}" href="#/app/inbox/${esc(r.id)}" data-id="${esc(r.id)}">
        ${avatar(r.author)}
        <div class="review-row-main">
          <div class="review-row-top">
            <span class="review-author">${esc(r.author)}</span>
            ${stars(r.rating, 13)}
            <span class="review-time">${relTime(r.createdAt)}</span>
          </div>
          ${truncate2(r.text)}
          <div class="review-row-meta">${platformBadge()} ${statusPill(r)}</div>
        </div>
        ${r.isRead ? "" : '<span class="unread-dot" aria-label="Unread"></span>'}
      </a>`;
  }

  function inbox() {
    const st = AJStore.state;
    const g = st.google;
    const firstLoad = !st.inboxLoadedOnce;

    const banners = [];
    if (g.status !== "connected") {
      banners.push(`<div class="banner banner-warn">${icon("alert", 15)} Reconnect Google to continue receiving new reviews. <a href="#/app/settings/integrations">Go to Integrations</a></div>`);
    }
    if (AJStore.isTrialExpired()) {
      banners.push(`<div class="banner banner-warn">${icon("lock", 15)} Your trial has ended — you can read reviews, but posting and regenerating drafts are locked. <a href="#/app/settings/billing">Choose a plan</a></div>`);
    }

    const reviews = st.reviews;
    const shown = applyFilter(reviews);
    const needReply = AJStore.needReplyCount();
    const ind = AJStore.industry();
    const live = AJStore.getMode() === "live";

    const listHtml = firstLoad
      ? skeletonRows(6)
      : shown.length
        ? shown.map(rowHtml).join("")
        : reviews.length
          ? `<div class="empty-state"><h3>No reviews match this filter</h3><p>Try another filter above.</p></div>`
          : `<div class="empty-state">
               <h3>No reviews yet.</h3>
               <p>After your next ${esc(ind.jobNoun)}, send ${esc(ind.noun)}s your request link${live ? " — or add a review you've already received." : "."}</p>
               <a class="btn btn-primary" href="#/app/request">Get your request link</a>
             </div>`;

    const html = `
      ${AJShell("inbox", `
        <div class="page-head">
          <div>
            <h1>Inbox</h1>
            <p class="page-sub">${needReply ? `${needReply} review${needReply === 1 ? "" : "s"} need${needReply === 1 ? "s" : ""} a reply` : "You're all caught up"}${g.lastSyncAt ? ` · last sync ${relTime(g.lastSyncAt)}` : ""}</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="add-review-btn" title="Paste a real review you received">${icon("plus", 14)} Add review</button>
        </div>
        ${banners.join("")}
        <div class="filter-chips" role="tablist" aria-label="Inbox filters">
          ${FILTERS.map((f) => `<button type="button" class="chip ${filter === f.id ? "chip-active" : ""}" data-filter="${f.id}" role="tab" aria-selected="${filter === f.id}">${f.label}</button>`).join("")}
        </div>
        <div class="review-list" id="review-list">
          ${listHtml}
        </div>
      `)}`;

    return {
      html,
      mount(root) {
        if (firstLoad) {
          // simulate the initial Google sync skeleton (PRD §6.3 loading skeletons)
          setTimeout(() => {
            AJStore.state.inboxLoadedOnce = true;
            AJStore.save();
            if (AJRouter.currentPath().startsWith("app/inbox") && !AJRouter.currentPath().includes("/rv-")) {
              AJRouter.render();
            }
          }, 700);
        }

        root.querySelectorAll("[data-filter]").forEach((chip) => {
          chip.addEventListener("click", () => {
            filter = chip.dataset.filter;
            AJRouter.render();
          });
        });
      },
    };
  }

  /* ---------- review detail + composer ---------- */

  function detail(params) {
    const r = AJStore.getReview(params.id);
    if (!r) {
      return { html: AJShell("inbox", `<div class="empty-state"><h3>Review not found</h3><p><a href="#/app/inbox">Back to inbox</a></p></div>`) };
    }

    const st = AJStore.state;
    const connected = st.google.status === "connected";
    const expired = AJStore.isTrialExpired();
    const canPost = connected && !expired;
    const isFirstOpen = !r.isRead;

    // auto-generate draft on first open of an unreplied review (PRD §6.4)
    const needsDraft = r.status === "needs-reply" && !(r.aiDraft || "").trim() && connected;

    const banners = [];
    if (!connected) banners.push(`<div class="banner banner-warn">${icon("alert", 15)} Google is disconnected — history is read-only. <a href="#/app/settings/integrations">Reconnect</a></div>`);
    if (expired) banners.push(`<div class="banner banner-warn">${icon("lock", 15)} Trial ended — posting and regenerating are locked. <a href="#/app/settings/billing">Choose a plan</a></div>`);

    const draftBlock = r.status === "replied"
      ? `
        <div class="composer replied-box">
          <div class="composer-head"><h2>Your reply</h2><span class="muted">${fmtDate(r.repliedAt)}</span></div>
          <div class="reply-shown">${esc(r.replyText || "(no reply text recorded)")}</div>
          <div class="composer-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="copy-reply">${icon("copy", 14)} Copy reply</button>
            <span class="muted small">${r.replyText ? (r.replyText === (r.aiDraft || r.replyText) ? "Posted from the AI draft (demo)" : "Custom reply (demo)") : ""}</span>
          </div>
        </div>`
      : `
        <div class="composer">
          <div class="composer-head">
            <h2>Reply</h2>
            <span class="draft-meta muted small" id="draft-meta">${(r.aiDraft || "").trim() ? "AI draft · editable" : needsDraft ? "Drafting your reply…" : "Write your reply"}</span>
          </div>
          <textarea id="draft" rows="6" placeholder="${connected ? "Your reply will be posted publicly on Google." : "Reconnect Google to reply."}" ${canPost ? "" : "disabled"}>${esc(r.aiDraft || "")}</textarea>
          <div class="composer-actions">
            <button type="button" class="btn btn-primary" id="approve" ${canPost ? "" : "disabled"}>Approve &amp; Post</button>
            <button type="button" class="btn btn-secondary" id="regen" ${canPost ? "" : "disabled"}>${icon("refresh", 14)} Regenerate draft</button>
            <button type="button" class="btn btn-secondary" id="save-draft" ${canPost ? "" : "disabled"}>Save draft</button>
            <button type="button" class="btn btn-secondary btn-sm" id="copy-draft" title="Copy reply text">${icon("copy", 14)} Copy</button>
            <button type="button" class="btn btn-ghost" id="mark-replied" ${canPost ? "" : "disabled"}>Mark as replied without posting</button>
          </div>
          <p class="composer-note">${icon("check", 13)} Nothing is posted until you press <strong>Approve &amp; Post</strong>. Drafts stay under ~120 words and never promise refunds or discounts.</p>
        </div>`;

    const html = `
      ${AJShell("inbox", `
        <div class="aj-split">
        <aside class="aj-list" aria-label="Reviews">
          <div class="filter-chips" role="group" aria-label="Inbox filters">
            ${FILTERS.map((x) => `<button type="button" class="chip ${filter === x.id ? "chip-active" : ""}" data-filter="${x.id}" aria-pressed="${filter === x.id}">${x.label}</button>`).join("")}
          </div>
          <div class="review-list">${applyFilter(st.reviews).map((x) => rowHtml(x.id === r.id ? { ...x, isRead: true } : x)).join("") || '<p class="empty-state">No reviews match this filter.</p>'}</div>
        </aside>
        <section class="aj-detail" aria-label="Selected review">
        <a class="back-link" href="#/app/inbox">${icon("back", 15)} Inbox</a>
        ${banners.join("")}
        <div class="card review-detail">
          <div class="review-detail-head">
            ${avatar(r.author, 44)}
            <div class="review-detail-id">
              <div class="review-author">${esc(r.author)}</div>
              <div class="muted small">${fmtDate(r.createdAt)} · ${platformBadge()} ${ratingBadge(r.rating)}</div>
            </div>
            ${statusPill(r)}
          </div>
          <p class="review-fulltext">${esc(r.text)}</p>
        </div>
        ${draftBlock}
        </section></div>
      `)}`;

    return {
      html,
      mount(root) {
        AJStore.markRead(r.id);
        if (isFirstOpen) updateBadges();

        const ta = root.querySelector("#draft");
        const meta = root.querySelector("#draft-meta");

        root.querySelectorAll(".aj-list [data-filter]").forEach((c) => c.addEventListener("click", () => {
          if (ta && canPost && r.status === "needs-reply" && ta.value.trim()) AJStore.saveDraft(r.id, ta.value.trim());
          filter = c.dataset.filter;
          AJRouter.render();
        }));
        const current = root.querySelector(`.aj-list [data-id="${CSS.escape(r.id)}"]`);
        if (current) {
          current.setAttribute("aria-current", "true");
          current.parentElement.scrollTop = current.offsetTop - current.parentElement.offsetTop;
        }
        if (ta) {
          const count = document.createElement("p");
          count.className = "small muted";
          ta.after(count);
          let last;
          const tick = () => {
            if (!ta.isConnected) return clearInterval(timer);
            if (ta.value === last) return;
            last = ta.value;
            const n = last.trim() ? last.trim().split(/\s+/).length : 0;
            count.textContent = `${n} words${n > 120 ? ". Over the 120-word guide." : ""}`;
          };
          const timer = setInterval(tick, 300);
          tick();
        }

        function rateLimited() {
          return AJStore.aiCallsInLastMinute() >= 15;
        }

        /* Draft generation. Live mode: the Workers AI endpoint first,
           the offline rule engine as fallback. Demo mode: rule engine
           only (it IS the demo's "AI"). */
        async function generateDraft(variant) {
          if (rateLimited()) {
            AJUI.toast({ kind: "error", title: "Draft limit reached", body: "AI calls are rate-limited to 15/minute (PRD §9). Try again in a minute." });
            return null;
          }
          AJStore.logAiCall();
          let text = null;
          let source = "template";
          if (AJStore.getMode() === "live" && navigator.onLine) {
            const st = AJStore.state;
            try {
              const res = await AJApi.draft({
                rating: r.rating,
                text: r.text,
                author: r.author,
                variant,
                company: AJStore.companyName(),
                industry: AJStore.currentIndustryId(),
                industryLabel: AJStore.industry().label,
                city: (st.user && st.user.city) || "",
                phone: (st.user && st.user.phone) || "",
                voiceNotes: st.settings.aiVoiceNotes || "",
                voiceExample: st.settings.aiVoiceExample || "",
              });
              if (res && res.draft) { text = res.draft; source = "ai"; }
            } catch (err) {
              // 402 (trial over) is a gating answer, not an outage — rethrow to caller view
              if (err.status === 402) throw err;
              // anything else (AI down, network) → fall back to the template engine
            }
          }
          if (!text) text = AJDrafts.generate(r, variant);
          AJStore.saveDraft(r.id, text);
          AJStore.updateReview(r.id, { draftVariant: variant, draftSource: source });
          return { text, source };
        }

        if (needsDraft && canPost) {
          if (ta) { ta.disabled = true; }
          setTimeout(async () => {
            if (AJRouter.currentPath() !== "app/inbox/" + r.id) return; // user navigated away
            try {
              const res = await generateDraft(0);
              if (ta && res && res.text) {
                ta.value = res.text;
                ta.disabled = false;
                if (meta) meta.textContent = res.source === "ai" ? "AI draft · editable" : "Draft (offline template) · editable";
              }
            } catch (err) {
              if (ta) ta.disabled = false;
              if (err && err.status === 402) {
                AJUI.toast({ kind: "error", title: "Trial ended", body: "Renew your plan to generate AI drafts.", actions: [{ label: "Choose plan", primary: true, onClick: () => AJRouter.go("app/settings/billing") }] });
              }
            }
          }, 700);
        }

        if (ta) {
          ta.addEventListener("input", () => {
            if (meta) meta.textContent = "Edited by you · not saved";
          });
        }

        const approve = root.querySelector("#approve");
        if (approve) {
          approve.addEventListener("click", () => {
            const text = (ta.value || "").trim();
            if (!text) {
              AJUI.toast({ kind: "error", title: "Nothing to post", body: "Write or generate a reply first — never post empty (PRD §10)." });
              ta.focus();
              return;
            }
            const btn = approve;
            btn.disabled = true;
            btn.textContent = "Posting…";
            setTimeout(() => {
              AJStore.saveDraft(r.id, text);
              AJStore.markReplied(r.id, text, "in-app");
              if (AJStore.getMode() === "live") {
                AJUI.toast({
                  kind: "success",
                  title: "Reply approved & marked",
                  body: "Marked as replied. Google auto-posting is in final review — press Copy reply and paste it on Google today.",
                  actions: [{ label: "Copy reply", primary: true, onClick: async () => {
                    const ok = await AJUI.copyText(text);
                    AJUI.toast(ok ? { kind: "success", title: "Copied — paste it in Google" } : { kind: "error", title: "Copy failed" });
                  } }],
                });
              } else {
                AJUI.toast({ kind: "success", title: "Reply posted (demo)", body: "Marked as replied. On production this posts through the Google reply API." });
              }
              AJRouter.render();
            }, 600);
          });
        }

        const regen = root.querySelector("#regen");
        if (regen) {
          regen.addEventListener("click", async () => {
            const variant = (r.draftVariant || 0) + 1;
            regen.disabled = true;
            try {
              const res = await generateDraft(variant);
              if (res && res.text) {
                ta.value = res.text;
                if (meta) meta.textContent = res.source === "ai" ? "AI draft · editable" : "Draft (offline template) · editable";
                AJUI.toast({ kind: "info", title: "New draft ready", body: "Regenerated with a different wording. Review before posting." });
              }
            } catch (err) {
              if (err && err.status === 402) {
                AJUI.toast({ kind: "error", title: "Trial ended", body: "Renew your plan to generate AI drafts.", actions: [{ label: "Choose plan", primary: true, onClick: () => AJRouter.go("app/settings/billing") }] });
              } else {
                AJUI.toast({ kind: "error", title: "Could not regenerate", body: "Try again in a moment." });
              }
            } finally {
              regen.disabled = false;
            }
          });
        }

        const saveBtn = root.querySelector("#save-draft");
        if (saveBtn) {
          saveBtn.addEventListener("click", () => {
            AJStore.saveDraft(r.id, ta.value.trim());
            if (meta) meta.textContent = "Draft saved";
            AJUI.toast({ kind: "success", title: "Draft saved" });
          });
        }

        const copyDraft = root.querySelector("#copy-draft");
        if (copyDraft) {
          copyDraft.addEventListener("click", async () => {
            const ok = await AJUI.copyText((ta && ta.value) || r.replyText || "");
            AJUI.toast(ok ? { kind: "success", title: "Copied to clipboard" } : { kind: "error", title: "Copy failed" });
          });
        }

        const markBtn = root.querySelector("#mark-replied");
        if (markBtn) {
          markBtn.addEventListener("click", async () => {
            const ok = await AJUI.confirm({
              title: "Mark as replied without posting?",
              body: "The review will be marked replied in AfterJob only — nothing goes to Google.",
              confirmLabel: "Mark replied",
            });
            if (ok) {
              AJStore.markReplied(r.id, (ta.value || "").trim(), "manual-no-post");
              AJUI.toast({ kind: "success", title: "Marked as replied" });
              AJRouter.render();
            }
          });
        }

        const copyReply = root.querySelector("#copy-reply");
        if (copyReply) {
          copyReply.addEventListener("click", async () => {
            const ok = await AJUI.copyText(r.replyText || "");
            AJUI.toast(ok ? { kind: "success", title: "Reply copied" } : { kind: "error", title: "Copy failed" });
          });
        }
      },
    };
  }

  /* ---------- request page (PRD §6.8) ---------- */

  function drawQR(canvas, text, cell = 6, quiet = 4) {
    let qr = null;
    for (let t = 1; t <= 40; t++) {
      try {
        const q = qrcode(t, "M");
        q.addData(text);
        q.make();
        qr = q;
        break;
      } catch (e) { /* try bigger type number */ }
    }
    if (!qr) return false;
    const n = qr.getModuleCount();
    const size = (n + quiet * 2) * cell;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#0F172A";
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        if (qr.isDark(row, col)) {
          ctx.fillRect((col + quiet) * cell, (row + quiet) * cell, cell, cell);
        }
      }
    }
    return true;
  }

  function requestPage() {
    const st = AJStore.state;
    const u = st.user || {};
    const company = AJStore.companyName();
    const ind = AJStore.industry();
    const link = st.google.reviewLink;

    const messages = ind.requestMsgs(company, link);

    const html = `
      ${AJShell("request", `
        <div class="page-head">
          <div>
            <h1>Review request</h1>
            <p class="page-sub">Your permanent Google review link. Send it after a job — no automated texts go out from AfterJob in the MVP.</p>
          </div>
        </div>
        <div class="card request-card">
          <h2>${icon("link", 15)} Review link</h2>
          <div class="link-box"><span class="link-text" id="link-text">${esc(link)}</span></div>
          <div class="request-actions">
            <button type="button" class="btn btn-primary" id="copy-link">${icon("copy", 14)} Copy link</button>
            <button type="button" class="btn btn-secondary" id="edit-link-toggle">Edit link</button>
          </div>
          <form id="edit-link-form" class="edit-link-form" hidden>
            <label class="field-label" for="link-input">Google review link (from your Business Profile or Place ID)</label>
            <input id="link-input" type="url" value="${esc(link)}">
            <div class="request-actions">
              <button type="submit" class="btn btn-primary btn-sm">Save &amp; update QR</button>
              <button type="button" class="btn btn-ghost btn-sm" id="edit-link-cancel">Cancel</button>
            </div>
          </form>
        </div>
        <div class="card request-card">
          <h2>${icon("message", 15)} QR code</h2>
          <p class="muted">Customers scan it and land straight on your Google review form. Works offline once loaded.</p>
          <div class="qr-wrap">
            <canvas id="qr-canvas" class="qr-canvas" aria-label="QR code linking to your Google review form"></canvas>
            <button type="button" class="btn btn-secondary btn-sm" id="download-qr">${icon("download", 14)} Download PNG</button>
          </div>
        </div>
        <div class="card request-card">
          <h2>Suggested messages</h2>
          <p class="muted">Copy one and text it to the customer after the job. Add your own spin — these are starting points.</p>
          ${messages.map((m, i) => `
            <div class="msg-row">
              <p class="msg-text">${esc(m)}</p>
              <button type="button" class="btn btn-secondary btn-sm" data-msg="${i}">${icon("copy", 13)} Copy</button>
            </div>`).join("")}
        </div>
      `)}`;

    return {
      html,
      mount(root) {
        const canvas = root.querySelector("#qr-canvas");
        let currentLink = link;

        function redraw() {
          const ok = drawQR(canvas, currentLink);
          if (!ok) {
            canvas.replaceWith(Object.assign(document.createElement("div"), { className: "muted", textContent: "Could not build a QR code for this link — try a shorter URL." }));
          }
        }
        redraw();

        root.querySelector("#copy-link").addEventListener("click", async () => {
          const ok = await AJUI.copyText(currentLink);
          AJUI.toast(ok ? { kind: "success", title: "Link copied" } : { kind: "error", title: "Copy failed" });
        });

        const editToggle = root.querySelector("#edit-link-toggle");
        const editForm = root.querySelector("#edit-link-form");
        editToggle.addEventListener("click", () => {
          editForm.hidden = !editForm.hidden;
          if (!editForm.hidden) root.querySelector("#link-input").focus();
        });
        root.querySelector("#edit-link-cancel").addEventListener("click", () => { editForm.hidden = true; });
        editForm.addEventListener("submit", (e) => {
          e.preventDefault();
          const v = root.querySelector("#link-input").value.trim();
          if (!/^https?:\/\/.+/.test(v)) {
            AJUI.toast({ kind: "error", title: "That doesn't look like a URL", body: "It should start with https://" });
            return;
          }
          AJStore.setReviewLink(v);
          currentLink = v;
          root.querySelector("#link-text").textContent = v;
          redraw();
          editForm.hidden = true;
          AJUI.toast({ kind: "success", title: "Link updated", body: "QR code regenerated." });
        });

        root.querySelector("#download-qr").addEventListener("click", () => {
          try {
            const a = document.createElement("a");
            a.href = canvas.toDataURL("image/png");
            a.download = "afterjob-review-qr.png";
            a.click();
            AJUI.toast({ kind: "success", title: "QR downloaded" });
          } catch (e) {
            AJUI.toast({ kind: "error", title: "Download failed" });
          }
        });

        root.querySelectorAll("[data-msg]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const ok = await AJUI.copyText(messages[Number(btn.dataset.msg)]);
            AJUI.toast(ok ? { kind: "success", title: "Message copied" } : { kind: "error", title: "Copy failed" });
          });
        });
      },
    };
  }

  return { inbox, detail, requestPage };
})();
