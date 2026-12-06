/** Sesi Fokus: tipe, preset, dan pengurai tautan YouTube. */

export type FocusPlan = { focus: number; brk: number; long: number; cycles: number; auto: boolean };
export type FocusVideo = { id: string; title: string; url: string };

export const PRESETS: { key: string; label: string; plan: Omit<FocusPlan, "auto"> }[] = [
  { key: "klasik", label: "Pomodoro 25/5 ×4", plan: { focus: 25, brk: 5, long: 15, cycles: 4 } },
  { key: "dalam", label: "Deep work 50/10 ×2", plan: { focus: 50, brk: 10, long: 15, cycles: 2 } },
  { key: "panjang", label: "Satu blok 90 menit", plan: { focus: 90, brk: 15, long: 15, cycles: 1 } },
];

export const DEFAULT_PLAN: FocusPlan = { ...PRESETS[0].plan, auto: true };

/** Total menit sesi (fokus + jeda di antaranya). */
export function planMinutes(p: Omit<FocusPlan, "auto">) {
  const breaks = Array.from({ length: Math.max(0, p.cycles - 1) }, (_, i) => ((i + 1) % 4 === 0 ? p.long : p.brk));
  return p.focus * p.cycles + breaks.reduce((a, b) => a + b, 0);
}

/**
 * Ubah tautan YouTube (video, live, shorts, youtu.be, atau playlist) menjadi URL
 * pemutar tersemat resmi (youtube-nocookie). null bila bukan tautan YouTube.
 */
export function youtubeEmbed(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\.|^m\./, "");
  const params = "autoplay=1&rel=0&modestbranding=1&playsinline=1";
  const list = u.searchParams.get("list");
  let id: string | null = null;
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "music.youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v");
    else {
      const m = u.pathname.match(/^\/(?:embed|live|shorts|v)\/([\w-]{6,})/);
      if (m) id = m[1];
    }
    if (!id && list && u.pathname === "/playlist") return `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(list)}&${params}`;
  } else return null;
  if (!id || !/^[\w-]{6,20}$/.test(id)) return null;
  return `https://www.youtube-nocookie.com/embed/${id}?${params}${list ? `&list=${encodeURIComponent(list)}` : ""}`;
}

export const fmtClock = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};
