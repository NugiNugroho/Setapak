"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pause, Play, SkipForward, Square, Trash2, Plus, Star, Timer, Pencil } from "lucide-react";
import { useFocus, PHASE_LABEL, VIDEO_SLOT_ID } from "./FocusProvider";
import { useMusic } from "@/components/music/MusicProvider";
import { DEFAULT_PLAN, PRESETS, planLabel, planMinutes, youtubeEmbed, fmtClock, type FocusPlan, type FocusPreset } from "@/lib/focus";
import { deleteFocusPreset, finishFocusSession, saveFocusPreset } from "@/app/(app)/fokus/actions";

type TaskOpt = { id: string; title: string; top: boolean };
type TrackOpt = { id: string; name: string };

type Props = {
  today: string;
  tasks: TaskOpt[];
  tracks: TrackOpt[];
  presets: FocusPreset[];
  preselectTask: string | null;
  zone: { key: string; label: string; hint: string } | null;
};

export function FocusView(p: Props) {
  const f = useFocus();
  if (!f.session) return <FocusSetup {...p} />;
  if (f.session.phase === "done") return <FocusSummary today={p.today} />;
  return <FocusRun />;
}

// ---------------------------------------------------------------- Persiapan

const LAST_KEY = "setapak.focus.last";

function FocusSetup({ tasks, tracks, presets, preselectTask, zone }: Props) {
  const f = useFocus();
  const music = useMusic();
  const router = useRouter();
  const [presetId, setPresetId] = useState<string>(presets[0]?.id ?? "");
  const [editing, setEditing] = useState<FocusPreset | "new" | null>(null);
  const [taskId, setTaskId] = useState<string>(preselectTask ?? tasks[0]?.id ?? "");
  const [trackId, setTrackId] = useState<string>("");
  const [showTasks, setShowTasks] = useState(!!preselectTask);

  // Ingat preferensi terakhir yang dipakai di perangkat ini.
  useEffect(() => {
    try {
      const last = localStorage.getItem(LAST_KEY);
      if (last && presets.some((p) => p.id === last)) setPresetId(last);
    } catch {}
  }, [presets]);

  const preset = presets.find((p) => p.id === presetId) ?? presets[0];

  function begin() {
    if (!preset) return;
    const task = tasks.find((t) => t.id === taskId) ?? null;
    const track = tracks.find((t) => t.id === trackId) ?? null;
    const embed = preset.videoUrl ? youtubeEmbed(preset.videoUrl) : null;
    const sound = embed ? null : preset.sound ?? null;
    try { localStorage.setItem(LAST_KEY, preset.id); } catch {}
    f.start({
      plan: preset.plan,
      task: task ? { id: task.id, title: task.title } : null,
      track: track ? { id: track.id, name: track.name } : null,
      video: embed ? { title: preset.videoTitle || preset.name, embed } : null,
      sound,
      soundTitle: sound ? music.titleOf(sound) : null,
      keepAwake: preset.keepAwake !== false,
    });
  }

  if (editing) {
    return (
      <PresetEditor
        initial={editing === "new" ? null : editing}
        onDone={(id) => { setEditing(null); if (id) setPresetId(id); router.refresh(); }}
      />
    );
  }

  const selectedTask = tasks.find((t) => t.id === taskId);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <header className="flex flex-col gap-1">
        <span className="text-xs font-bold tracking-wide text-accent uppercase">Sesi Fokus</span>
        <h1 className="text-2xl font-bold tracking-tight">Siapkan satu langkah yang dalam</h1>
        {zone && (
          <p className={`mt-1 rounded-xl px-3 py-2 text-sm ${zone.key === "fokus" ? "bg-accent-soft text-accent" : "bg-surface-2 text-ink-2"}`}>
            Sekarang zona <b>{zone.label}</b>
            {zone.key === "fokus" ? " — waktu terbaikmu untuk kerja berat." : ` — ${zone.hint.toLowerCase()}.`}
          </p>
        )}
      </header>

      <Card title="1 · Pilih preferensi sesi">
        <div className="flex flex-col gap-2">
          {presets.map((p) => {
            const on = preset?.id === p.id;
            return (
              <div key={p.id} className={`flex items-center gap-2 rounded-xl border p-1 pl-3 ${on ? "border-accent bg-accent-soft" : "border-line"}`}>
                <button type="button" aria-pressed={on} onClick={() => setPresetId(p.id)} className="flex min-h-12 min-w-0 flex-1 flex-col items-start justify-center text-left">
                  <span className="truncate font-semibold">{p.name}</span>
                  <span className="truncate text-xs text-muted">{planLabel(p.plan)} · {ambienceLabel(p, music.titleOf)}</span>
                </button>
                <button type="button" onClick={() => setEditing(p)} aria-label={`Ubah ${p.name}`} className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted">
                  <Pencil size={16} aria-hidden />
                </button>
              </div>
            );
          })}
          <button type="button" onClick={() => setEditing("new")} className="flex min-h-11 items-center gap-2 self-start rounded-lg px-2 text-sm font-semibold text-accent">
            <Plus size={16} aria-hidden />Buat preferensi baru
          </button>
        </div>
      </Card>

      <Card title="2 · Kerjakan apa? (opsional)">
        {!showTasks ? (
          <button type="button" onClick={() => setShowTasks(true)} className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line px-3 text-left text-sm">
            <span className="truncate">{selectedTask ? <>{selectedTask.top && "⭐ "}{selectedTask.title}</> : <span className="text-muted">Tanpa task tertentu</span>}</span>
            <span className="shrink-0 text-xs font-semibold text-accent">Ganti</span>
          </button>
        ) : (
          <div className="flex flex-col gap-1.5">
            {tasks.map((t) => (
              <Choice key={t.id} on={taskId === t.id} onClick={() => { setTaskId(t.id); setShowTasks(false); }}>
                {t.top && <Star size={14} className="shrink-0 fill-[#E3A33B] text-[#E3A33B]" aria-label="Prioritas utama" />}
                <span className="truncate">{t.title}</span>
              </Choice>
            ))}
            <Choice on={taskId === ""} onClick={() => { setTaskId(""); setShowTasks(false); }}><span className="text-muted">Tanpa task tertentu</span></Choice>
            {!tasks.length && <p className="text-xs text-muted">Belum ada task hari ini. <Link href="/task" className="font-semibold text-accent">Tambah task</Link></p>}
          </div>
        )}
        {tracks.length > 0 && (
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
            Catat durasinya ke langkah (yang diukur)
            <select className="field" value={trackId} onChange={(e) => setTrackId(e.target.value)}>
              <option value="">— Tidak dicatat —</option>
              {tracks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
        )}
      </Card>

      <button type="button" onClick={begin} disabled={!preset} className="btn btn-primary min-h-14 flex-col gap-0 text-base">
        <span className="flex items-center gap-2"><Play size={18} fill="currentColor" aria-hidden />Mulai sesi fokus</span>
        {preset && <span className="text-xs font-normal opacity-85">{preset.name} · {planLabel(preset.plan)}{preset.videoUrl ? " · ▶ video diputar" : ""}</span>}
      </button>
    </div>
  );
}

function ambienceLabel(p: FocusPreset, titleOf: (c: string) => string) {
  if (p.videoUrl) return `▶ ${p.videoTitle || "Video YouTube"}`;
  if (p.sound) return `♪ ${titleOf(p.sound)}`;
  return "Hening";
}

/** Buat/ubah preferensi: nama, durasi, dan suasana (video YouTube ATAU suara). */
function PresetEditor({ initial, onDone }: { initial: FocusPreset | null; onDone: (savedId?: string) => void }) {
  const music = useMusic();
  const [name, setName] = useState(initial?.name ?? "");
  const [plan, setPlan] = useState<FocusPlan>(initial?.plan ?? DEFAULT_PLAN);
  const [mode, setMode] = useState<"video" | "suara" | "hening">(initial?.videoUrl ? "video" : initial?.sound ? "suara" : "video");
  const [url, setUrl] = useState(initial?.videoUrl ?? "");
  const [videoTitle, setVideoTitle] = useState(initial?.videoTitle ?? "");
  const [sound, setSound] = useState(initial?.sound ?? music.items[0]?.choice ?? "amb:rain");
  const [keepAwake, setKeepAwake] = useState(initial?.keepAwake !== false);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const presetKey = PRESETS.find((x) => x.plan.focus === plan.focus && x.plan.brk === plan.brk && x.plan.cycles === plan.cycles)?.key ?? "custom";
  const total = planMinutes(plan);
  const urlOk = !url || !!youtubeEmbed(url);

  const save = () =>
    start(async () => {
      setErr(null);
      if (mode === "video" && !youtubeEmbed(url)) return setErr("Tempel tautan video atau playlist YouTube yang valid.");
      const r = await saveFocusPreset({
        id: initial?.id ?? "",
        name: name || (mode === "video" ? videoTitle || "Sesi + video" : PRESETS.find((x) => x.key === presetKey)?.label ?? "Sesi fokus"),
        plan,
        videoUrl: mode === "video" ? url : null,
        videoTitle: mode === "video" ? videoTitle : null,
        sound: mode === "suara" ? sound : null,
        keepAwake,
      });
      if (r && "error" in r && r.error) return setErr(r.error);
      onDone(r && "id" in r ? r.id : undefined);
    });

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold">{initial ? "Ubah preferensi" : "Preferensi baru"}</h1>
        <button type="button" onClick={() => onDone()} className="btn text-sm">Batal</button>
      </header>

      <Card title="Nama">
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={50} placeholder="mis. Pomodoro + Study with me" autoFocus />
      </Card>

      <Card title="Durasi">
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((x) => (
            <Pill key={x.key} on={presetKey === x.key} onClick={() => setPlan({ ...plan, ...x.plan })}>{x.label}</Pill>
          ))}
          <Pill on={presetKey === "custom"} onClick={() => setPlan({ ...plan, focus: 30, brk: 5, cycles: 3 })}>Atur sendiri</Pill>
        </div>
        {presetKey === "custom" && (
          <div className="grid grid-cols-3 gap-2">
            <Num label="Fokus (mnt)" value={plan.focus} min={5} max={180} onChange={(v) => setPlan({ ...plan, focus: v })} />
            <Num label="Jeda (mnt)" value={plan.brk} min={1} max={60} onChange={(v) => setPlan({ ...plan, brk: v })} />
            <Num label="Putaran" value={plan.cycles} min={1} max={12} onChange={(v) => setPlan({ ...plan, cycles: v })} />
          </div>
        )}
        <p className="text-xs text-muted">
          Total ± {Math.floor(total / 60) ? `${Math.floor(total / 60)} jam ` : ""}{total % 60 ? `${total % 60} menit` : ""} · fokus {plan.focus * plan.cycles} menit
        </p>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={plan.auto} onChange={(e) => setPlan({ ...plan, auto: e.target.checked })} className="size-4 accent-[var(--accent)]" />
          Lanjut otomatis antara fokus & jeda
        </label>
      </Card>

      <Card title="Suasana">
        <div className="flex flex-wrap gap-1.5" role="radiogroup">
          <Pill on={mode === "video"} onClick={() => setMode("video")}>▶ Video YouTube</Pill>
          <Pill on={mode === "suara"} onClick={() => setMode("suara")}>♪ Suara</Pill>
          <Pill on={mode === "hening"} onClick={() => setMode("hening")}>Hening</Pill>
        </div>
        {mode === "video" && (
          <div className="flex flex-col gap-2">
            <input className="field" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Tempel tautan YouTube, mis. https://youtu.be/…" inputMode="url" />
            {!urlOk && <p className="text-xs text-neg">Itu bukan tautan video/playlist YouTube.</p>}
            <input className="field" value={videoTitle} onChange={(e) => setVideoTitle(e.target.value)} maxLength={80} placeholder="Judul video (opsional), mis. Study with me 2 jam" />
            <p className="text-xs text-muted">Video diputar otomatis lengkap dengan suaranya saat sesi dimulai, lewat pemutar resmi YouTube. Di HP, video berhenti bila layar dikunci.</p>
          </div>
        )}
        {mode === "suara" && (
          <div className="flex flex-wrap gap-1.5">
            {music.items.map((s) => (
              <Pill key={s.choice} on={sound === s.choice} onClick={() => setSound(s.choice)}>{s.title}</Pill>
            ))}
          </div>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={keepAwake} onChange={(e) => setKeepAwake(e.target.checked)} className="size-4 accent-[var(--accent)]" />
          Layar tetap menyala selama sesi
        </label>
      </Card>

      {err && <p className="text-sm text-neg" role="alert">{err}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={save} disabled={pending} className="btn btn-primary flex-1">{pending ? "Menyimpan…" : "Simpan preferensi"}</button>
        {initial && <DeletePreset id={initial.id} onDone={() => onDone()} />}
      </div>
    </div>
  );
}

function DeletePreset({ id, onDone }: { id: string; onDone: () => void }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(async () => { await deleteFocusPreset(id); onDone(); })}
      className="btn text-sm text-neg"
      aria-label="Hapus preferensi"
    >
      <Trash2 size={16} aria-hidden />Hapus
    </button>
  );
}

// ---------------------------------------------------------------- Berjalan

function FocusRun() {
  const f = useFocus();
  const s = f.session!;
  const total = (s.phase === "focus" ? s.plan.focus : s.phase === "long" ? s.plan.long : s.plan.brk) * 60_000;
  const progress = 1 - f.remaining / total;
  const paused = !s.endsAt;
  const isBreak = s.phase !== "focus";
  const R = 112;
  const C = 2 * Math.PI * R;

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-6">
      {s.video && (
        <div className="flex w-full flex-col gap-1.5">
          <div id={VIDEO_SLOT_ID} className="aspect-video w-full rounded-2xl bg-black/80" />
          <div className="flex items-center justify-between gap-3 text-xs text-muted">
            <span className="truncate">▶ {s.video.title} · kalau belum berputar, ketuk ▶ di video</span>
            <button type="button" onClick={f.stopVideo} className="shrink-0 font-semibold">Hentikan video</button>
          </div>
        </div>
      )}

      <div className="flex w-full items-center justify-between text-sm">
        <span className="font-semibold text-muted">Putaran {s.cycle}/{s.plan.cycles}</span>
        <span className="text-muted">Fokus terkumpul {Math.floor(f.focusedMs / 60_000)} mnt</span>
      </div>

      <div className={`relative flex items-center justify-center ${s.video ? "size-[200px]" : "size-[260px]"}`}>
        <svg viewBox="0 0 260 260" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="130" cy="130" r={R} fill="none" stroke="var(--line-soft)" strokeWidth="12" />
          <circle
            cx="130" cy="130" r={R} fill="none" strokeWidth="12" strokeLinecap="round"
            stroke={isBreak ? "#F2A65A" : "var(--accent)"}
            strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(1, Math.max(0, progress)))}
            style={{ transition: "stroke-dashoffset 1s linear" }}
          />
        </svg>
        <div className="flex flex-col items-center gap-1" role="timer" aria-live="off">
          <span className={`text-sm font-bold tracking-wide uppercase ${isBreak ? "text-[#C46A0B]" : "text-accent"}`}>{PHASE_LABEL[s.phase]}</span>
          <span className={`font-bold tabular-nums ${s.video ? "text-5xl" : "text-6xl"}`}>{fmtClock(f.remaining)}</span>
          {s.waiting && <span className="text-xs text-muted">Siap saat kamu siap</span>}
          {paused && !s.waiting && <span className="text-xs text-muted">Dijeda</span>}
        </div>
      </div>

      {s.task && (
        <p className="max-w-md text-center text-lg font-semibold">
          {isBreak ? "Setelah jeda: " : ""}{s.task.title}
        </p>
      )}
      {isBreak && <p className="-mt-3 text-sm text-muted">Berdiri, minum air, lihat jauh sebentar. Jangan buka media sosial dulu.</p>}

      <div className="flex items-center gap-3">
        <button type="button" onClick={f.finish} className="btn size-12 rounded-full px-0" aria-label="Akhiri sesi" title="Akhiri sesi">
          <Square size={18} aria-hidden />
        </button>
        <button
          type="button"
          onClick={paused ? f.resume : f.pause}
          className="flex size-16 items-center justify-center rounded-full bg-accent text-on-accent shadow-lg active:scale-95"
          aria-label={paused ? "Lanjutkan" : "Jeda"}
        >
          {paused ? <Play size={26} fill="currentColor" className="ml-1" aria-hidden /> : <Pause size={26} fill="currentColor" aria-hidden />}
        </button>
        <button type="button" onClick={f.skip} className="btn size-12 rounded-full px-0" aria-label={isBreak ? "Lewati jeda" : "Lewati ke jeda"} title={isBreak ? "Lewati jeda" : "Lewati ke jeda"}>
          <SkipForward size={18} aria-hidden />
        </button>
      </div>

      {s.video ? null : s.soundTitle ? (
        <p className="text-sm text-muted">Suasana: {s.soundTitle} · atur lewat tombol musik di pojok</p>
      ) : null}

      <p className="text-center text-xs text-muted">Kamu boleh pindah halaman; sesi tetap berjalan dan bisa dibuka lagi dari tombol <Timer size={12} className="inline" aria-hidden /> di bawah.</p>
    </div>
  );
}

// ---------------------------------------------------------------- Ringkasan

function FocusSummary({ today }: { today: string }) {
  const f = useFocus();
  const s = f.session!;
  const minutes = Math.round(f.focusedMs / 60_000);
  const [logTrack, setLogTrack] = useState(!!s.track);
  const [completeTask, setCompleteTask] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const cyclesDone = Math.min(s.plan.cycles, Math.floor(f.focusedMs / (s.plan.focus * 60_000)));

  const save = () =>
    start(async () => {
      const r = await finishFocusSession({
        startedAt: s.startedAt,
        focusMin: minutes,
        cycles: cyclesDone,
        plan: s.plan,
        taskId: s.task?.id ?? null,
        trackId: s.track?.id ?? null,
        ambience: s.video?.title ?? s.soundTitle ?? null,
        logTrack,
        completeTask,
        today,
      });
      if (r && "error" in r && r.error) return setErr(r.error);
      f.clear();
      router.refresh();
    });

  return (
    <div className="mx-auto flex max-w-md flex-col gap-5">
      <div className="onb-step card flex flex-col items-center gap-2 p-6 text-center">
        <span className="text-4xl" aria-hidden>{minutes >= 25 ? "🎉" : "👣"}</span>
        <h1 className="text-2xl font-bold">{minutes >= 1 ? `Kamu fokus ${minutes} menit` : "Sesi diakhiri"}</h1>
        <p className="text-sm text-muted">
          {minutes >= 25 ? "Langkah yang dalam. Jejakmu makin panjang." : minutes >= 1 ? "Sedikit tetap dihitung. Besok lanjut lagi." : "Tidak apa-apa, mulai lagi kapan pun siap."}
        </p>
      </div>

      {minutes >= 1 && (
        <div className="card flex flex-col gap-3 p-5">
          {s.task && (
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" checked={completeTask} onChange={(e) => setCompleteTask(e.target.checked)} className="mt-0.5 size-5 accent-[var(--accent)]" />
              <span>Tandai <b>{s.task.title}</b> selesai</span>
            </label>
          )}
          {s.track && (
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" checked={logTrack} onChange={(e) => setLogTrack(e.target.checked)} className="mt-0.5 size-5 accent-[var(--accent)]" />
              <span>Catat {minutes} menit ke track <b>{s.track.name}</b></span>
            </label>
          )}
          {!s.task && !s.track && <p className="text-sm text-muted">Sesi ini akan tersimpan di riwayat fokusmu.</p>}
        </div>
      )}

      {err && <p className="text-sm text-neg">{err}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={minutes >= 1 ? save : f.clear} disabled={pending} className="btn btn-primary flex-1">{pending ? "Menyimpan…" : minutes >= 1 ? "Simpan" : "Tutup"}</button>
        <button type="button" onClick={f.clear} className="btn">Buang</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- UI kecil

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card flex flex-col gap-3 p-5">
      <h2 className="text-sm font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border px-3 text-left text-sm ${on ? "border-accent bg-accent-soft font-semibold" : "border-line"}`}
    >
      {children}
    </button>
  );
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-9 rounded-full border px-3 text-xs ${on ? "border-accent bg-accent font-semibold text-on-accent" : "border-line text-ink-2"}`}
    >
      {children}
    </button>
  );
}

function Num({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
      {label}
      <input type="number" inputMode="numeric" min={min} max={max} value={value} className="field" onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))} />
    </label>
  );
}
