# IntraMuros

Empfangen Sie in Gladys die **Warnungen**, **Neuigkeiten** und **Termine**, die Ihr Rathaus auf [IntraMuros](https://www.appli-intramuros.fr/) veröffentlicht.

> **Inoffizielle** Integration, nicht mit IntraMuros verbunden. Sie liest die öffentlichen Feeds Ihrer Gemeinde, die das offizielle Widget auf den Websites der Rathäuser anzeigt: kein Konto, kein API-Schlüssel. Der Dienst kann sie ohne Vorankündigung ändern. IntraMuros gibt es nur für französische Gemeinden.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store der externen Integrationen.
2. Suchen Sie **IntraMuros** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

1. Öffnen Sie den Reiter **Konfiguration** der Integration.
2. Geben Sie in der Aktion **Meine Gemeinde finden** den Namen Ihrer Gemeinde ein und starten Sie sie: Die passenden IntraMuros-Gemeinden werden mit ihrer `city_id` und `agglo_id` aufgelistet.
3. Übernehmen Sie die `city_id` in **Gemeinde-ID**. Optional: Übernehmen Sie die `agglo_id`, um die Neuigkeiten Ihres Gemeindeverbands hinzuzufügen.
4. Wählen Sie einen **Anzeigenamen** und das **Aktualisierungsintervall** (standardmäßig 30 Minuten, von 5 Minuten bis 24 Stunden).
5. Speichern Sie und klicken Sie auf **Verbindung testen**: Die Integration nennt die Anzahl der Neuigkeiten, Warnungen und anstehenden Termine.

## Verwendung

Die Integration erstellt ein **Gemeinde**-Gerät, das Sie im Reiter **Erkennung** hinzufügen. Es trägt drei Texte, die bei jedem Lesen aktualisiert werden:

- **Neueste Nachricht**: der Titel der letzten Veröffentlichung des Rathauses;
- **Neueste Warnung**: der Titel der letzten Warnung (eine Nachricht in einer Warnkategorie: Bauarbeiten, Wasserabschaltung, Wetter…);
- **Nächster Termin**: Datum und Titel des nächsten Termins im Kalender.

## Szenen und Dashboards

**Szenen-Auslöser** (nach Gemeinde filterbar):

- **Neue Nachricht des Rathauses**: jede neue Veröffentlichung, Warnungen inbegriffen. Variablen: Titel, Text, Veröffentlichungsdatum, Autor, Warnkategorie, Link, „ist eine Warnung“.
- **Neue Warnung des Rathauses**: nur Warnungen. Variablen: Titel, Text, Veröffentlichungsdatum, Warnkategorie, Link.
- **Neuer Termin im Kalender**: ein anstehender Termin wurde hinzugefügt. Variablen: Titel, Text, Beginn, Ende, Adresse, Link.

Beim ersten Lesen einer Gemeinde merkt sich die Integration die vorhandenen Veröffentlichungen, ohne eine Szene auszulösen: Nur die folgenden lösen aus. Höchstens fünf Auslösungen pro Typ und pro Lesevorgang.

**Szenen-Aktionen**:

- **IntraMuros aktualisieren**: liest die Feeds sofort; gibt die Anzahl der Neuigkeiten, Warnungen und anstehenden Termine zurück. Sie löst keine Szene aus: Das tun die neuen Einträge beim nächsten geplanten Lesen.
- **Neuesten Eintrag lesen**: die neueste Nachricht, die neueste Warnung oder der nächste Termin (Titel, Text, Datum, Link) für die folgenden Aktionen.

**Dashboard-Widgets**:

- **Neuigkeiten des Rathauses**: die neuesten Nachrichten, Warnungen markiert, mit der Anzahl der Warnungen, der Aktualisierungszeit und einem Knopf **Aktualisieren**. Einstellung „Nur Warnungen“ pro Widget.
- **Gemeindekalender**: die anstehenden Termine, mit dem Datum des nächsten und einem Knopf **Aktualisieren**.

## Datenschutz

Die Integration sendet IntraMuros nur die IDs der Gemeinde und des Gemeindeverbands. Sie speichert in ihrem Volume `/data` nur die IDs der bereits gesehenen Veröffentlichungen.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Forum der Gladys-Community](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/prohand/gladys-intramuros/issues).
