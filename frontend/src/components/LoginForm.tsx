"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError, NetworkError, getAuth, login } from "@/lib/api";
import { importLocal } from "@/lib/sync";

export default function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const current = getAuth();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(username.trim(), password);
      // send what this browser already has; the timer page syncs it on load
      importLocal();
      router.replace("/");
    } catch (err) {
      if (err instanceof NetworkError) setError("Serverga ulanib bo'lmadi. Backend ishlayaptimi?");
      else if (err instanceof ApiError && err.status === 401) setError("Login yoki parol noto'g'ri.");
      else setError("Kutilmagan xato. Qaytadan urinib ko'ring.");
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#0b0f19] px-4">
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[var(--panel)] p-6 shadow-2xl">
        <h1 className="text-xl font-semibold">Kirish</h1>
        <p className="mt-1 text-sm text-white/60">
          Kirsangiz, tasklar, sessiyalar va sozlamalar serverda saqlanadi va boshqa qurilmada ham ko&apos;rinadi.
        </p>

        {current && (
          <p className="mt-4 rounded-xl bg-white/5 px-3 py-2 text-sm text-white/70">
            Hozir <b className="text-white">{current.username}</b> sifatida kirgansiz.
          </p>
        )}

        <form onSubmit={submit} className="mt-5 space-y-3">
          <label className="block">
            <span className="text-xs text-white/60">Login</span>
            <input
              autoFocus
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 outline-none focus:border-[var(--accent)]"
            />
          </label>
          <label className="block">
            <span className="text-xs text-white/60">Parol</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 outline-none focus:border-[var(--accent)]"
            />
          </label>

          {error && (
            <p role="alert" className="text-sm text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy || !username.trim() || !password}
            className="w-full rounded-xl bg-[var(--accent)] py-2.5 font-medium text-black disabled:opacity-50"
          >
            {busy ? "Kirilmoqda…" : "Kirish"}
          </button>
        </form>

        <Link href="/" className="mt-4 block text-center text-sm text-white/60 hover:text-white">
          Kirmasdan davom etish
        </Link>
      </div>
    </main>
  );
}
