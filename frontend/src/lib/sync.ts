// Background sync between the local store (localStorage, always the source the UI reads)
// and the Django API. Local changes are queued in an outbox and sent when the server is
// reachable; then the server state is pulled back. Without login nothing is sent.

import { create } from "zustand";
import { ApiError, NetworkError, api, getAuth, onAuthChange } from "./api";
import { useTimer, type Session, type Settings, type Task } from "./store";

type Op =
  | { k: "settings" }
  | { k: "task"; id: string }
  | { k: "del"; id: string }
  | { k: "order" }
  | { k: "session"; s: Session };

type Phase = "idle" | "syncing" | "offline" | "error";

interface SyncState {
  username: string | null;
  phase: Phase;
  lastSync: number | null;
  pending: number;
}

export const useSync = create<SyncState>(() => ({ username: null, phase: "idle", lastSync: null, pending: 0 }));

const OUTBOX_KEY = "fokus-outbox";
const CURSOR_KEY = "fokus-sessions-cursor"; // newest server `syncedAt` we have pulled

let outbox: Op[] = [];
const inflight = new Set<Op>();
let applyingRemote = false;
let outboxLoaded = false;

// Read the outbox from localStorage once per page load. Reloading it later (StrictMode runs
// startSync twice) would swap in copies of ops already in flight, and they would be sent twice.
function loadOutbox() {
  if (outboxLoaded) return;
  outboxLoaded = true;
  try {
    outbox = JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? "[]");
  } catch {
    outbox = [];
  }
  useSync.setState({ pending: outbox.length });
}

function saveOutbox() {
  localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox));
  useSync.setState({ pending: outbox.length });
}

// Ops already being sent are left alone: a change made meanwhile needs its own op.
const queued = (pred: (o: Op) => boolean) => outbox.some((o) => !inflight.has(o) && pred(o));

function enqueue(op: Op) {
  loadOutbox();
  switch (op.k) {
    case "settings":
      if (queued((o) => o.k === "settings")) return;
      break;
    case "task":
      if (queued((o) => o.k === "task" && o.id === op.id)) return;
      break;
    case "del":
      outbox = outbox.filter((o) => inflight.has(o) || !(o.k === "task" && o.id === op.id));
      break;
    case "order":
      // keep it after the task upserts it refers to
      outbox = outbox.filter((o) => inflight.has(o) || o.k !== "order");
      break;
  }
  outbox.push(op);
  saveOutbox();
}

// ---------- sending ----------

const taskBody = (t: Task, order: number) => ({ ...t, order, doneAt: t.doneAt ?? null });

let flushing: Promise<void> | null = null;

function flush(): Promise<void> {
  if (flushing) return flushing;
  // Clear `flushing` in a .finally() on the promise, not inside the async body: when there is
  // nothing to send the body finishes synchronously, before the assignment below, and the
  // finished promise would stay cached forever (every later flush() would send nothing).
  flushing = (async () => {
    while (getAuth()) {
      const batch = outbox.filter((o) => !inflight.has(o));
      if (!batch.length) break;
      const first = batch[0];
      // consecutive sessions go in one request
      let ops: Op[] = [first];
      if (first.k === "session") {
        const end = batch.findIndex((o) => o.k !== "session");
        ops = batch.slice(0, Math.min(end < 0 ? batch.length : end, 200));
      }
      ops.forEach((o) => inflight.add(o));
      try {
        await send(ops);
      } catch (e) {
        const retryable = e instanceof NetworkError || (e instanceof ApiError && (e.status === 401 || e.status >= 500));
        if (retryable) throw e;
        // the server refused this change (bad data); drop it so the queue does not get stuck
        console.warn("[sync] o'zgarish rad etildi", ops, e);
      } finally {
        ops.forEach((o) => inflight.delete(o));
      }
      outbox = outbox.filter((o) => !ops.includes(o));
      saveOutbox();
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

async function send(ops: Op[]) {
  const st = useTimer.getState();
  const op = ops[0];
  switch (op.k) {
    case "settings":
      await api("/settings/", { method: "PUT", body: st.settings });
      return;
    case "task": {
      const i = st.tasks.findIndex((t) => t.id === op.id);
      if (i < 0) return; // deleted meanwhile; a "del" op follows
      await api(`/tasks/${encodeURIComponent(op.id)}/`, { method: "PUT", body: taskBody(st.tasks[i], i) });
      return;
    }
    case "del":
      await api(`/tasks/${encodeURIComponent(op.id)}/`, { method: "DELETE" });
      return;
    case "order":
      await api("/tasks/reorder/", { method: "POST", body: { ids: st.tasks.map((t) => t.id) } });
      return;
    case "session":
      await api("/sessions/", { method: "POST", body: ops.map((o) => (o as Extract<Op, { k: "session" }>).s) });
      return;
  }
}

// ---------- pulling ----------

type RemoteTask = Task & { order: number };
type RemoteSession = Session & { syncedAt: number };

const sameTask = (a: Task, b: Task) =>
  a.title === b.title && a.done === b.done && a.estimate === b.estimate && a.spent === b.spent &&
  a.createdAt === b.createdAt && (a.doneAt ?? null) === (b.doneAt ?? null);

async function pull() {
  const cursor = Number(localStorage.getItem(CURSOR_KEY)) || 0;
  const [remoteSettings, remoteTasks, remoteSessions] = await Promise.all([
    api<Settings & { updatedAt: number }>("/settings/").catch((e) => {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }),
    api<RemoteTask[]>("/tasks/"),
    api<RemoteSession[]>(`/sessions/${cursor ? `?syncedAfter=${cursor}` : ""}`),
  ]);

  if (!remoteSettings) {
    // first device for this account: the server takes our settings
    enqueue({ k: "settings" });
    await flush();
  }

  // something changed locally while we were fetching; the next sync will pick it up
  if (outbox.length) return;

  applyingRemote = true;
  try {
    const st = useTimer.getState();

    if (remoteSettings) {
      const { updatedAt: _ignored, ...incoming } = remoteSettings;
      void _ignored;
      // a custom background image lives only in this browser's IndexedDB
      if (incoming.background === "custom" && st.settings.background !== "custom") incoming.background = st.settings.background;
      const changed = (Object.keys(incoming) as (keyof Settings)[]).some((k) => incoming[k] !== st.settings[k]);
      if (changed) st.updateSettings(incoming);
    }

    const local = new Map(st.tasks.map((t) => [t.id, t]));
    const tasks: Task[] = [...remoteTasks]
      .sort((a, b) => a.order - b.order)
      .map(({ order: _o, ...t }) => {
        void _o;
        const mine = local.get(t.id);
        return mine && sameTask(mine, t) ? mine : t;
      });
    const sameList = tasks.length === st.tasks.length && tasks.every((t, i) => t === st.tasks[i]);
    if (!sameList) {
      const cur = tasks.find((t) => t.id === st.currentTaskId && !t.done);
      useTimer.setState({ tasks, currentTaskId: cur ? cur.id : (tasks.find((t) => !t.done)?.id ?? null) });
    }

    if (remoteSessions.length) {
      const known = new Set(st.sessions.map((s) => s.id));
      const fresh = remoteSessions
        .filter((s) => !known.has(s.id))
        .map(({ syncedAt: _s, ...s }) => {
          void _s;
          return s;
        });
      if (fresh.length) {
        const sessions = [...useTimer.getState().sessions, ...fresh].sort((a, b) => a.startedAt - b.startedAt).slice(-2000);
        useTimer.setState({ sessions });
      }
      localStorage.setItem(CURSOR_KEY, String(Math.max(cursor, ...remoteSessions.map((s) => s.syncedAt))));
    }
  } finally {
    applyingRemote = false;
  }
}

// ---------- orchestration ----------

let running: Promise<void> | null = null;
let again = false;

/** Send queued changes, then pull the server state. Safe to call often. */
export function syncNow(): Promise<void> {
  if (!getAuth()) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    useSync.setState({ phase: "syncing" });
    try {
      await flush();
      await pull();
      useSync.setState({ phase: "idle", lastSync: Date.now() });
    } catch (e) {
      useSync.setState({ phase: e instanceof NetworkError ? "offline" : "error" });
      if (!(e instanceof NetworkError)) console.warn("[sync]", e);
    } finally {
      running = null;
      if (again) {
        again = false;
        void syncNow();
      }
    }
  })();
  return running;
}

/** After logging in on this browser: upload everything stored locally (ids keep it idempotent). */
export function importLocal() {
  const st = useTimer.getState();
  st.tasks.forEach((t) => enqueue({ k: "task", id: t.id }));
  if (st.tasks.length) enqueue({ k: "order" });
  st.sessions.forEach((s) => enqueue({ k: "session", s }));
}

let flushTimer: ReturnType<typeof setTimeout> | undefined;
function scheduleFlush() {
  clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    useSync.setState({ phase: "syncing" });
    flush()
      .then(() => useSync.setState({ phase: "idle", lastSync: Date.now() }))
      .catch((e) => useSync.setState({ phase: e instanceof NetworkError ? "offline" : "error" }));
  }, 1500);
}

/** Turn local store changes into outbox ops. */
function watchStore() {
  return useTimer.subscribe((next, prev) => {
    if (applyingRemote || !getAuth()) return;
    let dirty = false;

    if (next.settings !== prev.settings) {
      enqueue({ k: "settings" });
      dirty = true;
    }

    if (next.tasks !== prev.tasks) {
      const before = new Map(prev.tasks.map((t) => [t.id, t]));
      const after = new Set(next.tasks.map((t) => t.id));
      for (const t of next.tasks) if (before.get(t.id) !== t) enqueue({ k: "task", id: t.id });
      for (const t of prev.tasks) if (!after.has(t.id)) enqueue({ k: "del", id: t.id });
      const common = (list: Task[], other: Set<string>) => list.filter((t) => other.has(t.id)).map((t) => t.id).join();
      if (common(prev.tasks, after) !== common(next.tasks, new Set(before.keys()))) enqueue({ k: "order" });
      dirty = true;
    }

    if (next.sessions !== prev.sessions) {
      const known = new Set(prev.sessions.map((s) => s.id));
      for (const s of next.sessions) if (!known.has(s.id)) enqueue({ k: "session", s });
      dirty = true;
    }

    if (dirty) scheduleFlush();
  });
}

/** Start background sync. Returns a cleanup function. */
export function startSync() {
  loadOutbox();
  useSync.setState({ username: getAuth()?.username ?? null });

  const unwatch = watchStore();
  const unauth = onAuthChange((a) => {
    useSync.setState({ username: a?.username ?? null });
    if (!a) {
      outbox = [];
      saveOutbox();
      localStorage.removeItem(CURSOR_KEY);
      useSync.setState({ phase: "idle", lastSync: null });
    }
  });

  const onVisible = () => document.visibilityState === "visible" && void syncNow();
  const onOnline = () => void syncNow();
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("online", onOnline);
  const id = setInterval(() => document.visibilityState === "visible" && void syncNow(), 60_000);

  void syncNow();

  return () => {
    unwatch();
    unauth();
    clearTimeout(flushTimer);
    clearInterval(id);
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("online", onOnline);
  };
}
