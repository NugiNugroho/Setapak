import { TYPES, type Chrono } from "@/lib/chrono";

export function ChronoResult({ chrono }: { chrono: Chrono }) {
  const t = TYPES[chrono.type];
  return (
    <div className="flex items-start gap-3 rounded-xl bg-accent-soft p-4">
      <span className="text-3xl" aria-hidden>{t.emoji}</span>
      <div className="flex flex-col gap-0.5">
        <span className="text-xs font-bold tracking-wide text-accent uppercase">Kronotipe kamu</span>
        <span className="text-lg font-bold">Tipe {t.name} · {t.tagline}</span>
        <span className="text-sm text-ink-2">{t.desc}</span>
      </div>
    </div>
  );
}
