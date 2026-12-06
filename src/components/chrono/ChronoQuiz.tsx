"use client";

import { QUIZ } from "@/lib/chrono";

/** Tes kronotipe 5 pertanyaan (rMEQ). answers[i] = indeks opsi, -1 = belum dijawab. */
export function ChronoQuiz({ answers, onChange }: { answers: number[]; onChange: (a: number[]) => void }) {
  return (
    <div className="flex flex-col gap-4">
      {QUIZ.map((q, i) => (
        <fieldset key={i} className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">{i + 1}. {q.q}</legend>
          <div className="flex flex-wrap gap-1.5">
            {q.options.map((o, j) => {
              const on = answers[i] === j;
              return (
                <button
                  key={j}
                  type="button"
                  aria-pressed={on}
                  onClick={() => { const a = [...answers]; a[i] = j; onChange(a); }}
                  className={`min-h-9 rounded-full border px-3 text-xs ${on ? "border-accent bg-accent font-semibold text-on-accent" : "border-line text-ink-2"}`}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
