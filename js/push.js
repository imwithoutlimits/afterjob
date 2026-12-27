/* Real Web Push client (Pro). Talks to /api/push/* (src/api.ts + src/push.ts).
   Degrades cleanly: no SW/PushManager, denied permission, or VAPID keys not
   set on the Worker yet all return { ok:false, reason } for the UI to show. */
const AJPush = (() => {
  function supported() {
    return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  }

  function urlBase64ToUint8Array(base64) {
    const padding = "=".repeat((4 - (base64.length % 4)) % 4);
    const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  }

  async function api(path, body) {
    const res = await fetch(path, {
      method: body ? "POST" : "GET",
      credentials: "same-origin",
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || ("Request failed (" + res.status + ")"));
    return data;
  }

  async function registration() {
    return navigator.serviceWorker.register("/assets/sw.js");
  }

  async function enable() {
    if (!supported()) return { ok: false, reason: "unsupported" };
    const config = await api("/api/push/config");
    if (!config.configured || !config.publicKey) return { ok: false, reason: "not-configured" };
    const permission = Notification.permission === "default"
      ? await Notification.requestPermission() : Notification.permission;
    if (permission !== "granted") return { ok: false, reason: "denied" };
    const reg = await registration();
    await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(config.publicKey),
      });
    }
    await api("/api/push/subscribe", { subscription: sub.toJSON() });
    return { ok: true };
  }

  async function disable() {
    if (!supported()) return { ok: false, reason: "unsupported" };
    const reg = await registration();
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await api("/api/push/unsubscribe", { endpoint: sub.endpoint }).catch(() => {});
      await sub.unsubscribe().catch(() => {});
    }
    return { ok: true };
  }

  async function test() {
    return api("/api/push/test", {});
  }

  async function status() {
    if (!supported()) return { supported: false };
    const reg = await navigator.serviceWorker.getRegistration("/assets/");
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    return { supported: true, permission: Notification.permission, subscribed: !!sub };
  }

  return { supported, enable, disable, test, status };
})();
