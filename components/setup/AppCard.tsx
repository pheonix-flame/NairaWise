"use client";

import { useEffect, useState, useTransition } from "react";
import { IconBell, IconBellOff, IconDownload, IconShare2, IconSend } from "@tabler/icons-react";
import { getPushKey, removePushSubscription, savePushSubscription, sendTestPush } from "@/lib/actions/push";
import {
  canPromptInstall,
  currentSubscription,
  isIos,
  isStandalone,
  onInstallPromptChange,
  promptInstall,
  pushSupported,
  subscribe,
} from "@/lib/client/pwa";

type PushState = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

/** Turns notifications off for this device. Used before signing out, so the next person doesn't get your reminders. */
export async function forgetThisDevice() {
  try {
    const sub = await currentSubscription();
    if (!sub) return;
    await removePushSubscription(sub.endpoint);
    await sub.unsubscribe();
  } catch {
    // Signing out still works.
  }
}

export function AppCard() {
  const [push, setPush] = useState<PushState>("loading");
  const [installable, setInstallable] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [busy, start] = useTransition();

  useEffect(() => {
    // Browser features can only be checked after the page loads.
    const standalone = isStandalone();
    const onIos = isIos();
    setInstalled(standalone);
    setIos(onIos);
    setInstallable(canPromptInstall());
    const stop = onInstallPromptChange(() => setInstallable(canPromptInstall()));

    if (onIos && !standalone) setPush("ios-install");
    else if (!pushSupported()) setPush("unsupported");
    else if (Notification.permission === "denied") setPush("denied");
    else currentSubscription().then((s) => setPush(s ? "on" : "off"), () => setPush("off"));
    return stop;
  }, []);

  const turnOn = () =>
    start(async () => {
      setMessage(null);
      try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setPush(permission === "denied" ? "denied" : "off");
          return;
        }
        const sub = await subscribe(await getPushKey());
        const res = await savePushSubscription(sub.toJSON());
        if (!res.ok) {
          await sub.unsubscribe();
          setMessage({ tone: "error", text: res.error });
          return;
        }
        setPush("on");
        setMessage({ tone: "ok", text: "Notifications are on for this device." });
      } catch (e) {
        setMessage({ tone: "error", text: e instanceof Error && e.message ? e.message : "Couldn't turn on notifications." });
      }
    });

  const turnOff = () =>
    start(async () => {
      setMessage(null);
      await forgetThisDevice();
      setPush("off");
    });

  const test = () =>
    start(async () => {
      setMessage(null);
      const res = await sendTestPush();
      setMessage(res.ok ? { tone: "ok", text: "Sent. It should pop up in a few seconds." } : { tone: "error", text: res.error });
    });

  return (
    <section className="card space-y-4">
      <div>
        <h2 className="mb-1 text-xl font-bold">Phone app and notifications</h2>
        <p className="text-sm text-muted">
          Add NairaWise to your home screen to open it like an app, and get your daily reminders as notifications.
        </p>
      </div>

      {!installed &&
        (installable ? (
          <button type="button" className="btn-soft w-full" onClick={() => void promptInstall()}>
            <IconDownload size={20} stroke={1.75} /> Install NairaWise
          </button>
        ) : ios ? (
          <p className="flex items-start gap-2 rounded-ctl bg-soft p-3 text-sm">
            <IconShare2 size={20} stroke={1.75} className="mt-0.5 shrink-0 text-accent" />
            <span>
              On iPhone: open this page in Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>. Open NairaWise from your home screen to turn on
              notifications.
            </span>
          </p>
        ) : (
          <p className="rounded-ctl bg-soft p-3 text-sm text-muted">
            To install: open your browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>.
          </p>
        ))}

      <div className="flex min-h-11 items-center justify-between gap-3">
        <span className="flex items-center gap-2 font-semibold">
          {push === "on" ? <IconBell size={20} stroke={1.75} className="text-green" /> : <IconBellOff size={20} stroke={1.75} className="text-muted" />}
          Notifications on this device
        </span>
        {push === "on" ? (
          <button type="button" className="btn-soft shrink-0 whitespace-nowrap" onClick={turnOff} disabled={busy}>
            Turn off
          </button>
        ) : push === "off" ? (
          <button type="button" className="btn-primary shrink-0 whitespace-nowrap" onClick={turnOn} disabled={busy}>
            {busy ? "Turning on…" : "Turn on"}
          </button>
        ) : null}
      </div>

      {push === "ios-install" && <p className="text-sm text-muted">On iPhone, notifications work once NairaWise is on your home screen.</p>}
      {push === "unsupported" && <p className="text-sm text-muted">This browser can&apos;t show notifications. Try Chrome, Edge, Firefox or Safari.</p>}
      {push === "denied" && (
        <p className="text-sm text-muted">Notifications are blocked for this site. Allow them in your browser or phone settings, then reload.</p>
      )}
      {push === "on" && (
        <button type="button" className="btn-soft" onClick={test} disabled={busy}>
          <IconSend size={18} stroke={1.75} /> Send a test notification
        </button>
      )}

      {message && (
        <p role="status" className={`text-sm font-semibold ${message.tone === "ok" ? "text-green" : "text-red"}`}>
          {message.text}
        </p>
      )}
      <p className="text-xs text-muted">Same reminders as the email, once a day. Notifications show a short summary only.</p>
    </section>
  );
}
