import type { WeekProgress } from "@/lib/habits";

/** Progres target mingguan: titik per kali + teks. Lebih dari target = bonus. */
export function WeekBadge({ w, compact = false }: { w: WeekProgress; compact?: boolean }) {
  const need = Math.max(0, w.target - w.done);
  const bonus = Math.max(0, w.done - w.target);
  return (
    <span className="flex flex-wrap items-center gap-1.5 text-xs">
      <span className="flex gap-0.5" aria-hidden>
        {Array.from({ length: Math.max(w.target, w.done) }, (_, i) => (
          <span key={i} className={`size-2 rounded-full ${i < w.done ? (i >= w.target ? "bg-[#E3A33B]" : "bg-accent") : "border border-line bg-surface"}`} />
        ))}
      </span>
      <span className={w.met ? "font-semibold text-accent" : w.atRisk ? "font-semibold text-warn" : "text-muted"}>
        {Math.min(w.done, w.target)}/{w.target} minggu ini
        {w.met ? (bonus ? ` · ✓ +${bonus} bonus` : " · ✓ tercapai") : w.atRisk ? ` · butuh ${need}, sisa ${w.daysLeft} hari` : compact ? "" : ` · sisa ${w.daysLeft} hari`}
      </span>
    </span>
  );
}
