import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, PiggyBank, Flame } from "lucide-react";
import { requireProfile } from "@/lib/profile";
import { label } from "@/lib/prefs";
import { todayISO, formatShortDate } from "@/lib/dates";
import { loadPrivacy, monthRange, shiftMonth, monthLabel, TX_FIELDS, type Tx } from "@/lib/finance";
import { dailyRecap } from "@/lib/daily-budget";
import { PrivacyToggle, Money } from "@/components/Privacy";
import { PageHeader, Card, Bar } from "@/components/ui";
import { FinanceNav } from "@/components/finance/FinanceNav";
import { DailyBudgetForm } from "@/components/finance/DailyBudgetForm";

export const metadata = { title: "Budget harian" };

export default async function BudgetHarianPage({ searchParams }: { searchParams: Promise<{ m?: string; atur?: string }> }) {
  const { supabase, profile } = await requireProfile();
  const today = todayISO(profile.timezone);
  const thisMonth = today.slice(0, 7);
  const { m: mParam, atur } = await searchParams;
  const m = mParam && /^\d{4}-\d{2}$/.test(mParam) && mParam <= thisMonth ? mParam : thisMonth;
  const { start, next } = monthRange(m);
  const b = profile.prefs.dailyBudget;

  const [priv, catRes, txRes] = await Promise.all([
    loadPrivacy(supabase),
    supabase.from("categories").select("id,name,kind,icon").eq("kind", "expense").order("sort_order"),
    b ? supabase.from("transactions").select(TX_FIELDS).eq("kind", "expense").gte("tx_date", start).lt("tx_date", next) : null,
  ]);
  const cats = (catRes.data ?? []).map((c) => ({ id: c.id as string, name: `${c.icon ? c.icon + " " : ""}${c.name}` }));
  const hide = priv.transactions;

  const header = (
    <>
      <PageHeader
        eyebrow={
          <span className="flex items-center gap-1">
            <Link href={`/keuangan/harian?m=${shiftMonth(m, -1)}`} aria-label="Bulan sebelumnya" className="rounded p-1 hover:bg-line-soft"><ChevronLeft size={16} aria-hidden /></Link>
            {monthLabel(m)}
            {m < thisMonth && <Link href={`/keuangan/harian?m=${shiftMonth(m, 1)}`} aria-label="Bulan berikutnya" className="rounded p-1 hover:bg-line-soft"><ChevronRight size={16} aria-hidden /></Link>}
          </span>
        }
        title={`${label(profile.prefs, "keuangan")} · Budget harian`}
        actions={
          <>
            <PrivacyToggle withLabel />
            <Link href="/keuangan/transaksi/baru" className="btn btn-primary"><Plus size={16} aria-hidden />Transaksi</Link>
          </>
        }
      />
      <FinanceNav current="harian" m={m} />
    </>
  );

  if (!b || atur) {
    return (
      <div className="flex flex-col gap-5">
        {header}
        <Card title={b ? "Ubah budget harian" : "Atur budget harian"}>
          {!b && (
            <p className="text-sm text-ink-2">
              Tentukan batas belanja per hari. Setiap hari Setapak menghitung <b>berapa yang bisa kamu tabung</b> bila pengeluaran di bawah budget,
              atau <b>berapa lebih boros</b> bila di atasnya, lalu merekap net-nya sampai akhir bulan.
            </p>
          )}
          <DailyBudgetForm today={today} cats={cats} initial={b ? { amount: b.amount, categoryIds: b.categoryIds } : undefined} />
          {b && <Link href={`/keuangan/harian?m=${m}`} className="text-sm font-semibold text-accent">‹ Kembali ke rekap</Link>}
        </Card>
      </div>
    );
  }

  const r = dailyRecap(b, (txRes?.data ?? []) as Tx[], start, next, today);
  const isCurrent = m === thisMonth;
  const t = r.today;
  const catNames = b.categoryIds ? cats.filter((c) => b.categoryIds!.includes(c.id)).map((c) => c.name) : null;
  const maxAbs = Math.max(1, ...r.days.map((d) => Math.abs(d.diff)));

  return (
    <div className="flex flex-col gap-5">
      {header}

      {isCurrent && t && (
        <section aria-label="Hari ini" className={`flex flex-col gap-3 rounded-2xl border p-5 ${t.diff >= 0 ? "border-accent/30 bg-accent-soft" : "border-neg/30 bg-[#FBEDEA] dark:bg-surface-2"}`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col">
              <span className="text-xs font-bold tracking-wide text-muted uppercase">Hari ini</span>
              <span className="text-3xl font-bold tracking-tight">
                {t.diff >= 0 ? <>Sisa <Money amount={t.diff} sensitive={hide} /></> : <>Lebih <Money amount={-t.diff} sensitive={hide} /></>}
              </span>
              <span className="text-sm text-ink-2">
                Terpakai <Money amount={t.spent} sensitive={hide} /> dari <Money amount={b.amount} sensitive={hide} />
              </span>
            </div>
            <span className="text-3xl" aria-hidden>{t.diff >= 0 ? "🌱" : "🔥"}</span>
          </div>
          <Bar pct={(t.spent / b.amount) * 100} color={t.diff >= 0 ? "var(--accent)" : "var(--neg)"} height={8} />
          <p className="text-sm text-ink-2">
            {t.diff > 0
              ? <>Kalau berhenti di sini, kamu bisa menabung <b><Money amount={t.diff} sensitive={hide} /></b> hari ini.</>
              : t.diff === 0 ? "Pas di batas budget hari ini."
              : <>Hari ini lebih boros <b><Money amount={-t.diff} sensitive={hide} /></b>. Besok bisa diimbangi.</>}
          </p>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={<PiggyBank size={14} className="text-pos" aria-hidden />} label="Bisa ditabung" value={<span className="text-pos"><Money amount={r.saved} sensitive={hide} /></span>} note={`${r.daysUnder} hari hemat`} />
        <Kpi icon={<Flame size={14} className="text-neg" aria-hidden />} label="Lebih boros" value={<span className="text-neg"><Money amount={r.over} sensitive={hide} /></span>} note={`${r.daysOver} hari di atas budget`} />
        <Kpi
          label={isCurrent ? "Net s/d kemarin" : "Net bulan ini"}
          value={<span className={r.netClosed >= 0 ? "text-pos" : "text-neg"}><Money amount={r.netClosed} sensitive={hide} sign /></span>}
          note={isCurrent && t ? <>Termasuk hari ini: <Money amount={r.netAll} sensitive={hide} sign /></> : "Hemat − boros"}
        />
        {isCurrent ? (
          <Kpi
            label="Jatah per hari sisa bulan"
            value={<Money amount={Math.max(0, Math.round(r.allowance))} sensitive={hide} />}
            note={`${r.daysLeft} hari tersisa (termasuk hari ini)`}
          />
        ) : (
          <Kpi label="Total terpakai" value={<Money amount={r.spentMonth} sensitive={hide} />} note={<>dari <Money amount={r.monthBudget} sensitive={hide} /></>} />
        )}
      </div>

      {isCurrent && (
        <Card title="Rekap sampai akhir bulan">
          <div className="flex flex-col gap-2 text-sm text-ink-2">
            <Row k="Total budget bulan ini" v={<><Money amount={r.monthBudget} sensitive={hide} /> <span className="text-muted">({r.totalDays} hari × <Money amount={b.amount} sensitive={hide} />)</span></>} />
            <Row k="Sudah terpakai" v={<Money amount={r.spentMonth} sensitive={hide} />} />
            <Row k={r.remaining >= 0 ? "Sisa jatah bulan ini" : "Melebihi jatah bulan ini"} v={<span className={r.remaining >= 0 ? "font-semibold" : "font-semibold text-neg"}><Money amount={Math.abs(r.remaining)} sensitive={hide} /></span>} />
            <Bar pct={(r.spentMonth / Math.max(1, r.monthBudget)) * 100} color={r.remaining >= 0 ? "var(--accent)" : "var(--neg)"} />
            <p className="mt-1">
              {r.netAll >= 0 ? (
                <>Kalau sisa {r.daysLeft} hari ini tetap pas budget, akhir bulan kamu bisa menabung <b className="text-pos"><Money amount={r.netAll} sensitive={hide} /></b> dari budget harian.</>
              ) : (
                <>Saat ini lebih boros <b className="text-neg"><Money amount={-r.netAll} sensitive={hide} /></b>. Untuk menutupnya, belanja maksimal <b><Money amount={Math.max(0, Math.round(r.allowance))} sensitive={hide} /></b> per hari sampai akhir bulan.</>
              )}
            </p>
          </div>
        </Card>
      )}

      <Card
        title="Per hari"
        aside={<Link href={`/keuangan/harian?m=${m}&atur=1`} className="font-semibold text-accent">Ubah budget</Link>}
      >
        <p className="-mt-1 text-xs text-muted">
          Budget <Money amount={b.amount} sensitive={hide} />/hari · {catNames ? catNames.join(", ") : "semua kategori pengeluaran"} · hari tanpa catatan dihitung tanpa pengeluaran
        </p>
        {r.days.length ? (
          <ul className="flex flex-col">
            {[...r.days].reverse().map((d) => (
              <li key={d.date} className="flex flex-col gap-1.5 border-b border-line-soft py-2.5 last:border-0">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm">
                    {formatShortDate(d.date, today)}
                    {d.live && <span className="ml-1.5 text-[10px] font-bold text-accent uppercase">berjalan</span>}
                  </span>
                  <span className={`text-sm font-semibold ${d.diff >= 0 ? "text-pos" : "text-neg"}`}><Money amount={d.diff} sensitive={hide} sign /></span>
                </div>
                <span className="relative block h-2 w-full rounded-full bg-line-soft" aria-hidden>
                  <span
                    className="absolute top-0 h-2 rounded-full"
                    style={{
                      width: `${(Math.abs(d.diff) / maxAbs) * 50}%`,
                      left: d.diff >= 0 ? "50%" : `${50 - (Math.abs(d.diff) / maxAbs) * 50}%`,
                      background: d.diff >= 0 ? "var(--accent)" : "var(--neg)",
                    }}
                  />
                  <span className="absolute -top-0.5 left-1/2 h-3 w-px bg-ink/40" />
                </span>
                <span className="flex justify-between text-[11px] text-muted">
                  <span>Terpakai <Money amount={d.spent} sensitive={hide} /></span>
                  <span>Net s/d hari ini <Money amount={d.cumulative} sensitive={hide} sign /></span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Budget harian mulai berlaku {formatShortDate(b.since, today)}.</p>
        )}
      </Card>
    </div>
  );
}

function Kpi({ label, value, note, icon }: { label: string; value: React.ReactNode; note?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="card flex flex-col gap-1 px-4 py-3">
      <span className="flex items-center gap-1 text-xs text-muted">{icon}{label}</span>
      <span className="text-lg font-bold tracking-tight">{value}</span>
      {note && <span className="text-[11px] text-muted">{note}</span>}
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span>{k}</span>
      <span className="text-right">{v}</span>
    </div>
  );
}
