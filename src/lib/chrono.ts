/**
 * Kronotipe & kurva energi harian.
 *
 * Tes memakai rMEQ (reduced Morningness–Eveningness Questionnaire,
 * Adan & Almirall 1991): 5 pertanyaan, skor 4–25.
 *   ≤ 11 → tipe malam (Senja), 12–17 → tengah (Siang), ≥ 18 → pagi (Fajar).
 *
 * Kronotipe tidak menyimpan kegiatan apa pun. Ia hanya memberi kurva energi
 * yang dipakai fitur lain (ritual, pengingat, saran jam habit, linimasa).
 */

export type ChronoType = "pagi" | "tengah" | "malam";
export type Zone = "bangun" | "fokus" | "ringan" | "kreatif" | "pelan" | "tidur";

export type WorkHours = { enabled: boolean; days: number[]; start: string; end: string };

export type Chrono = {
  type: ChronoType;
  score?: number;
  /** Jam bangun alami (tanpa alarm, mis. saat libur). */
  wake: string;
  /** Jam tidur alami. */
  sleep: string;
  work?: WorkHours;
};

export const TYPES: Record<ChronoType, { name: string; emoji: string; tagline: string; desc: string }> = {
  pagi: {
    name: "Fajar",
    emoji: "🌅",
    tagline: "Paling tajam di pagi hari",
    desc: "Energimu memuncak tak lama setelah bangun dan menurun menjelang malam. Taruh pekerjaan terberat di pagi hari dan lindungi jam tidurmu.",
  },
  tengah: {
    name: "Siang",
    emoji: "☀️",
    tagline: "Stabil, puncak menjelang siang",
    desc: "Kamu butuh pemanasan sebentar di pagi hari, lalu fokus paling baik dari menjelang siang sampai awal sore. Ini tipe yang paling umum.",
  },
  malam: {
    name: "Senja",
    emoji: "🌙",
    tagline: "Makin malam makin hidup",
    desc: "Pagi terasa berat, tapi energi dan kreativitasmu naik di sore hingga malam. Pagi untuk hal ringan, sore–malam untuk yang menuntut fokus.",
  },
};

export const ZONE_ORDER: Zone[] = ["bangun", "fokus", "ringan", "kreatif", "pelan", "tidur"];

export const ZONES: Record<Zone, { label: string; hint: string; color: string }> = {
  bangun: { label: "Pemanasan", hint: "Baru bangun: hal ringan & ritual pagi", color: "#F6E7C8" },
  fokus: { label: "Puncak fokus", hint: "Kerja berat: analisis, menulis, belajar", color: "#2F6B5E" },
  ringan: { label: "Ringan", hint: "Email, rapat, urusan rutin", color: "#9CC3B5" },
  kreatif: { label: "Kreatif", hint: "Ide, hobi, latihan, olahraga", color: "#F2A65A" },
  pelan: { label: "Pelan", hint: "Santai, ritual malam, persiapan tidur", color: "#8E93C9" },
  tidur: { label: "Tidur", hint: "", color: "#3A3F66" },
};

// --- Tes rMEQ --------------------------------------------------------------

export type Question = { q: string; options: { label: string; score: number; time?: string }[] };

export const QUIZ: Question[] = [
  {
    q: "Kalau hari ini bebas tanpa jadwal, jam berapa kamu akan bangun?",
    options: [
      { label: "05.00–06.30", score: 5, time: "05:45" },
      { label: "06.30–07.45", score: 4, time: "07:00" },
      { label: "07.45–09.45", score: 3, time: "08:45" },
      { label: "09.45–11.00", score: 2, time: "10:15" },
      { label: "Setelah 11.00", score: 1, time: "11:30" },
    ],
  },
  {
    q: "Setengah jam pertama setelah bangun, kamu merasa…",
    options: [
      { label: "Sangat lelah", score: 1 },
      { label: "Agak lelah", score: 2 },
      { label: "Cukup segar", score: 3 },
      { label: "Sangat segar", score: 4 },
    ],
  },
  {
    q: "Jam berapa biasanya kamu mulai merasa lelah dan butuh tidur?",
    options: [
      { label: "20.00–21.00", score: 5, time: "21:00" },
      { label: "21.00–22.15", score: 4, time: "22:00" },
      { label: "22.15–00.45", score: 3, time: "23:30" },
      { label: "00.45–02.00", score: 2, time: "01:15" },
      { label: "Setelah 02.00", score: 1, time: "02:30" },
    ],
  },
  {
    q: "Kapan kamu merasa berada di kondisi terbaikmu dalam sehari?",
    options: [
      { label: "05.00–08.00", score: 5 },
      { label: "08.00–10.00", score: 4 },
      { label: "10.00–17.00", score: 3 },
      { label: "17.00–22.00", score: 2 },
      { label: "22.00–05.00", score: 1 },
    ],
  },
  {
    q: "Kalau harus memilih, kamu lebih merasa sebagai…",
    options: [
      { label: "Jelas orang pagi", score: 6 },
      { label: "Cenderung orang pagi", score: 4 },
      { label: "Cenderung orang malam", score: 2 },
      { label: "Jelas orang malam", score: 0 },
    ],
  },
];

export function typeFromScore(score: number): ChronoType {
  if (score >= 18) return "pagi";
  if (score <= 11) return "malam";
  return "tengah";
}

/** answers[i] = indeks opsi yang dipilih untuk QUIZ[i]. */
export function scoreQuiz(answers: number[]): Chrono | null {
  if (answers.length !== QUIZ.length || answers.some((a) => a == null || a < 0)) return null;
  const score = answers.reduce((s, a, i) => s + QUIZ[i].options[a].score, 0);
  const type = typeFromScore(score);
  return {
    type,
    score,
    wake: QUIZ[0].options[answers[0]].time ?? DEFAULT_WAKE[type],
    sleep: QUIZ[2].options[answers[2]].time ?? DEFAULT_SLEEP[type],
  };
}

const DEFAULT_WAKE: Record<ChronoType, string> = { pagi: "05:30", tengah: "07:00", malam: "08:30" };
const DEFAULT_SLEEP: Record<ChronoType, string> = { pagi: "21:30", tengah: "23:00", malam: "00:30" };

export const DEFAULT_WORK: WorkHours = { enabled: true, days: [1, 2, 3, 4, 5], start: "07:30", end: "16:00" };

// --- Waktu -----------------------------------------------------------------

const DAY = 1440;
export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return ((h * 60 + (m || 0)) % DAY + DAY) % DAY;
};
export const toHHMM = (min: number) => {
  const m = ((Math.round(min) % DAY) + DAY) % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
export const fmt = (min: number) => toHHMM(min).replace(":", ".");
/** Menit berjalan dari `from` ke `to` (selalu maju, melewati tengah malam). */
const span = (from: number, to: number) => ((to - from) % DAY + DAY) % DAY;
/** Apakah `t` ada di rentang [a, b) yang bisa melewati tengah malam. */
export const within = (t: number, a: number, b: number) => span(a, t) < span(a, b);

export function nowMinutes(tz: string, now: Date = new Date()) {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false })
    .format(now)
    .split(":")
    .map(Number);
  return (h % 24) * 60 + m;
}

export function isWorkday(c: Chrono | undefined, dow: number) {
  return !!c?.work?.enabled && c.work.days.includes(dow);
}

/**
 * Jam bangun sebenarnya pada hari tertentu: di hari kerja paling lambat
 * 90 menit sebelum jam masuk (bila jam bangun alami lebih siang).
 */
export function actualWake(c: Chrono, dow: number) {
  const natural = toMin(c.wake);
  if (!isWorkday(c, dow)) return natural;
  const latest = toMin(c.work!.start) - 90;
  return span(latest, natural) < DAY / 2 && natural !== latest ? latest : natural;
}

// --- Kurva energi -----------------------------------------------------------

export type Block = { zone: Zone; start: number; end: number };

/**
 * Zona energi mengikuti jam biologis (jam bangun ALAMI), bukan alarm.
 * Offset dalam jam sejak bangun alami.
 */
const PLAN: Record<ChronoType, [Zone, number][]> = {
  pagi: [["bangun", 0], ["fokus", 1.5], ["ringan", 5], ["kreatif", 8], ["pelan", 11]],
  tengah: [["bangun", 0], ["fokus", 2.5], ["ringan", 5.5], ["kreatif", 8.5], ["pelan", 12]],
  malam: [["bangun", 0], ["ringan", 2], ["fokus", 5.5], ["kreatif", 10], ["pelan", 13.5]],
};

export function energyBlocks(c: Chrono): Block[] {
  const wake = toMin(c.wake);
  const sleep = toMin(c.sleep);
  const awake = span(wake, sleep) || 16 * 60;
  // Jam melek lebih pendek dari 16 jam: zona dipadatkan proporsional,
  // supaya zona "pelan" sebelum tidur tetap ada.
  const scale = Math.min(1, awake / (16 * 60));
  const plan = PLAN[c.type];
  const blocks: Block[] = [];
  for (let i = 0; i < plan.length; i++) {
    const [zone, off] = plan[i];
    const q = (x: number) => Math.round(x / 15) * 15;
    const startOff = Math.min(q(off * 60 * scale), awake);
    const endOff = i + 1 < plan.length ? Math.min(q(plan[i + 1][1] * 60 * scale), awake) : awake;
    if (endOff > startOff) blocks.push({ zone, start: (wake + startOff) % DAY, end: (wake + endOff) % DAY });
  }
  blocks.push({ zone: "tidur", start: sleep, end: wake });
  return blocks;
}

export function zoneAt(c: Chrono, minute: number): Zone {
  return energyBlocks(c).find((b) => within(minute, b.start, b.end))?.zone ?? "pelan";
}

// --- Ritual & pengingat -------------------------------------------------------

/** Jendela ritual: pagi = 1 jam sebelum s/d 4 jam setelah bangun; malam = 3 jam sebelum tidur s/d 2 jam setelahnya. */
export function ritualAt(c: Chrono | undefined, dow: number, minute: number): "pagi" | "malam" | null {
  if (!c) return null;
  const w = actualWake(c, dow);
  const s = toMin(c.sleep);
  if (within(minute, w - 60, w + 240)) return "pagi";
  if (within(minute, s - 180, s + 120)) return "malam";
  return null;
}

/** Jam pengingat bawaan dari kronotipe (hari kerja sebagai acuan). */
export function defaultReminders(c: Chrono) {
  const workDow = c.work?.enabled ? c.work.days[0] ?? 1 : 6;
  return { morning: toHHMM(actualWake(c, workDow) + 30), evening: toHHMM(toMin(c.sleep) - 90) };
}

// --- Saran jam untuk habit -------------------------------------------------------

export type Suggestion = { time: string; zone: Zone; label: string };

/**
 * Saran jam habit: satu titik di setiap zona, menghindari jam kerja.
 * Bila sebuah zona tertutup jam kerja, dipakai sisa zona di luar jam kerja.
 */
export function habitSuggestions(c: Chrono): Suggestion[] {
  const work = c.work?.enabled ? { a: toMin(c.work.start), b: toMin(c.work.end) } : null;
  const out: Suggestion[] = [];
  const w = actualWake(c, work ? c.work!.days[0] ?? 1 : 6);
  out.push({ time: toHHMM(w + 15), zone: "bangun", label: "Setelah bangun" });
  for (const b of energyBlocks(c)) {
    if (b.zone === "tidur" || b.zone === "bangun") continue;
    let t = b.start + 15;
    if (!within(t, b.start, b.end)) continue;
    if (work && within(t, work.a, work.b)) {
      // Geser ke setelah jam kerja bila masih di dalam zona yang sama.
      const after = work.b + 15;
      if (!within(after, b.start, b.end)) continue;
      t = after;
    }
    out.push({ time: toHHMM(t), zone: b.zone, label: ZONES[b.zone].label });
  }
  out.push({ time: toHHMM(toMin(c.sleep) - 45), zone: "pelan", label: "Sebelum tidur" });
  // Unik per jam, urut sejak bangun.
  const seen = new Set<string>();
  return out
    .filter((s) => (seen.has(s.time) ? false : (seen.add(s.time), true)))
    .sort((x, y) => span(w, toMin(x.time)) - span(w, toMin(y.time)));
}
