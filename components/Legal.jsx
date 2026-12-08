import { Header } from "./ui";

/* Stand: 8.12.2026. Platzhalter in [eckigen Klammern] vor dem Test mit echten Nutzern ausfüllen.
   Kein Rechtsrat: vor einem öffentlichen Start von der Hochschule oder einer Fachperson prüfen lassen. */
export function Privacy({ back }) {
  return (
    <div className="stack legal">
      <Header title="Datenschutz" onBack={back} />
      <h1>Datenschutzerklärung</h1>
      <p className="help small">BuddyFit ist ein Studienprojekt an der Technischen Hochschule Mittelhessen (Modul AI Product Development &amp; Management, WS 2026/27) und kein kommerzielles Angebot. Stand: 8. Dezember 2026.</p>

      <h3>1. Verantwortlich</h3>
      <p>Projektgruppe BuddyFit: [Namen der Gruppenmitglieder]<br />[Straße und Hausnummer], [PLZ und Ort]<br />E-Mail: [E-Mail-Adresse]</p>

      <h3>2. Welche Daten wir verarbeiten</h3>
      <ul className="bullets">
        <li><b>Konto</b> (nur wenn du eines anlegst): Profilname, ein gesalzener Hash deines Passworts (nie das Passwort selbst) und ein Anmelde-Token für 30 Tage.</li>
        <li><b>Angaben aus dem Einstieg:</b> Ziel, Erfahrung, Trainingstage und -dauer, Trainingsort, Art der Arbeit, Trainingszeit, Alter.</li>
        <li><b>Freiwillig:</b> Größe und Gewicht, um gelenkschonende Übungen auszuwählen.</li>
        <li><b>Training:</b> dein Plan, erledigte Sätze, Wiederholungen, Gewichte und deine Rückmeldung nach dem Training.</li>
        <li><b>Buddy und Spiel:</b> Name und Aussehen deines Buddys, Level, Erfahrungspunkte, Quests, Abzeichen.</li>
        <li><b>Pause:</b> Zeitraum und Grund deiner Auszeit. Der Grund ist nur für dich sichtbar.</li>
        <li><b>Freunde:</b> Freundschaften, Anfragen, Erinnerungen und Nachrichten in der App. Mit Konto bekommst du eine zufällige UserID. Andere angemeldete Nutzer sehen von dir nur Profilnamen, Ziel, Trainingszeit, Trainingsort, Aussehen und Level deines Buddys und ob du pausierst, und zwar nur, wenn du dein Profil öffentlich schaltest (standardmäßig aus), wenn sie deine UserID kennen oder wenn zwischen euch eine Anfrage oder Freundschaft besteht.</li>
        <li><b>Körpermaße</b> (nur nach deiner ausdrücklichen Einwilligung): Gewicht, Bauch-, Oberarm- und Brustumfang.</li>
      </ul>
      <p>Wir fragen keinen Klarnamen, keine Adresse und keine Diagnosen oder Erkrankungen ab.</p>

      <h3>3. Wofür und auf welcher Grundlage</h3>
      <ul className="bullets">
        <li>Plan erstellen, Fortschritt zeigen, Buddy und Freunde-Funktionen bereitstellen: Art. 6 Abs. 1 lit. b DSGVO (Nutzung der App).</li>
        <li>Größe, Gewicht und Körpermaße können Gesundheitsdaten sein. Wir verarbeiten sie nur mit deiner Einwilligung (Art. 6 Abs. 1 lit. a und Art. 9 Abs. 2 lit. a DSGVO). Du kannst sie jederzeit widerrufen und die Daten löschen.</li>
        <li>Für unseren Projektbericht werten wir die Nutzung nur zusammengefasst und ohne Namen aus.</li>
      </ul>

      <h3>4. Speicherung auf deinem Gerät</h3>
      <p>Die App speichert im Browser (Local Storage) deinen aktuellen Stand, eine zufällige Geräte-ID, deine Anzeige-Einstellung (hell oder dunkel) und, falls du angemeldet bist, dein Anmelde-Token. Das ist für die Funktion der App nötig. Wir setzen keine Tracking- oder Werbe-Cookies.</p>

      <h3>5. Dienstleister</h3>
      <ul className="bullets">
        <li><b>Vercel Inc.</b> (USA): Hosting der App. Beim Aufruf werden technische Daten wie IP-Adresse und Zeitpunkt verarbeitet.</li>
        <li><b>Convex, Inc.</b> (USA): Datenbank für Konto, Plan, Training, Buddy und Freunde.</li>
        <li>Bei Anbietern in den USA können Daten in den USA verarbeitet werden. [Rechtsgrundlage der Übermittlung ergänzen, z. B. EU-US Data Privacy Framework oder Standardvertragsklauseln]</li>
        <li><b>Später:</b> ein KI-Anbieter für Coach Toni und ein Analyse-Dienst (PostHog, EU-Hosting). Beides aktivieren wir erst nach Information und, wo nötig, nach deiner Zustimmung.</li>
      </ul>

      <h3>6. Wie lange</h3>
      <p>Bis du deine Daten löschst, spätestens nach Ende des Projekts. Dann löschen wir alle Testdaten.</p>

      <h3>7. Deine Rechte</h3>
      <p>Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerruf deiner Einwilligung. Löschen kannst du selbst unter Profil → „Alle Daten löschen“ (mit Konto: „Konto und Daten löschen“), Körpermaße unter Profil → Körpermaße. Für alles andere schreib uns per E-Mail. Du kannst dich außerdem bei einer Datenschutz-Aufsichtsbehörde beschweren, zum Beispiel beim Hessischen Beauftragten für Datenschutz und Informationsfreiheit.</p>

      <h3>8. Hinweis zur Gesundheit</h3>
      <p>BuddyFit ersetzt keine ärztliche Beratung. Pläne und Begründungen werden automatisch erstellt.</p>
    </div>
  );
}

export function Imprint({ back }) {
  return (
    <div className="stack legal">
      <Header title="Impressum" onBack={back} />
      <h1>Impressum</h1>
      <h3>Angaben gemäß § 5 DDG</h3>
      <p>[Vor- und Nachname der verantwortlichen Person]<br />Projektgruppe BuddyFit<br />[Straße und Hausnummer]<br />[PLZ und Ort]</p>
      <h3>Kontakt</h3>
      <p>E-Mail: [E-Mail-Adresse]</p>
      <h3>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h3>
      <p>[Vor- und Nachname], Anschrift wie oben</p>
      <h3>Projekt</h3>
      <p>Studienprojekt im Modul AI Product Development &amp; Management an der Technischen Hochschule Mittelhessen, Wintersemester 2026/27. Gruppenmitglieder: [Namen]. Kein kommerzielles Angebot.</p>
      <h3>Haftung</h3>
      <p className="small">Die Inhalte wurden sorgfältig erstellt. Für Richtigkeit, Vollständigkeit und Aktualität, insbesondere der Trainingsempfehlungen, übernehmen wir keine Gewähr. BuddyFit ersetzt keine ärztliche Beratung.</p>
    </div>
  );
}
