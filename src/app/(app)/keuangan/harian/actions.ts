"use server";

import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/supabase/server";
import type { Prefs } from "@/lib/prefs";

/** Simpan/ubah budget harian. amount 0 = matikan. */
export async function saveDailyBudget(amount: number, categoryIds: string[] | null, today: string) {
  const { supabase, user } = await getUser();
  if (!user) return { error: "Belum masuk" };
  const amt = Math.round(Number(amount));
  if (!Number.isFinite(amt) || amt < 0 || amt > 1_000_000_000) return { error: "Nominal tidak valid" };
  const { data } = await supabase.from("profiles").select("prefs").eq("id", user.id).single();
  const prefs = (data?.prefs ?? {}) as Prefs;
  if (amt === 0) {
    delete prefs.dailyBudget;
  } else {
    const ids = categoryIds && categoryIds.length ? categoryIds.filter((x) => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 50) : null;
    const validToday = /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : new Date().toISOString().slice(0, 10);
    // Tanggal mulai: dipertahankan bila sudah ada; untuk budget baru mulai awal bulan ini.
    const since = prefs.dailyBudget?.since ?? `${validToday.slice(0, 7)}-01`;
    prefs.dailyBudget = { amount: amt, categoryIds: ids, since };
  }
  const { error } = await supabase.from("profiles").update({ prefs }).eq("id", user.id);
  revalidatePath("/keuangan", "layout");
  return error ? { error: error.message } : { ok: true };
}
