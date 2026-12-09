"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULT_SETTINGS, useTimer, type AmbientId, type SoundId } from "@/lib/store";
import { playSound } from "@/lib/audio";
import { BACKGROUNDS, saveCustomBg } from "@/lib/background";
import Link from "next/link";
import { logout } from "@/lib/api";
import { syncNow, useSync } from "@/lib/sync";

const SOUNDS: { id: SoundId; name: string }[] = [
  { id: "bell", name: "Qo'ng'iroq" },
  { id: "chime", name: "Chime" },
  { id: "soft", name: "Yumshoq" },
  { id: "digital", name: "Raqamli" },
  { id: "none", name: "Ovozsiz" },
];

const AMBIENTS: { id: AmbientId; name: string }[] = [
  { id: "none", name: "O'chiq" },
  { id: "white", name: "Oq shovqin" },
  { id: "pink", name: "Pushti (yomg'ir)" },
  { id: "brown", name: "Jigarrang (shovqinli)" },
];

export default function SettingsPanel({
  open,
  onClose,
  onCustomBg,
}: {
  open: boolean;
  onClose: () => void;
  onCustomBg: (url: string) => void;
}) {
  const settings = useTimer((s) => s.settings);
  const update = useTimer((s) => s.updateSettings);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const onFile = async (file?: File) => {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      alert("Rasm 15 MB dan kichik bo'lsin.");
      return;
    }
    await saveCustomBg(file);
    onCustomBg(URL.createObjectURL(file));
    update({ background: "custom" });
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-black/50 transition-opacity ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={onClose}
      />
      <aside
        aria-label="Sozlamalar"
        aria-hidden={!open}
        inert={!open}
        className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-white/10 bg-[var(--panel)] shadow-2xl transition-transform duration-300 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="text-lg font-semibold">Sozlamalar</h2>
          <button onClick={onClose} aria-label="Yopish" className="rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="flex-1 space-y-8 overflow-y-auto px-6 py-6">
          <AccountSection />

          <Section title="Taymer (daqiqa)">
            <div className="grid grid-cols-3 gap-3">
              <NumberField label="Fokus" value={settings.focus} min={1} max={180} onChange={(v) => update({ focus: v })} />
              <NumberField label="Qisqa" value={settings.short} min={1} max={60} onChange={(v) => update({ short: v })} />
              <NumberField label="Uzun" value={settings.long} min={1} max={90} onChange={(v) => update({ long: v })} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {[
                { n: "25 / 5", f: 25, s: 5, l: 15 },
                { n: "50 / 10", f: 50, s: 10, l: 20 },
                { n: "52 / 17", f: 52, s: 17, l: 30 },
                { n: "90 / 20", f: 90, s: 20, l: 30 },
              ].map((p) => (
                <button
                  key={p.n}
                  onClick={() => update({ focus: p.f, short: p.s, long: p.l })}
                  className={`rounded-full px-3 py-1.5 text-sm ${
                    settings.focus === p.f && settings.short === p.s ? "bg-[var(--accent)] text-black" : "bg-white/10 hover:bg-white/15"
                  }`}
                >
                  {p.n}
                </button>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <NumberField
                label="Uzun tanaffusgacha"
                value={settings.sessionsBeforeLong}
                min={1}
                max={12}
                onChange={(v) => update({ sessionsBeforeLong: v })}
              />
              <NumberField label="Kunlik maqsad" value={settings.dailyGoal} min={1} max={24} onChange={(v) => update({ dailyGoal: v })} />
            </div>
          </Section>

          <Section title="Avtomatika">
            <Toggle label="Tanaffusni avtomatik boshlash" checked={settings.autoStartBreaks} onChange={(v) => update({ autoStartBreaks: v })} />
            <Toggle label="Fokusni avtomatik boshlash" checked={settings.autoStartFocus} onChange={(v) => update({ autoStartFocus: v })} />
            <Toggle
              label="Brauzer bildirishnomalari"
              checked={settings.notifications}
              onChange={(v) => {
                update({ notifications: v });
                if (v && typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission();
              }}
            />
          </Section>

          <Section title="Tugash ovozi">
            <div className="flex flex-wrap gap-2">
              {SOUNDS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    update({ sound: s.id });
                    playSound(s.id, settings.volume);
                  }}
                  className={`rounded-full px-3 py-1.5 text-sm ${
                    settings.sound === s.id ? "bg-[var(--accent)] text-black" : "bg-white/10 hover:bg-white/15"
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
            <Slider
              label="Balandlik"
              value={settings.volume}
              onChange={(v) => update({ volume: v })}
              onCommit={(v) => playSound(settings.sound, v)}
            />
          </Section>

          <Section title="Fon">
            <div className="grid grid-cols-3 gap-2">
              {BACKGROUNDS.map((b) => (
                <button
                  key={b.id}
                  onClick={() => update({ background: b.id })}
                  className={`aspect-video rounded-xl border-2 text-xs font-medium ${
                    settings.background === b.id ? "border-[var(--accent)]" : "border-transparent hover:border-white/30"
                  }`}
                  style={{ background: b.css }}
                >
                  {b.name}
                </button>
              ))}
              <button
                onClick={() => fileRef.current?.click()}
                className={`aspect-video rounded-xl border-2 border-dashed text-xs font-medium ${
                  settings.background === "custom" ? "border-[var(--accent)]" : "border-white/25 hover:border-white/50"
                }`}
              >
                + O&apos;z rasmim
              </button>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
            </div>
            <Slider label="Xiralashtirish" value={settings.dim} max={0.8} onChange={(v) => update({ dim: v })} />
          </Section>

          <Section title="Fon ovozi">
            <div className="flex flex-wrap gap-2">
              {AMBIENTS.map((a) => (
                <button
                  key={a.id}
                  onClick={() => update({ ambient: a.id })}
                  className={`rounded-full px-3 py-1.5 text-sm ${
                    settings.ambient === a.id ? "bg-[var(--accent)] text-black" : "bg-white/10 hover:bg-white/15"
                  }`}
                >
                  {a.name}
                </button>
              ))}
            </div>
            {settings.ambient !== "none" && (
              <Slider label="Balandlik" value={settings.ambientVolume} onChange={(v) => update({ ambientVolume: v })} />
            )}
          </Section>

          <Section title="Klaviatura">
            <ul className="space-y-1.5 text-sm text-white/70">
              <li><Kbd>Space</Kbd> boshlash / pauza</li>
              <li><Kbd>R</Kbd> qaytadan · <Kbd>S</Kbd> o&apos;tkazib yuborish · <Kbd>F</Kbd> to&apos;liq ekran</li>
              <li><Kbd>T</Kbd> tasklar · <Kbd>G</Kbd> statistika</li>
            </ul>
          </Section>

          <button
            onClick={() => update({ ...DEFAULT_SETTINGS })}
            className="w-full rounded-xl bg-white/5 py-2.5 text-sm text-white/70 hover:bg-white/10"
          >
            Standart sozlamalarga qaytarish
          </button>
        </div>
      </aside>
    </>
  );
}

function AccountSection() {
  const { username, phase, lastSync, pending } = useSync();

  if (!username) {
    return (
      <Section title="Hisob">
        <p className="text-sm text-white/60">Ma&apos;lumotlar faqat shu brauzerda saqlanyapti.</p>
        <Link href="/login" className="inline-block rounded-full bg-[var(--accent)] px-4 py-1.5 text-sm font-medium text-black">
          Kirish
        </Link>
      </Section>
    );
  }

  const time = lastSync ? new Date(lastSync).toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit", hour12: false }) : null;
  const statusText =
    phase === "syncing"
      ? "Sinxronlanmoqda…"
      : phase === "offline"
        ? `Server bilan aloqa yo'q${pending ? `, ${pending} ta o'zgarish kutmoqda` : ""}`
        : phase === "error"
          ? "Sinxronlashda xato bo'ldi"
          : time
            ? `Sinxronlandi ${time}`
            : "Hali sinxronlanmagan";

  return (
    <Section title="Hisob">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm">
            <b>{username}</b>
          </p>
          <p className={`text-xs ${phase === "offline" || phase === "error" ? "text-amber-300" : "text-white/50"}`}>{statusText}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            onClick={() => void syncNow()}
            disabled={phase === "syncing"}
            className="rounded-full bg-white/10 px-3 py-1.5 text-sm hover:bg-white/15 disabled:opacity-50"
          >
            Sinxronlash
          </button>
          <button onClick={logout} className="rounded-full bg-white/10 px-3 py-1.5 text-sm hover:bg-white/15">
            Chiqish
          </button>
        </div>
      </div>
    </Section>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-3 text-xs font-semibold tracking-wider text-white/50 uppercase">{title}</h3>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  // keep a local draft so the field can be emptied while typing
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);

  return (
    <label className="block">
      <span className="text-xs text-white/60">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          const v = Math.round(Number(e.target.value));
          if (e.target.value !== "" && v >= min && v <= max) onChange(v);
        }}
        onBlur={() => {
          const v = Math.round(Number(draft));
          const clamped = draft === "" || !Number.isFinite(v) ? value : Math.min(max, Math.max(min, v));
          onChange(clamped);
          setDraft(String(clamped));
        }}
        className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-lg tabular-nums outline-none focus:border-[var(--accent)]"
      />
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4">
      <span className="text-sm">{label}</span>
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-[var(--accent)]" : "bg-white/20"}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </label>
  );
}

function Slider({
  label,
  value,
  max = 1,
  onChange,
  onCommit,
}: {
  label: string;
  value: number;
  max?: number;
  onChange: (v: number) => void;
  onCommit?: (v: number) => void;
}) {
  return (
    <label className="flex items-center gap-3">
      <span className="w-28 shrink-0 text-sm text-white/70">{label}</span>
      <input
        type="range"
        min={0}
        max={max}
        step={0.01}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={(e) => onCommit?.(Number((e.target as HTMLInputElement).value))}
        className="flex-1 accent-[var(--accent)]"
      />
      <span className="w-10 text-right text-xs text-white/50 tabular-nums">{Math.round(value * 100)}%</span>
    </label>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded-md border border-white/20 bg-white/10 px-1.5 py-0.5 font-mono text-xs text-white">{children}</kbd>;
}
