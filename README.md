# React + Vite

## Sprachen

Der Sprachumschalter im Header zeigt die Seite auf Deutsch, Englisch oder
Französisch. Die Auswahl wird lokal im Browser gespeichert; standardmäßig wird
Deutsch verwendet. Die Texte stehen in `src/translations.js`. Der
herunterladbare Flyer ist weiterhin nur auf Deutsch verfügbar.

## Partner Services

Starte die Website lokal mit `npm install` und `npm run dev`. Die neue Seite
ist unter `http://localhost:5173/partner-services` erreichbar (Port gemäß
Vite-Terminalausgabe). Das Anfrageformular öffnet einen vorausgefüllten
E-Mail-Entwurf an `patrick-kamdem@patelot.de`. Zum Versand muss ein
E-Mail-Programm eingerichtet sein und die Nachricht dort selbst versendet
werden. Die Website kann weder den Versand noch den Empfang bestätigen.
Die Formulardaten werden nicht von der Website gespeichert oder an ein
Backend übermittelt. E-Mail ist nicht zwangsläufig Ende-zu-Ende verschlüsselt.
Der WhatsApp-Link im Footer öffnet WhatsApp als externen Dienst. Die
angezeigten Zahlungsarten sind Informationen; die Website bietet keinen
Checkout oder eine eigene Zahlungsabwicklung.

Im Footer sind Entwürfe für Impressum (`/impressum`) und Datenschutzerklärung
(`/datenschutz`) verlinkt. Angaben zum Hosting, zu Serverprotokollen und den
eingesetzten E-Mail- und WhatsApp-Diensten müssen ergänzt werden. Die Texte
und die Rechtsgrundlagen sind vor einer Veröffentlichung rechtlich zu prüfen;
die Entwurfskennzeichnung erst danach entfernen.

Die Preisvorschläge und Affiliate-Links stehen zentral in
`src/config/partnerOffers.js`. Noch nicht bestätigte Links bleiben `null`;
vor dem Eintragen einer echten HTTPS-Adresse sind das Partnerprogramm und
dessen Bedingungen zu prüfen. Eingetragene Links werden als Werbung und
Affiliate-Links gekennzeichnet. Vor Veröffentlichung beziehungsweise
Aktivierung von Partnerlinks sind die Datenschutzhinweise, einschließlich
E-Mail-Kontakt und etwaiger Partner-Tracking-Verfahren, rechtlich zu prüfen
und zu ergänzen; dabei ist auch der WhatsApp-Kontakt zu berücksichtigen.
Auch die Preisangaben und insbesondere die zutreffenden
Umsatzsteuerhinweise müssen vor Veröffentlichung geprüft werden.

## Partner Marketplace (lokaler Prototyp)

Nach `npm install` und `npm run dev` ist der Katalog unter
`http://localhost:5173/partner-shop` erreichbar. Er enthält ausschließlich
fiktive Produkte, Hersteller, Bilder und Preise. Die Detailansichten sind über
`/partner-shop/<produkt-id>` erreichbar. Suche, Filter und Sortierung gelten
für die jeweils gewählte Sprache; beim Sprachwechsel werden Filter zurückgesetzt.
Anfragen öffnen lediglich einen E-Mail-Entwurf. Bestellungen, Zahlung,
Dropshipping-Abwicklung und ein Admin-Bereich sind nicht implementiert.
Affiliate-Buttons bleiben ohne gültiges Produktziel deaktiviert.

Mit `npm run sync:demo` lässt sich der fiktive Katalog neu erzeugen;
`npm run test:marketplace` prüft Import und Preisberechnung. Das Skript
veröffentlicht erst nach erfolgreicher Prüfung aller Feeds einen Snapshot
mit JSON-Dateien für DE, EN und FR und ersetzt dann das Manifest. Fehlerhafte
Datensätze werden ohne Rohdaten protokolliert; beim Fehler bleibt das bisherige
Manifest erhalten. Alte Snapshots werden nicht automatisch gelöscht.

### Vorbereitung echter Feeds – noch nicht aktiviert

Es wurden keine echten Feeds konfiguriert oder abgerufen. Erst nach
schriftlicher Freigabe und Prüfung der Partnerbedingungen kann eine
Serverkonfiguration als JSON **außerhalb des Projektverzeichnisses und
außerhalb aller öffentlich erreichbaren Verzeichnisse** angelegt werden.
Sie darf nicht eingecheckt oder in `public`, `src`, den Build oder Logs
kopiert werden. Der Abruf erfordert explizit `PRODUCT_FEEDS_APPROVED=1`
und einen absoluten Pfad in `PRODUCT_FEED_CONFIG`; ohne beides bricht das
Skript vor jedem Abruf ab. Feed-URLs und Zugangsdaten nicht an das Frontend
oder an Dritte weitergeben.

Die Konfiguration enthält `partners` als Array. Jeder Partner benötigt eine
eindeutige `id` (kleine ASCII-Buchstaben, Ziffern, `-`, `_`), numerische
`markupPercent` und `vatPercent`, `specFields` und je einen Feed unter
`feeds.de`, `feeds.en`, `feeds.fr`. Pro Feed werden `format` (`csv` oder
`json`), `url` und `allowedHosts` (exakte HTTPS-Hostnamen) angegeben;
CSV unterstützt `delimiter` mit Komma, Semikolon oder Tab. Redirects sind
nicht erlaubt. `fieldMap` ordnet interne Feldnamen den jeweiligen
Feed-Spalten zu; `defaults` kann fehlende Felder pro Feed bereitstellen.
JSON muss ein Array von Datensätzen sein. Das tatsächliche Shopware-Schema,
seine Feldzuordnung und Freigaben müssen noch geprüft werden.

Interne Felder sind `sku`, `name`, `manufacturer`, `category`,
`subcategory`, `description`, `image`, `availability` (`available`,
`unavailable`, `unknown`), `models` (Array oder `|`-getrennt:
`affiliate`, `reseller`, `dropshipping`, `inquiry`), `url`, `specs`,
`purchaseNet`, `markupPercent` und `vatPercent`. `specs` ist ein Objekt
oder eine JSON-kodierte Zeichenkette; nur die in `specFields` ausdrücklich
freigegebenen Eigenschaften werden exportiert. Die Freigabeliste kann auch
pro Sprache als Objekt mit `de`, `en`, `fr` angegeben werden. Kaufpreis
und Prozentwerte können je Produkt vorliegen; die partnerweiten Prozentsätze
sind der Ersatz für fehlende Produktwerte. Dezimalzeichen folgen der
Feed-Sprache; JSON-Zahlen werden ebenfalls unterstützt.

Die Berechnung rundet zunächst den Nettoverkaufspreis und danach den
Bruttopreis auf Cent. Einkaufspreis und Handelsspanne bleiben serverseitig;
ins öffentliche JSON gelangt nur der berechnete Bruttoverkaufspreis.
Keine URL, Beschreibung oder technischen Angaben mit vertraulichen Inhalten
freigeben. Optionales `affiliateParams` enthält ausschließlich ausdrücklich
freigegebene, öffentlich sichtbare Parameter; ohne Konfiguration werden keine
hinzugefügt. Bilder und Produktziele dürfen nur nach Prüfung veröffentlicht
werden; externe Bilder verursachen Browseranfragen an Dritte.

Für einen späteren stündlichen Lauf kann der Befehl
`node scripts/sync-products.mjs` in einem **separat eingerichteten** Scheduler
alle 60 Minuten aufgerufen werden. Derzeit ist kein Scheduler aktiv.
`PRODUCT_OUTPUT_DIR` kann das Snapshot-Verzeichnis festlegen. Dieses muss
vom Webserver als `/products` bereitgestellt werden; insbesondere dürfen
Konfiguration und Rohfeeds nicht dort liegen. Das bestehende SFTP-Deployment
löscht seinen Zielordner vollständig: Ein produktiver, dauerhaft beschreibbarer
Snapshot-Speicher und seine Bereitstellung müssen daher vor einer Aktivierung
separat geplant und getestet werden. Die bestehende Deployment-Integration
wurde nicht geändert.

Ein späterer Admin-Bereich benötigt ein eigenes serverseitiges Backend mit
Authentifizierung, Autorisierung, geschützter Speicherung und Auditierung.
Der Prototyp stellt dafür weder öffentliche Admin-Endpunkte noch eine
Sicherheitszusage bereit. Vor Veröffentlichung sind Rechtstexte,
Werbekennzeichnung, Steuersätze und Datenschutz rechtlich zu prüfen.

Für Direktaufruf und Refresh von `/partner-shop` und den Produktdetailseiten
ist die entsprechende Ergänzung in `public/.htaccess` vorgesehen. Die
Servervoraussetzungen und der Hinweis zum Zusammenführen einer bestehenden
`.htaccess` gelten wie für `/partner-services`.

Für den direkten Aufruf und Refresh von `/partner-services` muss der
Produktions-Webserver unbekannte App-Pfade auf `index.html` zurückleiten.
Für Apache enthält `public/.htaccess` eine auf `/partner-services`, `/impressum`
und `/datenschutz` begrenzte Rewrite-Regel. Auf dem Hosting müssen `mod_rewrite` und `.htaccess`-Overrides
aktiviert sein. Falls dort bereits eine `.htaccess` besteht, die Regel mit der
vorhandenen Konfiguration zusammenführen, statt diese zu überschreiben.
Direktaufruf und Refresh müssen nach der Veröffentlichung getestet werden;
die Deployment-Konfiguration wurde nicht geändert. Titel und
Meta-Beschreibung der Partnerseite werden im Browser gesetzt und setzen für
die Indexierung einen Crawler voraus, der JavaScript ausführt.

## SFTP-Deployment

1. Installiere die Abhängigkeiten mit `npm install`.
2. Kopiere `deploy.env.example` nach `.env.deploy` (in PowerShell:
   `Copy-Item deploy.env.example .env.deploy`; in Git Bash:
   `cp deploy.env.example .env.deploy`) und trage deine
   SFTP-Zugangsdaten sowie den absoluten Server-Zielordner ein. `LOCAL_BUILD_DIR`
   ist für den Vite-Standard-Build bereits auf `dist` gesetzt.
3. Führe `npm run deploy` aus. Der Befehl prüft die Konfiguration, erstellt einen neuen Build und
   lädt ihn anschließend hoch. Mit `npm run deploy:upload` lässt sich ein
   bereits vorhandener Build hochladen. `npm run deploy:check` prüft die
   Konfiguration ohne Build und ohne Serververbindung; Zugangsdaten und
   Zielordner werden dabei nicht am Server überprüft.

**Achtung:** Der gesamte konfigurierte Server-Zielordner und sein Inhalt werden
vor jedem Upload gelöscht und neu erstellt. Verwende ausschließlich einen
eigens für diese App vorgesehenen Ordner, der keine anderen Dateien enthält.
Während des Uploads ist die Website möglicherweise vorübergehend nicht
verfügbar; bei einem Upload-Fehler kann der Ordner unvollständig bleiben.
Die Datei `.env.deploy` enthält Zugangsdaten und wird nicht in Git aufgenommen.
Trage niemals Zugangsdaten in die versionierte Vorlage `deploy.env.example` ein.
Umgebungsvariablen, die bereits in der Shell gesetzt sind, haben Vorrang vor
den Werten aus `.env.deploy`.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
