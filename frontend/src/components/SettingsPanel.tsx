"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULT_SETTINGS, useTimer, type AmbientId, type SoundId, type TimerDisplay } from "@/lib/store";
import { playSound } from "@/lib/audio";
import { BACKGROUNDS, PHOTO_THEMES, saveCustomBg } from "@/lib/background";
import Link from "next/link";
import Image from "next/image";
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

const TIMER_DISPLAYS: { id: TimerDisplay; label: string; preview: string }[] = [
  { id: "digital", label: "Raqamli", preview: "25:00" },
  { id: "circle", label: "Doira", preview: "◯" },
  { id: "flip", label: "Flip-soat", preview: "25" },
];

const CATEGORIES = [
  { id: "timer", label: "Taymer" },
  { id: "themes", label: "Mavzular" },
  { id: "appearance", label: "Ko'rinish" },
  { id: "sound", label: "Ovozlar" },
  { id: "keyboard", label: "Klaviatura" },
  { id: "account", label: "Hisob" },
] as const;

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
  const timerDisplay = useTimer((s) => s.timerDisplay);
  const setTimerDisplay = useTimer((s) => s.setTimerDisplay);
  const fileRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]["id"]>("timer");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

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
    <dialog
      ref={dialogRef}
      aria-labelledby="settings-heading"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[50rem] overflow-hidden border-l border-white/10 bg-[var(--panel)] text-[var(--ink)] shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-sm"
    >
      <div className="flex h-full flex-col">
        <header className="flex shrink-0 items-center justify-between border-b border-white/10 py-3 pr-3 pl-4 sm:pl-6">
          <h2 id="settings-heading" className="text-xl font-semibold tracking-tight">Sozlamalar</h2>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Yopish"
            className="grid size-11 cursor-pointer place-items-center rounded-xl text-white/75 hover:bg-white/10 hover:text-white"
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col sm:grid sm:grid-cols-[12rem_minmax(0,1fr)]">
          <nav
            aria-label="Sozlamalar bo'limlari"
            className="flex shrink-0 gap-1 overflow-x-auto border-b border-white/10 bg-black/20 px-3 py-2 sm:flex-col sm:overflow-x-visible sm:overflow-y-auto sm:border-r sm:border-b-0 sm:px-0 sm:py-3"
          >
            {CATEGORIES.map(({ id, label }) => {
              const active = category === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={active ? "true" : undefined}
                  onClick={() => {
                    setCategory(id);
                    if (contentRef.current) contentRef.current.scrollTop = 0;
                  }}
                  className={`relative min-h-11 shrink-0 cursor-pointer rounded-xl px-4 text-[15px] font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)] sm:rounded-none sm:px-6 sm:text-left ${
                    active
                      ? "bg-[var(--accent)]/12 text-[var(--accent)] sm:bg-gradient-to-r sm:from-[var(--accent)]/14 sm:to-transparent"
                      : "text-white/65 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {active && <span aria-hidden="true" className="absolute inset-y-2 left-0 hidden w-[3px] rounded-r-full bg-[var(--accent)] sm:block" />}
                  {label}
                </button>
              );
            })}
          </nav>

          <div ref={contentRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6 sm:py-6">
            <div hidden={category !== "timer"} className="space-y-6">
              <Section title="Tayyor rejimlar">
                <div className="flex flex-wrap gap-2">
                  {[
                    { n: "25 / 5", f: 25, s: 5, l: 15 },
                    { n: "50 / 10", f: 50, s: 10, l: 20 },
                    { n: "52 / 17", f: 52, s: 17, l: 30 },
                    { n: "90 / 20", f: 90, s: 20, l: 30 },
                  ].map((p) => (
                    <button
                      key={p.n}
                      aria-pressed={settings.focus === p.f && settings.short === p.s && settings.long === p.l}
                      onClick={() => update({ focus: p.f, short: p.s, long: p.l })}
                      className={`min-h-11 cursor-pointer rounded-xl px-3 text-sm ${
                        settings.focus === p.f && settings.short === p.s && settings.long === p.l ? "bg-[var(--accent)] text-black" : "bg-white/10 hover:bg-white/15"
                      }`}
                    >
                      {p.n}
                    </button>
                  ))}
                </div>
              </Section>

              <Section title="Vaqt va sessiyalar">
                <div className="grid gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-5">
                  <NumberField label="Fokus vaqti" unit="daqiqa" value={settings.focus} min={1} max={180} onChange={(v) => update({ focus: v })} />
                  <NumberField label="Qisqa tanaffus" unit="daqiqa" value={settings.short} min={1} max={60} onChange={(v) => update({ short: v })} />
                  <NumberField label="Uzun tanaffus" unit="daqiqa" value={settings.long} min={1} max={90} onChange={(v) => update({ long: v })} />
                  <NumberField label="Uzun tanaffusgacha" unit="sessiya" value={settings.sessionsBeforeLong} min={1} max={12} onChange={(v) => update({ sessionsBeforeLong: v })} />
                  <NumberField label="Kunlik maqsad" unit="sessiya" value={settings.dailyGoal} min={1} max={24} onChange={(v) => update({ dailyGoal: v })} />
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
            </div>
            <div hidden={category !== "themes"} className="space-y-8">
              <div>
                <h3 className="text-xl font-semibold tracking-tight">Mavzular</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-white/60">
                  Taymer uchun fon tanlang. O&apos;zgarish darhol qo&apos;llanadi, shu panel ortida ko&apos;rib turasiz.
                </p>
              </div>

              <Section title="Qoraytirish" description="Matn yaxshi o'qilishi uchun fonni qoraytiring.">
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <Slider label="Daraja" value={settings.dim} max={0.8} onChange={(v) => update({ dim: v })} />
                </div>
              </Section>

              <Section title="Manzaralar" description="Tinchlantiruvchi suratli fonlar.">
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  {open && category === "themes" &&
                    PHOTO_THEMES.map((theme) => (
                      <ThemeCard
                        key={theme.id}
                        name={theme.name}
                        selected={settings.background === theme.id}
                        onSelect={() => update({ background: theme.id })}
                      >
                        <Image
                          src={theme.preview}
                          width={480}
                          height={300}
                          alt=""
                          unoptimized
                          className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                        />
                      </ThemeCard>
                    ))}
                </div>
              </Section>

              <Section title="Rangli fonlar" description="Yengil gradientlar, kam chalg'itadi.">
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  {BACKGROUNDS.map((background) => (
                    <ThemeCard
                      key={background.id}
                      name={background.name}
                      selected={settings.background === background.id}
                      onSelect={() => update({ background: background.id })}
                    >
                      <span aria-hidden="true" className="block size-full" style={{ background: background.css }} />
                    </ThemeCard>
                  ))}
                  <ThemeCard
                    name="O'z rasmim"
                    selected={settings.background === "custom"}
                    onSelect={() => fileRef.current?.click()}
                    dashed
                  >
                    <span aria-hidden="true" className="grid size-full place-items-center bg-black/25 text-[var(--accent)]">
                      <span className="grid justify-items-center gap-1.5">
                        <svg className="size-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 16V4m0 0L7 9m5-5 5 5M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
                        </svg>
                        <span className="text-xs font-medium text-white/55">15 MB gacha</span>
                      </span>
                    </span>
                  </ThemeCard>
                  <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
                </div>
              </Section>
            </div>
            <div hidden={category !== "appearance"} className="space-y-8">
              <Section title="Taymer ko'rinishi" description="Vaqt qanday ko'rinishda chiqishini tanlang.">
                <div className="grid grid-cols-3 gap-2">
                  {TIMER_DISPLAYS.map(({ id, label, preview }) => (
                    <button
                      key={id}
                      aria-pressed={timerDisplay === id}
                      onClick={() => setTimerDisplay(id)}
                      className={`grid min-h-20 cursor-pointer place-items-center gap-1 rounded-xl border px-1 py-2 text-sm ${
                        timerDisplay === id ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]" : "border-white/10 bg-white/5 hover:bg-white/10"
                      }`}
                    >
                      <span aria-hidden="true" className={`text-xl font-bold tabular-nums ${id === "flip" ? "rounded-md bg-black/30 px-2" : ""}`}>{preview}</span>
                      {label}
                    </button>
                  ))}
                </div>
              </Section>
            </div>
            <div hidden={category !== "sound"} className="space-y-6">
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
            </div>
            <div hidden={category !== "keyboard"} className="space-y-6">
              <Section title="Klaviatura">
                <ul className="space-y-1.5 text-sm text-white/70">
                  <li><Kbd>Space</Kbd> boshlash / pauza</li>
                  <li><Kbd>R</Kbd> qaytadan · <Kbd>S</Kbd> o&apos;tkazib yuborish · <Kbd>F</Kbd> to&apos;liq ekran</li>
                  <li><Kbd>T</Kbd> tasklar · <Kbd>G</Kbd> statistika</li>
                </ul>
              </Section>
            </div>
            <div hidden={category !== "account"} className="space-y-6">
              <AccountSection />
            </div>
          </div>
        </div>

        <footer className="shrink-0 border-t border-white/10 px-4 py-2 sm:px-6">
          <button
            type="button"
            onClick={() => {
              update({ ...DEFAULT_SETTINGS });
              setTimerDisplay("digital");
            }}
            className="min-h-11 cursor-pointer rounded-xl px-3 text-sm text-white/75 hover:bg-white/10 hover:text-white"
          >
            Standart sozlamalarga qaytarish
          </button>
        </footer>
      </div>
    </dialog>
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

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3">
        <h3 className="text-[15px] font-semibold text-[var(--ink)]">{title}</h3>
        {description && <p className="mt-0.5 text-[13px] text-white/50">{description}</p>}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function ThemeCard({
  name,
  selected,
  onSelect,
  dashed = false,
  children,
}: {
  name: string;
  selected: boolean;
  onSelect: () => void;
  dashed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`group min-w-0 cursor-pointer rounded-2xl border bg-white/[0.04] p-1.5 text-left transition-[border-color,background-color,transform] duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] active:scale-[0.98] motion-reduce:active:scale-100 ${
        selected
          ? "border-[var(--accent)] bg-[var(--accent)]/10 shadow-[0_0_0_1px_var(--accent)]"
          : `${dashed ? "border-dashed border-white/25" : "border-white/10"} hover:border-white/30 hover:bg-white/[0.07]`
      }`}
    >
      <span className="relative block aspect-[16/10] overflow-hidden rounded-xl bg-black/30">
        {children}
        {selected && (
          <span aria-hidden="true" className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-[var(--accent)] text-black shadow-md">
            <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12 4 4L19 6" />
            </svg>
          </span>
        )}
      </span>
      <span className={`block truncate px-2 pt-2.5 pb-1.5 text-sm font-medium ${selected ? "text-[var(--accent)]" : "text-white/85"}`}>{name}</span>
    </button>
  );
}

function NumberField({
  label,
  unit,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  // keep a local draft so the field can be emptied while typing
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
      <span className="col-span-2 text-sm text-white/80">{label}</span>
      <div className="flex min-w-0 items-stretch rounded-xl border border-white/10 bg-black/20">
        <button type="button" aria-label={`${label}: kamaytirish`} disabled={value <= min} onClick={() => onChange(value - 1)} className="min-h-11 min-w-11 cursor-pointer rounded-lg text-lg hover:bg-white/10 disabled:cursor-default disabled:opacity-35">−</button>
        <input
          aria-label={`${label} (${unit})`}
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
          className="min-w-0 flex-1 appearance-none rounded-md bg-transparent text-center text-base font-semibold tabular-nums [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [appearance:textfield] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
        />
        <button type="button" aria-label={`${label}: oshirish`} disabled={value >= max} onClick={() => onChange(value + 1)} className="min-h-11 min-w-11 cursor-pointer rounded-lg text-lg hover:bg-white/10 disabled:cursor-default disabled:opacity-35">+</button>
      </div>
      <span className="text-sm text-white/65">{unit}</span>
    </div>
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
        className="min-w-0 flex-1 accent-[var(--accent)]"
      />
      <span className="w-10 text-right text-xs text-white/50 tabular-nums">{Math.round(value * 100)}%</span>
    </label>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded-md border border-white/20 bg-white/10 px-1.5 py-0.5 font-mono text-xs text-white">{children}</kbd>;
}
