/**
 * Galat yang muncul bila halaman yang sedang terbuka berasal dari versi lama
 * aplikasi (setelah ada deploy baru): potongan kode lama sudah tidak ada atau
 * ID server action berubah. Solusinya cukup memuat ulang halaman.
 */
export function isStaleBuildError(e: unknown) {
  const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e ?? "");
  return /Failed to find Server Action|Server Action .* was not found|ChunkLoadError|Loading chunk|Loading CSS chunk|dynamically imported module|Failed to fetch dynamically/i.test(msg);
}

const KEY = "setapak.stale-reload";

/** Muat ulang sekali (dicegah berulang dalam 30 detik). true bila memuat ulang. */
export function reloadOnceForStaleBuild() {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < 30_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {}
  window.location.reload();
  return true;
}
