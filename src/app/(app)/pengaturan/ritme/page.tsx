import Link from "next/link";
import { requireProfile } from "@/lib/profile";
import { PageHeader } from "@/components/ui";
import { ChronoSettings } from "@/components/chrono/ChronoSettings";

export const metadata = { title: "Ritme & jam kerja" };

export default async function RitmePage() {
  const { profile } = await requireProfile();
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <PageHeader eyebrow={<Link href="/pengaturan" className="font-semibold text-accent">‹ Pengaturan</Link>} title="Ritme & jam kerja" />
      <p className="-mt-2 text-sm text-ink-2">
        Kronotipe dipakai untuk menentukan jendela ritual pagi/malam, jam pengingat, dan saran jam saat membuat habit. Tidak ada jadwal yang diubah tanpa persetujuanmu.
      </p>
      <ChronoSettings initial={profile.prefs.chrono ?? null} />
    </div>
  );
}
