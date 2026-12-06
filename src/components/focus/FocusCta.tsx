"use client";

import Link from "next/link";
import { Timer } from "lucide-react";
import { useFocus } from "./FocusProvider";

/** Ajakan memulai sesi fokus di Hari Ini; menonjol saat berada di zona puncak fokus. */
export function FocusCta({ zone, topTaskId }: { zone: { key: string; label: string } | null; topTaskId: string | null }) {
  const f = useFocus();
  if (f.session) return null;
  const peak = zone?.key === "fokus";
  const href = topTaskId ? `/fokus?task=${topTaskId}` : "/fokus";
  return (
    <Link
      href={href}
      className={`flex min-h-14 items-center gap-3 rounded-2xl border px-4 py-3 ${peak ? "border-accent bg-accent text-on-accent" : "border-line bg-surface"}`}
    >
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${peak ? "bg-white/15" : "bg-accent-soft text-accent"}`}>
        <Timer size={20} aria-hidden />
      </span>
      <span className="flex flex-1 flex-col">
        <span className="font-semibold">{peak ? "Kamu di puncak fokus. Mulai sesi sekarang?" : "Mulai sesi fokus"}</span>
        <span className={`text-xs ${peak ? "opacity-85" : "text-muted"}`}>
          {zone ? `Zona sekarang: ${zone.label}` : "Pomodoro dengan video atau suara pilihanmu"}
        </span>
      </span>
      <span className={`text-sm font-bold ${peak ? "" : "text-accent"}`}>Mulai ›</span>
    </Link>
  );
}
