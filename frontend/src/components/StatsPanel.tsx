"use client";

import { useEffect, useMemo, useState } from "react";
import { useTimer } from "@/lib/store";
import {
  WEEKDAY_SHORT,
  bestStreak,
  currentStreak,
  dayKey,
  dayLabel,
  fmtClock,
  fmtDuration,
  lastDays,
  totalsByDay,
} from "@/lib/stats";

const PAGE = 30;

export default function StatsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const sessions = useTimer((s) => s.sessions);
  const tasks = useTimer((s) => s.tasks);
  const dailyGoal = useTimer((s) => s.settings.dailyGoal);
  const [shown, setShown] = useState(PAGE);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setShown(PAGE);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const stats = useMemo(() => {
    if (!open) return null;
    const now = Date.now();
    const byDay = totalsByDay(sessions);
    const week = lastDays(byDay, 7, now);
    const today = byDay.get(dayKey(now)) ?? { count: 0, seconds: 0 };
    return {
      now,
      today,
      week,
      weekSeconds: week.reduce((a, d) => a + d.seconds, 0),
      weekCount: week.reduce((a, d) => a + d.count, 0),
      streak: currentStreak(byDay, now),
      best: bestStreak(byDay),
    };
  }, [open, sessions]);

  // newest first, grouped by day
  const history = useMemo(() => {
    if (!open) return [];
    const titles = new Map(tasks.map((t) => [t.id, t.title]));
    const list = [...sessions].sort((a, b) => b.startedAt - a.startedAt).slice(0, shown);
    const groups: { key: string; start: number; seconds: number; items: { id: string; from: number; to: number; duration: number; task: string | null }[] }[] = [];
    for (const s of list) {
      const key = dayKey(s.startedAt);
      let g = groups[groups.length - 1];
      if (!g || g.key !== key) {
        g = { key, start: s.startedAt, seconds: 0, items: [] };
        groups.push(g);
      }
      g.seconds += s.duration;
      g.items.push({
        id: s.id,
        from: s.startedAt,
        to: s.startedAt + s.duration * 1000,
        duration: s.duration,
        task: s.taskId ? (titles.get(s.taskId) ?? "O'chirilgan task") : null,
      });
    }
    return groups;
  }, [open, sessions, tasks, shown]);

  if (!open || !stats) return null;

  const max = Math.max(...stats.week.map((d) => d.seconds), 1);
  const goalReached = stats.today.count >= dailyGoal;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-[6vh] backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Statistika"
        className="flex max-h-[88vh] w-full max-w-lg flex-col rounded-2xl border border-white/10 bg-[var(--panel)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-5">
          <h2 className="text-lg font-semibold">Statistika</h2>
          <button onClick={onClose} aria-label="Yopish" className="rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto pb-3">
          {/* headline numbers */}
          <div className="grid grid-cols-3 gap-2 px-5 pt-4">
            <Tile label="Bugun" value={`${stats.today.count}/${dailyGoal}`} sub={goalReached ? `${fmtDuration(stats.today.seconds)} · maqsad ✓` : fmtDuration(stats.today.seconds)} />
            <Tile label="Streak" value={`${stats.streak} kun`} sub={`Eng uzun: ${stats.best} kun`} />
            <Tile label="7 kun" value={fmtDuration(stats.weekSeconds)} sub={`${stats.weekCount} sessiya`} />
          </div>

          {/* last 7 days */}
          <section className="px-5 pt-5" aria-label="Oxirgi 7 kun">
            <div className="flex items-baseline justify-between">
              <h3 className="text-xs font-semibold tracking-wider text-white/50 uppercase">Oxirgi 7 kun</h3>
              <span className="text-xs text-white/40">daqiqa</span>
            </div>
            <div className="relative mt-3">
              <div className="flex h-32 items-end gap-2 border-b border-white/15" onPointerLeave={() => setHover(null)}>
                {stats.week.map((d, i) => {
                  const isToday = i === stats.week.length - 1;
                  const wd = WEEKDAY_SHORT[new Date(d.start).getDay()];
                  const label = `${dayLabel(d.start, stats.now)}: ${d.count} sessiya · ${fmtDuration(d.seconds)}`;
                  return (
                    <div
                      key={d.key}
                      tabIndex={0}
                      role="img"
                      aria-label={label}
                      onPointerEnter={() => setHover(i)}
                      onFocus={() => setHover(i)}
                      onBlur={() => setHover(null)}
                      className="relative flex h-full flex-1 cursor-default items-end justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                    >
                      {d.seconds > 0 && (
                        <div
                          className={`w-full max-w-9 rounded-t-[4px] bg-[var(--accent)] transition-opacity motion-reduce:transition-none ${hover !== null && hover !== i ? "opacity-60" : ""}`}
                          style={{ height: `${Math.max(3, (d.seconds / max) * 100)}%` }}
                        />
                      )}
                      {hover === i && (
                        <div
                          className={`pointer-events-none absolute bottom-full z-10 mb-2 rounded-lg ${
                            // keep the edge tooltips inside the panel
                            i < 2 ? "left-0" : i > stats.week.length - 3 ? "right-0" : "left-1/2 -translate-x-1/2"
                          } border border-white/10 bg-black/90 px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg`}
                        >
                          <div className="font-semibold">{dayLabel(d.start, stats.now)}</div>
                          <div className="text-white/70">
                            {d.count} sessiya · {fmtDuration(d.seconds)}
                          </div>
                        </div>
                      )}
                      <span className="sr-only">{wd}</span>
                      {isToday && <span className="sr-only">bugun</span>}
                    </div>
                  );
                })}
              </div>
              <div className="mt-1.5 flex gap-2">
                {stats.week.map((d, i) => (
                  <div key={d.key} className={`flex-1 text-center text-xs ${i === stats.week.length - 1 ? "font-semibold text-white" : "text-white/50"}`}>
                    {WEEKDAY_SHORT[new Date(d.start).getDay()]}
                    <div className="tabular-nums text-[11px] text-white/45">{d.seconds ? Math.round(d.seconds / 60) : "–"}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* history */}
          <section className="pt-5" aria-label="Sessiyalar tarixi">
            <h3 className="px-5 text-xs font-semibold tracking-wider text-white/50 uppercase">Tarix</h3>
            {history.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-white/50">Hali fokus sessiyasi yo&apos;q. Birinchi pomodoro tugagach shu yerda ko&apos;rinadi.</p>
            ) : (
              <div className="mt-2">
                {history.map((g) => (
                  <div key={g.key} className="pb-2">
                    <div className="flex items-baseline justify-between px-5 py-1.5 text-sm">
                      <span className="font-medium text-white/85">{dayLabel(g.start, stats.now)}</span>
                      <span className="text-xs text-white/45">{fmtDuration(g.seconds)}</span>
                    </div>
                    <ul>
                      {g.items.map((s) => (
                        <li key={s.id} className="mx-2 flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm hover:bg-white/5">
                          <span className="w-24 shrink-0 tabular-nums text-white/55">
                            {fmtClock(s.from)}–{fmtClock(s.to)}
                          </span>
                          <span className={`min-w-0 flex-1 truncate ${s.task ? "text-white/90" : "text-white/40 italic"}`}>{s.task ?? "Tasksiz"}</span>
                          <span className="shrink-0 tabular-nums text-white/55">{fmtDuration(s.duration)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                {sessions.length > shown && (
                  <div className="px-5 pt-1">
                    <button onClick={() => setShown((n) => n + PAGE)} className="text-sm text-white/60 hover:text-white">
                      Ko&apos;proq ko&apos;rsatish ({sessions.length - shown})
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
      <div className="text-xs text-white/50">{label}</div>
      <div className="mt-0.5 text-base leading-tight font-semibold tabular-nums sm:text-lg">{value}</div>
      <div className="mt-0.5 text-[11px] leading-tight text-white/50">{sub}</div>
    </div>
  );
}
