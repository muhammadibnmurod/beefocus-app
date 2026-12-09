import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Mode = "focus" | "short" | "long";
export type Status = "idle" | "running" | "paused";
export type SoundId = "bell" | "chime" | "digital" | "soft" | "none";
export type AmbientId = "none" | "white" | "pink" | "brown";

export interface Settings {
  focus: number; // minutes
  short: number;
  long: number;
  sessionsBeforeLong: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  dailyGoal: number;
  sound: SoundId;
  volume: number; // 0..1
  notifications: boolean;
  background: string; // preset id or "custom"
  dim: number; // 0..0.8
  ambient: AmbientId;
  ambientVolume: number;
}

export interface Session {
  id: string;
  mode: Mode;
  startedAt: number;
  duration: number; // seconds
  taskId?: string | null;
}

export interface Task {
  id: string;
  title: string;
  done: boolean;
  estimate: number; // planned pomodoros
  spent: number; // finished pomodoros
  createdAt: number;
  doneAt?: number | null;
}

export type TimerDisplay = "digital" | "circle" | "flip";

interface State {
  timerDisplay: TimerDisplay;
  setTimerDisplay: (display: TimerDisplay) => void;
  settings: Settings;
  mode: Mode;
  status: Status;
  endAt: number | null; // ms timestamp while running
  remaining: number; // seconds, valid when idle/paused
  cycleCount: number; // focus sessions finished in current cycle
  sessions: Session[];
  tasks: Task[];
  currentTaskId: string | null;

  addTask: (title: string, estimate: number) => void;
  updateTask: (id: string, patch: Partial<Pick<Task, "title" | "estimate">>) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  moveTask: (fromId: string, toId: string) => void;
  clearDoneTasks: () => void;
  setCurrentTask: (id: string | null) => void;

  start: () => void;
  pause: () => void;
  reset: () => void;
  setMode: (m: Mode) => void;
  skip: () => void;
  complete: () => Mode; // returns the mode that just finished
  updateSettings: (patch: Partial<Settings>) => void;
}

export const DEFAULT_SETTINGS: Settings = {
  focus: 25,
  short: 5,
  long: 15,
  sessionsBeforeLong: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  dailyGoal: 8,
  sound: "bell",
  volume: 0.7,
  notifications: true,
  background: "night",
  dim: 0.35,
  ambient: "none",
  ambientVolume: 0.4,
};

export const durationOf = (s: Settings, m: Mode) =>
  Math.round((m === "focus" ? s.focus : m === "short" ? s.short : s.long) * 60);

export const secondsLeft = (st: Pick<State, "status" | "endAt" | "remaining">, now = Date.now()) =>
  st.status === "running" && st.endAt ? Math.max(0, Math.ceil((st.endAt - now) / 1000)) : st.remaining;

const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

export const useTimer = create<State>()(
  persist(
    (set, get) => {
      const nextMode = (finished: Mode, cycleCount: number): Mode => {
        if (finished !== "focus") return "focus";
        return cycleCount % get().settings.sessionsBeforeLong === 0 ? "long" : "short";
      };

      const goTo = (mode: Mode, autoStart: boolean, cycleCount: number) => {
        const dur = durationOf(get().settings, mode);
        set({
          mode,
          cycleCount,
          remaining: dur,
          status: autoStart ? "running" : "idle",
          endAt: autoStart ? Date.now() + dur * 1000 : null,
        });
      };

      return {
        timerDisplay: "digital",
        setTimerDisplay: (timerDisplay) => set({ timerDisplay }),
        settings: DEFAULT_SETTINGS,
        mode: "focus",
        status: "idle",
        endAt: null,
        remaining: DEFAULT_SETTINGS.focus * 60,
        cycleCount: 0,
        sessions: [],
        tasks: [],
        currentTaskId: null,

        addTask: (title, estimate) => {
          const t = title.trim();
          if (!t) return;
          const task: Task = { id: uid(), title: t, done: false, estimate, spent: 0, createdAt: Date.now() };
          const s = get();
          set({
            tasks: [...s.tasks, task],
            // the first open task becomes the current one automatically
            currentTaskId: s.currentTaskId ?? task.id,
          });
        },

        updateTask: (id, patch) => {
          set({
            tasks: get().tasks.map((t) =>
              t.id === id ? { ...t, ...patch, title: (patch.title ?? t.title).trim() || t.title } : t,
            ),
          });
        },

        toggleTask: (id) => {
          const s = get();
          const tasks = s.tasks.map((t) =>
            t.id === id ? { ...t, done: !t.done, doneAt: t.done ? null : Date.now() } : t,
          );
          const task = tasks.find((t) => t.id === id);
          let currentTaskId = s.currentTaskId;
          if (task?.done && currentTaskId === id) {
            // move on to the next open task
            currentTaskId = tasks.find((t) => !t.done)?.id ?? null;
          }
          set({ tasks, currentTaskId });
        },

        deleteTask: (id) => {
          const s = get();
          const tasks = s.tasks.filter((t) => t.id !== id);
          set({
            tasks,
            currentTaskId: s.currentTaskId === id ? (tasks.find((t) => !t.done)?.id ?? null) : s.currentTaskId,
          });
        },

        moveTask: (fromId, toId) => {
          if (fromId === toId) return;
          const tasks = [...get().tasks];
          const from = tasks.findIndex((t) => t.id === fromId);
          const to = tasks.findIndex((t) => t.id === toId);
          if (from < 0 || to < 0) return;
          const [item] = tasks.splice(from, 1);
          tasks.splice(to, 0, item);
          set({ tasks });
        },

        clearDoneTasks: () => {
          set({ tasks: get().tasks.filter((t) => !t.done) });
        },

        setCurrentTask: (id) => set({ currentTaskId: id }),

        start: () => {
          const s = get();
          if (s.status === "running") return;
          set({ status: "running", endAt: Date.now() + s.remaining * 1000 });
        },

        pause: () => {
          const s = get();
          if (s.status !== "running") return;
          set({ status: "paused", remaining: secondsLeft(s), endAt: null });
        },

        reset: () => {
          const s = get();
          set({ status: "idle", endAt: null, remaining: durationOf(s.settings, s.mode) });
        },

        setMode: (mode) => {
          set({ mode, status: "idle", endAt: null, remaining: durationOf(get().settings, mode) });
        },

        skip: () => {
          const s = get();
          const cycle = s.mode === "focus" ? s.cycleCount + 1 : s.mode === "long" ? 0 : s.cycleCount;
          goTo(nextMode(s.mode, cycle), false, cycle);
        },

        complete: () => {
          const s = get();
          const finished = s.mode;
          let cycle = s.cycleCount;
          if (finished === "focus") {
            cycle += 1;
            const dur = durationOf(s.settings, "focus");
            const taskId = s.tasks.some((t) => t.id === s.currentTaskId) ? s.currentTaskId : null;
            const session: Session = {
              id: uid(),
              mode: "focus",
              startedAt: Date.now() - dur * 1000,
              duration: dur,
              taskId,
            };
            set({
              // keep the last ~2000 sessions locally
              sessions: [...s.sessions, session].slice(-2000),
              tasks: taskId ? s.tasks.map((t) => (t.id === taskId ? { ...t, spent: t.spent + 1 } : t)) : s.tasks,
            });
          } else if (finished === "long") {
            cycle = 0;
          }
          const next = nextMode(finished, cycle);
          const auto = next === "focus" ? s.settings.autoStartFocus : s.settings.autoStartBreaks;
          goTo(next, auto, cycle);
          return finished;
        },

        updateSettings: (patch) => {
          const s = get();
          const settings = { ...s.settings, ...patch };
          const timingChanged = (["focus", "short", "long"] as const).some((k) => k in patch);
          set({
            settings,
            ...(timingChanged && s.status === "idle" ? { remaining: durationOf(settings, s.mode) } : {}),
          });
        },
      };
    },
    {
      name: "fokus-timer",
      version: 1,
      partialize: (s) => ({
        timerDisplay: s.timerDisplay,
        settings: s.settings,
        mode: s.mode,
        status: s.status,
        endAt: s.endAt,
        remaining: s.remaining,
        cycleCount: s.cycleCount,
        sessions: s.sessions,
        tasks: s.tasks,
        currentTaskId: s.currentTaskId,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        return { ...current, ...p, settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) } };
      },
    },
  ),
);

export const isToday = (ts: number) => {
  const d = new Date(ts);
  const n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
};
