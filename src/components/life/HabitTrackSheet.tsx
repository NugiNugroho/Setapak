"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { fillHabitTrackLog, type HabitTrackLink } from "@/app/(app)/manifestasi/actions";

/**
 * Lembar kecil setelah mencentang habit yang tertaut ke Track:
 * isi angkanya (km, halaman, menit) sekali, langsung masuk ke sesi track.
 */
export function HabitTrackSheet({ habitName, link, onClose }: { habitName: string; link: HabitTrackLink; onClose: () => void }) {
  const [vals, setVals] = useState<Record<string, string>>({});
  const [duration, setDuration] = useState("");
  const [pending, start] = useTransition();
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = () =>
    start(async () => {
      const values: Record<string, number> = {};
      for (const [k, v] of Object.entries(vals)) {
        const num = Number(v.replace(",", "."));
        if (v.trim() !== "" && Number.isFinite(num)) values[k] = num;
      }
      const d = duration.trim() === "" ? null : Number(duration.replace(",", "."));
      if (Object.keys(values).length || d != null) await fillHabitTrackLog(link.logId, values, d);
      onClose();
    });

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 md:items-center" onClick={onClose}>
      <form
        role="dialog"
        aria-label={`Catat angka ke ${link.track.name}`}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); save(); }}
        className="onb-step card flex w-full max-w-md flex-col gap-4 rounded-b-none p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:rounded-2xl"
      >
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-bold tracking-wide text-accent uppercase">✓ {habitName}</span>
          <h2 className="text-lg font-bold">Catat ke {link.track.name}?</h2>
          <p className="text-xs text-muted">Opsional. Angkanya masuk ke sesi track hari itu, tidak perlu mencatat dua kali.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {link.metrics.map((m, i) => (
            <label key={m.id} className="flex flex-col gap-1 text-xs font-semibold text-muted">
              {m.name}{m.unit ? ` (${m.unit})` : ""}{m.metric_type === "scale" ? " 1–5" : ""}
              <input
                ref={i === 0 ? first : undefined}
                type="number"
                inputMode="decimal"
                step="any"
                min={m.metric_type === "scale" ? 1 : 0}
                max={m.metric_type === "scale" ? 5 : undefined}
                value={vals[m.id] ?? ""}
                onChange={(e) => setVals({ ...vals, [m.id]: e.target.value })}
                className="field text-base"
              />
            </label>
          ))}
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
            Durasi (menit)
            <input ref={link.metrics.length ? undefined : first} type="number" inputMode="numeric" min={0} value={duration} onChange={(e) => setDuration(e.target.value)} className="field text-base" />
          </label>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-primary flex-1" disabled={pending}>{pending ? "Menyimpan…" : "Simpan"}</button>
          <button type="button" className="btn" onClick={onClose}>Lewati</button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
