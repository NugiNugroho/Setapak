import { requireProfile } from "@/lib/profile";
import { todayISO } from "@/lib/dates";
import { nowMinutes, zoneAt, ZONES } from "@/lib/chrono";
import { DEFAULT_PLAN } from "@/lib/focus";
import { FocusView } from "@/components/focus/FocusView";

export const metadata = { title: "Sesi Fokus" };

export default async function FokusPage({ searchParams }: { searchParams: Promise<{ task?: string }> }) {
  const { task } = await searchParams;
  const { supabase, profile } = await requireProfile();
  const tz = profile.timezone;
  const today = todayISO(tz);

  const [tasksRes, tracksRes] = await Promise.all([
    supabase
      .from("tasks")
      .select("id,title,is_top,due_time")
      .is("completed_at", null)
      .is("parent_id", null)
      .eq("someday", false)
      .lte("due_date", today)
      .order("is_top", { ascending: false })
      .order("priority")
      .order("due_time", { nullsFirst: false })
      .limit(12),
    supabase.from("tracks").select("id,name,icon").eq("archived", false).order("created_at"),
  ]);
  let tasks = tasksRes.data ?? [];
  // Task dari tautan (?task=) mungkin bukan task hari ini: tetap tampilkan.
  if (task && !tasks.some((t) => t.id === task)) {
    const { data } = await supabase.from("tasks").select("id,title,is_top,due_time").eq("id", task).maybeSingle();
    if (data) tasks = [data, ...tasks];
  }

  const chrono = profile.prefs.chrono;
  const zone = chrono ? zoneAt(chrono, nowMinutes(tz)) : null;

  return (
    <FocusView
      today={today}
      tasks={tasks.map((t) => ({ id: t.id, title: t.title, top: !!t.is_top }))}
      tracks={(tracksRes.data ?? []).map((t) => ({ id: t.id, name: `${t.icon ? t.icon + " " : ""}${t.name}` }))}
      videos={profile.prefs.focusVideos ?? []}
      plan={profile.prefs.focusPlan ?? DEFAULT_PLAN}
      preselectTask={task ?? null}
      zone={zone ? { key: zone, label: ZONES[zone].label, hint: ZONES[zone].hint } : null}
    />
  );
}
