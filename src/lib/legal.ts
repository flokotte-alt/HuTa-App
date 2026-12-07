// Datenschutzerklaerung und Nutzungsbedingungen der App. Noch nicht anwaltlich geprueft.
// Bei neuen Diensten (z.B. Sentry) oder neuen Daten hier ergaenzen und RECHTSTEXTE.md neu erzeugen.
export const CONSENT_VERSION = '2026-12';
export const LEGAL_DATE = 'Stand: Dezember 2026';
export const WEBSITE_AGB_URL = 'https://dogworker-dresden.de/agbs-widerruf-datenschutz/';

export type LegalSection = { title: string; body: string };

export const PRIVACY_TEXT: LegalSection[] = [
  {
    title: '1. Wer ist verantwortlich?',
    body: 'DogWorker Dresden, Inhaber Florian Kotte\nDittmannsdorfer Straße 5, 09633 Halsbrücke\nTelefon: 0173 5982517\nE-Mail: info@dogworker-dresden.de\n\nDiese Erklärung gilt für die App unserer Hundetagesstätte. Die App ist nur für unsere Kundinnen und Kunden und unser Team gedacht.',
  },
  {
    title: '2. Welche Daten verarbeiten wir?',
    body: 'Über dich: Name, E-Mail-Adresse, Telefonnummer, Beginn der Kundschaft, dein Passwort (nur verschlüsselt), Verträge und andere Dateien zu deiner Betreuung, deine Zustimmung zu diesen Texten mit Datum.\n\nÜber deinen Hund und die Betreuung: Name, feste Wochentage, Wochenplan, Treffpunkt oder Wohnadresse samt Kartenposition, Art der Übergabe, ob wir einen Wohnungsschlüssel haben, Notizen und Hinweise zum Abholen und Bringen.\n\nAus der Nutzung: Urlaub und Absagen, Bestätigungen, Wohnungs-Wünsche, Ankunftszeiten deiner Fahrten, Reaktionen im Album.\n\nTechnisch: ein Geräte-Kennzeichen für Push-Nachrichten sowie beim Zugriff auf unsere Dienste IP-Adresse, Zeitpunkt, Geräteart, Betriebssystem und App-Version.',
  },
  {
    title: '3. Wozu und auf welcher Grundlage?',
    body: 'Wir nutzen die Daten, um die Betreuung zu planen, deinen Hund abzuholen und zu bringen, dich zu informieren und deinen Zugang zu verwalten. Grundlage ist der Betreuungsvertrag mit dir (Art. 6 Abs. 1 Buchst. b DSGVO).\n\nPush-Nachrichten und Fotos auf deinem Gerät speichern geschieht nur mit deiner Erlaubnis (Art. 6 Abs. 1 Buchst. a DSGVO).\n\nDie technischen Daten brauchen wir für einen sicheren und fehlerfreien Betrieb (Art. 6 Abs. 1 Buchst. f DSGVO).\n\nWas wir nach Steuer- und Handelsrecht aufbewahren müssen, bewahren wir auf (Art. 6 Abs. 1 Buchst. c DSGVO).\n\nOhne Name, E-Mail-Adresse und die Angaben zu deinem Hund können wir dir keinen Zugang geben. Die Betreuung selbst ist auch ohne App möglich.',
  },
  {
    title: '4. Wer sieht was?',
    body: 'Deine Kontaktdaten, Adresse, Dateien, Notizen und Regeln sehen nur wir und unsere Mitarbeitenden.\n\nAndere Kunden sehen von dir nur den Namen deines Hundes in der Wochenliste.\n\nWir verkaufen keine Daten, zeigen keine Werbung und werten dein Verhalten nicht aus.',
  },
  {
    title: '5. Standort',
    body: 'Dein eigener Standort wird nicht erfasst.\n\nWährend einer Fahrt überträgt das Handy der Person, die fährt, den Standort des Fahrzeugs, auch bei gesperrtem Bildschirm. Daraus berechnen wir die Ankunftszeiten. Kunden sehen den Standort des Fahrzeugs nicht. Gespeichert wird nur der letzte Wert, nach der Fahrt wird er gelöscht.\n\nFür unsere Mitarbeitenden gilt: Der Standort wird nur während einer selbst gestarteten Fahrt und nur für die Ankunftszeiten und die Navigation verarbeitet (§ 26 BDSG, Art. 6 Abs. 1 Buchst. b DSGVO). Eine Kontrolle von Verhalten oder Leistung findet nicht statt.',
  },
  {
    title: '6. Fotos und Videos',
    body: 'Fotos und Videos im Album stellen nur wir ein. Alle Kundinnen und Kunden sehen sie und können sie speichern. Sie werden nach wenigen Tagen automatisch gelöscht. Das Datum der Löschung steht am Bild.\n\nDeine Reaktion sehen wir mit deinem Namen, andere sehen nur die Anzahl.\n\nBist du auf einem Bild zu erkennen oder möchtest du ein Bild deines Hundes nicht im Album haben, sag uns Bescheid. Wir entfernen es.',
  },
  {
    title: '7. Welche Dienste helfen uns?',
    body: 'Supabase (Supabase Inc.): Datenbank, Anmeldung und Dateispeicher. Die Daten liegen im Rechenzentrum in Frankfurt am Main.\n\nExpo (650 Industries, Inc., USA): Zustellung der Push-Nachrichten und Updates der App.\n\nApple und Google: Zustellung der Push-Nachrichten auf dein Handy und Vertrieb der App über ihre Stores.\n\nGoogle Maps (Google Ireland Limited): Karten, Navigation und Routenberechnung. Beim Anzeigen einer Karte erhält Google technische Daten wie IP-Adresse und Geräteangaben, bei der Navigation auch den Standort des Fahrergeräts und die Ziele. Namen von Kunden oder Hunden übermitteln wir dafür nicht.\n\nOpenStreetMap (OpenStreetMap Foundation, Großbritannien): Wenn wir eine Adresse eintragen, wird dazu die Kartenposition gesucht. Übermittelt wird nur die Adresse.',
  },
  {
    title: '8. Übermittlung außerhalb der EU',
    body: 'Einige dieser Anbieter haben ihren Sitz in den USA oder können von dort auf Daten zugreifen. Das geschieht nur auf Grundlage des EU-U.S. Data Privacy Framework, der EU-Standardvertragsklauseln oder eines Angemessenheitsbeschlusses der EU-Kommission (Art. 44 ff. DSGVO).',
  },
  {
    title: '9. Wie lange speichern wir?',
    body: 'Standort des Fahrzeugs: bis zum Ende der Fahrt.\n\nFotos und Videos: wenige Tage.\n\nGeräte-Kennzeichen für Push: bis du dich abmeldest oder dein Zugang gelöscht wird.\n\nKonto, Hundedaten, Wochenpläne und Fahrten: solange du unsere Betreuung nutzt. Danach löschen wir sie, sobald wir sie nicht mehr brauchen.\n\nVerträge und Abrechnungsunterlagen: so lange, wie das Gesetz es vorschreibt.',
  },
  {
    title: '10. Deine Rechte',
    body: 'Du kannst Auskunft über deine Daten verlangen, sie berichtigen oder löschen lassen, die Verarbeitung einschränken lassen und deine Daten in einem gängigen Format erhalten (Art. 15 bis 20 DSGVO).\n\nDu kannst der Verarbeitung widersprechen, soweit sie auf unserem berechtigten Interesse beruht (Art. 21 DSGVO).\n\nEine Erlaubnis kannst du jederzeit zurücknehmen, zum Beispiel Push-Nachrichten in den Einstellungen deines Handys.\n\nSchreib dafür einfach an info@dogworker-dresden.de. Auch dein Zugang wird auf diesem Weg gelöscht.\n\nDu kannst dich außerdem bei einer Datenschutzbehörde beschweren, für uns ist das die Sächsische Datenschutz- und Transparenzbeauftragte in Dresden (www.datenschutz.sachsen.de).',
  },
];

export const TERMS_TEXT: LegalSection[] = [
  {
    title: '1. Wofür gelten diese Bedingungen?',
    body: 'Sie gelten für die Nutzung der App von DogWorker Dresden, Inhaber Florian Kotte, Dittmannsdorfer Straße 5, 09633 Halsbrücke, Telefon 0173 5982517, info@dogworker-dresden.de.\n\nFür die Betreuung deines Hundes gelten weiterhin dein Betreuungsvertrag und unsere Allgemeinen Geschäftsbedingungen. Preise, Zahlung, Kündigung und Haftung für die Betreuung ändern sich durch die App nicht. Widersprechen sich die Texte, gehen Betreuungsvertrag und AGB vor.',
  },
  {
    title: '2. Dein Zugang',
    body: 'Die App kostet nichts. Den Zugang legen wir für dich an, eine eigene Registrierung gibt es nicht.\n\nBeim ersten Anmelden wählst du ein eigenes Passwort. Halte es geheim und gib deinen Zugang nicht an Fremde weiter. Wenn du glaubst, dass jemand anderes ihn nutzt, sag uns sofort Bescheid.',
  },
  {
    title: '3. Was die App macht',
    body: 'Die App zeigt dir den Wochenplan, wo dein Hund abgeholt und hingebracht wird, die voraussichtliche Ankunftszeit während einer Fahrt und das Fotoalbum. Mit deiner Erlaubnis schickt sie dir Nachrichten.\n\nVerbindlich ist der von uns veröffentlichte Wochenplan. Ändern können ihn nur wir.',
  },
  {
    title: '4. Absagen und Urlaub',
    body: 'Für die Tagesbetreuung gilt aus unseren AGB (§ 6 Abs. 4): Absagen, die vor 18 Uhr des Vortages eingehen, werden berücksichtigt und sind kostenlos. Absagen nach 18 Uhr des Vortages werden zu 100 % in Rechnung gestellt.\n\nEin in der App eingetragener Urlaub gilt als Absage für diese Tage. Es zählt der Zeitpunkt, zu dem du ihn einträgst.\n\nKrankmeldungen und kurzfristige Änderungen schickst du uns bitte per WhatsApp oder rufst an.',
  },
  {
    title: '5. Abholen und Bringen',
    body: 'Angezeigte Ankunftszeiten sind Schätzungen. Verkehr, Wetter oder andere Stopps können sie verschieben.\n\nSei bitte rechtzeitig am Treffpunkt und bestätige in der App, wenn sie dich darum bittet. Abholen oder Bringen an der Wohnung gibt es nur, wenn wir das mit dir vereinbart haben.\n\nKlappt etwas nicht, ruf uns an. Verlass dich bei dringenden Dingen nicht allein auf die App.',
  },
  {
    title: '6. Fotos und Videos',
    body: 'Die Bilder im Album sind für dich und deine Familie gedacht. Bilder, auf denen Menschen oder fremde Hunde zu sehen sind, darfst du nur mit Einverständnis der Betroffenen veröffentlichen, zum Beispiel in sozialen Netzwerken. Eine gewerbliche Nutzung ist nicht erlaubt.',
  },
  {
    title: '7. Faire Nutzung',
    body: 'Nutze die App nur für deine eigene Betreuung. Versuche nicht, an Daten anderer zu kommen oder den Betrieb zu stören. Bei Missbrauch können wir den Zugang sperren. Dein Betreuungsvertrag bleibt davon unberührt.',
  },
  {
    title: '8. Verfügbarkeit',
    body: 'Wir bemühen uns, dass die App läuft, können das aber nicht ununterbrochen zusagen. Wartung, Netzprobleme oder Störungen bei anderen Anbietern können dazu führen, dass Anzeigen fehlen oder Nachrichten spät oder gar nicht ankommen. Für die Nutzung brauchst du eine Internetverbindung, deren Kosten du selbst trägst.',
  },
  {
    title: '9. Haftung für die App',
    body: 'Wir haften unbeschränkt bei Vorsatz und grober Fahrlässigkeit, bei Verletzung von Leben, Körper oder Gesundheit und nach dem Produkthaftungsgesetz.\n\nBei leichter Fahrlässigkeit haften wir nur, wenn wir eine wesentliche Pflicht verletzen, auf deren Erfüllung du vertrauen darfst, und dann nur für den vorhersehbaren, typischen Schaden. Im Übrigen ist die Haftung ausgeschlossen.',
  },
  {
    title: '10. Ende und Änderungen',
    body: 'Du kannst die App jederzeit löschen und die Löschung deines Zugangs verlangen. Endet deine Betreuung bei uns, endet auch der Zugang.\n\nÄndern sich diese Bedingungen, sagen wir dir das mindestens vier Wochen vorher. Bist du nicht einverstanden, kannst du die Nutzung der App beenden.',
  },
  {
    title: '11. Schluss',
    body: 'Es gilt deutsches Recht. Zwingende Vorschriften zum Schutz von Verbraucherinnen und Verbrauchern bleiben unberührt. Ist eine Regelung unwirksam, gelten die übrigen weiter.',
  },
];

export const CONSENT_SUMMARY =
  'Ich habe die Datenschutzerklärung gelesen und akzeptiere die Nutzungsbedingungen.';
