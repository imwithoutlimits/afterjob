/**
 * AfterJob Lead Saver — missed-call SMS inspector
 */
(function (global) {
  "use strict";

  const LEADS = [
    {
      id: "l1",
      name: "Marcus T.",
      phone: "+1 512 555 0142",
      job: "AC repair",
      area: "North side",
      urgency: "This week",
      status: "new",
      messages: [
        { dir: "out", text: "Hi Marcus, we missed your call about AC repair. Reply with a quick description and preferred time — we’ll get back ASAP.", time: "10:42" },
        { dir: "in", text: "Need AC repair this week if possible. Around north side.", time: "10:45" },
        { dir: "out", text: "Got it. One of our techs will confirm a window within the hour. Anything else we should know?", time: "10:46" },
      ],
    },
    {
      id: "l2",
      name: "Dana M.",
      phone: "+1 206 555 0198",
      job: "Water heater install",
      area: "Capitol Hill",
      urgency: "Flexible",
      status: "qualified",
      messages: [
        { dir: "out", text: "Hi Dana, sorry we missed you. Need help with a water heater? Reply with details.", time: "Yesterday" },
        { dir: "in", text: "Yes, looking to replace a 40gal. Flexible on timing.", time: "Yesterday" },
      ],
    },
    {
      id: "l3",
      name: "Omar H.",
      phone: "+1 404 555 0111",
      job: "Panel upgrade",
      area: "Midtown",
      urgency: "ASAP",
      status: "scheduled",
      messages: [
        { dir: "out", text: "Hi Omar, we missed your call. Panel work?", time: "2d ago" },
        { dir: "in", text: "Yes, 100A to 200A upgrade. ASAP please.", time: "2d ago" },
        { dir: "out", text: "We can do Thursday AM. Confirm?", time: "2d ago" },
        { dir: "in", text: "Confirmed. Thanks.", time: "2d ago" },
      ],
    },
  ];

  let selectedId = "l1";
  let twilioOk = true;
  let n8nOk = true;

  function render(root, ctx = {}) {
    twilioOk = ctx.twilioOk !== false;
    n8nOk = ctx.n8nOk !== false;
    const selected = LEADS.find((l) => l.id === selectedId) || LEADS[0];

    root.innerHTML = `
      <div class="flex items-center justify-between mb-4">
        <h1 style="font-size:1.25rem">Lead Saver</h1>
        <div class="flex gap-2">
          <div class="integration-status"><span class="dot ${twilioOk ? "ok" : "err"}"></span> Twilio ${twilioOk ? "ok" : "down"}</div>
          <div class="integration-status"><span class="dot ${n8nOk ? "ok" : "warn"}"></span> n8n ${n8nOk ? "ok" : "degraded"}</div>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-card"><div class="kpi-label">Missed calls (7d)</div><div class="kpi-value">18</div></div>
        <div class="kpi-card"><div class="kpi-label">SMS replied</div><div class="kpi-value">14</div></div>
        <div class="kpi-card"><div class="kpi-label">Qualified leads</div><div class="kpi-value">9</div></div>
        <div class="kpi-card"><div class="kpi-label">Scheduled</div><div class="kpi-value">5</div></div>
      </div>

      ${!twilioOk ? `<div class="banner banner-danger">Twilio disconnected. Inbound SMS and outbound Lead Saver texts are paused.</div>` : ""}

      <div class="flex gap-4" style="flex-wrap:wrap">
        <div style="flex:1;min-width:260px">
          <div class="text-xs text-tertiary mb-2 mono">LEADS</div>
          <div class="lead-list">
            ${LEADS.map((l) => `
              <div class="lead-list-item ${l.id === selectedId ? "selected" : ""}" data-id="${l.id}" role="button" tabindex="0">
                <div class="avatar">${l.name.charAt(0)}</div>
                <div class="info">
                  <div class="name">${AJUI.escapeHtml(l.name)}</div>
                  <div class="preview">${AJUI.escapeHtml(l.job)} · ${l.status}</div>
                </div>
                <span class="chip chip-${l.status === "new" ? "pending" : l.status === "scheduled" ? "approved" : "draft"}" style="height:20px">${l.status}</span>
              </div>
            `).join("")}
          </div>
        </div>
        <div style="flex:1.4;min-width:300px">
          ${selected ? renderLeadDetail(selected) : `<div class="empty-state"><h3>No lead selected</h3></div>`}
        </div>
      </div>
    `;

    root.querySelectorAll(".lead-list-item").forEach((el) => {
      el.addEventListener("click", () => {
        selectedId = el.dataset.id;
        render(root, { twilioOk, n8nOk });
      });
    });

    root.querySelector("#lead-status")?.addEventListener("change", (e) => {
      const lead = LEADS.find((l) => l.id === selectedId);
      if (lead) {
        lead.status = e.target.value;
        AJUI.toast("Status updated", { detail: lead.status });
        render(root, { twilioOk, n8nOk });
      }
    });
  }

  function renderLeadDetail(l) {
    return `
      <div class="lead-card">
        <div class="lead-card-header">
          <div>
            <div class="font-semibold" style="font-size:1.0625rem">${AJUI.escapeHtml(l.name)}</div>
            <div class="text-xs text-tertiary mono">${AJUI.escapeHtml(l.phone)}</div>
          </div>
          <select class="lead-status-select" id="lead-status" aria-label="Lead status">
            ${["new", "qualified", "scheduled", "closed", "spam"].map((s) => `<option value="${s}" ${l.status === s ? "selected" : ""}>${s}</option>`).join("")}
          </select>
        </div>
        <div class="lead-fields">
          <div class="lead-field"><label>Job</label><div class="value">${AJUI.escapeHtml(l.job)}</div></div>
          <div class="lead-field"><label>Area</label><div class="value">${AJUI.escapeHtml(l.area)}</div></div>
          <div class="lead-field"><label>Urgency</label><div class="value">${AJUI.escapeHtml(l.urgency)}</div></div>
          <div class="lead-field"><label>Source</label><div class="value">Missed call → SMS</div></div>
        </div>
        <div class="text-xs text-tertiary mb-2 mono">CONVERSATION</div>
        <div class="lead-conversation">
          ${l.messages.map((m) => `
            <div class="lead-bubble ${m.dir === "in" ? "inbound" : "outbound"}">
              ${AJUI.escapeHtml(m.text)}
              <div class="meta">${m.time}</div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  global.AJLeadSaver = { render, LEADS };
})(typeof window !== "undefined" ? window : globalThis);
