"use client";

import { useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { CalendarDays, Plus } from "lucide-react";
import { quickAddTask, type TaskDest } from "@/app/(app)/actions";
import { parseTaskInput } from "@/lib/parse-task";
import { addDays, formatShortDate } from "@/lib/dates";
import { describeRecurrence } from "@/lib/recurrence";

export function QuickAdd({
  today,
  autoFocus = false,
  defaultToday = false,
  top = false,
  placeholder = "Tambah task… contoh: Revisi essay besok 10.00 #lpdp !1",
  suffix = "",
  showDest = false,
  view,
}: {
  today: string;
  autoFocus?: boolean;
  defaultToday?: boolean;
  top?: boolean;
  placeholder?: string;
  /** Teks yang otomatis ditambahkan saat disimpan, mis. "besok". */
  suffix?: string;
  /** Tampilkan chip tujuan (Hari ini/Besok/Tanggal/Someday/Inbox). */
  showDest?: boolean;
  /** Tampilan yang sedang dibuka, untuk memberi tahu bila task masuk ke tempat lain. */
  view?: View;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const [saving, addSaving] = useOptimistic<string[], string>([], (list, t) => [...list, t]);
  const ref = useRef<HTMLInputElement>(null);
  const parsed = useMemo(() => (value.trim() ? parseTaskInput(suffix ? `${value} ${suffix}` : value, today) : null), [value, today, suffix]);

  // Tujuan: chip yang dipilih vs tanggal yang diketik. Yang terakhir dilakukan yang menang.
  const [dest, setDest] = useState<TaskDest>({ kind: "today" });
  const [chipKey, setChipKey] = useState<string | null>(null); // isi teks saat chip terakhir diketuk
  const [notice, setNotice] = useState<{ text: string; view: View } | null>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const typedKey = parsed ? (parsed.someday ? "someday" : parsed.due_date ?? "") : "";
  const override = chipKey !== null && chipKey === typedKey;
  const effective: TaskDest =
    showDest && typedKey && !override ? typedDest(parsed!.someday, parsed!.due_date, today) : dest;
  const pick = (d: TaskDest) => { setDest(d); setChipKey(typedKey); };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!value.trim()) return;
    const v = suffix ? `${value} ${suffix}` : value;
    setValue("");
    start(async () => {
      addSaving(parseTaskInput(v, today).title);
      const res = await quickAddTask(v, showDest ? { top, today, dest: effective, override } : { defaultToday, top, today });
      if (res?.error) {
        setError(res.error);
        setValue(value);
      } else {
        setError(null);
        setChipKey(null);
        if (showDest && view) {
          const to = viewOf(effective, today);
          // Di tab Semua, task yang bukan someday langsung terlihat.
          const visible = to === view || (view === "semua" && to !== "someday");
          setNotice(visible ? null : { text: `Ditambahkan ke ${VIEW_LABEL[to]}`, view: to === "tanpa" ? "semua" : to });
        }
      }
      ref.current?.focus();
    });
  }

  const chips: { text: string; cls: string }[] = [];
  if (parsed) {
    if (showDest) {
      // Tanggal tampil di chip tujuan; jam tetap ditampilkan di sini.
      if (parsed.due_time) chips.push({ text: `Jam ${parsed.due_time}`, cls: "bg-[#e7f1fb] text-[#2b5c8a]" });
    }
    else if (parsed.due_date) chips.push({ text: formatShortDate(parsed.due_date, today) + (parsed.due_time ? ` ${parsed.due_time}` : ""), cls: "bg-[#e7f1fb] text-[#2b5c8a]" });
    else if (parsed.due_time) chips.push({ text: parsed.due_time, cls: "bg-[#e7f1fb] text-[#2b5c8a]" });
    parsed.labels.forEach((l) => chips.push({ text: `#${l}`, cls: "bg-accent-soft text-accent" }));
    if (parsed.priority < 4) chips.push({ text: `Prioritas ${parsed.priority}`, cls: "bg-[#fbebeb] text-[#9b3226]" });
    const r = describeRecurrence(parsed.recurrence);
    if (r) chips.push({ text: r, cls: "bg-sidebar text-ink-2" });
    if (parsed.someday && !showDest) chips.push({ text: "Someday", cls: "bg-sidebar text-ink-2" });
  }

  return (
    <form
      onSubmit={submit}
      className="card relative flex flex-col gap-2 px-3.5 py-2.5 focus-within:border-accent focus-within:ring-4 focus-within:ring-accent-soft"
    >
      <label className="flex items-center gap-2.5">
        <Plus size={18} className="shrink-0 text-accent" aria-hidden />
        <span className="sr-only">Tambah task cepat</span>
        <input
          ref={ref}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus={autoFocus}
          placeholder={placeholder}
          className="min-h-10 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
        />
        {value && (
          <button className="btn btn-primary min-h-9 shrink-0 px-3 text-sm">
            Simpan
          </button>
        )}
      </label>
      {showDest && (
        <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Tujuan task">
          {DEST_CHIPS.map((c) => {
            const on = effective.kind === c.kind && (c.kind !== "date" || !!effective.date);
            return (
              <button
                key={c.kind}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  if (c.kind === "date") {
                    const el = dateRef.current;
                    if (el) { try { el.showPicker(); } catch { el.focus(); el.click(); } }
                  } else pick({ kind: c.kind });
                }}
                className={`flex min-h-8 items-center gap-1 rounded-full border px-2.5 text-xs ${on ? "border-accent bg-accent font-semibold text-on-accent" : "border-line text-ink-2"}`}
              >
                {c.kind === "date" && <CalendarDays size={13} aria-hidden />}
                {c.kind === "date" && on && effective.date ? formatShortDate(effective.date, today) : c.label}
              </button>
            );
          })}
          <input
            ref={dateRef}
            type="date"
            min={today}
            tabIndex={-1}
            aria-hidden
            className="pointer-events-none absolute size-0 opacity-0"
            onChange={(e) => e.target.value && pick(quickDest(e.target.value, today))}
          />
        </div>
      )}
      {notice && (
        <p className="flex items-center gap-2 text-xs text-muted" role="status">
          ✓ {notice.text}
          <Link href={`/task?v=${notice.view}`} className="font-semibold text-accent">Lihat</Link>
          <button type="button" onClick={() => setNotice(null)} className="ml-auto text-muted" aria-label="Tutup">×</button>
        </p>
      )}
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted">Terbaca:</span>
          {chips.map((c) => (
            <span key={c.text} className={`rounded-md px-2 py-0.5 font-semibold ${c.cls}`}>{c.text}</span>
          ))}
        </div>
      )}
      {saving.map((t, i) => (
        <div key={i} className="flex items-center gap-3 py-1 text-sm text-muted" aria-live="polite">
          <span className="size-[18px] shrink-0 animate-pulse rounded-[6px] border-[1.5px] border-line" />
          <span className="flex-1">{t}</span>
          <span className="text-xs">menyimpan…</span>
        </div>
      ))}
      {error && <p className="text-xs text-neg">{error}</p>}
    </form>
  );
}

type View = "semua" | "hari-ini" | "tanpa" | "mendatang" | "someday";
const VIEW_LABEL: Record<View, string> = { semua: "Semua", "hari-ini": "Hari ini", tanpa: "Tanpa tanggal", mendatang: "Mendatang", someday: "Someday" };

const DEST_CHIPS: { kind: TaskDest["kind"]; label: string }[] = [
  { kind: "today", label: "Hari ini" },
  { kind: "tomorrow", label: "Besok" },
  { kind: "date", label: "Pilih tanggal" },
  { kind: "someday", label: "Someday" },
  { kind: "inbox", label: "Tanpa tanggal" },
];

/** Tanggal pilihan → chip yang paling pas. */
function quickDest(date: string, today: string): TaskDest {
  if (date <= today) return { kind: "today" };
  if (date === addDays(today, 1)) return { kind: "tomorrow" };
  return { kind: "date", date };
}

function typedDest(someday: boolean, date: string | null, today: string): TaskDest {
  if (someday) return { kind: "someday" };
  return date ? quickDest(date, today) : { kind: "inbox" };
}

/** Tujuan → tab Task tempat task itu akan terlihat. */
function viewOf(d: TaskDest, today: string): View {
  if (d.kind === "someday") return "someday";
  if (d.kind === "inbox") return "tanpa";
  if (d.kind === "today" || (d.kind === "date" && d.date! <= today)) return "hari-ini";
  return "mendatang";
}
