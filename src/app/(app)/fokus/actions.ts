"use server";

import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/supabase/server";
import { youtubeEmbed, type FocusPlan, type FocusVideo } from "@/lib/focus";
import type { Prefs } from "@/lib/prefs";
import { toggleTask } from "@/app/(app)/actions";

async function withPrefs(fn: (p: Prefs) => Prefs | { error: string }) {
  const { supabase, user } = await getUser();
  if (!user) return { error: "Belum masuk" };
  const { data } = await supabase.from("profiles").select("prefs").eq("id", user.id).single();
  const next = fn((data?.prefs ?? {}) as Prefs);
  if ("error" in next) return next as { error: string };
  const { error } = await supabase.from("profiles").update({ prefs: next }).eq("id", user.id);
  revalidatePath("/fokus");
  return error ? { error: error.message } : { ok: true };
}

/** Tambah video ke rak (hanya tautan YouTube; videonya tidak diunduh). */
export async function addFocusVideo(title: string, url: string) {
  if (!youtubeEmbed(url)) return { error: "Tautan bukan video/playlist YouTube yang valid." };
  return withPrefs((p) => {
    const list = p.focusVideos ?? [];
    if (list.length >= 30) return { error: "Rak penuh (maks. 30 video)." };
    const v: FocusVideo = { id: crypto.randomUUID(), title: title.trim().slice(0, 80) || "Video fokus", url: url.trim().slice(0, 300) };
    return { ...p, focusVideos: [...list, v] };
  });
}

export async function deleteFocusVideo(id: string) {
  return withPrefs((p) => ({ ...p, focusVideos: (p.focusVideos ?? []).filter((v) => v.id !== id) }));
}

export async function saveFocusPlan(plan: FocusPlan) {
  const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, Math.round(Number(n) || a)));
  return withPrefs((p) => ({
    ...p,
    focusPlan: { focus: clamp(plan.focus, 5, 180), brk: clamp(plan.brk, 1, 60), long: clamp(plan.long, 1, 60), cycles: clamp(plan.cycles, 1, 12), auto: !!plan.auto },
  }));
}

/**
 * Simpan hasil sesi: catatan sesi, log durasi ke track (opsional),
 * dan tandai task selesai (opsional).
 */
export async function finishFocusSession(s: {
  startedAt: string;
  focusMin: number;
  cycles: number;
  plan: FocusPlan;
  taskId?: string | null;
  trackId?: string | null;
  ambience?: string | null;
  logTrack: boolean;
  completeTask: boolean;
  today: string;
}) {
  const { supabase, user } = await getUser();
  if (!user) return { error: "Belum masuk" };
  const focusMin = Math.max(0, Math.min(24 * 60, Math.round(s.focusMin)));
  const started = Number.isNaN(Date.parse(s.startedAt)) ? new Date().toISOString() : s.startedAt;

  // Tabel mungkin belum ada (migrasi belum dijalankan): abaikan galatnya.
  await supabase.from("focus_sessions").insert({
    started_at: started,
    focus_min: focusMin,
    cycles: Math.max(0, Math.round(s.cycles)),
    plan: s.plan,
    task_id: s.taskId || null,
    track_id: s.trackId || null,
    ambience: s.ambience?.slice(0, 120) ?? null,
  });

  if (s.logTrack && s.trackId && focusMin > 0) {
    await supabase.from("track_logs").insert({
      track_id: s.trackId,
      log_date: /^\d{4}-\d{2}-\d{2}$/.test(s.today) ? s.today : undefined,
      duration_min: focusMin,
      note: "Sesi fokus",
    });
  }
  if (s.completeTask && s.taskId) await toggleTask(s.taskId, true, s.today);

  revalidatePath("/", "layout");
  return { ok: true };
}
