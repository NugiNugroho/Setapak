"use client";

import type { WorkHours } from "@/lib/chrono";

const DAYS = [[1, "Sen"], [2, "Sel"], [3, "Rab"], [4, "Kam"], [5, "Jum"], [6, "Sab"], [0, "Min"]] as const;

/** Jam kerja tetap: aktif/tidak, hari, jam masuk & pulang. */
export function WorkHoursField({ value, onChange }: { value: WorkHours; onChange: (w: WorkHours) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        aria-pressed={value.enabled}
        onClick={() => onChange({ ...value, enabled: !value.enabled })}
        className={`flex min-h-12 items-center gap-3 rounded-xl border px-3 text-left ${value.enabled ? "border-accent bg-accent-soft" : "border-line"}`}
      >
        <span className="flex-1 text-sm font-semibold">{value.enabled ? "Aku punya jam kerja/kuliah tetap" : "Jadwalku fleksibel"}</span>
      </button>
      {value.enabled && (
        <>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Hari kerja">
            {DAYS.map(([d, l]) => {
              const on = value.days.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChange({ ...value, days: on ? value.days.filter((x) => x !== d) : [...value.days, d].sort() })}
                  className={`size-10 rounded-full border text-xs font-semibold ${on ? "border-accent bg-accent text-on-accent" : "border-line text-muted"}`}
                >
                  {l}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Masuk
              <input type="time" className="field" value={value.start} onChange={(e) => onChange({ ...value, start: e.target.value || value.start })} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Pulang
              <input type="time" className="field" value={value.end} onChange={(e) => onChange({ ...value, end: e.target.value || value.end })} />
            </label>
          </div>
        </>
      )}
    </div>
  );
}
