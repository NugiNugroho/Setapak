/**
 * Budget harian: batas pengeluaran per hari. Selisih tiap hari menunjukkan
 * berapa yang bisa ditabung (di bawah budget) atau berapa lebih boros (di atas).
 * Hanya pengeluaran operasional yang dihitung (bukan setoran tabungan/cicilan),
 * dan bisa dibatasi ke kategori tertentu (mis. makan, transport, jajan).
 */
import { isOperational, type Tx } from "./finance";

export type DailyBudget = {
  amount: number;
  /** null = semua kategori pengeluaran. */
  categoryIds: string[] | null;
  /** Tanggal mulai berlaku; hari sebelumnya tidak dihitung. */
  since: string;
};

export type DayRow = { date: string; spent: number; diff: number; cumulative: number; live: boolean };

const addDay = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export function counts(b: DailyBudget, t: Tx) {
  if (t.kind !== "expense" || !isOperational(t)) return false;
  return !b.categoryIds || (!!t.category_id && b.categoryIds.includes(t.category_id));
}

/**
 * Rekap satu bulan.
 * @param start tanggal 1 bulan itu, @param next tanggal 1 bulan berikutnya
 */
export function dailyRecap(b: DailyBudget, txs: Tx[], start: string, next: string, today: string) {
  const spentBy = new Map<string, number>();
  for (const t of txs) if (counts(b, t)) spentBy.set(t.tx_date, (spentBy.get(t.tx_date) ?? 0) + t.amount);

  const from = b.since > start ? b.since : start;
  const lastDay = addDay(next, -1);
  const until = today < lastDay ? today : lastDay; // hari yang sudah berjalan

  const days: DayRow[] = [];
  let cumulative = 0;
  for (let d = from; d <= until && d < next; d = addDay(d, 1)) {
    const spent = spentBy.get(d) ?? 0;
    const diff = b.amount - spent;
    cumulative += diff;
    days.push({ date: d, spent, diff, cumulative, live: d === today });
  }

  const closed = days.filter((x) => !x.live);
  const saved = closed.filter((x) => x.diff > 0).reduce((a, x) => a + x.diff, 0);
  const over = closed.filter((x) => x.diff < 0).reduce((a, x) => a - x.diff, 0);
  const todayRow = days.find((x) => x.live) ?? null;

  // Sisa bulan: jatah total bulan ini dikurangi semua yang sudah terpakai.
  let totalDays = 0;
  for (let d = from; d < next; d = addDay(d, 1)) totalDays++;
  const monthBudget = b.amount * totalDays;
  const spentMonth = days.reduce((a, x) => a + x.spent, 0);
  const remaining = monthBudget - spentMonth;
  const daysLeft = today >= next ? 0 : Math.max(0, totalDays - days.length + (todayRow ? 1 : 0)); // termasuk hari ini
  const spentBeforeToday = spentMonth - (todayRow?.spent ?? 0);
  const allowance = daysLeft ? (monthBudget - spentBeforeToday) / daysLeft : 0;

  return {
    days,
    today: todayRow,
    saved,
    over,
    /** Net hari yang sudah selesai (tanpa hari ini yang masih berjalan). */
    netClosed: saved - over,
    /** Net termasuk hari ini (sementara). */
    netAll: days.reduce((a, x) => a + x.diff, 0),
    daysUnder: closed.filter((x) => x.diff >= 0).length,
    daysOver: closed.filter((x) => x.diff < 0).length,
    monthBudget,
    spentMonth,
    remaining,
    daysLeft,
    /** Jatah rata-rata per hari mulai hari ini agar bulan ini tetap sesuai budget. */
    allowance,
    totalDays,
  };
}
