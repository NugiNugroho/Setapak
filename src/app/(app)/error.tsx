"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { isStaleBuildError, reloadOnceForStaleBuild } from "@/lib/stale-build";

/** Batas galat untuk semua halaman aplikasi: pesan ramah, bukan layar putih. */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const stale = isStaleBuildError(error);
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    console.error(error);
    if (stale && reloadOnceForStaleBuild()) setReloading(true);
  }, [error, stale]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <span className="text-4xl" aria-hidden>{stale ? "🔄" : "🪨"}</span>
      <h1 className="text-xl font-bold">{stale ? "Setapak baru saja diperbarui" : "Ada batu kecil di jalan"}</h1>
      <p className="text-sm text-ink-2">
        {stale
          ? reloading
            ? "Memuat versi terbaru…"
            : "Halaman ini masih versi lama. Muat ulang untuk melanjutkan; isian yang belum tersimpan perlu diisi lagi."
          : "Terjadi galat saat menampilkan halaman ini. Coba lagi, atau kembali ke Hari Ini."}
      </p>
      {error.digest && <code className="text-[11px] text-muted">Kode: {error.digest}</code>}
      <div className="flex gap-2">
        <button type="button" className="btn btn-primary" onClick={() => (stale ? window.location.reload() : reset())}>
          {stale ? "Muat ulang" : "Coba lagi"}
        </button>
        <Link href="/" className="btn">Ke Hari Ini</Link>
      </div>
    </div>
  );
}
