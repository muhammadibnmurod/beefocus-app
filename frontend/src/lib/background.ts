// CSS and photo background presets and a custom image kept in IndexedDB.

export const BACKGROUNDS: { id: string; name: string; css: string }[] = [
  { id: "night", name: "Tun", css: "var(--night-background)" },
  {
    id: "forest",
    name: "O'rmon",
    css: "radial-gradient(ellipse at 104% 114%, #091e17 0 36%, transparent 36.8%), radial-gradient(ellipse at -12% 102%, #112d20 0 40%, transparent 40.8%), radial-gradient(ellipse at 83% 112%, #285240 0 49%, transparent 50%), linear-gradient(160deg, #142b29, #648764 65%, #a2b28a)",
  },
  {
    id: "sunset",
    name: "Shom",
    css: "radial-gradient(ellipse at 94% 124%, #271e37 0 44%, transparent 44.6%), radial-gradient(ellipse at 10% 130%, #523047 0 55%, transparent 55.7%), radial-gradient(circle closest-side at 68% 55%, #ffd598 0 43%, transparent 45%), linear-gradient(180deg, #302546, #a14e67 54%, #eb9665 79%, #56364d)",
  },
  {
    id: "ocean",
    name: "Okean",
    css: "radial-gradient(ellipse at 12% 139%, #102e46 0 54%, transparent 54.7%), radial-gradient(ellipse at 91% 135%, #1a5067 0 62%, transparent 62.7%), linear-gradient(180deg, #152f49, #5f93a6 55%, #b2cbd0 56%, #437788 69%, #1e4058)",
  },
  {
    id: "graphite",
    name: "Grafit",
    css: "linear-gradient(155deg, transparent 0 62%, #15191e 62.5%), linear-gradient(28deg, #1f2329 0 38%, transparent 38.5%), linear-gradient(130deg, #141619, #555e67 67%, #272b30)",
  },
];

// Photo sources are covered by https://www.pexels.com/license/
export const PHOTO_THEMES = [
  { id: "photo-fire", name: "Kamin", source: "https://www.pexels.com/photo/fire-burning-in-fireplace-11407310/" },
  { id: "photo-rain", name: "Tungi yomg'ir", source: "https://www.pexels.com/photo/droplets-on-misted-window-at-night-6273446/" },
  { id: "photo-stream", name: "O'rmon soyidagi oqim", source: "https://www.pexels.com/photo/scenic-forest-stream-in-a-lush-green-landscape-36686208/" },
  { id: "photo-lake", name: "Ko'lda shom", source: "https://www.pexels.com/photo/mountain-reflection-on-body-of-water-2158824/" },
  { id: "photo-mist", name: "Tumanli tog'lar", source: "https://www.pexels.com/photo/landscape-form-a-mountain-peak-of-forest-covered-mountains-in-fog-14087360/" },
].map((theme) => ({
  ...theme,
  image: `/themes/${theme.id}.webp`,
  preview: `/themes/${theme.id}-preview.webp`,
}));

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
