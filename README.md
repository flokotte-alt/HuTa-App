# Huta (Arbeitstitel)

App für die Hundetagesstätte Dogworker Dresden. Diese App ist eigenständig: eigenes Repo, eigenes
Supabase-Projekt, eigene App-Kennung (`de.dogworker.huta`).

## Was die App kann

**Dienstleister** (Tabs Home, Kunden, Album, Einstellungen)
- Home: eine Tagesliste, darunter die Wochentabelle (je Tag eine Liste mit "+"). Jede Woche ist änderbar. Sie füllt
  sich aus den festen Tagen, eingetragen werden nur Ausnahmen: verschieben, stornieren, absagen, Station und
  Übergabe für einen Tag. "Speichern" sichert für alle Dienstleister, erst "Veröffentlichen" zeigt die angezeigte
  Woche den Kunden. Hat jemand anderes denselben Eintrag inzwischen anders gespeichert, warnt die App.
- Kunden: Stammdaten, "Kunde seit", Zugang mit Einmalpasswort, Vertragsdateien, Hunde mit festen Regeln,
  Schlüssel und Wohnungs-Puffer.
- Album: Fotos und Videos hochladen und löschen.
- Einstellungen: Urlaubsübersicht, Schließzeiten, Stationen (Abholstationen und Ziele), Standardwerte, Dunkelmodus, Konto.
- Fahrt: Route vorschlagen (mit Verkehrsdaten, sobald der Google-Schlüssel eingetragen ist, sonst Näherung),
  Reihenfolge anpassen, Navigation ohne Ansagen im selben Bildschirm, Strecke wird laufend geprüft,
  großer Knopf für den nächsten Stopp. Zoombare Karte in der Planung, "Testfahrt" ohne Nachrichten an Kunden,
  mehrere Fahrten je Tag, "wer fährt" je Tag.

**Kunden** (Tabs Home, Album, Profil)
- Live-Banner mit Countdown, Treffpunkt auf der Karte (kein Fahrzeug-Standort), Wohnungs-Button (wenn freigeschaltet)
  und Bestätigung.
- Wo der eigene Hund geholt und gebracht wird. Datenschutz und AGB als Seiten in der App.
- Hinweis auf Schließzeiten, Wochenliste (nur lesen, nur Veröffentlichtes, eigene Hunde hervorgehoben).
- Album ansehen, speichern, mit Emojis reagieren.
- Urlaub eintragen, Passwort ändern, Dunkelmodus.

**Push-Nachrichten** (vom Server): etwa 15 Minuten vor Ankunft an alle, die zur Station kommen, und 5 Minuten vorher
dringend an alle, die noch nicht bestätigt haben. Beim Start geht "Wir sind losgefahren" an die Kunden der Fahrt.
Zeiten und Start-Nachricht sind einstellbar.

## Noch nicht enthalten

CarPlay und Android Auto, Bezahlen, Google- oder Apple-Login, Anfragen oder Krankmeldungen (laufen über WhatsApp),
anwaltlich geprüfte Rechtstexte.

## Updates und Builds

Alles, was du selbst anlegen musst, steht in **EINRICHTUNG.md**. Die App braucht iOS 17 oder neuer.

**Änderung nur an Bildschirmen, Texten oder Logik:** Update ohne neuen Build.

```powershell
npm run update -- --message "Was geändert wurde"
```

**Neuer nativer Baustein oder Änderung an `app.json`:** Versionsnummer in `app.json` erhöhen, dann neu bauen.

```powershell
npx.cmd eas-cli build --platform android --profile preview
```

```powershell
npx.cmd eas-cli build --platform ios --profile preview
```

Prüf-Build ohne echte Schlüssel (nur ob alles zusammenbaut): `--profile kompiliertest`.

Das Profil `ohne-google` (iPhone-Test ohne Google, Version 0.3.0) ist seit dem 30.11. nicht mehr nutzbar, weil
echte Google-Schlüssel bei Expo liegen. Ab Version 0.4.0 wird mit `preview` gebaut.

## Datenbank und Server

- Schema in `supabase/migrations`. `supabase/seed.sql` ist nur für eine leere Datenbank (erfundene Daten).
- `supabase/functions`: `plan-route` (Routen), `customer-account` (Kundenzugänge, nur Dienstleister),
  `album-cleanup` (löscht abgelaufene Album-Dateien, läuft nachts, prüft ein Geheimnis aus der Datenbank).
- Wochenplan: `week_entries` enthält nur Ausnahmen, je Hund und Tag eine veröffentlichte Zeile und höchstens
  einen gespeicherten, noch nicht veröffentlichten Stand. Gelesen wird über `plan_rows` (Dienstleister) und
  `customer_week` (Kunden), geschrieben über `save_plan`, `publish_days` und `discard_days`.

Dienstleister-Konten werden **serverseitig** freigeschaltet:

```sql
update public.profiles set role = 'provider' where email = 'name@beispiel.de';
```

Kundenkonten legt ein Dienstleister in der App an (Kunden, Kunde öffnen, Zugang anlegen).

## Logo

`node assets-src/make-icons.js` erzeugt Logo und App-Symbole neu.
