"use client";

import { useEffect, useRef, useState } from "react";
import { useTimer, type Task } from "@/lib/store";

const clampEst = (n: number) => Math.min(20, Math.max(1, n));

export default function TasksPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const tasks = useTimer((s) => s.tasks);
  const currentTaskId = useTimer((s) => s.currentTaskId);
  const settings = useTimer((s) => s.settings);
  const { addTask, clearDoneTasks } = useTimer.getState();

  const [title, setTitle] = useState("");
  const [estimate, setEstimate] = useState(1);
  const [showDone, setShowDone] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => inputRef.current?.focus(), 50);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !(e.target as HTMLElement).closest("[data-editing]")) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(id);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const open_ = tasks.filter((t) => !t.done);
  const done = tasks.filter((t) => t.done);
  const visible = showDone ? tasks : open_;

  // rough plan for what is left: focus blocks plus the breaks between them
  const leftPomos = open_.reduce((a, t) => a + Math.max(0, t.estimate - t.spent), 0);
  const leftMin =
    leftPomos * settings.focus +
    Math.max(0, leftPomos - 1) * settings.short +
    Math.floor(Math.max(0, leftPomos - 1) / settings.sessionsBeforeLong) * (settings.long - settings.short);
  const finishAt = new Date(Date.now() + leftMin * 60_000).toLocaleTimeString("uz-UZ", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addTask(title, estimate);
    setTitle("");
    setEstimate(1);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-[8vh] backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tasklar"
        className="flex max-h-[84vh] w-full max-w-lg flex-col rounded-2xl border border-white/10 bg-[var(--panel)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-5">
          <h2 className="text-lg font-semibold">Tasklar</h2>
          <button onClick={onClose} aria-label="Yopish" className="rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {leftPomos > 0 && (
          <p className="px-5 pt-1 text-sm text-white/60">
            Qolgan: <b className="text-white">{leftPomos}</b> pomodoro · ~{leftMin >= 60 ? `${Math.floor(leftMin / 60)} soat ${leftMin % 60} daq` : `${leftMin} daq`} ·
            tugash ~{finishAt}
          </p>
        )}

        <form onSubmit={submit} className="flex gap-2 px-5 pt-4 pb-4">
          <input
            ref={inputRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Nima qilish kerak?"
            maxLength={200}
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 outline-none placeholder:text-white/35 focus:border-[var(--accent)]"
          />
          <Stepper value={estimate} onChange={setEstimate} label="Pomodoro bahosi" />
          <button
            type="submit"
            disabled={!title.trim()}
            className="rounded-xl bg-[var(--accent)] px-4 font-semibold text-black hover:brightness-110 disabled:opacity-40"
          >
            Qo&apos;shish
          </button>
        </form>

        <div className="flex-1 overflow-y-auto border-t border-white/10">
          {tasks.length === 0 ? (
            <div className="px-5 py-12 text-center text-sm text-white/50">
              Hali task yo&apos;q. Bu sessiyada nima qilmoqchisiz?
            </div>
          ) : (
            <ul className="py-2">
              {visible.map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  current={t.id === currentTaskId}
                  dragging={dragId === t.id}
                  onDragStart={() => setDragId(t.id)}
                  onDragEnd={() => setDragId(null)}
                />
              ))}
            </ul>
          )}
        </div>

        {done.length > 0 && (
          <div className="flex items-center justify-between border-t border-white/10 px-5 py-3 text-sm">
            <button onClick={() => setShowDone((v) => !v)} className="text-white/60 hover:text-white">
              {showDone ? "Bajarilganlarni yashirish" : `Bajarilganlarni ko'rsatish (${done.length})`}
            </button>
            <button onClick={clearDoneTasks} className="text-white/60 hover:text-red-300">
              Bajarilganlarni o&apos;chirish
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function TaskRow({
  task,
  current,
  dragging,
  onDragStart,
  onDragEnd,
}: {
  task: Task;
  current: boolean;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
}) {
  const { toggleTask, deleteTask, updateTask, setCurrentTask } = useTimer.getState();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.title);

  const save = () => {
    updateTask(task.id, { title: draft });
    setEditing(false);
  };

  // Pointer-based reordering: works with mouse and touch, unlike HTML5 drag and drop.
  const onHandleDown = (e: React.PointerEvent<HTMLSpanElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    onDragStart();
  };
  const onHandleMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-task-id]");
    const overId = over?.dataset.taskId;
    if (overId && overId !== task.id) useTimer.getState().moveTask(task.id, overId);
  };
  const onHandleUp = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    onDragEnd();
  };

  return (
    <li
      data-task-id={task.id}
      onClick={() => !task.done && !editing && setCurrentTask(task.id)}
      className={`group relative mx-2 flex items-center gap-3 rounded-xl px-3 py-2.5 transition ${
        current ? "bg-[var(--accent)]/12 ring-1 ring-[var(--accent)]/50" : "hover:bg-white/5"
      } ${dragging ? "bg-white/10 shadow-lg ring-1 ring-white/30" : ""} ${task.done ? "" : "cursor-pointer"}`}
    >
      <span
        onPointerDown={onHandleDown}
        onPointerMove={onHandleMove}
        onPointerUp={onHandleUp}
        onPointerCancel={onHandleUp}
        onClick={(e) => e.stopPropagation()}
        title="Sudrab tartiblash"
        className="-m-2 cursor-grab touch-none p-2 text-white/25 group-hover:text-white/50 active:cursor-grabbing"
        aria-hidden
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" />
          <circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" />
          <circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" />
        </svg>
      </span>

      <button
        role="checkbox"
        aria-checked={task.done}
        aria-label={task.done ? "Bajarilmagan deb belgilash" : "Bajarildi deb belgilash"}
        onClick={(e) => {
          e.stopPropagation();
          toggleTask(task.id);
        }}
        className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 transition ${
          task.done ? "border-[var(--accent)] bg-[var(--accent)] text-black" : "border-white/35 hover:border-white/70"
        }`}
      >
        {task.done && (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12l5 5L20 7" />
          </svg>
        )}
      </button>

      <div className="min-w-0 flex-1">
        {editing ? (
          <input
            data-editing
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            onBlur={save}
            onKeyDown={(e) => {
              if (e.key === "Enter") save();
              if (e.key === "Escape") {
                setDraft(task.title);
                setEditing(false);
              }
            }}
            maxLength={200}
            className="w-full rounded-lg border border-[var(--accent)] bg-white/5 px-2 py-1 outline-none"
          />
        ) : (
          <div
            onDoubleClick={(e) => {
              e.stopPropagation();
              if (!task.done) {
                setDraft(task.title);
                setEditing(true);
              }
            }}
            className={`truncate ${task.done ? "text-white/40 line-through" : ""}`}
            title={task.title}
          >
            {task.title}
          </div>
        )}
        <div className="mt-0.5 flex items-center gap-2 text-xs text-white/50">
          <span className="tabular-nums">
            🍅 {task.spent}/{task.estimate}
          </span>
          {current && <span className="text-[var(--accent)]">joriy</span>}
        </div>
      </div>

      {!task.done && !editing && (
        <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100" onClick={(e) => e.stopPropagation()}>
          <Stepper small value={task.estimate} onChange={(v) => updateTask(task.id, { estimate: v })} label="Baho" />
          <RowButton label="Tahrirlash" onClick={() => { setDraft(task.title); setEditing(true); }}>
            <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
          </RowButton>
          <RowButton label="O'chirish" danger onClick={() => deleteTask(task.id)}>
            <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
          </RowButton>
        </div>
      )}
      {task.done && (
        <div className="opacity-0 transition group-hover:opacity-100" onClick={(e) => e.stopPropagation()}>
          <RowButton label="O'chirish" danger onClick={() => deleteTask(task.id)}>
            <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
          </RowButton>
        </div>
      )}
    </li>
  );
}

function Stepper({ value, onChange, label, small }: { value: number; onChange: (v: number) => void; label: string; small?: boolean }) {
  const btn = `grid place-items-center text-white/70 hover:text-white ${small ? "h-7 w-6" : "h-full w-7"}`;
  return (
    <div
      className={`flex items-center rounded-xl border border-white/10 bg-white/5 ${small ? "h-7" : ""}`}
      aria-label={label}
      title={label}
    >
      <button type="button" className={btn} onClick={() => onChange(clampEst(value - 1))} aria-label="Kamaytirish">
        −
      </button>
      <span className={`min-w-5 text-center tabular-nums ${small ? "text-xs" : "text-sm"}`}>🍅{value}</span>
      <button type="button" className={btn} onClick={() => onChange(clampEst(value + 1))} aria-label="Ko'paytirish">
        +
      </button>
    </div>
  );
}

function RowButton({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`grid h-7 w-7 place-items-center rounded-lg text-white/55 hover:bg-white/10 ${danger ? "hover:text-red-300" : "hover:text-white"}`}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </button>
  );
}
