# Classify

Aplicație mobilă pentru studenți și profesori — orar, materiale, notițe, prezență și mai mult.

## Tehnologii

- **Frontend**: React 18 + TypeScript + React Router 7
- **Stilizare**: Tailwind CSS 4 + Radix UI + Lucide Icons
- **Build**: Vite 6
- **Mobile**: Capacitor 8 (Android)
- **Manager pachete**: npm

---

## Cerințe preliminare

- [Node.js](https://nodejs.org/) v22+
- [Android Studio](https://developer.android.com/studio) (pentru build Android)
- Java 17+ (pentru Gradle)

---

## Instalare dependențe

```bash
npm install
```

---

## Build pentru producție

```bash
npm run build
```

Fișierele compilate se generează în directorul `dist/`.

---

## Rulare Android

### 1. Build web

```bash
npm run build
```

### 2. Sincronizare cu Capacitor

```bash
npx cap sync
```

### 3. Deschide în Android Studio

```bash
npx cap open android
```

Sau rulează direct pe un device/emulator:

```bash
npx cap run android
```

> App ID: `com.swiftlylabs.classify`

---

## Alte comenzi utile

| Comandă | Descriere |
|---|---|
| `npm run dev` | Server development cu HMR |
| `npm run build` | Build producție în `dist/` |
| `npm run preview` | Previzualizare build local |
| `npm run lint` | Verificare cod cu ESLint |
| `npx cap sync android` | Sincronizare web → Android |
| `npx cap open android` | Deschide proiectul în Android Studio |

---

## Date inițiale (Seeding)

La prima pornire a aplicației Android, baza de date SQLite (`classify.db`) este populată automat cu date de test.

### Utilizatori creați automat

| Nume | Email | Parolă | Rol | An / Semestru |
|---|---|---|---|---|
| Student Unu | `studentunu@gmail.com` | `123456` | student | Anul 2, Sem. 2 |
| Student Doi | `studentdoi@gmail.com` | `123456` | student | Anul 2, Sem. 2 |
| Prof. Profesorescu | `profesorescu@gmail.com` | `123456` | teacher | — |

### Materii create automat

| Materie | Abreviere | Profesor |
|---|---|---|
| Algoritmi și Structuri de Date | ASD | Prof. Profesorescu |
| Rețele de Calculatoare | RC | Prof. Profesorescu |

### Înscrieri automate

Ambii studenți sunt înscriși automat la ambele materii (ASD și RC).

> Seed-ul rulează în `AppDatabase.java` → `runSeed()`, declanșat la `onCreate` sau dacă tabela `users` este goală la `onOpen`.
> Parolele sunt hashuite cu **BCrypt**.

---

## Structură proiect

```
classify/
├── src/
│   └── app/
│       ├── components/     # Componente UI și ecrane
│       ├── context/        # Context React (Auth)
│       ├── lib/            # Logică business (notes, materials, badges...)
│       └── routes.tsx      # Definirea rutelor
├── public/                 # Fișiere statice
├── android/                # Proiect Android (Capacitor)
├── resources/              # Iconuri sursă
├── index.html
├── vite.config.js
└── capacitor.config.json
```