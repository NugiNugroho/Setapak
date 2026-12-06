"use client";

import { useEffect } from "react";
import { isStaleBuildError, reloadOnceForStaleBuild } from "@/lib/stale-build";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error);
    if (isStaleBuildError(error)) reloadOnceForStaleBuild();
  }, [error]);
  return (
    <html lang="id">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100dvh", margin: 0, background: "#f7f7ee", color: "#1d2a24" }}>
        <div style={{ textAlign: "center", padding: 24, maxWidth: 380 }}>
          <p style={{ fontSize: 40, margin: 0 }}>🔄</p>
          <h1 style={{ fontSize: 20 }}>Setapak perlu dimuat ulang</h1>
          <p style={{ fontSize: 14, opacity: 0.75 }}>Kemungkinan ada versi baru aplikasi. Muat ulang untuk melanjutkan.</p>
          {error.digest && <p style={{ fontSize: 11, opacity: 0.6 }}>Kode: {error.digest}</p>}
          <button onClick={() => window.location.reload()} style={{ marginTop: 8, padding: "10px 18px", borderRadius: 10, border: 0, background: "#0b5a3c", color: "#fff", fontWeight: 600 }}>
            Muat ulang
          </button>
        </div>
      </body>
    </html>
  );
}
