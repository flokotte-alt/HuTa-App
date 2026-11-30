# Huta: Stand und Aufgaben

Zuletzt aktualisiert: 30.11.2026

## Beim nächsten Mal zuerst (Claude: Florian diese Liste direkt zeigen)

Stand am 30.11. gegen 17 Uhr: **Beide Builds 0.4.0 sind fertig. iPhone ist hochgeladen, Android noch nicht.**

- iPhone: Build 6 (`c394aafa-c724-4a39-9992-f687666f75bd`) ging an App Store Connect (Submission
  `38e0f4e6-7c4f-4578-b63f-11eeba50df69`). Apples Verarbeitung und die Anzeige in TestFlight sind nicht geprüft.
- Android: Versionscode 3 (`4f1c3f34-cfe8-405e-97de-b4ffaa2acd30`), Firebase-Datei laut Build-Log verwendet.
  Datei: https://expo.dev/artifacts/eas/qvhDJVklR2NttKsGGUkvvVMHbPCaIqrptqwnDTPkzXQ.aab

1. **Android hochladen.** Der automatische Upload scheiterte, weil bei Expo der Play-Schlüssel fehlt. Florian hat den
   Upload am 30.11. erlaubt. Entweder den Schlüssel einrichten (siehe unten), dann
   `npx.cmd eas-cli submit --platform android --profile preview --id 4f1c3f34-cfe8-405e-97de-b4ffaa2acd30`,
   oder die `.aab` von Hand in der Play Console in den internen Test laden.
2. TestFlight ansehen: Build 6 da und für die Gruppe "Team (Expo)" freigegeben?
3. **Auf den Handys testen** (Liste unten), besonders Karte, Navigation und Push.
4. Daten nachtragen (E-Mails, "Kunde seit", feste Tage, Stationen), Passwort ändern.
5. **Entscheidungen prüfen** (`UMSETZUNG.md`, Abschnitt 7). Kurzfassung wurde Florian am 30.11. gezeigt, noch keine Antwort.

### Florian: kurz nachsehen (am 30.11. angeleitet, von Claude nicht prüfbar)

- Google Cloud, Projekt `huta-push`: Sperre "Dienstkontoschlüssel erstellen" wieder einschalten
  ("Richtlinie der übergeordneten Ressource übernehmen").
- Organisation `flokotte-org`, IAM: die neue Rolle "Admin für Unternehmensrichtlinien" wieder entfernen.
- Projekt "HuTa App", IAM: Rolle **Owner/Inhaber** wieder eintragen (wurde beim Rollenwechsel ersetzt).
- Supabase "Huta", Edge Functions, Secrets: steht `GOOGLE_MAPS_KEY` da?
- Google-Schlüssel: Einschränkungen laut `EINRICHTUNG.md` A, Android mit beiden SHA-1
  (Uploadschlüssel beginnt mit `24:5A:6C:79`).
- Google Cloud läuft im kostenlosen Testzeitraum (Banner am 30.11.: noch rund 62 Tage).
  Rechtzeitig auf ein bezahltes Konto umstellen, sonst fällt die Karte aus. Budget mit Warnung anlegen.

### Android-Upload automatisch machen (einmalig, noch offen)

1. Google Cloud, Projekt `huta-push`: "Google Play Android Developer API" aktivieren.
2. Play Console, "Nutzer und Berechtigungen": `firebase-adminsdk-fbsvc@huta-push.iam.gserviceaccount.com` einladen,
   nur App Huta, Recht zum Veröffentlichen in Test-Tracks.
3. `npx.cmd eas-cli credentials --platform android`, Profil `preview`, "Google Service Account", Schlüssel für
   **Play Store Submissions**, vorhandenen `huta-push`-Schlüssel auswählen.

## Was am 30.11. gemacht wurde

- Build `ff16f363` (0.3.0, Build 5, ohne Google) war am 27.11. fertig. Florian: "ist glaube ich ready und klappt".
- Registrierung in Supabase abgeschaltet (nachgeprüft: `disable_signup` ist an).
- Google Cloud, Projekt "HuTa App": Schlüssel angelegt. `GOOGLE_MAPS_IOS_KEY` und `GOOGLE_MAPS_ANDROID_KEY` liegen bei
  Expo (preview und production, nachgeprüft). Server-Schlüssel laut Florian bei Supabase eingetragen.
- Firebase: Projekt `huta-push` (eigenes Projekt, weil "HuTa App" nicht auswählbar war), Android-App
  `de.dogworker.huta`. `GOOGLE_SERVICES_JSON` liegt bei Expo (preview und production).
- Push-Schlüssel (FCM V1) bei Expo hochgeladen und `de.dogworker.huta` zugewiesen. Schlüsseldatei aus "Downloads"
  gelöscht (nachgeprüft). Dafür war die Organisationssperre für `huta-push` vorübergehend aufgehoben.
- Version auf 0.4.0 erhöht, Typprüfung und App-Konfiguration ohne Fehler, beide Builds um 16:11 Uhr gestartet.

## Zugänge und Kennungen (ohne Passwörter)

- GitHub: `flokotte-alt/HuTa-App` (Zweig `main`)
- Expo: `@flomillo/huta`, Projekt-ID `be64770f-2a68-467c-a3b8-abe8562e7164`
- Supabase-Projekt: `eqzlxxvkxhxfejafoucl` (URL `https://eqzlxxvkxhxfejafoucl.supabase.co`)
- Google Cloud: Projekt "HuTa App" (Karten-Schlüssel), Firebase-Projekt `huta-push` (Push), Organisation `flokotte-org`
- App-Kennung: `de.dogworker.huta` (iOS und Android), iOS-Erweiterung `de.dogworker.huta.ExpoWidgetsTarget`,
  App-Gruppe `group.de.dogworker.huta`
- Apple-Team: Florian Kotte (RW686BC248), App Store Connect App-ID `6838889246`, SKU `huta-001`,
  TestFlight-Gruppe "Team (Expo)"
- Android: Play Console, App `de.dogworker.huta`, interner Test
- Auf einem neuen Rechner: Repo klonen, `npm install`, `.env` aus `.env.example` anlegen
  (Werte: `npx eas-cli env:list --environment preview`).
- Dienstleister-Konto von Florian: `info@dogworker-dresden.de` (Passwort nur Florian bekannt, vorläufig und schwach).

## Daten im Projekt (echt, nicht löschen oder überschreiben)

- Sechs Abholstationen in Dresden, dazu seit 26.11. "Huta (Halsbrücke)" als Start und Ziel.
- 17 Hunde an vorläufigen Kunden mit Platzhalter-E-Mail (`...@huta.invalid`). Feste Tage und Stationen fehlen noch.
- Aus dem alten Test übrig: Schließzeit "Weihnachtspause (Beispiel)", Konto `crawlerrobo@gmail.com`.

## Builds

- Installiert waren zuletzt die alten Test-Builds 0.1.0 (Commit `66ff3e0`) in TestFlight und im internen Play-Test.
  Sie **passen seit Migration 0007 nicht mehr zur Datenbank** und können keine Updates empfangen.
- 0.3.0: nur iPhone ohne Google. Build `88835c60` gescheitert (doppelte Signaturdateien), nach Korrektur `d5875b3`
  war Build `ff16f363` erfolgreich. Das Profil `ohne-google` ist seit den echten Schlüsseln nicht mehr nutzbar.
- 0.4.0: erster Build mit echten Google-Schlüsseln, am 30.11. für iPhone und Android erfolgreich (siehe oben).
- `expo-doctor` meldet seit dem 26.11. neuere Patch-Versionen einiger Expo-Pakete. Bewusst nicht aktualisiert.

## Aufgaben für Claude

1. Android 0.4.0 hochladen (siehe oben).
2. Auf Geräten testen, Änderungswünsche umsetzen.
3. Falls gewünscht: Videos auch auf Android verkleinern (zusätzlicher nativer Baustein).
4. Später: Dateien für App-Links auf der Website, Live-Aktivität.

## Aufgaben für Florian

- Die Punkte unter "kurz nachsehen".
- `EINRICHTUNG.md` G (Konten). E: Sentry (jederzeit).
- Kundendaten nachtragen: E-Mail, "Kunde seit", feste Tage, Stationen. Passwort ändern.
- Beispiel-Schließzeit löschen oder richtigstellen.
- Adresse "Huta (Halsbrücke)" prüfen. Schreibweise "Jacobistraße" bestätigen.
- Datenschutz und AGB liefern, Kontakt-E-Mail in `src/lib/legal.ts` ersetzen.
- Entscheiden: Testroboter-Konto `crawlerrobo@gmail.com` löschen?

## Noch nicht auf einem echten Gerät getestet

Navigation ohne Ansagen und Streckenwechsel, Kundenkarte, Standort im Hintergrund, Push samt eigenem Ton,
Datumsauswahl, Fotos und Videos (hochladen, abspielen, speichern), Vertragsdateien, Live-Aktualisierung,
Updates ohne Build, "Standort immer", große Schrift, kleine Bildschirme, Route mit echten Verkehrsdaten.

## Entscheidungen

- Zwei Apps, null Verbindung (siehe `CLAUDE.md`).
- 26.11.: Kunden sehen während der Fahrt den Live-Standort (ersetzt "Kein Live-Standort für Kunden").
- 26.11.: Automatische Ankunftserkennung entfällt, weiter nur mit dem Knopf (ersetzt 80 Meter, 45 Sekunden).
- Alle weiteren Entscheidungen zum neuen Konzept: `UMSETZUNG.md`, Abschnitt 7.
- 25.11.: "Standort immer" kommt mit in den Build. CarPlay, Android Auto, Bezahlen, Social-Login, Kontakte und Kalender nicht.
- 30.11.: Push für Android läuft über ein eigenes Firebase-Projekt `huta-push`.
- Dienstleister-Konten nur per SQL (`update public.profiles set role = 'provider' where email = ...`).
- Testroboter-Konto `crawlerrobo@gmail.com` stammt von Google (Zugriffe von Google-Adressen am 24.11., nie eingeloggt).
