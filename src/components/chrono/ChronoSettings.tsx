"use client";

import { useState, useTransition } from "react";
import { QUIZ, scoreQuiz, DEFAULT_WORK, defaultReminders, type Chrono, type ChronoType, TYPES } from "@/lib/chrono";
import { saveChrono } from "@/lib/chrono-actions";
import { ChronoQuiz } from "./ChronoQuiz";
import { ChronoResult } from "./ChronoResult";
import { EnergyBar } from "./EnergyBar";
import { WorkHoursField } from "./WorkHoursField";

/** Ubah kronotipe (tes ulang atau pilih manual), jam bangun/tidur, dan jam kerja. */
export function ChronoSettings({ initial }: { initial: Chrono | null }) {
  const [chrono, setChrono] = useState<Chrono>(initial ?? { type: "tengah", wake: "07:00", sleep: "23:00", work: DEFAULT_WORK });
  const [retake, setRetake] = useState(!initial);
  const [answers, setAnswers] = useState<number[]>(() => QUIZ.map(() => -1));
  const [sync, setSync] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const quiz = scoreQuiz(answers);
  const current: Chrono = retake && quiz ? { ...quiz, work: chrono.work } : chrono;
  const rem = defaultReminders(current);

  const save = () =>
    start(async () => {
      const r = await saveChrono(current, sync);
      if (r?.error) return setMsg(r.error);
      setChrono(current);
      setRetake(false);
      setAnswers(QUIZ.map(() => -1));
      setMsg("Tersimpan.");
    });

  return (
    <div className="flex flex-col gap-6">
      {retake ? (
        <section className="card flex flex-col gap-4 p-5">
          <h2 className="font-bold">Tes kronotipe</h2>
          <ChronoQuiz answers={answers} onChange={setAnswers} />
          {quiz && <ChronoResult chrono={quiz} />}
          {initial && <button type="button" className="btn self-start text-sm" onClick={() => setRetake(false)}>Batal</button>}
        </section>
      ) : (
        <section className="card flex flex-col gap-4 p-5">
          <ChronoResult chrono={current} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn text-sm" onClick={() => setRetake(true)}>Ulangi tes</button>
            {(Object.keys(TYPES) as ChronoType[]).filter((t) => t !== current.type).map((t) => (
              <button key={t} type="button" className="btn text-sm" onClick={() => setChrono({ ...chrono, type: t })}>
                Pilih {TYPES[t].emoji} {TYPES[t].name}
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="card flex flex-col gap-4 p-5">
        <h2 className="font-bold">Jam alami</h2>
        <p className="-mt-2 text-sm text-muted">Saat bebas tanpa alarm. Kurva energi mengikuti jam biologis ini, bukan jam alarm.</p>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Bangun
            <input type="time" className="field" value={current.wake} disabled={retake && !!quiz} onChange={(e) => e.target.value && setChrono({ ...chrono, wake: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Tidur
            <input type="time" className="field" value={current.sleep} disabled={retake && !!quiz} onChange={(e) => e.target.value && setChrono({ ...chrono, sleep: e.target.value })} />
          </label>
        </div>
      </section>

      <section className="card flex flex-col gap-4 p-5">
        <h2 className="font-bold">Jam kerja tetap</h2>
        <WorkHoursField value={chrono.work ?? { ...DEFAULT_WORK, enabled: false }} onChange={(w) => setChrono({ ...chrono, work: w })} />
      </section>

      <section className="card flex flex-col gap-4 p-5">
        <h2 className="font-bold">Kurva energimu</h2>
        <EnergyBar chrono={current} />
      </section>

      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={sync} onChange={(e) => setSync(e.target.checked)} className="mt-1 size-4 accent-[var(--accent)]" />
        <span>Sesuaikan jam pengingat juga (pagi {rem.morning.replace(":", ".")}, malam {rem.evening.replace(":", ".")})</span>
      </label>

      <div className="flex items-center gap-3">
        <button type="button" onClick={save} disabled={pending || (retake && !quiz)} className="btn btn-primary">{pending ? "Menyimpan…" : "Simpan"}</button>
        {msg && <span className="text-sm text-muted" role="status">{msg}</span>}
      </div>
    </div>
  );
}
