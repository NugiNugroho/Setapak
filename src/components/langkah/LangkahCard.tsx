import Link from "next/link";
import { Flame } from "lucide-react";
import { formatMetric } from "@/lib/tracks";
import { KIND_LABEL, type Langkah } from "@/lib/langkah";
import { Heatmap } from "@/components/tracks/Heatmap";
import { HabitToggle } from "@/components/life/HabitToggle";
import { Bar } from "@/components/ui";
import { WeekBadge } from "./WeekBadge";
import { describeFrequency } from "@/lib/habits";

const PERIOD = { day: "hari ini", week: "minggu ini", month: "bulan ini" } as const;

/** Kartu satu langkah: centang (bila rutin), streak, heatmap, dan progres angka (bila diukur). */
export function LangkahCard({ l, today }: { l: Langkah; today: string }) {
  const h = l.habit;
  const s = l.summary;
  const due = h && h.scheduledToday;
  return (
    <div className="card flex flex-col gap-3 p-4">
      <div className="flex items-center gap-2">
        {due ? <HabitToggle habitId={h!.id} date={today} status={h!.today} name={h!.name} /> : null}
        <Link href={l.href} className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-semibold">{l.icon ? `${l.icon} ` : ""}{h?.kind === "break" ? `Berhenti: ${l.name}` : l.name}</span>
          <span className="text-[11px] text-muted">{KIND_LABEL[l.kind]}{h ? ` · ${describeFrequency(h.frequency)}` : ""}{h && !h.scheduledToday ? " · tidak terjadwal hari ini" : ""}</span>
        </Link>
        {l.streak > 1 && (
          <span className="flex items-center gap-0.5 text-xs font-semibold text-[#9a4a1e]" title="Streak">
            <Flame size={13} aria-hidden />{l.streak}{h?.week ? " mgg" : ""}
          </span>
        )}
      </div>
      {h?.week && <WeekBadge w={h.week} />}
      <Link href={l.href} className="overflow-hidden" aria-label={`Buka ${l.name}`}>
        <Heatmap cells={l.cells} size={10} label={`Aktivitas 12 minggu ${l.name}`} />
      </Link>
      {s && (
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-muted">{s.primary.name} {PERIOD[s.primary.period ?? "week"]}</span>
            <b>{formatMetric(s.periodValue, s.primary)}{s.primary.target ? ` / ${formatMetric(s.primary.target, s.primary)}` : ""}</b>
          </div>
          {s.pct != null && <Bar pct={s.pct} />}
        </div>
      )}
      {h && !s && h.c30 != null && <span className="text-xs text-muted">Konsisten {h.c30}% dalam 30 hari</span>}
    </div>
  );
}
