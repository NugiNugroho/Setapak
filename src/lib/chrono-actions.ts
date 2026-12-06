"use server";

import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/supabase/server";
import { defaultReminders, type Chrono, type ChronoType } from "@/lib/chrono";
import type { Prefs } from "@/lib/prefs";

const HHMM = /^\d{2}:\d{2}$/;
const TYPES: ChronoType[] = ["pagi", "tengah", "malam"];

/** Validasi input kronotipe dari klien. */
export async function cleanChrono(c: Chrono | null | undefined): Promise<Chrono | null> {
  if (!c || !TYPES.includes(c.type) || !HHMM.test(c.wake) || !HHMM.test(c.sleep)) return null;
  const w = c.work;
  return {
    type: c.type,
    score: typeof c.score === "number" ? Math.max(0, Math.min(30, Math.round(c.score))) : undefined,
    wake: c.wake,
    sleep: c.sleep,
    work: w
      ? {
          enabled: !!w.enabled,
          days: Array.from(new Set((w.days ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))).sort(),
          start: HHMM.test(w.start) ? w.start : "07:30",
          end: HHMM.test(w.end) ? w.end : "16:00",
        }
      : undefined,
  };
}

/** Simpan kronotipe & jam kerja; opsional sekalian menyesuaikan jam pengingat. */
export async function saveChrono(input: Chrono, syncReminders: boolean) {
  const { supabase, user } = await getUser();
  if (!user) return { error: "Belum masuk" };
  const chrono = await cleanChrono(input);
  if (!chrono) return { error: "Data kronotipe tidak lengkap" };
  const { data } = await supabase.from("profiles").select("prefs").eq("id", user.id).single();
  const prefs = (data?.prefs ?? {}) as Prefs;
  prefs.chrono = chrono;
  if (syncReminders) prefs.reminders = { ...prefs.reminders, ...defaultReminders(chrono) };
  const { error } = await supabase.from("profiles").update({ prefs }).eq("id", user.id);
  revalidatePath("/", "layout");
  return error ? { error: error.message } : { ok: true };
}
