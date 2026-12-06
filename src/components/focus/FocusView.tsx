"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pause, Play, SkipForward, Square, Trash2, Plus, Star, Timer } from "lucide-react";
import { useFocus, PHASE_LABEL, VIDEO_SLOT_ID } from "./FocusProvider";
import { useMusic } from "@/components/music/MusicProvider";
import { PRESETS, planMinutes, youtubeEmbed, fmtClock, type FocusPlan, type FocusVideo } from "@/lib/focus";
import { addFocusVideo, deleteFocusVideo, finishFocusSession, saveFocusPlan } from "@/app/(app)/fokus/actions";

type TaskOpt = { id: string; title: string; top: boolean };
type TrackOpt = { id: string; name: string };

type Props = {
  today: string;
  tasks: TaskOpt[];
  tracks: TrackOpt[];
  videos: FocusVideo[];
  plan: FocusPlan;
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

function FocusSetup({ tasks, tracks, videos, plan: initialPlan, preselectTask, zone }: Props) {
  const f = useFocus();
  const music = useMusic();
  const [taskId, setTaskId] = useState<string>(preselectTask ?? tasks[0]?.id ?? "");
  const [trackId, setTrackId] = useState<string>("");
  const [plan, setPlan] = useState<FocusPlan>(initialPlan);
  const [amb, setAmb] = useState<string>(videos[0] ? `yt:${videos[0].id}` : "none");
  const [keepAwake, setKeepAwake] = useState(true);
  const [, start] = useTransition();

  const presetKey = PRESETS.find((x) => x.plan.focus === plan.focus && x.plan.brk === plan.brk && x.plan.cycles === plan.cycles)?.key ?? "custom";
  const total = planMinutes(plan);
  const sounds = music.items;

  function begin() {
    const task = tasks.find((t) => t.id === taskId) ?? null;
    const track = tracks.find((t) => t.id === trackId) ?? null;
    const vid = amb.startsWith("yt:") ? videos.find((v) => `yt:${v.id}` === amb) : null;
    const embed = vid ? youtubeEmbed(vid.url) : null;
    const sound = amb.startsWith("snd:") ? amb.slice(4) : null;
    f.start({
      plan,
      task: task ? { id: task.id, title: task.title } : null,
      track: track ? { id: track.id, name: track.name } : null,
      video: vid && embed ? { title: vid.title, embed } : null,
      sound,
      soundTitle: sound ? music.titleOf(sound) : null,
      keepAwake,
    });
    start(() => { saveFocusPlan(plan); });
  }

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

      <Card title="1 · Fokus pada">
        <div className="flex flex-col gap-1.5">
          {tasks.map((t) => (
            <Choice key={t.id} on={taskId === t.id} onClick={() => setTaskId(t.id)}>
              {t.top && <Star size={14} className="shrink-0 fill-[#E3A33B] text-[#E3A33B]" aria-label="Prioritas utama" />}
              <span className="truncate">{t.title}</span>
            </Choice>
          ))}
          <Choice on={taskId === ""} onClick={() => setTaskId("")}><span className="text-muted">Tanpa task tertentu</span></Choice>
          {!tasks.length && <p className="text-xs text-muted">Belum ada task hari ini. <Link href="/task" className="font-semibold text-accent">Tambah task</Link></p>}
        </div>
        {tracks.length > 0 && (
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
            Catat durasinya ke track (opsional)
            <select className="field" value={trackId} onChange={(e) => setTrackId(e.target.value)}>
              <option value="">— Tidak dicatat —</option>
              {tracks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
        )}
      </Card>

      <Card title="2 · Durasi">
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((x) => (
            <Pill key={x.key} on={presetKey === x.key} onClick={() => setPlan({ ...plan, ...x.plan })}>{x.label}</Pill>
          ))}
          <Pill on={presetKey === "custom"} onClick={() => setPlan({ ...plan, focus: plan.focus === 30 ? 45 : 30, brk: 5, cycles: 3 })}>Atur sendiri</Pill>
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
          {plan.cycles > 4 ? ` · jeda panjang ${plan.long} menit tiap 4 putaran` : ""}
        </p>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={plan.auto} onChange={(e) => setPlan({ ...plan, auto: e.target.checked })} className="size-4 accent-[var(--accent)]" />
          Lanjut otomatis antara fokus & jeda
        </label>
      </Card>

      <Card title="3 · Suasana">
        <VideoShelf videos={videos} amb={amb} setAmb={setAmb} />
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-muted">Atau suara (tetap berbunyi saat layar HP terkunci)</span>
          <div className="flex flex-wrap gap-1.5">
            <Pill on={amb === "none"} onClick={() => setAmb("none")}>Hening</Pill>
            {sounds.map((s) => (
              <Pill key={s.choice} on={amb === `snd:${s.choice}`} onClick={() => setAmb(`snd:${s.choice}`)}>{s.title}</Pill>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={keepAwake} onChange={(e) => setKeepAwake(e.target.checked)} className="size-4 accent-[var(--accent)]" />
          Layar tetap menyala selama sesi
        </label>
      </Card>

      <button type="button" onClick={begin} className="btn btn-primary min-h-14 text-base">
        <Play size={18} fill="currentColor" aria-hidden />Mulai sesi fokus
      </button>
    </div>
  );
}

function VideoShelf({ videos, amb, setAmb }: { videos: FocusVideo[]; amb: string; setAmb: (a: string) => void }) {
  const [adding, setAdding] = useState(false);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const add = () =>
    start(async () => {
      setErr(null);
      if (!youtubeEmbed(url)) return setErr("Tempel tautan video atau playlist YouTube.");
      const r = await addFocusVideo(title, url);
      if (r && "error" in r && r.error) return setErr(r.error);
      setUrl(""); setTitle(""); setAdding(false);
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-muted">Rak video YouTube</span>
      {videos.map((v) => (
        <div key={v.id} className="flex items-center gap-2">
          <Choice on={amb === `yt:${v.id}`} onClick={() => setAmb(`yt:${v.id}`)}>
            <span className="truncate">▶ {v.title}</span>
          </Choice>
          <button
            type="button"
            aria-label={`Hapus ${v.title}`}
            onClick={() => start(async () => { await deleteFocusVideo(v.id); if (amb === `yt:${v.id}`) setAmb("none"); router.refresh(); })}
            className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted"
          >
            <Trash2 size={16} aria-hidden />
          </button>
        </div>
      ))}
      {adding ? (
        <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
          <input className="field" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" inputMode="url" autoFocus />
          <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nama, mis. Study with me 2 jam" maxLength={80} />
          {err && <p className="text-xs text-neg">{err}</p>}
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary text-sm" onClick={add} disabled={pending || !url}>Simpan ke rak</button>
            <button type="button" className="btn text-sm" onClick={() => setAdding(false)}>Batal</button>
          </div>
          <p className="text-[11px] text-muted">Yang disimpan hanya tautannya; video diputar lewat pemutar resmi YouTube.</p>
        </div>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="flex min-h-10 items-center gap-2 self-start rounded-lg px-2 text-sm font-semibold text-accent">
          <Plus size={16} aria-hidden />Tambah video
        </button>
      )}
    </div>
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
      <div className="flex w-full items-center justify-between text-sm">
        <span className="font-semibold text-muted">Putaran {s.cycle}/{s.plan.cycles}</span>
        <span className="text-muted">Fokus terkumpul {Math.floor(f.focusedMs / 60_000)} mnt</span>
      </div>

      <div className="relative flex size-[260px] items-center justify-center">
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
          <span className="text-6xl font-bold tabular-nums">{fmtClock(f.remaining)}</span>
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

      {s.video ? (
        <div className="flex w-full flex-col gap-2">
          <div id={VIDEO_SLOT_ID} className="aspect-video w-full rounded-2xl bg-surface-2" />
          <div className="flex items-center justify-between text-xs text-muted">
            <span className="truncate">▶ {s.video.title}</span>
            <button type="button" onClick={f.stopVideo} className="font-semibold">Hentikan video</button>
          </div>
        </div>
      ) : s.soundTitle ? (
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
