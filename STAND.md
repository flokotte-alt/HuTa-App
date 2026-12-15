# Huta: Stand und Aufgaben

Zuletzt aktualisiert: 14.12.2026

Nachtrag 14.12.: Start ist immer der aktuelle Standort; eigene Adressen als Ziel oder Extra-Stopp (auch unterwegs, werden
gemerkt, `stations.is_custom`); "Zurück zum letzten Stopp"; Navigation führt nach dem letzten Hund zum Ziel, dort
"Angekommen, Fahrt beenden"; Fehler behoben, bei dem nach "Nächster Stopp" die Ankunftszeit auf "jetzt" sprang.
Migration 0015 angewendet, Test-Urlaub von Sugar gelöscht. Als OTA verschickt (Gruppe `6bd085eb-0300-400a-be90-34025b7b319a`). **Auf keinem Handy getestet: zuerst eine Testfahrt.**

Nachtrag 14.12. (2): Kundenansicht neu (diese und kommende Woche untereinander, eigener Hund oben und grün, "Zuletzt
aktualisiert", Holen und Bringen kompakt; Migration 0016 angewendet). Nur in der Web-Vorschau mit erfundenen Daten
geprüft. Urlaub: Kunden sehen kein U, der Hund bleibt stehen, bis er ausgetragen und veröffentlicht ist.
**Zum Testen umgestellt, wieder zurückstellen:** `info@dogworker-dresden.de` hat gerade die Rolle "customer" und ist mit
"Test Kunde" verknüpft (zurück: `profiles.role = 'provider'`, `customers.user_id = null`). "Testhund" steht bis 25.12.
veröffentlicht als Selbstabholung in der Woche (diese `week_entries` danach löschen).

Nachtrag 14.12. (3): In der Routenplanung lassen sich Stopps und einzelne Hunde nur für diese Fahrt entfernen. Noch nicht getestet. Mit der Kundenansicht als OTA verschickt (Gruppe `9fa5896d-34e2-4fe1-9f18-e096a803df7a`).

Nachtrag 14.12. (4): Kundenansicht: Morgens/Nachmittags kurz beim eigenen Hund in der Wochenliste, Antippen zeigt den Tag ausführlich (eigener Block entfallen).

Nachtrag 14.12. (5): Letztes OTA Gruppe `3b0aeda6-f6fe-4faa-aeb3-85265d294c8a`. Danach auf Florians Wunsch: eigener Hund in eigener, groesserer Zeile, andere darunter unter "Auch dabei".

Nachtrag 14.12. (6): Wochen umschaltbar. Testhund heisst jetzt "Milla" (Regeln im Profil: frueh Annenstrasse 2, nachmittags Wohnung, mittwochs frueh Wohnung und nachmittags Jacobistrasse 5; in der Woche nur bis 22.12. veroeffentlicht). Milla erscheint beim Planen mit Stopp: dort bei Bedarf entfernen.

Letztes OTA am 14.12.: Gruppe `b11d7b11-abf1-4e80-9054-1593d5ec81e4` (eigene Zeile, Wochen umschaltbar). Auf den Handys noch zu prüfen.

Nachtrag 14.12. (7): Kompletter Bug-Test (Code, Datenbank mit zurueckgerolltem Probelauf, alle Seiten in der Web-Vorschau). Behoben: Wisch-Effekt beim Oeffnen, Update-Neustart mitten in der Bedienung, falsche Woche beim schnellen Blaettern, Zuruecksetzen der Woche durch Mitteilungsleiste, zweiter Sprung aus der Urlaubsuebersicht, haengende Navi-Fehlermeldung, "zu" an vergangenen Schliesstagen (Kunden), geleerte E-Mail, unbekannte Links. Florians Konto ist wieder Dienstleister, Testkunde ohne Zugang, Testwochen geloescht. Auf dem Geraet noch nicht geprueft.

Letztes OTA am 14.12. (nach dem Bug-Test): Gruppe `d9a4b3b5-79f5-4535-b228-131809442160`. Auf den Handys noch zu pruefen: kein Wisch-Effekt beim Oeffnen.

Nachtrag 15.12.: Kunden sehen unter jedem Datum, wer faehrt (Sindy oder Flo; Migration 0017, Funktion my_week_drivers, beruecksichtigt Abweichungen aus day_drivers sofort, ohne Veroeffentlichen).

## Beim nächsten Mal zuerst (Claude: Florian diese Liste direkt zeigen)

Sitzungsende 07.12.: Alles committet und gepusht, alle App-Änderungen als OTA für 0.4.0 verschickt.

1. **Handys prüfen** (App zweimal öffnen): Testfahrt-Schalter, Karte in der Routenplanung, Seiten "Datenschutz" und "AGB".
2. **Website:** die zwei verschiedenen IBANs (Impressum gegen AGB) prüfen, Text aus `RECHTSTEXTE.md` auf eine neue
   Seite stellen und Claude die Adresse schicken. Die dortige Datenschutzerklärung nennt noch "Privacy Shield" (veraltet).
3. **Rechtstexte prüfen lassen**, Auftragsverarbeitungsvertrag bei Supabase abschließen.
4. **Nachrichten testen:** Testkunde mit Zugang auf einem Handy, dann eine echte Fahrt, solange sonst kein Kunde einen
   Zugang hat. Danach "Test Kunde" mit "Testhund" löschen.
5. **Kundenstart (Vorschlag):** bis 18.12. selbst testen und neue Version bauen, ab 04.01. geschlossener Google-Test
   (mindestens 12 Android-Tester, 14 Tage), ab 18.01. Freigaben beantragen, Start etwa 01.02.2027.
6. **PC:** "SYSCLEANER" deinstallieren (vermutlich Ursache der täglichen Fehlermeldung).

Verlauf des Tages:

Nachtrag 07.12.: Tag in der Woche antippen wechselt die Tagesliste, mehrere Routen je Tag, "wer fährt" je Tag (Regel in
`src/lib/drivers.ts`: Mo, Di Sindy, Mi bis Fr Flo). Dazu: mehrere Hunde auf einmal hinzufügen, Kunden sehen Abholorte (0012). Migrationen 0011 und 0012 angewendet,
als OTA verschickt (Gruppe `68a58717-204f-4b5a-bdc5-afbb74a10204`). **Auf den Handys noch nicht getestet.**

Nachtrag 07.12. (2): Schalter "Testfahrt" in der Planung (Kunden bekommen keine Nachricht und sehen nichts; Migration
0013, angewendet) und zoombare Karte über der Planung (plan-route Version 4 liefert den Straßenverlauf).
Als OTA verschickt (Gruppe `143ac70a-c288-4c5d-bf53-3144b2b52442`), **Karte noch auf keinem Handy gesehen.**

Nachtrag 07.12. (3): Beim Start einer echten Fahrt geht jetzt "Wir sind losgefahren" an die Kunden dieser Fahrt
(Migration 0014, angewendet, ohne App-Update wirksam). Mit einem echten Kunden-Zugang noch nicht getestet.

Nachtrag 07.12. (4): Datenschutz und AGB (Nutzungsbedingungen) in der App (`src/lib/legal.ts`, Textfassung für die
Website in `RECHTSTEXTE.md`). Als OTA verschickt (Gruppe `63d18c58-7172-41d6-ab99-1a5147977772`), **nicht anwaltlich geprüft.** Florian hat die
Regel "Urlaub in der App = Absage" am 07.12. bestätigt. Offen: Text auf die Website stellen (Stores brauchen eine Web-Adresse),
Auftragsverarbeitungsvertrag bei Supabase abschließen, IBAN auf der Website prüfen. Falls Sentry aktiviert wird,
Datenschutz ergänzen.

Stand am 07.12.: Neue Wünsche umgesetzt (Kunden-Wochentabelle, kein Live-Standort für Kunden, größere Tagesliste
und Woche, Datum am Album, Hinweis zum Abholen/Bringen, Farben der Website). Migration 0010 ist angewendet.
Dropdowns ergänzt, alles als OTA für 0.4.0 verschickt (Gruppe `4bd544cc-91b5-4fca-a91a-843ad4674cf2`).
**Noch nicht auf einem Gerät getestet.**
Beim nächsten Build die Standort-Texte in `app.json` anpassen (dort steht noch, Kunden sehen den Standort) und
App-Symbol/Startbild auf die neuen Farben bringen. Testkunde "Test Kunde" mit "Testhund" danach wieder löschen.
Die Liste vom 01.12. darunter: Konto der Mitarbeiterin und Test zu zweit sind erledigt.

Stand am 01.12. abends (Sitzung beendet): Zwei Updates ohne Build (OTA) für 0.4.0 sind veröffentlicht (iPhone und
Android), zuletzt das **neue Home** (Gruppe `2bf3f4f0-8e67-48fc-877d-5725d8e1aec4`, davor
`8dc8866f-d6b4-494a-aacf-7b771df6bccc`). Migrationen 0008 und 0009 sind angewendet. Alles committet und gepusht.
**Auf den Handys noch nicht geprüft.**

1. **Konto für die Mitarbeiterin** `sindy@dogworker-dresden.de` (am 01.12. gewünscht, noch nicht angelegt).
   Florian: Supabase, Projekt **Huta**, "Authentication", "Users", "Add user", "Create new user", Passwort selbst
   eintragen, Haken bei "Auto Confirm User". Danach Claude Bescheid sagen (Rolle "provider" per SQL).
   Passwort stand im Chat und ist leicht zu erraten: besser ein anderes wählen oder nach dem ersten Login ändern.
2. **Beide Dienstleister-Handys aktualisieren** (App zweimal öffnen), bevor bearbeitet wird. Die alte Ansicht
   veröffentlicht noch alle Wochen auf einmal.
3. **Neues Home prüfen:** ändern (gestrichelt), "Speichern" (gelb), "Veröffentlichen" (Kunden sehen es). Zu zweit
   testen, auch die Warnung "Inzwischen anders gespeichert".
4. Außerdem prüfen: Hundeprofile, Route mit Wohnadressen, Wohnungs-Button, "Nächster Stopp".

Registrierung: abgeschaltet (am 01.12. erneut nachgeprüft, `disable_signup` ist an), die App hat nur "Anmelden".
Kundenkonten legen die Dienstleister in der App unter "Kunden" an.

- Offen zu bestätigen: Puffer Merlin (2 Min.) und Rudi (1 Min.) aus dem alten Bestand übernommen, ebenso
  "Schlüssel vorhanden". Frieda ohne eigenen Puffer (Standard 5 Min.). Straße von Noxi als "Papstdorfer Straße"
  geschrieben. Koordinaten "Ostrauer Straße" = Ecke Junghansstraße.
- Sicherung der alten Daten liegt in der Datenbank im Schema `backup_20261201`. Nach der Prüfung löschen.

Darunter die ältere Liste vom 30.11. (Builds):

Stand am 30.11. abends (Sitzung beendet): **Version 0.4.0 ist für iPhone und Android gebaut und hochgeladen.**
Laut Florian ist sie auf dem Handy angekommen (Gerät nicht genannt). **Noch nicht getestet.**

- iPhone: Build 6 (`c394aafa-c724-4a39-9992-f687666f75bd`) ging an App Store Connect (Submission
  `38e0f4e6-7c4f-4578-b63f-11eeba50df69`). Apples Verarbeitung und die Anzeige in TestFlight sind nicht geprüft.
- Android: Versionscode 3 (`4f1c3f34-cfe8-405e-97de-b4ffaa2acd30`), im internen Play-Test (Submission
  `f2c3a7bd-1aaa-4e85-a947-0fb76164bd7c`, Status "completed"). Firebase-Datei laut Build-Log verwendet.
  Die Anzeige in der Play Console ist nicht geprüft.

1. **Auf den Handys testen** (Liste unten), besonders Karte, Navigation und Push.
2. Klären, ob 0.4.0 auf beiden Geräten (iPhone und Android) da ist.
3. Daten nachtragen (E-Mails, "Kunde seit"), Passwort ändern.
4. **Entscheidungen prüfen** (`UMSETZUNG.md`, Abschnitt 7). Kurzfassung wurde Florian am 30.11. gezeigt, noch keine Antwort.
5. Die Punkte unter "kurz nachsehen" (Absicherung in Google).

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

### Uploads

Beide Uploads gehen seit dem 30.11. per Befehl:
`npx.cmd eas-cli submit --platform ios|android --profile preview --latest`.
Für Android nutzt Expo das Dienstkonto `firebase-adminsdk-fbsvc@huta-push.iam.gserviceaccount.com`
(in der Play Console für die App eingeladen, Schlüssel bei Expo für "Play Store Submissions" zugewiesen).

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
- Play-Zugang für Uploads eingerichtet, beide Builds hochgeladen.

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

- Am 01.12. auf Florians Anweisung neu angelegt: 17 Hunde mit Besitzern (Platzhalter-E-Mail `...@huta.invalid`),
  Wohnadressen, festen Tagen, Regeln und Puffern. Die alten Hunde, Kunden, ihr Wochenplan und 4 alte Fahrten sind gelöscht.
- Abholstationen: Annenstraße 2, Jacobistraße 5, Wasastraße 4, Tolkewitzer Straße 70, Hölderlinstraße 9,
  Käthe-Kollwitz-Ufer 8c, Müller-Berset-Straße 25, Ostrauer Straße. Dazu "Huta (Halsbrücke)" als Start und Ziel.
  "Heinrich-Schütz-Straße 18" ist archiviert (Wohnung von Merlin).
- Wohnadressen liegen zusätzlich als versteckte Stationen vor (`stations.is_home`), gepflegt von der Datenbank.
- Aus dem alten Test übrig: Schließzeit "Weihnachtspause (Beispiel)", Konto `crawlerrobo@gmail.com`.

## Was am 01.12. gemacht wurde

- Home neu: Tagesliste in zwei Spalten, Woche kompakt, beides auf einem Bildschirm; "4 Wochen weiter" entfernt.
- Änderungen werden am Handy gesammelt, "Speichern" sichert sie für alle Dienstleister, "Veröffentlichen" gilt für
  die angezeigte Woche. Warnung, wenn jemand anderes denselben Hund am selben Tag inzwischen anders gespeichert hat.
- Migration `0009_speichern_und_veroeffentlichen.sql` (angewendet), Logik und Rechte in zurückgerollter Probe geprüft.
  Live-Aktualisierung zwischen zwei echten Handys nicht getestet (Ersatz: neu laden alle 15 Sekunden).
- Home der Dienstleister: eine Tagesliste. Wochenliste: je Tag eine Liste ohne Lücken, darunter "+".
- Migration `0008_wohnadressen_und_tagesregeln.sql` (angewendet): Wohnadresse als Fahrziel, Regeln je Wochentag,
  Wohnungs-Button getrennt für morgens und nachmittags. Logik und Rechte in einer zurückgerollten Probe geprüft.
- Hundeprofil: abweichende Tage, Wohnadresse mit automatischer Koordinatensuche.
- Oberfläche in der Web-Vorschau gegen einen lokalen Test-Server mit erfundenen Daten geprüft (Tagesliste,
  Wochenliste streichen und hinzufügen, Hundeprofil speichern). Fahrbildschirm dort nicht geprüft.

## Builds

- Installiert waren zuletzt die alten Test-Builds 0.1.0 (Commit `66ff3e0`) in TestFlight und im internen Play-Test.
  Sie **passen seit Migration 0007 nicht mehr zur Datenbank** und können keine Updates empfangen.
- 0.3.0: nur iPhone ohne Google. Build `88835c60` gescheitert (doppelte Signaturdateien), nach Korrektur `d5875b3`
  war Build `ff16f363` erfolgreich. Das Profil `ohne-google` ist seit den echten Schlüsseln nicht mehr nutzbar.
- 0.4.0: erster Build mit echten Google-Schlüsseln, am 30.11. für iPhone und Android erfolgreich (siehe oben).
- `expo-doctor` meldet seit dem 26.11. neuere Patch-Versionen einiger Expo-Pakete. Bewusst nicht aktualisiert.

## Aufgaben für Claude

1. Florian beim Testen auf den Geräten begleiten, Änderungswünsche umsetzen.
2. Falls gewünscht: Videos auch auf Android verkleinern (zusätzlicher nativer Baustein).
3. Später: Dateien für App-Links auf der Website, Live-Aktivität.

## Aufgaben für Florian

- Die Punkte unter "kurz nachsehen".
- `EINRICHTUNG.md` G (Konten). E: Sentry (jederzeit).
- Kundendaten nachtragen: E-Mail, "Kunde seit". Passwort ändern.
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
- 07.12.: Kunden sehen **keinen** Live-Standort mehr, nur Ankunftszeit und Treffpunkt (ersetzt die Entscheidung vom 26.11.).
- 26.11.: Automatische Ankunftserkennung entfällt, weiter nur mit dem Knopf (ersetzt 80 Meter, 45 Sekunden).
- Alle weiteren Entscheidungen zum neuen Konzept: `UMSETZUNG.md`, Abschnitt 7.
- 25.11.: "Standort immer" kommt mit in den Build. CarPlay, Android Auto, Bezahlen, Social-Login, Kontakte und Kalender nicht.
- 30.11.: Push für Android läuft über ein eigenes Firebase-Projekt `huta-push`.
- Dienstleister-Konten nur per SQL (`update public.profiles set role = 'provider' where email = ...`).
- Testroboter-Konto `crawlerrobo@gmail.com` stammt von Google (Zugriffe von Google-Adressen am 24.11., nie eingeloggt).
