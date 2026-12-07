/**
 * Langkah = satu kesatuan dari habit (rutin) dan track (diukur).
 * Data tetap di tabel habits & tracks; di sini keduanya dipasangkan:
 *  - habit + track tertaut  → langkah "rutin + diukur"
 *  - habit tanpa track      → langkah "rutin"
 *  - track tanpa habit      → langkah "diukur"
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { heatCells, streaks, weekStart, type Metric, type TrackLog } from "./tracks";
import { loadTracks, summarizeTrack, type Track } from "./tracks-data";
import { loadHabits, type HabitView } from "./life-data";
import { addDays } from "./dates";

export type LangkahKind = "rutin" | "rutin-ukur" | "ukur";
export const KIND_LABEL: Record<LangkahKind, string> = { rutin: "Rutin", "rutin-ukur": "Rutin + diukur", ukur: "Diukur" };

export type Langkah = {
  key: string; // h:<habitId> atau t:<trackId>
  kind: LangkahKind;
  name: string;
  icon: string | null;
  href: string;
  habit: HabitView | null;
  track: Track | null;
  summary: ReturnType<typeof summarizeTrack> | null;
  cells: ReturnType<typeof heatCells>;
  streak: number;
  goalId: string | null;
  /** Tanggal aktif (untuk heatmap gabungan Tujuan). */
  activeDates: Set<string>;
};

const KEPT = new Set(["done", "minimal"]);

/** Heatmap dari catatan habit: selesai = 2, versi 2 menit = 1. */
function habitCells(h: HabitView, today: string, weeks: number) {
  const totals = new Map<string, number>();
  for (const [d, s] of h.logs) if (KEPT.has(s)) totals.set(d, s === "done" ? 2 : 1);
  return heatCells(totals, today, weeks);
}

export async function loadLangkah(supabase: SupabaseClient, today: string, tz: string, weeks = 12) {
  const [hab, trk] = await Promise.all([loadHabits(supabase, today, tz), loadTracks(supabase, today, weeks)]);
  const trackById = new Map(trk.tracks.map((t) => [t.id, t]));
  const metricsOf = (id: string) => trk.metrics.filter((m) => m.track_id === id) as Metric[];
  const logsOf = (id: string) => trk.logs.filter((l) => l.track_id === id) as TrackLog[];
  const usedTracks = new Set<string>();
  const items: Langkah[] = [];

  for (const h of hab.habits) {
    const t = h.track_id ? trackById.get(h.track_id) ?? null : null;
    if (t) usedTracks.add(t.id);
    const summary = t ? summarizeTrack(t, metricsOf(t.id), logsOf(t.id), today, weeks) : null;
    const active = new Set<string>([...h.logs].filter(([, s]) => KEPT.has(s)).map(([d]) => d));
    items.push({
      key: `h:${h.id}`,
      kind: t ? "rutin-ukur" : "rutin",
      name: h.name,
      icon: h.icon ?? t?.icon ?? null,
      href: `/manifestasi/habit/${h.id}`,
      habit: h,
      track: t,
      summary,
      cells: summary ? summary.cells : habitCells(h, today, weeks),
      streak: h.streak,
      goalId: h.goal_id ?? t?.goal_id ?? null,
      activeDates: active,
    });
  }
  for (const t of trk.tracks) {
    if (usedTracks.has(t.id)) continue;
    const logs = logsOf(t.id);
    const summary = summarizeTrack(t, metricsOf(t.id), logs, today, weeks);
    items.push({
      key: `t:${t.id}`,
      kind: "ukur",
      name: t.name,
      icon: t.icon,
      href: `/tracks/${t.id}`,
      habit: null,
      track: t,
      summary,
      cells: summary.cells,
      streak: summary.current,
      goalId: t.goal_id,
      activeDates: new Set(logs.map((l) => l.log_date)),
    });
  }
  return { items, stacks: hab.stacks, identities: hab.identities };
}

/** Heatmap & streak gabungan beberapa langkah (satu hari aktif bila salah satu dikerjakan). */
export function combinedActivity(list: Langkah[], today: string, weeks = 12) {
  const totals = new Map<string, number>();
  for (const l of list) for (const d of l.activeDates) totals.set(d, (totals.get(d) ?? 0) + 1);
  const since = addDays(weekStart(today), -(weeks - 1) * 7);
  const days = [...totals.keys()].filter((d) => d >= since && d <= today).length;
  return { cells: heatCells(totals, today, weeks), activeDays: days, ...streaks(new Set(totals.keys()), today) };
}
