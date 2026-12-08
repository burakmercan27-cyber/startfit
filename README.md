# BuddyFit

Fitness-App für Einsteiger: 5 Fragen, ein begründeter Trainingsplan, ein Buddy, der mit jedem Training wächst, und Trainingspartner in der Nähe.
Design- und Produktentscheidungen: siehe `DESIGN-ENTSCHEIDUNGEN.md`.
Prototyp im Modul AI Product Development & Management (THM, WS 2026/27). Anforderungen: siehe PRD v1.

## Was die App kann

| Bereich | Stand |
| --- | --- |
| Hinweis (Arzt, Datenschutz), Onboarding mit 5 Fragen | fertig |
| Plan nach Ziel, Erfahrung, Zeit, Ort, Arbeit, Trainingszeit | fertig (KI oder Regel-Logik) |
| „Warum“ pro Übung und für den ganzen Plan | fertig |
| Übungsseite mit Ausführung und häufigen Fehlern | fertig, Videos sind Platzhalter |
| Training abhaken, Check-in, Fortschritt | fertig |
| Tipp-Check (Mythen-Check) | fertig, braucht API-Schlüssel |
| Unhappy Paths: fehlende Antwort, KI-Fehler, Abbruch | fertig |
| Konto: Registrieren, Anmelden, Abmelden, Gast-Modus | fertig (braucht Convex) |
| Öffentliches Profil, UserID, Freundschaftsanfragen | fertig (braucht Konto); Chat, Erinnern und Einladen nur als Demo für Gäste |

Wissensbasis: `lib/sources.js` (WHO 2020, ACSM Position Stand 2026). Jede Plan-Regel ist dort einer Quelle zugeordnet oder als eigene Regel gekennzeichnet; die KI-Prompts nutzen nur diese Wissensbasis.

Die KI wählt nur Übungen aus der kuratierten Liste in `lib/exercises.js`. Jede Antwort wird geprüft (`app/api/plan/route.js`); passt sie nicht, greift die Regel-Logik aus `lib/plan.js`.

## Lokal starten

```bash
npm install
cp .env.example .env.local   # Schlüssel eintragen (optional)
npm run dev                  # Terminal 1: die App auf http://localhost:3000
npx convex dev               # Terminal 2: das Backend (Convex)
```

Ohne `ANTHROPIC_API_KEY` erstellt die App Pläne per Regel-Logik. Ohne `NEXT_PUBLIC_CONVEX_URL` speichert sie nur im Browser.

**Das Backend muss lokal ggf. von Hand gestartet werden.** `npm run dev` startet nur die App, nicht Convex. Läuft das Convex-Backend nicht (Terminal 2), kommt beim Anmelden und Registrieren „Der Server ist gerade nicht erreichbar“, und Daten werden nicht gespeichert. Das Backend läuft dann lokal auf `http://127.0.0.1:3210` (steht als `NEXT_PUBLIC_CONVEX_URL` in `.env.local`). Nach jeder Änderung an `convex/` aktualisiert `npx convex dev` die Funktionen automatisch, solange es läuft. Meldet es „A local backend is still running on port 3210“, läuft es schon in einem anderen Terminal.

## Konten

Mit gesetzter `NEXT_PUBLIC_CONVEX_URL` und laufendem Backend (siehe oben) gibt es Anmelden und Registrieren. Ohne Convex funktionieren Konten nicht, die App läuft dann als Gast im Browser.

- **Startseite:** „Als Gast fortfahren“, „Anmelden“ und „Registrieren“. Wer angemeldet ist, sieht dort stattdessen „Abmelden“.
- **Registrieren:** Profilname (3 bis 24 Zeichen: Buchstaben, Zahlen, Punkt, Bindestrich, Unterstrich) und Passwort (mindestens 8 Zeichen). Hatte ein Gast schon einen Plan, wird er mit Buddy und Trainings ins neue Konto übernommen. Sonst stellt die App die Standardfragen.
- **Anmelden:** Antworten, Plan, Buddy, Freunde und Trainings werden aus dem Konto geladen, die Fragen entfallen.
- **Abmelden** (Startseite und Profil): löscht nur die Daten im Browser (Anmelde-Token und lokaler Stand). Die Daten im Backend bleiben erhalten, man kommt zurück zur Startseite.
- **Konto und Daten löschen** (Profil): löscht auch das Konto samt Daten im Backend.

Sicherheit: Gespeichert werden Profilname und ein gesalzener PBKDF2-Hash (SHA-256, 600.000 Durchläufe), nie das Passwort. Angemeldete Geräte halten einen zufälligen Token (30 Tage), in der Datenbank liegt nur dessen SHA-256. Nach 5 Fehlversuchen ist ein Konto 5 Minuten gesperrt.

## Freunde

Nur mit Konto; Gäste und „Beispiel ansehen“ nutzen die Demo-Personen aus `lib/social.js`.

- **Öffentliches Profil:** standardmäßig aus. Eingeschaltet erscheint man unter „Gym Buddys finden“.
- **UserID:** 8 Zeichen, im Freunde-Tab oder Profil anzeigen. Damit findet man eine Person direkt, auch wenn ihr Profil nicht öffentlich ist.
- **Sichtbar für andere:** Profilname, Ziel, Trainingszeit, Trainingsort, Aussehen und Level des Buddys, Pause ja/nein.
- **Anfragen:** Nur die angefragte Person kann annehmen oder ablehnen. Freundschaften und offene Anfragen lassen sich beenden bzw. zurückziehen.
- **Noch offen:** Chat, Erinnern und Einladen zwischen echten Konten, Blockieren und Melden.

## Online stellen (Vercel + Convex)

1. **Convex:** auf convex.dev mit GitHub anmelden, Projekt anlegen. Unter *Settings → Deploy Keys* einen **Production Deploy Key** erzeugen.
2. **Vercel:** auf vercel.com mit GitHub anmelden, *Add New → Project*, dieses Repo importieren.
3. In Vercel unter *Settings → Environment Variables* eintragen:
   - `CONVEX_DEPLOY_KEY` = Deploy Key aus Schritt 1
   - `ANTHROPIC_API_KEY` = Schlüssel von console.anthropic.com
   - optional `ANTHROPIC_MODEL` (Standard: `claude-haiku-5-5`)
4. Neu deployen. Der Build-Befehl steht in `vercel.json`: Mit Deploy Key werden die Convex-Funktionen mit veröffentlicht und `NEXT_PUBLIC_CONVEX_URL` automatisch gesetzt.

API-Schlüssel nie in den Code schreiben, nur als Umgebungsvariable.

## Aufbau

```
app/page.jsx            Alle Bildschirme (Client)
app/api/plan/route.js   Plan per KI, mit Prüfung und Rückfallebene
app/api/myth/route.js   Tipp-Check per KI
lib/exercises.js        Kuratierte Übungen und Onboarding-Fragen
lib/plan.js             Regel-Logik, Dosierung, Begründungen
lib/store.js            Speichern im Browser und in Convex
convex/                 Datenbank-Schema und Funktionen
convex/account.js       Konten: Registrieren, Anmelden, Daten laden/speichern (Actions)
convex/authUtil.js      Passwort-Hashing (PBKDF2-SHA256, Salt) und Token-Hilfen
components/Auth.jsx     Anmelde- und Registrierungsformular
convex/friends.js       Öffentliches Profil, UserID, Freundschaftsanfragen
components/Friends.jsx  Freunde-Bereich für angemeldete Nutzer
```
