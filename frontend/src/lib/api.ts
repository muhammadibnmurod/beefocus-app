// Thin client for the Django API (backend/). Tokens live in localStorage under "fokus-auth".

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api").replace(/\/$/, "");

const AUTH_KEY = "fokus-auth";

export interface Auth {
  access: string;
  refresh: string;
  username: string;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public data: unknown,
  ) {
    super(`API ${status}`);
  }
}

/** The server could not be reached at all (offline, server down, CORS). */
export class NetworkError extends Error {}

export function getAuth(): Auth | null {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    return raw ? (JSON.parse(raw) as Auth) : null;
  } catch {
    return null;
  }
}

const authListeners = new Set<(a: Auth | null) => void>();

export function onAuthChange(fn: (a: Auth | null) => void) {
  authListeners.add(fn);
  return () => void authListeners.delete(fn);
}

function setAuth(a: Auth | null) {
  if (a) localStorage.setItem(AUTH_KEY, JSON.stringify(a));
  else localStorage.removeItem(AUTH_KEY);
  authListeners.forEach((fn) => fn(a));
}

async function rawFetch(path: string, init: RequestInit = {}, token?: string): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  try {
    return await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new NetworkError("Serverga ulanib bo'lmadi");
  }
}

async function parse(res: Response) {
  if (res.status === 204) return null;
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return text;
  }
}

export async function login(username: string, password: string): Promise<Auth> {
  const res = await rawFetch("/auth/token/", { method: "POST", body: JSON.stringify({ username, password }) });
  const data = await parse(res);
  if (!res.ok) throw new ApiError(res.status, data);
  const auth: Auth = { access: data.access, refresh: data.refresh, username };
  setAuth(auth);
  return auth;
}

export function logout() {
  setAuth(null);
}

let refreshing: Promise<string | null> | null = null;

/** Get a new access token. Returns null (and logs out) when the refresh token is no longer valid. */
function refreshAccess(): Promise<string | null> {
  refreshing ??= (async () => {
    const auth = getAuth();
    if (!auth) return null;
    const res = await rawFetch("/auth/token/refresh/", { method: "POST", body: JSON.stringify({ refresh: auth.refresh }) });
    if (!res.ok) {
      if (res.status === 401 || res.status === 400) setAuth(null);
      return null;
    }
    const data = await parse(res);
    // refresh tokens rotate, so keep the new one when the server sends it
    setAuth({ ...auth, access: data.access, refresh: data.refresh ?? auth.refresh });
    return data.access as string;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/** Authenticated JSON request. Retries once with a refreshed token on 401. */
export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const auth = getAuth();
  if (!auth) throw new ApiError(401, "Kirilmagan");
  const req: RequestInit = {
    method: init.method ?? "GET",
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  };
  let res = await rawFetch(path, req, auth.access);
  if (res.status === 401) {
    const token = await refreshAccess();
    if (!token) throw new ApiError(401, "Sessiya tugadi");
    res = await rawFetch(path, req, token);
  }
  const data = await parse(res);
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}
