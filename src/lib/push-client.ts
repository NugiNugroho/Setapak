"use client";

import { savePushSubscription, deletePushSubscription } from "@/lib/push-actions";

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export const pushSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** iPhone/iPad hanya bisa menerima notifikasi bila Setapak dipasang ke layar utama. */
export const needsInstallOnIOS = () =>
  typeof window !== "undefined" &&
  /iphone|ipad|ipod/i.test(navigator.userAgent) &&
  !window.matchMedia("(display-mode: standalone)").matches;

/** Batasi waktu tunggu: beberapa langkah browser bisa menggantung tanpa batas. */
function withTimeout<T>(p: Promise<T>, ms: number, msg: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(msg)), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

function keyBytes(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Minta izin + daftarkan perangkat ini. Mengembalikan pesan error bila gagal. */
export async function enablePush(): Promise<string | null> {
  if (!pushSupported()) return needsInstallOnIOS() ? "Di iPhone, pasang Setapak ke layar utama dulu (Bagikan → Tambah ke Layar Utama)." : "Browser ini belum mendukung notifikasi.";
  if (!VAPID) return "Notifikasi belum disiapkan di server (VAPID key belum diisi).";
  try {
    // Chrome kadang menampilkan permintaan izin secara "senyap"; jangan menunggu selamanya.
    const perm = await withTimeout(Notification.requestPermission(), 20_000, "Permintaan izin notifikasi tidak dijawab.");
    if (perm !== "granted") return "Izin notifikasi belum diberikan. Bisa diaktifkan nanti di Pengaturan.";
    const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
    await withTimeout(navigator.serviceWorker.ready, 8_000, "Service worker belum siap.");
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await withTimeout(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID) }), 10_000, "Gagal mendaftarkan perangkat."));
    const res = await savePushSubscription(sub.toJSON() as never, navigator.userAgent);
    return res?.error ?? null;
  } catch (e) {
    return `${e instanceof Error ? e.message : "Gagal mengaktifkan notifikasi."} Bisa dicoba lagi di Pengaturan → Pengingat harian.`;
  }
}

export async function disablePush() {
  if (!pushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await deletePushSubscription(sub.endpoint);
    await sub.unsubscribe().catch(() => {});
  }
}

export async function isPushOn() {
  if (!pushSupported() || Notification.permission !== "granted") return false;
  const reg = await navigator.serviceWorker.getRegistration();
  return !!(await reg?.pushManager.getSubscription());
}
