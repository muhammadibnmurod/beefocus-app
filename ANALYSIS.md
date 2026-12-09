# Shaxsiy Pomodoro taymer: spetsifikatsiya

Ilhom manbai: https://beefocus.app (2026-12-09 da ko'rib chiqildi).
Maqsad: **o'zim uchun** oddiy, chiroyli fokus taymer. Obuna, pet, ijtimoiy qism va boshqa ortiqcha narsalar yo'q.

---

## 1. Nima bo'ladi

### Taymer (asosiy ekran)
- Rejimlar: **Focus / Short break / Long break**.
- Default 25 / 5 / 15 daqiqa, uzun tanaffus har 4 sessiyadan keyin.
- Sessiya nuqtalari (`2/4`) va kunlik maqsad (masalan, kuniga 8 sessiya).
- Katta raqamli taymer.
- Tugmalar: Start/Pause, Reset (tasdiq so'raladi), Skip, Fullscreen.
- Tepada joriy task nomi. Bosilsa task ro'yxati ochiladi.
- Tab sarlavhasida qolgan vaqt: `14:57 · Focus`.
- Taymer `startTime + duration` orqali hisoblanadi, shuning uchun tab uxlasa ham, sahifa yangilansa ham to'g'ri qoladi.
- Ixtiyoriy: auto-start breaks va auto-start focus.
- Sessiya tugaganda ovoz chalinadi va brauzer bildirishnomasi chiqadi.

### Tasklar
- Qo'shish, bajarildi deb belgilash, tahrirlash, o'chirish.
- Pomodoro bahosi va haqiqatda sarflangan pomodorolar soni (masalan, 2/4).
- Joriy taskni tanlash: taymer sessiyani shu task'ga yozadi.
- Tartibni sudrab o'zgartirish.

### Sozlamalar
- Focus, short break va long break daqiqalari, long break'gacha sessiyalar soni.
- Auto-start, bildirishnomalar, kunlik maqsad.
- Tugash ovozi va ovoz balandligi (3–5 ta ovoz).
- Fon: bir nechta rasm yoki video, yoki o'z rasmim. Fonni xiralashtirish darajasi.
- Ixtiyoriy fon ovozi: yomg'ir, kafe, oq shovqin (oddiy mixer).

### Statistika (sodda)
- Bugun: sessiyalar soni va fokus vaqti.
- Haftalik grafik: kunlar bo'yicha daqiqalar.
- Streak: necha kun ketma-ket fokus qilingani.
- Sessiyalar tarixi: sana, davomiylik, task.

---

## 2. Olib tashlangan funksiyalar

Obuna va to'lovlar, Pro, pet, tangalar va do'kon, leaderboard, lenta, chat, buddy'lar, focus xonalar, AI yordamchi, sayt bloklovchi extension, tashqi integratsiyalar (Todoist, Notion...), MCP, Telegram, mobil ilovalar, ko'p tillilik, SEO sahifalar, habits va subjects, insight'lar va darajalar.

---

## 3. Texnik qism

```
frontend/   Next.js (App Router) + TypeScript + Tailwind, Zustand (taymer holati)
backend/    Django + DRF + PostgreSQL (bitta foydalanuvchi, oddiy login)
```

Backend modellari:
```
Settings   focus_min, short_min, long_min, sessions_before_long, auto_start_breaks,
           auto_start_focus, daily_goal, sound, volume, background, dim
Task       title, done, estimate, order, created_at
Session    task(nullable), mode, started_at, duration_sec, completed
```

API:
```
GET/PUT          /api/settings/
GET/POST         /api/tasks/        PATCH/DELETE /api/tasks/<id>/
GET/POST         /api/sessions/
GET              /api/stats/?range=week
```

---

## 4. Bosqichlar

1. ✅ **Taymer (faqat frontend):** taymer, rejimlar, sozlamalar, ovoz, bildirishnoma, fon. Hammasi localStorage'da.
2. ✅ **Tasklar:** CRUD, joriy task, estimate va sarflangan pomodorolar, sudrab tartiblash.
3. 🚧 **Backend (jarayonda):** Django, login, settings, tasklar va sessiyalar serverda saqlanadi (boshqa qurilmadan ham ko'rinadi).
4. ⏳ **Statistika:** bugun, hafta, streak, tarix.

Batafsil holat, arxitektura va keyingi qadamlar: `PROGRESS.md`.
