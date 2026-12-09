# Fokus: holat va davom ettirish uchun qo'llanma

> Bu fayl loyihani istalgan AI yoki dasturchi davom ettira olishi uchun yozilgan.
> Avval shu faylni, keyin `ANALYSIS.md` ni o'qing. Oxirgi yangilanish: **2026-12-09**.

---

## 1. Loyiha nima

**Fokus** — bitta foydalanuvchi (egasi) uchun **shaxsiy Pomodoro taymer**. Funksiyalar g'oyasi beefocus.app'dan olingan, lekin u yerdagi ko'p narsalar ataylab qo'shilmaydi.

**Qat'iy qoidalar (egasining qarori):**
- Faqat shaxsiy foydalanish uchun. Ko'p foydalanuvchi, obuna, to'lov, Pro, pet, tangalar, leaderboard, lenta, chat, buddy'lar, AI yordamchi, sayt bloklovchi, tashqi integratsiyalar, mobil ilova va ko'p tillilik **qo'shilmaydi**.
- UI tili: **o'zbekcha** (lotin).
- beefocus.app'ning nomi, logotipi, matnlari, rasmlari va ovozlari ko'chirilmaydi. Ovozlar va fonlar kodda yaratiladi (Web Audio va CSS gradient), tashqi media fayl yo'q.
- Ilova nomi hozircha vaqtincha "Fokus".

**GitHub:** https://github.com/muhammadibnmurod/beefocus-app (branch `main`, SSH remote `git@github.com:muhammadibnmurod/beefocus-app.git`).

---

## 2. Bosqichlar holati

| # | Bosqich | Holat |
|---|---|---|
| 1 | Taymer (faqat frontend, localStorage) | ✅ Tayyor, GitHub'da |
| 2 | Tasklar | ✅ Tayyor, sinalgan (commit qilinmagan bo'lishi mumkin, `git status` ni tekshiring) |
| 3 | Django backend + login + serverga saqlash | ⏳ Keyingi |
| 4 | Statistika (bugun, hafta, streak, tarix) | ⏳ Kutilmoqda |

---

## 3. Ishga tushirish

```bash
cd frontend
npm install
npm run dev -- -p 3100      # http://localhost:3100
```

- **3000-port egasining kompyuterida boshqa dastur bilan band**, shuning uchun 3100 ishlatiladi.
- Tekshiruvlar: `npx tsc --noEmit`, `npm run lint`, `npm run build`.
- ⚠️ `npm run build` ni dev server ishlab turganda ishga tushirsangiz, dev serverning `.next` keshi buziladi (sahifa oq bo'lib qoladi). Buni tuzatish uchun dev serverni to'xtating, `rm -rf .next` qiling va qayta ishga tushiring.
- Node 22, npm 10, Python 3.14 o'rnatilgan. `gh` CLI **yo'q**, GitHub'ga SSH orqali push qilinadi.

---

## 4. Texnologiyalar

- **Next.js 15.5** (App Router, webpack, Turbopack'siz), **React 19**, **TypeScript**
- **Tailwind CSS v4** (`@import "tailwindcss"`, alohida config fayl yo'q)
- **Zustand 5** + `persist` middleware (localStorage)
- Google Fonts **ishlatilmaydi**: sandbox internetni bloklagani uchun build o'tmadi, tizim shrifti qo'yilgan.
- Rejalashtirilgan backend: **Django 5 + DRF + PostgreSQL** (bitta foydalanuvchi).

---

## 5. Fayl tuzilmasi

```
beefocus/
├── ANALYSIS.md              # spetsifikatsiya (nima bo'ladi, nima yo'q)
├── PROGRESS.md              # shu fayl: holat va qo'llanma
├── README.md
└── frontend/
    └── src/
        ├── app/
        │   ├── layout.tsx       # <html lang="uz">, metadata
        │   ├── page.tsx         # TimerApp'ni ssr:false bilan yuklaydi (localStorage sababli)
        │   └── globals.css      # --accent (#5eead4), --panel (#12151d), shrift
        ├── components/
        │   ├── TimerApp.tsx     # asosiy ekran: taymer, tick, tugash, klaviatura, fon, title
        │   ├── TasksPanel.tsx   # tasklar modal oynasi (CRUD, baho, joriy task, sudrash)
        │   ├── SettingsPanel.tsx# o'ngdan chiqadigan sozlamalar paneli
        │   └── ConfirmDialog.tsx# o'zimizning tasdiqlash oynasi (native confirm() ishlatilmaydi)
        └── lib/
            ├── store.ts         # Zustand store: taymer mantig'i, sozlamalar, sessiyalar, tasklar
            ├── audio.ts         # Web Audio: tugash ovozlari va fon shovqini
            └── background.ts    # gradient fonlar va o'z rasmi (IndexedDB'da)
```

---

## 6. Asosiy mantiq

### Taymer (`lib/store.ts`)
- Holat: `mode` (`focus | short | long`), `status` (`idle | running | paused`), `endAt` (ms timestamp, faqat running'da), `remaining` (soniya, idle/paused'da), `cycleCount`.
- **Vaqt `setInterval` bilan sanalmaydi.** Qolgan vaqt `endAt - Date.now()` dan hisoblanadi (`secondsLeft()`), shuning uchun tab uxlasa ham, sahifa yangilansa ham taymer adashmaydi.
- `TimerApp` running holatda 250 ms'da bir qayta chiziladi. `left <= 0` bo'lganda `complete()` chaqiriladi.
- `complete()`:
  1. fokus bo'lsa, `Session` yoziladi (joriy taskka bog'lanadi) va taskning `spent` qiymati +1 bo'ladi;
  2. `cycleCount` yangilanadi;
  3. keyingi rejim tanlanadi (har `sessionsBeforeLong` fokusdan keyin uzun tanaffus);
  4. `autoStartBreaks` yoki `autoStartFocus` yoqilgan bo'lsa, keyingi rejim o'zi boshlanadi.
- `skip()` keyingi rejimga o'tadi, sessiya yozmaydi.
- Sozlamalardagi daqiqalar o'zgarsa va taymer `idle` bo'lsa, `remaining` yangilanadi.

### Saqlash
- localStorage kaliti: **`fokus-timer`**, ko'rinishi `{ state: {...}, version: 1 }`.
- `state` ichida: `settings, mode, status, endAt, remaining, cycleCount, sessions[], tasks[], currentTaskId`.
- `merge` yangi sozlama maydonlarini `DEFAULT_SETTINGS` bilan to'ldiradi, eski saqlangan ma'lumot buzilmaydi.
- `sessions` oxirgi 2000 ta bilan cheklangan.
- O'z fon rasmi IndexedDB'da saqlanadi: DB `fokus`, store `files`, kalit `custom-bg`.

### Ma'lumot turlari
```ts
Settings { focus, short, long (daqiqa), sessionsBeforeLong, autoStartBreaks, autoStartFocus,
           dailyGoal, sound: "bell"|"chime"|"digital"|"soft"|"none", volume 0..1,
           notifications, background: preset id | "custom", dim 0..0.8,
           ambient: "none"|"white"|"pink"|"brown", ambientVolume }
Session  { id, mode, startedAt (ms), duration (s), taskId? }
Task     { id, title, done, estimate, spent, createdAt, doneAt? }
```

### Tasklar (`components/TasksPanel.tsx`)
- Birinchi qo'shilgan ochiq task avtomatik joriy bo'ladi. Joriy task bajarilsa yoki o'chirilsa, keyingi ochiq taskka o'tadi.
- Sudrab tartiblash **pointer hodisalari** bilan qilingan (`setPointerCapture` + `elementFromPoint` + `data-task-id`). HTML5 drag-and-drop avtomatik sinovda ishlamadi va telefonda ham ishlamaydi, shuning uchun almashtirildi.
- "Qolgan" hisobi: `qolgan pomodoro × fokus + tanaffuslar`, tugash vaqti 24 soatlik formatda (`uz-UZ`, `hour12: false`).

### Klaviatura
`Space` boshlash/pauza · `R` qaytadan (tasdiq bilan) · `S` o'tkazib yuborish · `F` to'liq ekran · `T` tasklar.
Input maydonida yoki modal ochiq bo'lganda tugmalar ishlamaydi.

### Ovoz
- Tugash ovozlari Web Audio oscillator'lari bilan yaratiladi.
- Fon shovqini: oq, pushti (Paul Kellet filtri) yoki jigarrang, 4 soniyalik buffer aylanib chalinadi.
- Brauzer ovozni faqat foydalanuvchi biror narsani bosgandan keyin ruxsat beradi, shuning uchun fon ovozi birinchi `pointerdown`da yoqiladi.

---

## 7. Sinalganlar (Chrome, qo'lda)

- 1 daqiqalik to'liq sikl: fokus tugaydi, sessiya yoziladi, nuqta to'ladi va qisqa tanaffusga o'tadi.
- Sahifa yangilanganda taymer davom etadi, tab sarlavhasi to'g'ri.
- Pauza va davom ettirish; reset va rejim almashtirishda tasdiqlash oynasi chiqadi.
- Sozlamalar: daqiqalar (maydonni bo'shatib yozish mumkin), presetlar, fon almashtirish, standartga qaytarish.
- Tasklar: qo'shish, baho, tahrirlash, bajarildi, sudrab tartiblash; fokus tugaganda joriy taskning `spent` qiymati oshadi.
- Brauzer konsolida xato yo'q.
- ❗ **Sinab ko'rilmagan:** ovozni haqiqatda eshitish, brauzer bildirishnomasi, telefon ekrani, o'z rasmini yuklash.

Avtomatik testlar hali yo'q. Agar qo'shilsa, `lib/store.ts` mantig'i (complete, skip, sikl va tasklar) uchun unit testlardan boshlash kerak.

---

## 8. Keyingi ish: 3-bosqich (Django backend)

**Maqsad:** ma'lumotlar serverda saqlansin va boshqa qurilmadan ham ko'rinsin. Foydalanuvchi bitta.

1. `backend/` papkasida Django 5 + DRF + PostgreSQL loyihasini yarating (lokalda SQLite ham bo'ladi). Sozlamalar `.env` orqali beriladi, `.env` git'ga kirmaydi.
2. Autentifikatsiya: bitta foydalanuvchi, `createsuperuser` bilan yaratiladi. Login JWT orqali (`djangorestframework-simplejwt`) yoki session cookie orqali. Ro'yxatdan o'tish sahifasi kerak emas.
3. Modellar (`ANALYSIS.md` 3-bo'lim):
   ```
   Settings   OneToOne(User): yuqoridagi Settings maydonlari
   Task       user, title, done, estimate, spent, order, created_at, done_at
   Session    user, task(null), mode, started_at, duration_sec
   ```
4. API:
   ```
   POST   /api/auth/token/            login
   GET/PUT /api/settings/
   GET/POST /api/tasks/   PATCH/DELETE /api/tasks/<id>/   POST /api/tasks/reorder/
   GET/POST /api/sessions/
   GET    /api/stats/?range=week      (4-bosqich)
   ```
5. CORS: `django-cors-headers`, frontend manzili `http://localhost:3100`.
6. Frontend:
   - `lib/api.ts` va login sahifasi qo'shiladi.
   - Store login bo'lganda server bilan sinxronlanadi. **Offline ishlash saqlanib qolsin**: localStorage asosiy bo'lib qoladi, server bilan fonda sinxronlanadi.
   - Birinchi login'da localStorage'dagi tasklar va sessiyalarni serverga ko'chirish kerak.
   - Taymerning o'zi (`endAt`) faqat frontend'da qolishi mumkin. Serverga faqat tugagan sessiyalar yuboriladi.

## 9. 4-bosqich (statistika)

Alohida `/stats` sahifasi yoki panel:
- bugun: sessiyalar soni va fokus vaqti;
- 7 kunlik ustunli grafik (kunlar bo'yicha daqiqalar);
- streak: ketma-ket fokus qilingan kunlar;
- sessiyalar tarixi: sana, davomiylik, task.

Ma'lumot `sessions[]` (yoki `/api/sessions/`) dan olinadi. Grafik uchun kutubxona shart emas, oddiy SVG yoki div yetadi.

---

## 10. AI uchun ish uslubi

- Egasi o'zbekcha yozadi, javoblar ham o'zbekcha bo'lsin.
- Saytlarni ko'rish kerak bo'lsa, Playwright emas, **Chrome** (Claude in Chrome) ishlatilsin.
- Har bosqichdan keyin: `tsc`, `lint`, `build` va brauzerda qo'lda sinash. Sinov ma'lumotlarini keyin tozalang.
- Commit va push faqat egasi so'raganda qilinadi.
