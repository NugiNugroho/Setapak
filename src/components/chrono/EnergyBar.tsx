import { energyBlocks, fmt, toMin, ZONES, ZONE_ORDER, type Chrono } from "@/lib/chrono";

/**
 * Pita 24 jam (mulai 00.00) berisi zona energi + penanda jam kerja.
 * Bisa dirender di server maupun klien.
 */
export function EnergyBar({ chrono, now, showLegend = true }: { chrono: Chrono; now?: number; showLegend?: boolean }) {
  const blocks = energyBlocks(chrono);
  // Pecah blok yang melewati tengah malam jadi dua segmen.
  const segs = blocks.flatMap((b) => (b.end > b.start ? [{ ...b }] : [{ ...b, end: 1440 }, { ...b, start: 0 }]));
  const pct = (m: number) => `${(m / 1440) * 100}%`;
  const work = chrono.work?.enabled ? { a: toMin(chrono.work.start), b: toMin(chrono.work.end) } : null;
  return (
    <div className="flex flex-col gap-2">
      <div className="relative h-9 overflow-hidden rounded-xl bg-surface-2" role="img" aria-label={blocks.filter((b) => b.zone !== "tidur").map((b) => `${ZONES[b.zone].label} ${fmt(b.start)}–${fmt(b.end)}`).join(", ")}>
        {segs.map((s, i) => (
          <span key={i} className="absolute inset-y-0" style={{ left: pct(s.start), width: pct(s.end - s.start), background: ZONES[s.zone].color, opacity: s.zone === "tidur" ? 0.35 : 0.9 }} />
        ))}
        {work && work.b > work.a && (
          <span className="absolute inset-y-0 border-x-2 border-dashed border-ink/60" style={{ left: pct(work.a), width: pct(work.b - work.a) }} title="Jam kerja">
            <span className="absolute -top-0 left-1 text-[9px] font-bold text-ink/80">KERJA</span>
          </span>
        )}
        {now != null && <span className="absolute inset-y-0 w-0.5 bg-neg" style={{ left: pct(now) }} aria-hidden />}
      </div>
      <div className="flex justify-between text-[10px] text-muted" aria-hidden>
        {["00", "06", "12", "18", "24"].map((h) => <span key={h}>{h}.00</span>)}
      </div>
      {showLegend && (
        <ul className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
          {ZONE_ORDER.filter((z) => z !== "tidur").map((z) => {
            const b = blocks.find((x) => x.zone === z);
            if (!b) return null;
            return (
              <li key={z} className="flex items-start gap-2">
                <span className="mt-0.5 size-3 shrink-0 rounded" style={{ background: ZONES[z].color }} aria-hidden />
                <span><b>{ZONES[z].label}</b> {fmt(b.start)}–{fmt(b.end)} <span className="text-muted">· {ZONES[z].hint}</span></span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
