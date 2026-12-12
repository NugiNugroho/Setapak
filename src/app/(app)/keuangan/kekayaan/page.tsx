import Link from "next/link";
import { Trash2, Archive } from "lucide-react";
import { requireProfile } from "@/lib/profile";
import { todayISO, formatShortDate } from "@/lib/dates";
import { loadPrivacy } from "@/lib/finance";
import { Money, PrivacyToggle } from "@/components/Privacy";
import { PageHeader, Card, Field, Bar, Empty } from "@/components/ui";
import { FinanceNav } from "@/components/finance/FinanceNav";
import {
  saveSavingsGoal, deleteSavingsGoal, saveAsset, addValuation, setAssetArchived, deleteAsset, saveDebt, setDebtStatus, deleteDebt,
} from "../actions";

/** Pilihan hapus untuk item yang punya transaksi tertaut. */
function DeleteWithTx({ action, count, label, keepNote, purgeNote }: { action: (f: FormData) => void; count: number; label: string; keepNote: string; purgeNote: string }) {
  return (
    <details className="rounded-lg border border-line-soft px-3 py-1.5">
      <summary className="cursor-pointer text-xs font-semibold text-neg">Hapus {label}</summary>
      <form action={action} className="flex flex-col gap-2 py-2 text-xs">
        {count > 0 ? (
          <>
            <span className="text-muted">Ada <b>{count}</b> transaksi yang tertaut. Pilih nasibnya:</span>
            <label className="flex items-start gap-2"><input type="radio" name="mode" value="keep" defaultChecked className="mt-0.5 accent-[var(--accent)]" /><span>Simpan transaksinya: {keepNote}</span></label>
            <label className="flex items-start gap-2"><input type="radio" name="mode" value="purge" className="mt-0.5 accent-[var(--neg)]" /><span>Hapus juga transaksinya: {purgeNote}</span></label>
          </>
        ) : <span className="text-muted">Belum ada transaksi tertaut, aman dihapus.</span>}
        <button className="btn min-h-9 self-start text-xs text-neg"><Trash2 size={14} aria-hidden />Hapus</button>
      </form>
    </details>
  );
}

export const metadata = { title: "Tabungan, aset & hutang" };

const ASSET_KIND = { investment: "Investasi", gold: "Emas", vehicle: "Kendaraan", property: "Properti", other: "Lainnya" } as const;

export default async function Kekayaan() {
  const { supabase, profile } = await requireProfile();
  const today = todayISO(profile.timezone);
  const [priv, sav, assets, debts, linked, archivedAssets] = await Promise.all([
    loadPrivacy(supabase),
    supabase.from("savings_progress").select("*").order("created_at"),
    supabase.from("asset_latest").select("*").eq("archived", false).order("created_at"),
    supabase.from("debt_progress").select("*").order("status").order("created_at"),
    supabase.from("transactions").select("savings_goal_id,debt_id").or("savings_goal_id.not.is.null,debt_id.not.is.null"),
    supabase.from("assets").select("id,name").eq("archived", true).order("created_at"),
  ]);
  const txCount = new Map<string, number>();
  for (const t of linked.data ?? []) for (const k of [t.savings_goal_id, t.debt_id]) if (k) txCount.set(k, (txCount.get(k) ?? 0) + 1);
  const back = encodeURIComponent("/keuangan/kekayaan");

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="Keuangan" title="Tabungan, aset & hutang" actions={<PrivacyToggle withLabel />} />
      <FinanceNav current="kekayaan" />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Tujuan tabungan">
          <p className="text-xs text-muted">Setor = catat pengeluaran yang ditautkan ke tujuan ini. Uangnya keluar dari dompet tapi tidak dihitung sebagai belanja.</p>
          {(sav.data ?? []).length ? (sav.data ?? []).map((g) => {
            const p = (Number(g.saved) / Number(g.target_amount)) * 100;
            return (
              <div key={g.id} className="flex flex-col gap-2 border-t border-line-soft pt-3 first:border-t-0 first:pt-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{g.name}</span>
                  <b>{Math.round(p)}%</b>
                </div>
                <Bar pct={p} />
                <span className="text-xs text-muted">
                  <Money amount={Number(g.saved)} sensitive={priv.savings} /> dari <Money amount={Number(g.target_amount)} sensitive={priv.savings} />
                  {g.deadline ? ` · target ${formatShortDate(g.deadline, today)}` : ""}
                </span>
                <div className="flex gap-2">
                  <Link href={`/keuangan/transaksi/baru?kind=expense&s=${g.id}&back=${back}`} className="btn btn-primary min-h-9 text-sm">Setor</Link>
                  <Link href={`/keuangan/transaksi/baru?kind=income&s=${g.id}&back=${back}`} className="btn min-h-9 text-sm">Tarik</Link>
                </div>
                <DeleteWithTx
                  action={deleteSavingsGoal.bind(null, g.id)}
                  count={txCount.get(g.id) ?? 0}
                  label="tabungan"
                  keepNote="setoran tercatat sebagai pengeluaran biasa, penarikan sebagai pemasukan biasa."
                  purgeNote="setoran & penarikan dihapus, saldo dompet kembali seperti sebelum menabung."
                />
              </div>
            );
          }) : <Empty>Belum ada tujuan tabungan.</Empty>}
          <form action={saveSavingsGoal} className="grid grid-cols-2 gap-2 border-t border-line-soft pt-3">
            <Field label="Nama tujuan" className="col-span-2"><input name="name" required placeholder="Dana darurat" className="field" /></Field>
            <Field label="Target (Rp)"><input name="target_amount" required inputMode="numeric" placeholder="15000000" className="field" /></Field>
            <Field label="Tenggat (opsional)"><input type="date" name="deadline" className="field" /></Field>
            <button className="btn col-span-2">Tambah tujuan</button>
          </form>
        </Card>

        <Card title="Aset">
          {(assets.data ?? []).length ? (assets.data ?? []).map((a) => (
            <details key={a.id} className="border-t border-line-soft pt-2 first:border-t-0 first:pt-0">
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3">
                <span className="flex flex-1 flex-col">
                  <span className="font-semibold">{a.name}</span>
                  <span className="text-xs text-muted">{ASSET_KIND[a.kind as keyof typeof ASSET_KIND]}{a.valued_at ? ` · dinilai ${formatShortDate(a.valued_at, today)}` : ""}</span>
                </span>
                <b><Money amount={Number(a.current_value ?? 0)} sensitive={priv.assets} /></b>
              </summary>
              <form action={addValuation.bind(null, a.id)} className="flex flex-wrap items-end gap-2 py-2">
                <Field label="Nilai terbaru (Rp)" className="flex-1"><input name="value" inputMode="numeric" required className="field" /></Field>
                <Field label="Tanggal"><input type="date" name="valued_at" defaultValue={today} className="field" /></Field>
                <button className="btn">Perbarui</button>
                <button formAction={setAssetArchived.bind(null, a.id, true)} aria-label="Arsipkan aset" title="Arsipkan" className="btn size-11 px-0"><Archive size={15} aria-hidden /></button>
              </form>
              <details className="mb-2 rounded-lg border border-line-soft px-3 py-1.5">
                <summary className="cursor-pointer text-xs font-semibold text-neg">Hapus aset</summary>
                <form action={deleteAsset.bind(null, a.id)} className="flex flex-col gap-2 py-2 text-xs">
                  <span className="text-muted">Aset dan seluruh riwayat nilainya dihapus permanen. Kalau hanya ingin menyembunyikan, pakai tombol arsip.</span>
                  <button className="btn min-h-9 self-start text-xs text-neg"><Trash2 size={14} aria-hidden />Hapus permanen</button>
                </form>
              </details>
            </details>
          )) : <Empty>Belum ada aset tercatat.</Empty>}
          {(archivedAssets.data ?? []).length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer text-xs font-semibold text-muted">Aset diarsipkan ({archivedAssets.data!.length})</summary>
              <ul className="mt-2 flex flex-col gap-1">
                {archivedAssets.data!.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 rounded-lg bg-surface-2 px-3 py-1.5">
                    <span className="text-ink-2">{a.name}</span>
                    <span className="flex gap-1">
                      <form action={setAssetArchived.bind(null, a.id, false)}><button className="btn min-h-8 text-xs">Pulihkan</button></form>
                      <form action={deleteAsset.bind(null, a.id)}><button className="btn min-h-8 text-xs text-neg">Hapus</button></form>
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <form action={saveAsset} className="grid grid-cols-2 gap-2 border-t border-line-soft pt-3">
            <Field label="Nama aset"><input name="name" required placeholder="Emas 10 gr" className="field" /></Field>
            <Field label="Jenis">
              <select name="kind" className="field">{Object.entries(ASSET_KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            </Field>
            <Field label="Nilai saat ini (Rp)"><input name="current_value" required inputMode="numeric" className="field" /></Field>
            <Field label="Nilai beli (opsional)"><input name="purchase_value" inputMode="numeric" className="field" /></Field>
            <button className="btn col-span-2">Tambah aset</button>
          </form>
        </Card>

        <Card title="Hutang & piutang" className="lg:col-span-2">
          <p className="text-xs text-muted">Bayar cicilan = pengeluaran yang ditautkan ke hutang. Terima pelunasan piutang = pemasukan yang ditautkan. Sisanya berkurang otomatis.</p>
          {(debts.data ?? []).length ? (
            <div className="grid gap-3 md:grid-cols-2">
              {(debts.data ?? []).map((d) => {
                const payable = d.direction === "payable";
                const p = (Number(d.paid) / Number(d.principal)) * 100;
                return (
                  <div key={d.id} className={`flex flex-col gap-2 rounded-xl p-3.5 ${payable ? "bg-[#fbf3f1] dark:bg-surface-2" : "bg-accent-soft"} ${d.status === "closed" ? "opacity-60" : ""}`}>
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex flex-col">
                        <span className="text-xs font-semibold text-muted uppercase">{payable ? "Hutang" : "Piutang"}{d.status === "closed" ? " · lunas" : ""}</span>
                        <span className="font-semibold">{d.counterparty}</span>
                      </span>
                      <b className={payable ? "text-neg" : "text-pos"}><Money amount={Number(d.remaining)} sensitive={priv.debts} /></b>
                    </div>
                    <Bar pct={p} color={payable ? "var(--neg)" : "var(--pos)"} />
                    <span className="text-xs text-muted">
                      Terbayar <Money amount={Number(d.paid)} sensitive={priv.debts} /> dari <Money amount={Number(d.principal)} sensitive={priv.debts} />
                      {d.installment ? <> · cicilan <Money amount={Number(d.installment)} sensitive={priv.debts} /></> : null}
                      {d.due_day ? ` · jatuh tempo tgl ${d.due_day}` : ""}
                    </span>
                    {d.status === "open" ? (
                      <div className="flex gap-2">
                        <Link href={`/keuangan/transaksi/baru?kind=${payable ? "expense" : "income"}&d=${d.id}&back=${back}`} className="btn btn-primary min-h-9 text-sm">{payable ? "Bayar" : "Terima"}</Link>
                        <form action={setDebtStatus.bind(null, d.id, "closed")}><button className="btn min-h-9 text-sm">Tandai lunas</button></form>
                      </div>
                    ) : (
                      <form action={setDebtStatus.bind(null, d.id, "open")}><button className="btn min-h-9 text-xs">Buka lagi</button></form>
                    )}
                    <DeleteWithTx
                      action={deleteDebt.bind(null, d.id)}
                      count={txCount.get(d.id) ?? 0}
                      label={payable ? "hutang" : "piutang"}
                      keepNote={payable ? "pembayaran cicilan tercatat sebagai pengeluaran biasa." : "pelunasan yang diterima tercatat sebagai pemasukan biasa."}
                      purgeNote="transaksi pembayaran dihapus dan saldo dompet menyesuaikan."
                    />
                  </div>
                );
              })}
            </div>
          ) : <Empty>Tidak ada hutang atau piutang.</Empty>}
          <form action={saveDebt} className="grid grid-cols-2 gap-2 border-t border-line-soft pt-3 md:grid-cols-6">
            <Field label="Jenis"><select name="direction" className="field"><option value="payable">Hutang</option><option value="receivable">Piutang</option></select></Field>
            <Field label="Pihak" className="md:col-span-2"><input name="counterparty" required placeholder="Leasing motor / nama teman" className="field" /></Field>
            <Field label="Pokok (Rp)"><input name="principal" required inputMode="numeric" className="field" /></Field>
            <Field label="Cicilan (opsional)"><input name="installment" inputMode="numeric" className="field" /></Field>
            <Field label="Tgl jatuh tempo"><input name="due_day" type="number" min={1} max={31} className="field" /></Field>
            <button className="btn col-span-2 md:col-span-6">Tambah</button>
          </form>
        </Card>
      </div>
    </div>
  );
}
