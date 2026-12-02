# V21.6 – Datenbank und Wiederzuordnung (Sandbox)

## Vor dem Deployment
- Bestehende Daten und Medien über die Backup-Funktion exportieren, sofern noch vorhanden. Das ZIP enthält Geheimnisse: privat und verschlüsselt aufbewahren. Nicht auf GitHub hochladen.
- Ein Wechsel von SQLite zu PostgreSQL erzeugt eine neue Datenbank; er überträgt keine bestehenden Datensätze automatisch. Die vorliegende Version enthält keine allgemeine SQLite-zu-PostgreSQL-Migration. Falls alte Konten/Beiträge erhalten werden müssen, zunächst nicht umschalten; Backup für eine gesonderte Migration sichern.
- Render Free: lokale Dateien sind flüchtig. PostgreSQL speichert relationale Daten, nicht die hochgeladenen Bild-/Videodateien. Für diese ist später ein dauerhafter Datenträger oder Objektspeicher nötig.

## Render
1. New > Postgres. Name `timesave-social-db`, Region identisch mit dem Webservice. Für Tests optional Free (läuft nach 30 Tagen ab, keine verwalteten Backups). Für echte Kunden nicht Free verwenden.
2. In der DB-Ansicht Connect > Internal Database URL kopieren. Webservice > Environment: `DATABASE_URL` = diese URL. Geheim halten.
3. `TIMESAVE_ENCRYPTION_KEY`: bisherigen festen Schlüssel unverändert übernehmen. Bei einer neuen leeren Datenbank ohne frühere verschlüsselte Daten kann ein neuer Schlüssel lokal mit `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"` erzeugt werden. Bei einem vorhandenen Backup den ursprünglichen Schlüssel aus `data/.secret.key` verwenden. Nicht teilen. PostgreSQL ohne festen Schlüssel oder mit geändertem erkanntem Schlüssel startet absichtlich nicht.
4. PayPal-Variablen unverändert lassen. `PAYPAL_MODE=sandbox`, `BILLING_ENABLED=true` für Testbetrieb. Keine echten Zahlungen.
5. V21.6 deployen. `/api/health` sollte `status: ok`, `db_backend: postgres` liefern; im Abo-Menü wird das konfigurierte Datenbank-Backend angezeigt.

## Verlorenes eigenes Starter-Testabo
Nur im Systeminhaber-Modus (Anmeldung mit Admin-Token, nicht gewöhnlicher E-Mail-Account): Im Abo-Menü `Eigenes aktives Testabo wieder zuordnen`. In PayPal Sandbox Business > Subscriptions die ID des eigenen aktiven Abos (`I-...`) kopieren. Keine neue Zahlung. Der Server prüft ID, aktiven Status, eindeutigen Plan und vorhandene Zuordnungen. Die tatsächliche Eigentümerschaft muss der Betreiber vorab anhand des Verkäuferkontos prüfen; PayPal kann die frühere lokale Kontozuordnung ohne deren Daten nicht bestätigen. Kein Selbstzuordnen durch normale Nutzer. Keine allgemeine Wiederherstellung fremder Kundenkonten.

Danach erneut deployen, Status erneut prüfen. Der Diagnoseknopf selbst erzeugt bewusst kein Abo; die bisherige Meldung war kein Fehlerhinweis. Ein aktives Abo ist kein Zahlungsnachweis; Zahlung und Webhook separat in PayPal prüfen.

## Testgrenzen
Lokale SQLite-Initialisierung, Wiederöffnung, simulierte PayPal-Antworten, Rechteprüfung und Doppelkaufsperre geprüft. Keine echte PostgreSQL-Instanz/PayPal-Verbindung in der Entwicklungsumgebung. Kein vollständiges Zahlungsjournal, keine automatischen Kundenrechte, keine Migration alter Dateien, keine Live-Freigabe. Datenbank und Render-Deployment müssen praktisch getestet werden.
