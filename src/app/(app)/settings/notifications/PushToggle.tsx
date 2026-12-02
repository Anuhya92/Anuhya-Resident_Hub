"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { removePushSubscription, savePushSubscription } from "../actions";

function toKey(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Turns push notifications on or off for this device. */
export function PushToggle({ vapidKey, hasSubscription }: { vapidKey: string; hasSubscription: boolean }) {
  const t = useTranslations("settings");
  const [state, setState] = useState<"unsupported" | "off" | "on" | "denied" | "busy">("off");
  useEffect(() => {
    if (!vapidKey || !("serviceWorker" in navigator) || !("PushManager" in window)) return setState("unsupported");
    if (Notification.permission === "denied") return setState("denied");
    navigator.serviceWorker.getRegistration().then(async (reg) => {
      const sub = await reg?.pushManager.getSubscription();
      setState(sub && hasSubscription ? "on" : "off");
    });
  }, [vapidKey, hasSubscription]);

  async function enable() {
    setState("busy");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setState(perm === "denied" ? "denied" : "off");
      const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(vapidKey) });
      const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
      await savePushSubscription(json, navigator.userAgent);
      setState("on");
    } catch {
      setState("off");
    }
  }
  async function disable() {
    setState("busy");
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await removePushSubscription(sub.endpoint);
      await sub.unsubscribe();
    }
    setState("off");
  }

  if (state === "unsupported") return <div className="msg-err">{t("pushUnsupported")}</div>;
  if (state === "denied") return <div className="msg-err">{t("pushDenied")}</div>;
  return state === "on" ? (
    <div className="stack"><div className="msg-ok">{t("pushOn")}</div><button className="btn s" type="button" onClick={disable}>{t("pushDisable")}</button></div>
  ) : (
    <button className="btn" type="button" disabled={state === "busy"} onClick={enable}>{t("pushEnable")}</button>
  );
}
