"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import type { HabitStatus } from "@/lib/habits";
import { BUCKET } from "@/lib/media";

async function ctx() {
  const { supabase, user } = await getUser();
  if (!user) throw new Error("Belum masuk");
  return supabase;
}
const done = () => revalidatePath("/", "layout");
const s = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").trim();
  return v === "" ? null : v;
};

// ---------------------------------------------------------------- Habit

export async function saveHabit(f: FormData) {
  const supabase = await ctx();
  const id = s(f, "id");

  let identity_id = s(f, "identity_id");
  const newIdentity = s(f, "new_identity");
  if (identity_id === "__new" || (!identity_id && newIdentity)) {
    const { data } = await supabase
      .from("identities")
      .insert({ statement: newIdentity ?? "Identitas baru", area_id: s(f, "area_id") })
      .select("id")
      .single();
    identity_id = data?.id ?? null;
  }
  if (!identity_id) redirect("/manifestasi/habit/baru?error=identitas");

  let stack_id = s(f, "stack_id");
  const newStack = s(f, "new_stack");
  if (stack_id === "__new" && newStack) {
    const { data } = await supabase
      .from("habit_stacks")
      .insert({ name: newStack, anchor: s(f, "new_anchor") })
      .select("id")
      .single();
    stack_id = data?.id ?? null;
  } else if (stack_id === "__new") stack_id = null;

  // Ukuran: buat track baru, pakai yang ada, atau tanpa ukuran.
  const measure = s(f, "measure");
  let track_id = measure === "existing" ? s(f, "track_id") : null;
  if (measure === "new") {
    const metricType = s(f, "metric_type") === "duration" ? "duration" : "number";
    const { data: t } = await supabase
      .from("tracks")
      .insert({ name: s(f, "name") ?? "Langkah", icon: s(f, "icon")?.slice(0, 8) ?? null, goal_id: s(f, "goal_id") })
      .select("id")
      .single();
    if (t) {
      const target = Number(s(f, "target"));
      await supabase.from("track_metrics").insert({
        track_id: t.id,
        name: metricType === "duration" ? "Durasi" : s(f, "metric_name") ?? "Jumlah",
        unit: metricType === "duration" ? "menit" : s(f, "unit"),
        metric_type: metricType,
        aggregation: "sum",
        target: Number.isFinite(target) && target > 0 ? target : null,
        period: ["day", "week", "month"].includes(s(f, "period") ?? "") ? s(f, "period") : "week",
        is_primary: true,
      });
      track_id = t.id;
    }
  } else if (measure == null) {
    // Form lama tanpa bagian ukuran: pertahankan nilai yang dikirim (bila ada).
    track_id = s(f, "track_id");
  }

  const days = f.getAll("days").map(Number).filter((d) => d >= 0 && d <= 6);
  const mode = s(f, "freq_mode");
  const frequency =
    mode === "times"
      ? {
          type: "times",
          times: Math.max(1, Math.min(6, Math.round(Number(s(f, "times")) || 2))),
          prefer: f.getAll("prefer").map(Number).filter((d) => d >= 0 && d <= 6),
        }
      : mode === "daily" || !days.length || days.length === 7
        ? { type: "daily" }
        : { type: "weekly", days };

  const row = {
    identity_id,
    kind: s(f, "kind") === "break" ? "break" : "build",
    name: s(f, "name") ?? "Habit",
    cue_time: s(f, "cue_time"),
    cue_location: s(f, "cue_location"),
    stack_id,
    stack_order: Number(s(f, "stack_order") ?? 0),
    environment_note: s(f, "environment_note"),
    bundle: s(f, "bundle"),
    two_min_version: s(f, "two_min_version"),
    full_version: s(f, "full_version"),
    reward: s(f, "reward"),
    friction_note: s(f, "friction_note"),
    frequency,
    level: Math.max(1, Number(s(f, "level") ?? 1)),
    track_id,
    goal_id: s(f, "goal_id"),
    icon: s(f, "icon")?.slice(0, 8) ?? null,
    remind_missed: f.get("remind_missed") === "on",
  };
  const res = id
    ? await supabase.from("habits").update(row).eq("id", id).select("id").single()
    : await supabase.from("habits").insert(row).select("id").single();
  done();
  redirect(res.data ? `/manifestasi/habit/${res.data.id}` : "/manifestasi");
}

export async function setHabitStatus(habitId: string, date: string, status: HabitStatus | null) {
  const supabase = await ctx();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  if (status) {
    const { user } = await getUser();
    await supabase
      .from("habit_logs")
      .upsert({ user_id: user!.id, habit_id: habitId, log_date: date, status }, { onConflict: "habit_id,log_date" });
  } else {
    await supabase.from("habit_logs").delete().eq("habit_id", habitId).eq("log_date", date);
  }

  // Habit yang tertaut ke Track ikut mencatat sesi (satu per hari).
  // Sesi yang sudah ada dipertahankan (angkanya tidak hilang saat status diganti done↔minimal).
  const { data: h } = await supabase.from("habits").select("track_id,name").eq("id", habitId).single();
  let link: HabitTrackLink | null = null;
  if (h?.track_id) {
    const marker = `habit:${habitId}`;
    const kept = status === "done" || status === "minimal";
    const { data: existing } = await supabase.from("track_logs").select("id").eq("track_id", h.track_id).eq("log_date", date).eq("note", marker);
    if (!kept) {
      if (existing?.length) await supabase.from("track_logs").delete().in("id", existing.map((e) => e.id));
    } else if (!existing?.length) {
      const [{ data: log }, { data: track }, { data: metrics }] = await Promise.all([
        supabase.from("track_logs").insert({ track_id: h.track_id, log_date: date, note: marker, values: {} }).select("id").single(),
        supabase.from("tracks").select("id,name,icon").eq("id", h.track_id).single(),
        supabase.from("track_metrics").select("id,name,unit,metric_type").eq("track_id", h.track_id).order("is_primary", { ascending: false }).order("created_at"),
      ]);
      if (log && track) {
        link = {
          logId: log.id,
          track: { id: track.id, name: `${track.icon ? track.icon + " " : ""}${track.name}` },
          metrics: (metrics ?? []).filter((m) => m.metric_type !== "duration" && m.metric_type !== "check") as HabitTrackLink["metrics"],
        };
      }
    }
  }
  done();
  return { link };
}

export type HabitTrackLink = {
  logId: string;
  track: { id: string; name: string };
  metrics: { id: string; name: string; unit: string | null; metric_type: "number" | "scale" }[];
};

/** Isi angka (km, halaman, menit…) pada sesi track yang dibuat otomatis dari centang habit. */
export async function fillHabitTrackLog(logId: string, values: Record<string, number>, durationMin: number | null) {
  const supabase = await ctx();
  const clean: Record<string, number> = {};
  for (const [k, v] of Object.entries(values)) if (/^[0-9a-f-]{36}$/i.test(k) && Number.isFinite(v)) clean[k] = v;
  const duration = durationMin != null && Number.isFinite(durationMin) && durationMin >= 0 ? Math.round(durationMin) : null;
  await supabase.from("track_logs").update({ values: clean, duration_min: duration }).eq("id", logId).like("note", "habit:%");
  done();
}

export async function setHabitLevel(id: string, level: number) {
  const supabase = await ctx();
  await supabase.from("habits").update({ level: Math.max(1, level) }).eq("id", id);
  done();
}

export async function setHabitArchived(id: string, archived: boolean) {
  const supabase = await ctx();
  await supabase.from("habits").update({ archived }).eq("id", id);
  done();
  if (archived) redirect("/manifestasi");
}

export async function deleteStack(id: string) {
  const supabase = await ctx();
  await supabase.from("habit_stacks").delete().eq("id", id);
  done();
}

// ---------------------------------------------------------------- Identitas

export async function addIdentity(f: FormData) {
  const supabase = await ctx();
  const statement = s(f, "statement");
  if (!statement) return;
  await supabase.from("identities").insert({ statement, area_id: s(f, "area_id") });
  done();
}

export async function updateIdentity(id: string, f: FormData) {
  const supabase = await ctx();
  const statement = s(f, "statement");
  if (!statement) return;
  await supabase.from("identities").update({ statement, area_id: s(f, "area_id") }).eq("id", id);
  done();
}

/** Arsipkan: disembunyikan, langkah & riwayat tetap utuh. */
export async function archiveIdentity(id: string, archived: boolean) {
  const supabase = await ctx();
  await supabase.from("identities").update({ archived }).eq("id", id);
  done();
}

/**
 * Hapus identitas dengan aman. Langkah yang tertaut WAJIB dipindah ke identitas
 * lain lebih dulu (relasi di database menghapus langkah ikut serta bila tidak).
 * Bila masih ada langkah dan tidak ada tujuan pindah, identitas diarsipkan saja.
 */
export async function deleteIdentitySafe(id: string, f?: FormData) {
  const supabase = await ctx();
  const moveTo = f ? s(f, "move_to") : null;
  const { count } = await supabase.from("habits").select("id", { count: "exact", head: true }).eq("identity_id", id);
  if ((count ?? 0) > 0) {
    if (!moveTo || moveTo === id) {
      await supabase.from("identities").update({ archived: true }).eq("id", id);
      done();
      return;
    }
    const { error } = await supabase.from("habits").update({ identity_id: moveTo }).eq("identity_id", id);
    if (error) return;
  }
  await supabase.from("identities").delete().eq("id", id);
  done();
}

// ---------------------------------------------------------------- Goal & milestone

export async function saveGoal(f: FormData) {
  const supabase = await ctx();
  const title = s(f, "title");
  if (!title) return;
  await supabase.from("goals").insert({
    title,
    why: s(f, "why"),
    target_date: s(f, "target_date"),
    metric: s(f, "metric"),
    area_id: s(f, "area_id"),
    identity_id: s(f, "identity_id"),
  });
  done();
}

export async function addMilestone(goalId: string, f: FormData) {
  const supabase = await ctx();
  const title = s(f, "title");
  if (!title) return;
  await supabase.from("milestones").insert({ goal_id: goalId, title });
  done();
}

export async function toggleMilestone(id: string, isDone: boolean) {
  const supabase = await ctx();
  await supabase.from("milestones").update({ done_at: isDone ? new Date().toISOString() : null }).eq("id", id);
  done();
}

export async function deleteMilestone(id: string) {
  const supabase = await ctx();
  await supabase.from("milestones").delete().eq("id", id);
  done();
}

export async function achieveGoal(goalId: string, f: FormData) {
  const supabase = await ctx();
  await supabase.from("goals").update({ status: "achieved", achieved_at: new Date().toISOString() }).eq("id", goalId);
  const body = s(f, "reflection");
  if (body) await supabase.from("journal_entries").insert({ kind: "realized", body, goal_id: goalId });
  done();
}

export async function setGoalStatus(goalId: string, status: "active" | "released") {
  const supabase = await ctx();
  await supabase.from("goals").update({ status, achieved_at: null }).eq("id", goalId);
  done();
}

export async function addVision(f: FormData) {
  const supabase = await ctx();
  const caption = s(f, "caption");
  const image_path = s(f, "image_path");
  if (!caption && !image_path) return;
  await supabase.from("vision_items").insert({ caption, area_id: s(f, "area_id"), image_path });
  done();
}

export async function deleteVision(id: string) {
  const supabase = await ctx();
  const { data } = await supabase.from("vision_items").select("image_path").eq("id", id).single();
  if (data?.image_path) await supabase.storage.from(BUCKET).remove([data.image_path]);
  await supabase.from("vision_items").delete().eq("id", id);
  done();
}

// ---------------------------------------------------------------- Scorecard

export async function addScorecard(f: FormData) {
  const supabase = await ctx();
  const routine = s(f, "routine");
  if (!routine) return;
  const { count } = await supabase.from("scorecard_items").select("id", { count: "exact", head: true });
  await supabase.from("scorecard_items").insert({ routine, rating: s(f, "rating") ?? "=", sort_order: count ?? 0 });
  done();
}

export async function setScorecardRating(id: string, rating: "+" | "-" | "=") {
  const supabase = await ctx();
  await supabase.from("scorecard_items").update({ rating }).eq("id", id);
  done();
}

export async function deleteScorecard(id: string) {
  const supabase = await ctx();
  await supabase.from("scorecard_items").delete().eq("id", id);
  done();
}

// ---------------------------------------------------------------- Refleksi

export async function addJournal(f: FormData) {
  const supabase = await ctx();
  const body = s(f, "body");
  const image_path = s(f, "image_path");
  if (!body && !image_path) return;
  const kind = s(f, "kind") ?? "journal";
  await supabase.from("journal_entries").insert({
    kind: ["gratitude", "journal", "scripting"].includes(kind) ? kind : "journal",
    body: body ?? "",
    image_path,
    entry_date: s(f, "entry_date") ?? undefined,
    reopen_at: kind === "scripting" ? s(f, "reopen_at") : null,
  });
  done();
}

export async function deleteJournalEntry(id: string) {
  const supabase = await ctx();
  const { data } = await supabase.from("journal_entries").select("image_path").eq("id", id).single();
  if (data?.image_path) await supabase.storage.from(BUCKET).remove([data.image_path]);
  await supabase.from("journal_entries").delete().eq("id", id);
  done();
}

export async function saveAnnualReview(year: number, f: FormData) {
  const supabase = await ctx();
  const { user } = await getUser();
  await supabase.from("annual_reviews").upsert(
    {
      user_id: user!.id,
      year,
      answers: {
        good: s(f, "good") ?? "",
        bad: s(f, "bad") ?? "",
        learned: s(f, "learned") ?? "",
        integrity: s(f, "integrity") ?? "",
      },
      values: String(f.get("values") ?? "").split(",").map((v) => v.trim()).filter(Boolean),
    },
    { onConflict: "user_id,year" },
  );
  done();
}

// ---------------------------------------------------------------- Tujuan ↔ Langkah

/** key: "h:<habitId>" (langkah rutin) atau "t:<trackId>" (langkah diukur). goalId null = lepas. */
export async function setLangkahGoal(key: string, goalId: string | null) {
  const supabase = await ctx();
  const [kind, id] = [key.slice(0, 2), key.slice(2)];
  if (!/^[0-9a-f-]{36}$/i.test(id) || (goalId && !/^[0-9a-f-]{36}$/i.test(goalId))) return;
  if (kind === "h:") {
    await supabase.from("habits").update({ goal_id: goalId }).eq("id", id);
    if (!goalId) {
      // Lepas juga dari ukurannya, supaya tidak tetap muncul lewat track.
      const { data: h } = await supabase.from("habits").select("track_id").eq("id", id).single();
      if (h?.track_id) await supabase.from("tracks").update({ goal_id: null }).eq("id", h.track_id);
    }
  }
  else if (kind === "t:") await supabase.from("tracks").update({ goal_id: goalId }).eq("id", id);
  done();
  revalidatePath("/manifestasi/goal");
}

export async function linkLangkahForm(goalId: string, f: FormData) {
  const key = String(f.get("langkah") ?? "");
  if (key) await setLangkahGoal(key, goalId);
}
