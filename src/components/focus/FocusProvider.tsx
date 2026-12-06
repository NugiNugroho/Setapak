"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Timer, X } from "lucide-react";
import { fmtClock, type FocusPlan } from "@/lib/focus";
import { playSound } from "@/lib/sounds";
import { useMusic } from "@/components/music/MusicProvider";

export type Phase = "focus" | "break" | "long" | "done";

export type FocusSession = {
  startedAt: string;
  plan: FocusPlan;
  phase: Phase;
  cycle: number; // 1-based
  endsAt: number | null; // ms epoch saat fase berakhir (null bila dijeda)
  left: number; // ms tersisa saat dijeda
  waiting: boolean; // menunggu ketukan "Mulai" (mode tidak otomatis)
  focusMs: number; // waktu fokus yang sudah terkumpul (fase selesai)
  task: { id: string; title: string } | null;
  track: { id: string; name: string } | null;
  video: { title: string; embed: string } | null;
  sound: string | null; // pilihan pemutar musik (mis. amb:rain)
  soundTitle: string | null;
  keepAwake: boolean;
};

type Ctx = {
  session: FocusSession | null;
  now: number;
  remaining: number;
  focusedMs: number;
  start: (s: Omit<FocusSession, "phase" | "cycle" | "endsAt" | "left" | "waiting" | "focusMs" | "startedAt">) => void;
  pause: () => void;
  resume: () => void;
  skip: () => void;
  finish: () => void;
  clear: () => void;
  /** Hentikan video (pemutar tidak boleh disembunyikan sambil tetap berputar). */
  stopVideo: () => void;
};

const FocusCtx = createContext<Ctx | null>(null);
const KEY = "setapak.focus";
export const VIDEO_SLOT_ID = "focus-video-slot";

export function useFocus() {
  const c = useContext(FocusCtx);
  if (!c) throw new Error("useFocus harus di dalam FocusProvider");
  return c;
}

const phaseMs = (p: FocusPlan, phase: Phase) => (phase === "focus" ? p.focus : phase === "long" ? p.long : p.brk) * 60_000;

/** Fase berikutnya setelah `phase` di siklus `cycle`. */
function nextPhase(p: FocusPlan, phase: Phase, cycle: number): { phase: Phase; cycle: number } {
  if (phase === "focus") {
    if (cycle >= p.cycles) return { phase: "done", cycle };
    return { phase: cycle % 4 === 0 ? "long" : "break", cycle };
  }
  return { phase: "focus", cycle: cycle + 1 };
}

function notify(title: string, body: string) {
  try {
    if (typeof Notification === "undefined" || Notification.permission !== "granted" || !document.hidden) return;
    navigator.serviceWorker?.getRegistration().then((r) => r?.showNotification(title, { body, icon: "/icons/icon-192.png", tag: "setapak-focus" }));
  } catch {}
}

/**
 * Mesin Sesi Fokus global: dipasang sekali di layout aplikasi.
 * Waktu dihitung dari stempel waktu (bukan hitungan detik), jadi tetap akurat
 * walau tab di latar belakang, pindah halaman, atau dimuat ulang.
 */
export function FocusProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<FocusSession | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const music = useMusic();
  const musicRef = useRef(music);
  musicRef.current = music;

  // Pulihkan sesi setelah muat ulang.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setSession(JSON.parse(raw));
    } catch {}
  }, []);
  useEffect(() => {
    try {
      if (session) localStorage.setItem(KEY, JSON.stringify(session));
      else localStorage.removeItem(KEY);
    } catch {}
  }, [session]);

  // Detak 1 detik selama ada sesi berjalan.
  useEffect(() => {
    if (!session || !session.endsAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [session]);

  // Majukan fase bila waktunya habis (bisa beberapa fase sekaligus setelah lama di latar).
  useEffect(() => {
    if (!session?.endsAt || now < session.endsAt) return;
    let s = { ...session };
    let guard = 0;
    while (s.endsAt && Date.now() >= s.endsAt && guard++ < 50) {
      const ended = s.phase;
      if (ended === "focus") s.focusMs += phaseMs(s.plan, "focus");
      const n = nextPhase(s.plan, ended, s.cycle);
      if (n.phase === "done") {
        s = { ...s, phase: "done", endsAt: null, left: 0, waiting: false };
        playSound("streak", 0.7);
        notify("Sesi fokus selesai 🎉", "Kerja bagus. Simpan hasilnya di Setapak.");
        break;
      }
      const dur = phaseMs(s.plan, n.phase);
      const startAt = s.endsAt;
      s = { ...s, phase: n.phase, cycle: n.cycle };
      if (s.plan.auto) {
        s.endsAt = startAt + dur;
        s.left = dur;
      } else {
        s.endsAt = null;
        s.left = dur;
        s.waiting = true;
      }
      playSound(ended === "focus" ? "done" : "step", 0.7);
      try { navigator.vibrate?.(ended === "focus" ? [200, 100, 200] : 150); } catch {}
      notify(ended === "focus" ? "Waktunya jeda ☕" : "Kembali fokus 🎯", ended === "focus" ? `Istirahat ${s.plan.brk} menit.` : `Sesi ${s.cycle} dari ${s.plan.cycles}.`);
    }
    setSession(s);
  }, [now, session]);

  // Layar tetap menyala selama sesi (bila didukung & diizinkan).
  useEffect(() => {
    if (!session?.keepAwake || session.phase === "done" || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    const req = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen").then((l) => (lock = l)).catch(() => {});
    };
    req();
    document.addEventListener("visibilitychange", req);
    return () => {
      document.removeEventListener("visibilitychange", req);
      lock?.release().catch(() => {});
    };
  }, [session?.keepAwake, session?.phase]);

  // Musik suasana berhenti saat sesi selesai.
  const phase = session?.phase;
  useEffect(() => {
    if (phase === "done" && session?.sound) musicRef.current.pause();
  }, [phase, session?.sound]);

  const start: Ctx["start"] = useCallback((s) => {
    const dur = s.plan.focus * 60_000;
    const t = Date.now();
    setNow(t);
    setSession({ ...s, startedAt: new Date(t).toISOString(), phase: "focus", cycle: 1, endsAt: t + dur, left: dur, waiting: false, focusMs: 0 });
    if (s.sound) musicRef.current.play(s.sound);
    if (typeof Notification !== "undefined" && Notification.permission === "default") Notification.requestPermission().catch(() => {});
  }, []);

  const pause = useCallback(() => {
    setSession((s) => (s && s.endsAt ? { ...s, left: Math.max(0, s.endsAt - Date.now()), endsAt: null } : s));
  }, []);
  const resume = useCallback(() => {
    const t = Date.now();
    setNow(t);
    setSession((s) => (s && !s.endsAt && s.phase !== "done" ? { ...s, endsAt: t + s.left, waiting: false } : s));
  }, []);
  /** Lewati fase berjalan; fokus yang dilewati dihitung sebatas yang sudah dijalani. */
  const skip = useCallback(() => {
    const t = Date.now();
    setNow(t);
    setSession((s) => {
      if (!s || s.phase === "done") return s;
      const remaining = s.endsAt ? Math.max(0, s.endsAt - t) : s.left;
      const focusMs = s.focusMs + (s.phase === "focus" && !s.waiting ? phaseMs(s.plan, "focus") - remaining : 0);
      const n = nextPhase(s.plan, s.phase, s.cycle);
      if (n.phase === "done") return { ...s, focusMs, phase: "done", endsAt: null, left: 0, waiting: false };
      const dur = phaseMs(s.plan, n.phase);
      return { ...s, focusMs, phase: n.phase, cycle: n.cycle, endsAt: t + dur, left: dur, waiting: false };
    });
  }, []);
  /** Akhiri lebih awal: hitung fokus yang sudah dijalani, lalu ke ringkasan. */
  const finish = useCallback(() => {
    setSession((s) => {
      if (!s || s.phase === "done") return s;
      const remaining = s.endsAt ? Math.max(0, s.endsAt - Date.now()) : s.left;
      const done = s.phase === "focus" && !s.waiting ? phaseMs(s.plan, "focus") - remaining : 0;
      return { ...s, phase: "done", focusMs: s.focusMs + done, endsAt: null, left: 0 };
    });
    if (musicRef.current.playing) musicRef.current.pause();
  }, []);
  const clear = useCallback(() => setSession(null), []);
  const stopVideo = useCallback(() => setSession((s) => (s ? { ...s, video: null } : s)), []);

  const remaining = session ? (session.endsAt ? Math.max(0, session.endsAt - now) : session.left) : 0;
  const focusedMs = session
    ? session.focusMs + (session.phase === "focus" && !session.waiting ? phaseMs(session.plan, "focus") - remaining : 0)
    : 0;

  return (
    <FocusCtx.Provider value={{ session, now, remaining, focusedMs, start, pause, resume, skip, finish, clear, stopVideo }}>
      {children}
      <FocusDock />
    </FocusCtx.Provider>
  );
}

export const PHASE_LABEL: Record<Phase, string> = { focus: "Fokus", break: "Jeda", long: "Jeda panjang", done: "Selesai" };

/**
 * Pemutar YouTube tunggal + pil status. Elemen iframe tidak pernah dipindah
 * di DOM (supaya video tidak mulai ulang): di halaman /fokus ia ditempatkan
 * menimpa slot video, di halaman lain menjadi pemutar mini.
 */
function FocusDock() {
  const f = useFocus();
  const pathname = usePathname();
  const onFocusPage = pathname === "/fokus";
  const [rect, setRect] = useState<DOMRect | null>(null);
  const s = f.session;
  const showVideo = !!s?.video && s.phase !== "done";

  useEffect(() => {
    if (!onFocusPage || !showVideo) return setRect(null);
    let raf = 0;
    const measure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = document.getElementById(VIDEO_SLOT_ID);
        setRect(el ? el.getBoundingClientRect() : null);
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    const el = document.getElementById(VIDEO_SLOT_ID);
    if (el) ro.observe(el);
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    const t = setInterval(measure, 500); // slot bisa baru muncul setelah render
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
      clearInterval(t);
    };
  }, [onFocusPage, showVideo]);

  if (!s) return null;
  const inSlot = onFocusPage && rect && rect.width > 0;
  const mini = !onFocusPage;

  return (
    <>
      {showVideo && (
        <div
          className={
            inSlot
              ? "fixed z-30 overflow-hidden rounded-2xl"
              : mini
                ? "fixed bottom-[calc(144px+env(safe-area-inset-bottom))] left-4 z-40 aspect-video w-[220px] overflow-hidden rounded-xl shadow-xl md:bottom-20 md:left-[calc(15rem+1.5rem)] md:w-[280px]"
                : "fixed bottom-4 left-4 z-30 aspect-video w-[220px] overflow-hidden rounded-xl"
          }
          style={inSlot ? { top: rect!.top, left: rect!.left, width: rect!.width, height: rect!.height } : undefined}
        >
          <iframe
            src={s.video!.embed}
            title={s.video!.title}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            className="size-full border-0"
          />
          {mini && (
            <button type="button" onClick={f.stopVideo} aria-label="Hentikan video" title="Hentikan video" className="absolute top-1 right-1 flex size-7 items-center justify-center rounded-full bg-black/60 text-white">
              <X size={14} aria-hidden />
            </button>
          )}
        </div>
      )}

      {!onFocusPage && (
        <Link
          href="/fokus"
          className="fixed bottom-[calc(92px+env(safe-area-inset-bottom))] left-4 z-40 flex h-11 items-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-surface shadow-lg md:bottom-6 md:left-[calc(15rem+1.5rem)]"
          aria-label="Buka sesi fokus"
        >
          <Timer size={16} aria-hidden />
          {s.phase === "done" ? "Sesi selesai · simpan" : `${PHASE_LABEL[s.phase]} ${fmtClock(f.remaining)}${s.endsAt ? "" : " ⏸"}`}
        </Link>
      )}
    </>
  );
}
