import Link from "next/link";
import { Plus, Footprints } from "lucide-react";
import { requireProfile } from "@/lib/profile";
import { todayISO } from "@/lib/dates";
import { loadLangkah } from "@/lib/langkah";
import { PageHeader } from "@/components/ui";
import { LifeNav } from "@/components/life/LifeNav";
import { EmptyState } from "@/components/EmptyState";
import { LangkahCard } from "@/components/langkah/LangkahCard";
import { LangkahIntro } from "@/components/langkah/LangkahIntro";

export const metadata = { title: "Langkah" };

export default async function LangkahPage() {
  const { supabase, profile } = await requireProfile();
  const today = todayISO(profile.timezone);
  const { items } = await loadLangkah(supabase, today, profile.timezone);
  const weekly = items
    .filter((l) => l.habit?.week)
    .sort((a, b) => Number(a.habit!.week!.met) - Number(b.habit!.week!.met) || Number(b.habit!.week!.atRisk) - Number(a.habit!.week!.atRisk));
  const todayItems = items.filter((l) => l.habit?.scheduledToday && !l.habit.week);
  const others = items.filter((l) => !l.habit?.scheduledToday);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Manifestasi"
        title="Langkah"
        actions={<Link href="/manifestasi/langkah/baru" className="btn btn-primary"><Plus size={16} aria-hidden />Langkah baru</Link>}
      />
      <LifeNav current="langkah" />
      <LangkahIntro />

      {items.length ? (
        <>
          {todayItems.length > 0 && (
            <section className="flex flex-col gap-3" aria-label="Hari ini">
              <h2 className="text-sm font-bold tracking-wide text-muted uppercase">Hari ini · {todayItems.filter((l) => l.habit?.today === "done" || l.habit?.today === "minimal").length}/{todayItems.length}</h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {todayItems.map((l) => <LangkahCard key={l.key} l={l} today={today} />)}
              </div>
            </section>
          )}
          {weekly.length > 0 && (
            <section className="flex flex-col gap-3" aria-label="Minggu ini">
              <h2 className="text-sm font-bold tracking-wide text-muted uppercase">Minggu ini · {weekly.filter((l) => l.habit!.week!.met).length}/{weekly.length} tercapai</h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {weekly.map((l) => <LangkahCard key={l.key} l={l} today={today} />)}
              </div>
            </section>
          )}
          {others.length > 0 && (
            <section className="flex flex-col gap-3" aria-label="Langkah lain">
              <h2 className="text-sm font-bold tracking-wide text-muted uppercase">{todayItems.length ? "Lainnya" : "Semua langkah"}</h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {others.map((l) => <LangkahCard key={l.key} l={l} today={today} />)}
              </div>
            </section>
          )}
        </>
      ) : (
        <EmptyState
          icon={<Footprints size={24} aria-hidden />}
          title="Belum ada langkah"
          desc="Mulai dari satu hal kecil: minum air setelah bangun, lari pagi, atau membaca 10 halaman."
          action={{ href: "/manifestasi/langkah/baru", label: "Buat langkah pertama" }}
        />
      )}
    </div>
  );
}
