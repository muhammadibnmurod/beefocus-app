# Fokus: holat va davom ettirish uchun qo'llanma

> Bu fayl loyihani istalgan AI yoki dasturchi davom ettira olishi uchun yozilgan.
> Avval shu faylni, keyin `ANALYSIS.md` ni o'qing. Oxirgi yangilanish: **2026-12-09** (barcha 4 bosqich tayyor).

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
| 2 | Tasklar | ✅ Tayyor, sinalgan, GitHub'da |
| 3 | Django backend + login + serverga saqlash | ✅ Tayyor va sinalgan (8-bo'lim). Commit qilinmagan bo'lishi mumkin, `git status` ga qarang |
| 4 | Statistika (bugun, hafta, streak, tarix) | ✅ Tayyor va sinalgan (9-bo'lim) |

---

## 3. Ishga tushirish

```bash
# frontend
cd frontend
npm install
npm run dev -- -p 3100      # http://localhost:3100

# backend (alohida terminalda)
cd backend
uv venv --python 3.13 .venv
uv pip install -p .venv/bin/python -r requirements.txt
cp .env.example .env        # SECRET_KEY ni o'zgartiring
createdb fokus              # PostgreSQL (brew postgresql@16 ishlayapti)
.venv/bin/python manage.py migrate
.venv/bin/python manage.py createsuperuser
.venv/bin/python manage.py runserver 8000   # http://localhost:8000/api/
```

- Frontend API manzilini `NEXT_PUBLIC_API_URL` dan oladi (standart: `http://localhost:8000/api`), `frontend/.env.local` da berish mumkin.
- Backend testlari: `.venv/bin/python manage.py test` (9 ta test, hammasi o'tadi).

- **3000-port egasining kompyuterida boshqa dastur bilan band**, shuning uchun 3100 ishlatiladi.
- Tekshiruvlar: `npx tsc --noEmit`, `npm run lint`, `npm run build`.
- ⚠️ `npm run build` ni dev server ishlab turganda ishga tushirsangiz, dev serverning `.next` keshi buziladi (sahifa oq bo'lib qoladi). Buni tuzatish uchun dev serverni to'xtating, `rm -rf .next` qiling va qayta ishga tushiring.
- Node 22, npm 10. Tizimdagi `python3` 3.9 (Django 5 uchun eski), shuning uchun Python 3.13 `uv` orqali ishlatiladi (`backend/.venv`). `gh` CLI **yo'q**, GitHub'ga SSH orqali push qilinadi.

---

## 4. Texnologiyalar

- **Next.js 15.5** (App Router, webpack, Turbopack'siz), **React 19**, **TypeScript**
- **Tailwind CSS v4** (`@import "tailwindcss"`, alohida config fayl yo'q)
- **Zustand 5** + `persist` middleware (localStorage)
- Google Fonts **ishlatilmaydi**: sandbox internetni bloklagani uchun build o'tmadi, tizim shrifti qo'yilgan.
- Backend: **Django 5.2 + DRF + simplejwt + django-cors-headers + django-environ + psycopg 3**, baza PostgreSQL (`DATABASE_URL` bo'sh bo'lsa SQLite).

---

## 5. Fayl tuzilmasi

```
beefocus/
├── ANALYSIS.md              # spetsifikatsiya (nima bo'ladi, nima yo'q)
├── PROGRESS.md              # shu fayl: holat va qo'llanma
├── README.md
├── backend/
│   ├── requirements.txt, .env.example, manage.py
│   ├── config/settings.py   # .env orqali sozlanadi, JWT, CORS
│   └── core/                # models, serializers, views, urls, admin, tests
└── frontend/
    └── src/
        ├── app/
        │   ├── layout.tsx       # <html lang="uz">, metadata
        │   ├── page.tsx         # TimerApp'ni ssr:false bilan yuklaydi (localStorage sababli)
        │   ├── login/page.tsx   # LoginForm'ni ssr:false bilan yuklaydi
        │   └── globals.css      # --accent (#5eead4), --panel (#12151d), shrift
        ├── components/
        │   ├── TimerApp.tsx     # asosiy ekran: taymer, tick, tugash, klaviatura, fon, title
        │   ├── TasksPanel.tsx   # tasklar modal oynasi (CRUD, baho, joriy task, sudrash)
        │   ├── StatsPanel.tsx   # statistika modal oynasi (kartochkalar, 7 kunlik grafik, tarix)
        │   ├── SettingsPanel.tsx# o'ngdan chiqadigan sozlamalar paneli
        │   ├── ConfirmDialog.tsx# o'zimizning tasdiqlash oynasi (native confirm() ishlatilmaydi)
        │   └── LoginForm.tsx    # login formasi, kirgandan keyin importLocal()
        └── lib/
            ├── store.ts         # Zustand store: taymer mantig'i, sozlamalar, sessiyalar, tasklar
            ├── api.ts           # fetch wrapper, JWT (localStorage "fokus-auth"), 401 da refresh
            ├── sync.ts          # outbox, flush, pull, startSync, useSync holati
            ├── stats.ts         # statistika hisobi: kunlar bo'yicha jami, 7 kun, streak, formatlar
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

## 8. 3-bosqich: holat (2026-12-09)

### Tayyor
**Backend (`backend/`)**: modellar, API va testlar.
- Modellar: `Settings` (OneToOne user), `Task` va `Session`. Task va Session'ning **id'si klientda yaratiladi** (CharField PK), shuning uchun offline yaratilgan narsalar serverda ham o'sha id bilan saqlanadi va qayta yuborish xavfsiz (idempotent).
- API frontend'ning camelCase nomlari va **millisekundli** timestamp'lari bilan ishlaydi:
  ```
  POST /api/auth/token/  POST /api/auth/token/refresh/  GET /api/auth/me/
  GET/PUT /api/settings/            GET hali saqlanmagan bo'lsa 404 qaytaradi
  GET/POST /api/tasks/              POST mavjud id bilan yangilaydi
  PUT/PATCH/DELETE /api/tasks/<id>/ PUT = upsert, DELETE yo'q task uchun ham 204
  POST /api/tasks/reorder/          {"ids": [...]}
  GET/POST /api/sessions/           POST bitta yoki ro'yxat, mavjud id'lar o'tkazib yuboriladi
                                    GET ?since=<ms> (boshlanish vaqti), ?syncedAfter=<ms> (serverga kelgan vaqti)
  ```
- Boshqa foydalanuvchining id'si bilan yozib bo'lmaydi (400). Testlar `core/tests.py` da.

**Frontend**
- `lib/api.ts`: tokenlar, 401 bo'lganda refresh qilib qayta urinadi, refresh ham yaroqsiz bo'lsa logout qiladi.
- `lib/sync.ts`: localStorage asosiy manba bo'lib qoladi.
  - `watchStore()` store o'zgarishlarini kuzatadi va outbox'ga (`fokus-outbox`) op qo'shadi: `settings`, `task`, `del`, `order`, `session`.
  - `flush()` op'larni ketma-ket yuboradi. Tarmoq xatosi, 401 va 5xx bo'lsa op saqlanib qoladi, boshqa 4xx bo'lsa tashlab yuboriladi.
  - `pull()` outbox bo'sh bo'lsa server holatini qo'llaydi: tasklar almashtiriladi, sessiyalar id bo'yicha birlashtiriladi (kursor `fokus-sessions-cursor`), sozlamalar yangilanadi. Server sozlamasi `background: "custom"` bo'lsa, lokal fon saqlanadi.
  - `startSync()` TimerApp'da ishga tushadi: yuklanganda, tab ko'rinsa, `online` bo'lganda va har 60 soniyada sinxronlaydi.
- `/login` sahifasi. Kirgandan keyin `importLocal()` shu brauzerdagi barcha task va sessiyalarni outbox'ga qo'shadi.
- Sozlamalar panelida "Hisob" bo'limi: kim kirgani, sinxron holati, "Sinxronlash" va "Chiqish" tugmalari. Chiqqanda lokal ma'lumot saqlanib qoladi, faqat tokenlar va outbox tozalanadi.
- `tsc`, `lint` va `npm run build` toza.

### Chrome'da sinalgan
- Noto'g'ri parol bo'lsa "Login yoki parol noto'g'ri." chiqadi.
- To'g'ri login: lokal 2 ta task, 1 ta sessiya va sozlamalar serverga yetib keldi (sozlamalar 404 bo'lgani uchun lokaldan yuborildi), outbox bo'shadi.

### Tuzatilgan xato: login'dan keyin o'zgarishlar yuborilmasdi
- Sabab: `flush()` da `flushing ??= (async () => { try {...} finally { flushing = null } })()` bor edi. Outbox bo'sh bo'lsa (yoki login qilinmagan bo'lsa) async tana birinchi `await` ga yetmay **sinxron** tugaydi: `finally` `??=` qiymat berishidan oldin ishlaydi va `flushing` ga tugagan promise yozilib qoladi. Shundan keyin har bir `flush()` o'sha promise'ni qaytarib, hech narsa yubormasdi.
- Yechim: `flushing = (async () => {...})().finally(() => { flushing = null })`. `.finally` doim keyinroq (microtask'da) ishlaydi.
- Qo'shimcha: `loadOutbox()` sahifa davomida faqat bir marta o'qiydi (StrictMode `startSync`ni ikki marta chaqirganda yuborilayotgan op'lar nusxalanmasin), `enqueue()` esa avval navbatni yuklaydi (`/login` to'g'ridan-to'g'ri ochilganda localStorage'dagi navbat ustidan yozilmasin).

### Playwright'da sinalgan (2026-12-09, tuzatishdan keyin)
- Login'dan oldin qo'shilgan task `importLocal()` orqali serverga yetdi.
- Login'dan keyin: qo'shish, bajarildi, baho, o'chirish, sozlama (fokus daqiqasi), sudrab tartiblash; hammasi ~1,5 s ichida serverda, outbox bo'sh.
- 1 daqiqalik fokus tugadi: sessiya (joriy taskka bog'langan) va `spent=1` serverda.
- Offline: backend to'xtatilganda UI "Server bilan aloqa yo'q, 2 ta o'zgarish kutmoqda" dedi; backend yoqilgach navbat o'zi yuborildi.
- Boshqa qurilma (API orqali): nom o'zgarishi, yangi task, yangi tartib va yangi sessiya `pull` bilan keldi, joriy task saqlandi, serverdan kelgan o'zgarish outbox'ga qaytmadi.
- Sinov ma'lumotlari (foydalanuvchi `sinov`, tasklar, brauzer localStorage) tozalandi.

### Ochiq qolgan
- Egasi login/parolni hozircha xohlamaydi: ilova loginsiz to'liq ishlaydi (faqat localStorage). Sinxron kerak bo'lsa `createsuperuser` qilinadi.
- Linux kompyuterda backend PostgreSQL'siz, SQLite bilan ishlayapti (`backend/.env` da `DATABASE_URL` izohga olingan; bo'sh qiymat xato beradi). `uv` `~/.local/bin/uv` da.

## 9. 4-bosqich (statistika)

✅ Tayyor (2026-12-09). Modal panel (`components/StatsPanel.tsx`), mantiq `lib/stats.ts` da.
- Ochish: sarlavhadagi grafik tugmasi, pastdagi "Bugun: …" yozuvi yoki `G` tugmasi.
- Kartochkalar: **Bugun** (sessiya/kunlik maqsad, vaqt), **Streak** (joriy va eng uzun), **7 kun** (jami vaqt va sessiyalar).
- **Oxirgi 7 kun** ustunli grafigi (div, kutubxonasiz). Hover yoki klaviatura fokusi tooltip ko'rsatadi, ustunlar ostida daqiqalar yoziladi.
- **Tarix**: kunlar bo'yicha guruhlangan (Bugun, Kecha, "6-dek"), vaqt oralig'i, task nomi ("Tasksiz" yoki "O'chirilgan task"), davomiylik. 30 tadan ko'rsatiladi, "Ko'proq ko'rsatish" tugmasi bor.
- Qoidalar: faqat fokus sessiyalari yoziladi, shuning uchun hammasi fokus vaqti hisoblanadi. Kunlar brauzerning mahalliy vaqti bo'yicha olinadi. Streak bugun hali sessiya bo'lmasa kechagacha sanaladi.
- Ma'lumot lokal `sessions[]` dan olinadi (sinxron yoqilgan bo'lsa server sessiyalari ham shu yerga birlashadi). Lokal tarix oxirgi 2000 sessiya bilan cheklangan.
- Sinalgan: `stats.ts` funksiyalari Node'da (streak, oy va yil chegarasi, yorliqlar). Playwright'da kompyuter va telefon (390px) o'lchamida, bo'sh holatda ham. Raqamlar sinov ma'lumotiga mos keldi.

---

## 10. AI uchun ish uslubi

- Egasi o'zbekcha yozadi, javoblar ham o'zbekcha bo'lsin.
- Saytlarni ko'rish kerak bo'lsa, Playwright emas, **Chrome** (Claude in Chrome) ishlatilsin.
- Har bosqichdan keyin: `tsc`, `lint`, `build` va brauzerda qo'lda sinash. Sinov ma'lumotlarini keyin tozalang.
- Commit va push faqat egasi so'raganda qilinadi.
