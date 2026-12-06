"use client";

import { useState, useTransition } from "react";
import { saveDailyBudget } from "@/app/(app)/keuangan/harian/actions";
import { parseAmount } from "@/lib/finance";

type Cat = { id: string; name: string };

/** Atur nominal budget harian & kategori yang dihitung. */
export function DailyBudgetForm({ today, cats, initial, onSaved }: { today: string; cats: Cat[]; initial?: { amount: number; categoryIds: string[] | null }; onSaved?: () => void }) {
  const [amount, setAmount] = useState(initial ? initial.amount.toLocaleString("id-ID") : "");
  const [all, setAll] = useState(!initial?.categoryIds);
  const [sel, setSel] = useState<string[]>(initial?.categoryIds ?? []);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = (amt: number) =>
    start(async () => {
      setMsg(null);
      if (amt > 0 && !all && !sel.length) return setMsg("Pilih minimal satu kategori, atau pilih semua kategori.");
      const r = await saveDailyBudget(amt, all ? null : sel, today);
      if (r?.error) return setMsg(r.error);
      setMsg(amt ? "Tersimpan." : "Budget harian dimatikan.");
      onSaved?.();
    });

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); save(parseAmount(amount)); }}
      className="flex flex-col gap-4"
    >
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold text-muted">Budget per hari</span>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted">Rp</span>
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="numeric" placeholder="mis. 100.000 atau 100rb" className="field text-lg" required />
        </div>
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-xs font-semibold text-muted">Pengeluaran yang dihitung</legend>
        <div className="flex flex-wrap gap-1.5">
          <Chip on={all} onClick={() => setAll(true)}>Semua kategori</Chip>
          <Chip on={!all} onClick={() => setAll(false)}>Pilih kategori</Chip>
        </div>
        {!all && (
          <div className="flex flex-wrap gap-1.5">
            {cats.map((c) => {
              const on = sel.includes(c.id);
              return <Chip key={c.id} on={on} onClick={() => setSel(on ? sel.filter((x) => x !== c.id) : [...sel, c.id])}>{c.name}</Chip>;
            })}
          </div>
        )}
        <p className="text-xs text-muted">Tips: pilih pengeluaran harian (makan, transport, jajan) dan keluarkan tagihan bulanan seperti sewa atau listrik, karena tagihan sudah diatur di budget bulanan.</p>
      </fieldset>

      <div className="flex flex-wrap items-center gap-2">
        <button className="btn btn-primary" disabled={pending}>{pending ? "Menyimpan…" : "Simpan budget harian"}</button>
        {initial && <button type="button" className="btn text-sm" disabled={pending} onClick={() => save(0)}>Matikan</button>}
        {msg && <span className="text-sm text-muted" role="status">{msg}</span>}
      </div>
    </form>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`min-h-9 rounded-full border px-3 text-xs ${on ? "border-accent bg-accent font-semibold text-on-accent" : "border-line text-ink-2"}`}>
      {children}
    </button>
  );
}
