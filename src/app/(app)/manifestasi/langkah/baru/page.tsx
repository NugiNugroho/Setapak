import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requireProfile } from "@/lib/profile";
import { Card, Field } from "@/components/ui";
import { LangkahIntro } from "@/components/langkah/LangkahIntro";
import { createTrack } from "@/app/(app)/tracks/actions";

export const metadata = { title: "Langkah baru" };

const COLORS = ["#2F6B5E", "#2B5C8A", "#7A62A8", "#C2714F", "#B08A2E", "#2F7D4F"];

const TYPES = [
  { href: "/manifestasi/habit/baru", emoji: "🔁", title: "Rutin", desc: "Dicentang sesuai jadwal. Contoh: minum air setelah bangun, tidur sebelum 23.00.", key: "rutin" },
  { href: "/manifestasi/habit/baru?ukur=1", emoji: "🔁📏", title: "Rutin + diukur", desc: "Dicentang dan dicatat angkanya. Contoh: lari pagi (km), membaca (halaman).", key: "rutin-ukur" },
  { href: "/manifestasi/langkah/baru?jenis=ukur", emoji: "📏", title: "Diukur saja", desc: "Tanpa jadwal, yang penting angkanya. Contoh: berat badan, skor latihan TOEFL.", key: "ukur" },
];

export default async function LangkahBaru({ searchParams }: { searchParams: Promise<{ jenis?: string }> }) {
  const { jenis } = await searchParams;
  const { supabase } = await requireProfile();

  if (jenis === "ukur") {
    const [areas, goals, identities] = await Promise.all([
      supabase.from("life_areas").select("id,name").order("sort_order"),
      supabase.from("goals").select("id,title").eq("status", "active"),
      supabase.from("identities").select("id,statement").eq("archived", false),
    ]);
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        <Link href="/manifestasi/langkah/baru" className="flex items-center gap-1 text-sm font-semibold text-accent"><ChevronLeft size={16} aria-hidden />Jenis langkah</Link>
        <h1 className="text-2xl font-bold tracking-tight">Langkah diukur</h1>
        <Card title="Apa yang diukur?">
          <form action={createTrack} className="grid grid-cols-2 gap-3">
            <Field label="Nama" className="col-span-2"><div className="flex gap-2"><input name="icon" placeholder="⚖️" maxLength={8} aria-label="Ikon (emoji)" className="field w-16 text-center text-lg" /><input name="name" required placeholder="Berat badan" className="field" /></div></Field>
            <Field label="Jenis ukuran">
              <select name="metric_type" className="field"><option value="number">Angka</option><option value="duration">Durasi (menit)</option><option value="check">Centang (sekali sehari)</option></select>
            </Field>
            <Field label="Nama ukuran"><input name="metric_name" placeholder="Berat, halaman, skor…" className="field" /></Field>
            <Field label="Satuan"><input name="unit" placeholder="kg, hal, poin" className="field" /></Field>
            <Field label="Rangkuman per periode">
              <select name="aggregation" className="field"><option value="last">Nilai terakhir (mis. berat badan)</option><option value="sum">Jumlah (mis. halaman)</option><option value="avg">Rata-rata (mis. skor)</option></select>
            </Field>
            <Field label="Target (opsional)"><div className="flex gap-2"><input name="target" type="number" step="any" min={0} className="field" />
              <select name="period" aria-label="Periode target" className="field w-32"><option value="week">/minggu</option><option value="day">/hari</option><option value="month">/bulan</option></select></div></Field>
            <Field label="Tujuan (opsional)" className="col-span-2">
              <select name="goal_id" className="field"><option value="">—</option>{(goals.data ?? []).map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}</select>
            </Field>
            <Field label="Area hidup">
              <select name="area_id" className="field"><option value="">—</option>{(areas.data ?? []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
            </Field>
            <Field label="Warna">
              <select name="color" className="field">{COLORS.map((c, i) => <option key={c} value={c}>Warna {i + 1}</option>)}</select>
            </Field>
            <Field label="Suara untuk identitas (opsional)" className="col-span-2">
              <select name="identity_id" className="field"><option value="">—</option>{(identities.data ?? []).map((i) => <option key={i.id} value={i.id}>{i.statement}</option>)}</select>
            </Field>
            <p className="col-span-2 text-xs text-muted">Ukuran lain (mis. lingkar pinggang) bisa ditambah setelah langkah dibuat.</p>
            <button className="btn btn-primary col-span-2">Buat langkah</button>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <Link href="/manifestasi/langkah" className="flex items-center gap-1 text-sm font-semibold text-accent"><ChevronLeft size={16} aria-hidden />Langkah</Link>
      <h1 className="text-2xl font-bold tracking-tight">Langkah baru</h1>
      <LangkahIntro />
      <div className="flex flex-col gap-3">
        {TYPES.map((t) => (
          <Link key={t.key} href={t.href} className="card flex items-center gap-4 p-4 hover:border-accent">
            <span className="w-12 shrink-0 text-center text-2xl" aria-hidden>{t.emoji}</span>
            <span className="flex flex-col gap-0.5">
              <span className="font-semibold">{t.title}</span>
              <span className="text-sm text-muted">{t.desc}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
