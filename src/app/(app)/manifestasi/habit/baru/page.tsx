import Link from "next/link";
import { X } from "lucide-react";
import { requireProfile } from "@/lib/profile";
import { loadHabitFormOptions } from "@/lib/life-form";
import { HabitForm } from "@/components/life/HabitForm";
import { habitSuggestions } from "@/lib/chrono";

export const metadata = { title: "Langkah baru" };

export default async function NewHabit({ searchParams }: { searchParams: Promise<{ error?: string; ukur?: string }> }) {
  const { error, ukur } = await searchParams;
  const { supabase, profile } = await requireProfile();
  const opts = await loadHabitFormOptions(supabase);
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold">{ukur ? "Langkah rutin + diukur" : "Langkah rutin"}</h1>
        <Link href="/manifestasi/langkah" aria-label="Tutup" className="btn size-10 px-0"><X size={18} aria-hidden /></Link>
      </header>
      {error && <p className="text-sm text-neg" role="alert">Pilih atau tulis identitas untuk habit ini.</p>}
      <HabitForm habit={null} {...opts} ukur={!!ukur} suggestions={profile.prefs.chrono ? habitSuggestions(profile.prefs.chrono) : null} />
    </div>
  );
}
