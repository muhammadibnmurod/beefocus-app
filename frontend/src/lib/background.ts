// Background presets (pure CSS, no image assets) and a custom image kept in IndexedDB.

export const BACKGROUNDS: { id: string; name: string; css: string }[] = [
  { id: "night", name: "Tun", css: "radial-gradient(ellipse at 20% 10%, #1e3a5f 0%, transparent 55%), radial-gradient(ellipse at 80% 90%, #3b1d4a 0%, transparent 55%), #0b0f19" },
  { id: "forest", name: "O'rmon", css: "radial-gradient(ellipse at 30% 20%, #1f4d3a 0%, transparent 60%), radial-gradient(ellipse at 70% 80%, #0f2f2a 0%, transparent 60%), #08130f" },
  { id: "sunset", name: "Shom", css: "linear-gradient(160deg, #3a1c3f 0%, #7a2e3b 45%, #c2603a 100%)" },
  { id: "ocean", name: "Okean", css: "linear-gradient(180deg, #06202f 0%, #0b3c5d 55%, #145c7a 100%)" },
  { id: "graphite", name: "Grafit", css: "linear-gradient(180deg, #17181b 0%, #222428 100%)" },
];

const DB = "fokus";
const STORE = "files";
const KEY = "custom-bg";

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export async function saveCustomBg(file: Blob) {
  const db = await open();
  await new Promise<void>((res, rej) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(file, KEY);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

export async function loadCustomBg(): Promise<Blob | null> {
  try {
    const db = await open();
    return await new Promise((res, rej) => {
      const r = db.transaction(STORE).objectStore(STORE).get(KEY);
      r.onsuccess = () => res((r.result as Blob) ?? null);
      r.onerror = () => rej(r.error);
    });
  } catch {
    return null;
  }
}
