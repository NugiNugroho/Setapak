import { addDays, weekday } from "./dates";

/**
 * daily  = setiap hari
 * weekly = hari tertentu (days: 0=Min … 6=Sab)
 * times  = minimal N kali seminggu, hari bebas (Senin–Minggu); prefer = hari saran (opsional)
 */
export type Frequency =
  | { type: "daily" }
  | { type: "weekly"; days: number[] }
  | { type: "times"; times: number; prefer?: number[] };

export type Habit = {
  id: string;
  identity_id: string;
  kind: "build" | "break";
  name: string;
  cue_time: string | null;
  cue_location: string | null;
  stack_id: string | null;
  stack_order: number;
  environment_note: string | null;
  bundle: string | null;
  two_min_version: string | null;
  full_version: string | null;
  reward: string | null;
  friction_note: string | null;
  frequency: Frequency;
  level: number;
  track_id: string | null;
  goal_id?: string | null;
  remind_missed: boolean;
  icon?: string | null;
  archived: boolean;
  created_at: string;
};

export type HabitStatus = "done" | "minimal" | "missed";
export type HabitLog = { habit_id: string; log_date: string; status: HabitStatus };

/** Bisa dicentang hari ini? Target mingguan muncul setiap hari. */
export function isScheduled(h: Pick<Habit, "frequency">, date: string) {
  const f = h.frequency ?? { type: "daily" };
  if (f.type === "daily" || f.type === "times") return true;
  return f.days.includes(weekday(date));
}

export const isWeeklyTarget = (h: Pick<Habit, "frequency">): h is Pick<Habit, "frequency"> & { frequency: { type: "times"; times: number; prefer?: number[] } } =>
  h.frequency?.type === "times";

const kept = (s?: HabitStatus) => s === "done" || s === "minimal";

/** Senin pada minggu tanggal tsb (minggu Senin–Minggu). */
export function mondayOf(date: string) {
  return addDays(date, -((weekday(date) + 6) % 7));
}

/** Jumlah hari dikerjakan dalam minggu (Senin–Minggu) yang memuat `date`, sampai `until`. */
function doneInWeek(logs: Map<string, HabitStatus>, monday: string, until: string) {
  let n = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(monday, i);
    if (d > until) break;
    if (kept(logs.get(d))) n++;
  }
  return n;
}

export type WeekProgress = { done: number; target: number; daysLeft: number; met: boolean; atRisk: boolean; preferToday: boolean };

/** Progres minggu berjalan untuk langkah "x kali seminggu". */
export function weekProgress(h: Habit, logs: Map<string, HabitStatus>, today: string): WeekProgress | null {
  if (!isWeeklyTarget(h)) return null;
  const target = Math.max(1, h.frequency.times);
  const mon = mondayOf(today);
  const done = doneInWeek(logs, mon, today);
  const daysLeft = 7 - ((weekday(today) + 6) % 7); // termasuk hari ini
  const need = Math.max(0, target - done);
  const doneToday = kept(logs.get(today));
  // Terancam bila sisa hari (yang masih bisa dipakai) tidak lebih banyak dari yang dibutuhkan.
  const usable = daysLeft - (doneToday ? 1 : 0);
  return {
    done,
    target,
    daysLeft,
    met: done >= target,
    atRisk: need > 0 && usable <= need,
    preferToday: !!h.frequency.prefer?.includes(weekday(today)),
  };
}

/** Konsistensi mingguan: % minggu (yang sudah lewat, atau berjalan & sudah tercapai) dengan target tercapai. */
function weeklyConsistency(h: Habit, logs: Map<string, HabitStatus>, today: string, weeks: number, createdDate: string) {
  if (!isWeeklyTarget(h)) return null;
  const target = Math.max(1, h.frequency.times);
  const thisMon = mondayOf(today);
  let total = 0, ok = 0;
  for (let w = 0; w < weeks; w++) {
    const mon = addDays(thisMon, -7 * w);
    const sun = addDays(mon, 6);
    if (sun < createdDate) break;
    const met = doneInWeek(logs, mon, today) >= target;
    if (w === 0 && !met) continue; // minggu berjalan belum dinilai
    if (mon < createdDate && !met) continue; // minggu pembuatan yang tidak penuh
    total++;
    if (met) ok++;
  }
  return total ? Math.round((ok / total) * 100) : null;
}

/** Streak mingguan yang memaafkan: satu minggu gagal masih aman, dua minggu berturut-turut memutus. */
function weeklyStreak(h: Habit, logs: Map<string, HabitStatus>, today: string, createdDate: string) {
  const target = Math.max(1, (h.frequency as { times: number }).times);
  const thisMon = mondayOf(today);
  let streak = 0, gap = 0, graceUsed = false;
  for (let w = 0; w < 60; w++) {
    const mon = addDays(thisMon, -7 * w);
    if (addDays(mon, 6) < createdDate) break;
    const met = doneInWeek(logs, mon, today) >= target;
    if (met) { streak++; gap = 0; }
    else if (w === 0 || mon < createdDate) continue;
    else {
      gap++;
      if (gap >= 2) break;
      if (streak === 0) graceUsed = true;
    }
  }
  return { streak, graceUsed };
}

/** Hari terjadwal dalam rentang [from, to], tidak sebelum habit dibuat. */
export function scheduledDays(h: Habit, from: string, to: string, createdDate: string) {
  const days: string[] = [];
  for (let d = from < createdDate ? createdDate : from; d <= to; d = addDays(d, 1)) if (isScheduled(h, d)) days.push(d);
  return days;
}

/**
 * Konsistensi (%) dalam N hari terakhir. Hari ini hanya dihitung bila sudah dikerjakan,
 * supaya pagi hari tidak langsung menurunkan angka.
 */
export function consistency(h: Habit, logs: Map<string, HabitStatus>, today: string, days: number, createdDate: string) {
  if (isWeeklyTarget(h)) return weeklyConsistency(h, logs, today, Math.max(1, Math.round(days / 7)), createdDate);
  const from = addDays(today, -(days - 1));
  const sched = scheduledDays(h, from, today, createdDate).filter((d) => d !== today || kept(logs.get(d)));
  if (!sched.length) return null;
  const ok = sched.filter((d) => kept(logs.get(d))).length;
  return Math.round((ok / sched.length) * 100);
}

/** Jumlah hari terjadwal berturut-turut yang terlewat, dihitung mundur dari kemarin. */
export function missedStreak(h: Habit, logs: Map<string, HabitStatus>, today: string, createdDate: string) {
  if (isWeeklyTarget(h)) return 0; // dinilai per minggu lewat weekProgress().atRisk
  let n = 0;
  let d = addDays(today, -1);
  for (let i = 0; i < 14 && d >= createdDate; i++, d = addDays(d, -1)) {
    if (!isScheduled(h, d)) continue;
    if (kept(logs.get(d))) break;
    n++;
  }
  return n;
}

/**
 * Streak yang memaafkan (aturan "jangan bolong dua kali"):
 * menghitung hari terjadwal yang dikerjakan secara berturut-turut, di mana
 * SATU kali bolong masih ditoleransi. Streak baru putus bila bolong dua kali
 * berturut-turut. Hari ini tidak memutus streak selama belum lewat.
 */
export function habitStreak(h: Habit, logs: Map<string, HabitStatus>, today: string, createdDate: string) {
  if (isWeeklyTarget(h)) return weeklyStreak(h, logs, today, createdDate);
  let streak = 0;
  let gap = 0;
  let graceUsed = false;
  for (let d = today, i = 0; i < 400 && d >= createdDate; i++, d = addDays(d, -1)) {
    if (!isScheduled(h, d)) continue;
    if (kept(logs.get(d))) {
      streak++;
      gap = 0;
    } else if (d === today) {
      continue;
    } else {
      gap++;
      if (gap >= 2) break;
      if (streak === 0) graceUsed = true;
    }
  }
  return { streak, graceUsed };
}

/** Saran level ala Goldilocks Rule: dari konsistensi 21 hari. */
export function levelAdvice(c21: number | null, ageDays: number): "up" | "down" | "keep" | null {
  if (c21 == null || ageDays < 14) return null;
  if (c21 >= 85) return "up";
  if (c21 < 50) return "down";
  return "keep";
}

export const STATUS_NEXT: Record<string, HabitStatus | null> = { none: "done", done: "minimal", minimal: null, missed: "done" };

const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const sortMon = (d: number[]) => d.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));

export function describeFrequency(f: Frequency) {
  if (!f || f.type === "daily") return "setiap hari";
  if (f.type === "times") return `min. ${f.times}× seminggu${f.prefer?.length ? ` (biasanya ${sortMon(f.prefer).map((d) => HARI[d]).join(", ")})` : ""}`;
  const H = HARI;
  return f.days.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => H[d]).join(", ");
}

/** Kalimat implementation intention dari isian habit. */
export function intention(h: Partial<Habit> & { stackAnchor?: string | null }) {
  const name = (h.name ?? "").trim() || "…";
  const lower = name.charAt(0).toLowerCase() + name.slice(1);
  if (h.kind === "break") return `Aku berhenti ${lower}${h.friction_note ? `; caranya: ${h.friction_note}` : ""}.`;
  const after = h.stackAnchor ? `Setelah ${h.stackAnchor.charAt(0).toLowerCase() + h.stackAnchor.slice(1)}, aku akan ${lower}` : `Aku akan ${lower}`;
  const when = h.cue_time ? ` pukul ${h.cue_time.slice(0, 5)}` : "";
  const where = h.cue_location ? ` di ${h.cue_location}` : "";
  return `${after}${when}${where}.`;
}
