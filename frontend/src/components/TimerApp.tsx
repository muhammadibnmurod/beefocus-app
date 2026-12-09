"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { durationOf, isToday, secondsLeft, useTimer, type Mode } from "@/lib/store";
import { playSound, setAmbient } from "@/lib/audio";
import { BACKGROUNDS, PHOTO_THEMES, loadCustomBg } from "@/lib/background";
import { startSync } from "@/lib/sync";
import SettingsPanel from "./SettingsPanel";
import TasksPanel from "./TasksPanel";
import StatsPanel from "./StatsPanel";
import { ConfirmDialog } from "./ConfirmDialog";

const MODE_LABEL: Record<Mode, string> = { focus: "Fokus", short: "Qisqa tanaffus", long: "Uzun tanaffus" };
const MODE_ORDER: Mode[] = ["focus", "short", "long"];

const fmt = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

const fmtMinutes = (sec: number) => {
  const m = Math.round(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)} soat ${m % 60} daq` : `${m} daq`;
};

function notify(title: string, body: string) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    new Notification(title, { body, silent: true });
  } catch {
    /* some platforms only allow notifications from a service worker */
  }
}

export default function TimerApp() {
  const t = useTimer();
  const { settings, mode, status } = t;
  const [, setNow] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingMode, setPendingMode] = useState<Mode | null>(null);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const currentTask = t.tasks.find((x) => x.id === t.currentTaskId && !x.done) ?? null;
  const [customBg, setCustomBg] = useState<string | null>(null);
  const completing = useRef(false);

  const left = secondsLeft(t);
  const total = durationOf(settings, mode);
  const progress = total > 0 ? 1 - left / total : 0;

  // background sync with the server (does nothing until logged in)
  useEffect(() => startSync(), []);

  // re-render a few times a second while running
  useEffect(() => {
    if (status !== "running") return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [status]);

  // session finished
  useEffect(() => {
    if (status !== "running" || left > 0 || completing.current) return;
    completing.current = true;
    const s = useTimer.getState().settings;
    const finished = useTimer.getState().complete();
    playSound(s.sound, s.volume);
    if (s.notifications) {
      notify(
        finished === "focus" ? "Fokus tugadi" : "Tanaffus tugadi",
        finished === "focus" ? "Dam olish vaqti." : "Ishga qaytamiz.",
      );
    }
    completing.current = false;
  }, [status, left]);

  // tab title
  useEffect(() => {
    document.title = status === "idle" ? "Fokus" : `${status === "paused" ? "⏸ " : ""}${fmt(left)} · ${MODE_LABEL[mode]}`;
  }, [left, mode, status]);

  // custom background
  useEffect(() => {
    if (settings.background !== "custom") return;
    let url: string | null = null;
    loadCustomBg().then((blob) => {
      if (blob) {
        url = URL.createObjectURL(blob);
        setCustomBg(url);
      }
    });
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [settings.background]);

  // ambient sound needs a user gesture before audio can start
  useEffect(() => {
    const apply = () => setAmbient(settings.ambient, settings.ambientVolume);
    if (settings.ambient === "none") {
      apply();
      return;
    }
    if (navigator.userActivation?.hasBeenActive) apply();
    window.addEventListener("pointerdown", apply, { once: true });
    return () => window.removeEventListener("pointerdown", apply);
  }, [settings.ambient, settings.ambientVolume]);

  const toggle = useCallback(() => {
    const s = useTimer.getState();
    if (s.status === "running") s.pause();
    else {
      if (s.settings.notifications && typeof Notification !== "undefined" && Notification.permission === "default") {
        void Notification.requestPermission();
      }
      s.start();
    }
  }, []);

  const askReset = useCallback(() => {
    const s = useTimer.getState();
    if (s.status === "idle") return;
    setConfirmReset(true);
  }, []);

  const closeStats = useCallback(() => setStatsOpen(false), []);

  const fullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen();
  }, []);

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable]") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (settingsOpen || confirmReset || pendingMode || tasksOpen || statsOpen) return;
      if (e.code === "Space" && !el.closest("button, a")) {
        e.preventDefault();
        toggle();
      } else if (e.key === "r" || e.key === "R") askReset();
      else if (e.key === "s" || e.key === "S") useTimer.getState().skip();
      else if (e.key === "f" || e.key === "F") fullscreen();
      else if (e.key === "t" || e.key === "T") {
        e.preventDefault();
        setTasksOpen(true);
      } else if (e.key === "g" || e.key === "G") {
        e.preventDefault();
        setStatsOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, askReset, fullscreen, settingsOpen, confirmReset, pendingMode, tasksOpen, statsOpen]);

  const today = t.sessions.filter((s) => isToday(s.startedAt));
  const todaySeconds = today.reduce((a, s) => a + s.duration, 0);
  const preset = BACKGROUNDS.find((b) => b.id === settings.background) ?? BACKGROUNDS[0];
  const photoTheme = PHOTO_THEMES.find((theme) => theme.id === settings.background);
  const photoUrl = settings.background === "custom" ? customBg : photoTheme?.image;
  const bgStyle = photoUrl
    ? { background: `var(--canvas) url("${photoUrl}") center / cover no-repeat` }
    : { background: preset.css };

  return (
    <div className="relative isolate flex h-dvh flex-col overflow-y-auto text-[var(--ink)]">
      <div className="absolute inset-0 -z-20" style={bgStyle} />
      <div className="absolute inset-0 -z-10 bg-black transition-opacity" style={{ opacity: settings.dim }} />

      <header className="flex items-center justify-between px-5 py-4 sm:px-8">
        <div className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <span className="inline-block h-3 w-3 rounded-full bg-[var(--accent)]" />
          Fokus
        </div>
        <div className="flex items-center gap-2">
          <IconButton label="Statistika (G)" onClick={() => setStatsOpen(true)}>
            <path d="M4 20h16M7 16v-5M12 16V6M17 16v-8" />
          </IconButton>
          <IconButton label="To'liq ekran (F)" onClick={fullscreen}>
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          </IconButton>
          <IconButton label="Sozlamalar" onClick={() => setSettingsOpen(true)}>
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
          </IconButton>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4 py-8">
        <button
          onClick={() => setTasksOpen(true)}
          title="Tasklar (T)"
          className="group mb-8 flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-center transition hover:bg-white/10"
        >
          {currentTask ? (
            <>
              <span className="truncate text-xl font-semibold sm:text-2xl">{currentTask.title}</span>
              <span className="shrink-0 text-sm text-white/55 tabular-nums">
                🍅 {currentTask.spent}/{currentTask.estimate}
              </span>
            </>
          ) : (
            <span className="text-xl font-semibold text-white/70 group-hover:text-white sm:text-2xl">Nima ustida ishlaymiz?</span>
          )}
          <svg className="shrink-0 text-white/40 group-hover:text-white/80" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M4 6h16M4 12h10M4 18h7M17 15v6M14 18h6" />
          </svg>
        </button>

        <div role="tablist" className="flex max-w-full gap-1 rounded-2xl border border-white/15 bg-black/35 p-1">
          {MODE_ORDER.map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => {
                if (m === mode) return;
                if (status === "idle") t.setMode(m);
                else setPendingMode(m);
              }}
              className={`min-h-11 cursor-pointer rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors sm:px-5 sm:text-sm ${
                mode === m ? "bg-[var(--accent)] text-black" : "text-white/75 hover:text-white"
              }`}
            >
              {MODE_LABEL[m]}
            </button>
          ))}
        </div>

        <div className="mt-6 flex items-center gap-2">
          {Array.from({ length: settings.sessionsBeforeLong }).map((_, i) => (
            <span
              key={i}
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${i < t.cycleCount ? "bg-[var(--accent)]" : "bg-white/25"}`}
            />
          ))}
          <span className="ml-1 text-sm text-white/75 tabular-nums" aria-label={`Sikl: ${t.cycleCount} / ${settings.sessionsBeforeLong}`}>
            {t.cycleCount}/{settings.sessionsBeforeLong}
          </span>
        </div>

        {t.timerDisplay === "circle" ? (
          <div className="relative mt-4 grid aspect-square w-[min(52vw,15rem)] place-items-center">
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-full"
              style={{
                background: `conic-gradient(var(--accent) ${Math.max(0, Math.min(1, progress)) * 100}%, rgb(255 255 255 / 18%) 0)`,
                maskImage: "radial-gradient(farthest-side, transparent calc(100% - 5px), black calc(100% - 4px))",
              }}
            />
            <span className="font-display text-[clamp(1.75rem,8vw,3.75rem)] font-bold tabular-nums">{fmt(left)}</span>
          </div>
        ) : (
          <>
            <div className={`mt-4 select-none whitespace-nowrap font-display leading-none font-black tabular-nums ${
              t.timerDisplay === "flip"
                ? "flex items-center gap-[clamp(0.5rem,1.5vw,1rem)] text-[clamp(2rem,15vw,10rem)]"
                : "text-[clamp(2.75rem,17vw,12rem)] tracking-[-0.065em] drop-shadow-[0_4px_24px_rgba(0,0,0,0.35)]"
            }`}>
              {t.timerDisplay === "flip" ? (
                <>
                  <span className="sr-only">{fmt(left)}</span>
                  {fmt(left).split(":").map((part, index) => (
                    <span key={index} aria-hidden="true" className="relative rounded-xl border border-white/10 bg-[var(--panel)] px-[clamp(0.75rem,2.5vw,2rem)] py-[clamp(1rem,2.5vw,2rem)] shadow-lg after:absolute after:inset-x-0 after:top-1/2 after:border-t after:border-black/40">
                      {part}
                    </span>
                  ))}
                </>
              ) : fmt(left)}
            </div>

            <div className="mt-6 h-1 w-72 max-w-[80vw] overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${progress * 100}%` }} />
            </div>
          </>
        )}

        <div className="mt-10 flex items-center gap-3">
          <IconButton label="Qaytadan (R)" onClick={askReset} disabled={status === "idle"}>
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
          </IconButton>
          <button
            onClick={toggle}
            className="min-w-40 cursor-pointer rounded-2xl bg-[var(--accent)] px-8 py-4 text-lg font-semibold text-black shadow-lg shadow-black/30 transition hover:brightness-110 motion-safe:active:scale-[0.98]"
          >
            {status === "running" ? "Pauza" : status === "paused" ? "Davom etish" : "Boshlash"}
          </button>
          <IconButton label="O'tkazib yuborish (S)" onClick={() => t.skip()}>
            <path d="M5 4l10 8-10 8V4zM19 5v14" />
          </IconButton>
        </div>
      </main>

      <footer className="flex shrink-0 justify-center px-4 pb-6 text-sm text-white/70">
        <button
          onClick={() => setStatsOpen(true)}
          title="Statistika (G)"
          className="cursor-pointer rounded-full bg-black/30 px-4 py-2 backdrop-blur transition hover:bg-black/45 hover:text-white"
        >
          Bugun: <b className="text-white">{today.length}</b>/{settings.dailyGoal} sessiya · {fmtMinutes(todaySeconds)}
        </button>
      </footer>

      <TasksPanel open={tasksOpen} onClose={() => setTasksOpen(false)} />
      <StatsPanel open={statsOpen} onClose={closeStats} />
      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} onCustomBg={setCustomBg} />
      <ConfirmDialog
        open={confirmReset}
        title="Taymer qaytadan boshlansinmi?"
        body="Joriy sessiyadagi vaqt hisobga olinmaydi."
        confirmLabel="Qaytadan"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          t.reset();
          setConfirmReset(false);
        }}
      />
      <ConfirmDialog
        open={pendingMode !== null}
        title={`${pendingMode ? MODE_LABEL[pendingMode] : ""} rejimiga o'tilsinmi?`}
        body="Joriy sessiya to'xtatiladi va hisobga olinmaydi."
        confirmLabel="O'tish"
        onCancel={() => setPendingMode(null)}
        onConfirm={() => {
          if (pendingMode) t.setMode(pendingMode);
          setPendingMode(null);
        }}
      />
    </div>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="grid h-12 w-12 cursor-pointer place-items-center rounded-full bg-white/10 text-white/85 backdrop-blur transition hover:bg-white/20 hover:text-white disabled:cursor-default disabled:opacity-35 disabled:hover:bg-white/10"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </button>
  );
}
