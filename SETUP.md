## V23.03 – Domainübersicht und sicheres Speichern

Die Domainkonfiguration von V23.02 bleibt unverändert. Keine neuen Environment-Variablen nötig. Unter Einstellungen → Kunden & Einladungen → Production-Vorbereitung → Konfiguration prüfen erscheinen die neuen Registrierungsadressen zum Markieren und Kopieren. Das TikTok-Medienpräfix ist nur ein Vorschlag, kein Nachweis der Freigabe. Zahlungs-Webhooks nur für tatsächlich verwendete Anbieter registrieren. Die Anzeige prüft keine externe Erreichbarkeit. Vor Deployment offene Veröffentlichungen berücksichtigen und bestehende Datenbank-, Schlüssel- und DNS-Konfiguration beibehalten. Nach Deployment Versionsanzeige, Konfigurationscheck, OAuth und Testveröffentlichungen prüfen. Google bleibt wie bisher im Testmodus; keine automatische Production-Einreichung.

## V23.02 – Konfigurierbare eigene Domain (ersetzt den unveröffentlichten Stand V23.01)

**Diese Anleitung hat Vorrang vor allen historischen Einträgen unten.** Die Cloud-Anwendung verwendet ausschließlich die validierte Environment-Variable `TIMESAVE_APP_URL` (für diese Installation: `https://app.rm-solvetec.de`)  für App, OAuth, signierte Medien, Einladungen und Stripe-Rückleitungen. Alte Basis- und einzelne OAuth-Overrides werden im Cloud-Modus ignoriert; lokale Nutzung bleibt unverändert. Keine Änderung an DNS, Datenbank, TLS, Abos oder Secrets durch den Code.

1. Vor dem Deployment neue Callback-Adressen bei TikTok, Meta (Facebook/Instagram Unified), Threads und Google registrieren: `https://app.rm-solvetec.de/oauth/{provider}/callback`, mit `provider` = `tiktok`, `meta`, `instagram_unified`, `threads`, `google`. Alter Instagram-Direktlogin und LinkedIn sind deaktiviert. Website `/`, Datenschutz `/legal/privacy`, Bedingungen `/legal/terms` und die vorhandene Datenlöschseite ebenfalls auf die eigene Domain umstellen. Alte Adressen bis zum erfolgreichen Übergang vorübergehend belassen, sofern Anbieter dies zulässt.
2. TikTok URL Properties neu verifizieren: `https://app.rm-solvetec.de/public/media/` (oder die passende Domainwurzel). Neue Verifizierungsdatei exakt nach Anbieterangabe als `TIKTOK_VERIFY_FILENAME` und `TIKTOK_VERIFY_CONTENT` hinterlegen, falls Dateiverifikation gewählt. Nach Bestätigung `TIKTOK_VERIFIED_MEDIA_PREFIX` auf das bestätigte neue Präfix setzen. Alte Präfixe werden nicht als gültige neue Verifizierung übernommen. Die App prüft keine externe Freigabe.
3. In Render **vor dem Deployment** `TIMESAVE_APP_URL=https://app.rm-solvetec.de` setzen bzw. kontrollieren. Fehlende/ungültige Werte stoppen den Cloud-Start; keine automatische Render-URL. HTTPS-Domain ohne Pfad oder Parameter; optional ein abschließender Schrägstrich oder Port 443 werden normalisiert. Render-Standarddomains sind nicht zulässig. Keine Domain im Anwendungscode fest eingebaut. Die Vorlagen fragen den Wert per `sync: false` ab. `TIMESAVE_PUBLIC_URL`, `TIMESAVE_OAUTH_BASE_URL`, `TIMESAVE_MEDIA_BASE_URL`, provider-spezifische `TIMESAVE_*_OAUTH_BASE_URL`, `PUBLIC_BASE_URL`, `*_REDIRECT_URI`, `STRIPE_RETURN_BASE` und `PAYPAL_RETURN_BASE` werden als Cloud-Basis nicht mehr benötigt. Alte Werte nach erfolgreichem Übergang bereinigen; lokale Konfiguration bleibt erhalten. Stripe-Webhook unter `/api/billing/stripe/webhook` in Stripe aktualisieren; neuen Signing Secret nur übernehmen, wenn Stripe einen neuen Endpoint/Secret erzeugt. PayPal-Altsandbox-Webhook bei Nutzung ebenfalls aktualisieren. Keine neue Live-Zahlungsfreigabe. Niemals DATABASE_URL, TIMESAVE_ENCRYPTION_KEY, Disk oder DNS-CNAME verändern.
4. Deployment durchführen, neue Domain und Health-Check testen. OAuth pro Anbieter erneut testen, signierte Medienabrufe, Webhook und Zahlungsrückleitung prüfen. Geplante Veröffentlichungen ggf. vorübergehend pausieren; bereits begonnene Uploads und OAuth-Flows über alte URLs abschließen. Erst dann alte Anbieter-URLs entfernen und in Render unter Settings / Custom Domains die Standard-Subdomain deaktivieren. Der DNS-CNAME zur Render-Infrastruktur bleibt bestehen. Alte Browser-Sitzungen/PWA ggf. auf der eigenen Domain neu anmelden/installieren. Keine externe Einstellung wird durch die ZIP geändert.

## V23.00 – TikTok: serverseitige Videoübertragung

TikTok verlangt für bereits auf dem Server liegende Medien `PULL_FROM_URL` (https://developers.tiktok.com/docs/en/content-sharing-guidelines). TikTok lädt Videos von einer verifizierten HTTPS-Adresse selbst herunter; keine Weiterleitung, bis zu einer Stunde Downloadzeit (https://developers.tiktok.com/docs/en/content-posting-api-media-transfer-guide). TimeSave erzeugt beim Ausführen eines Auftrags einen signierten Link für zwei Stunden. Der MP4-Endpunkt unterstützt GET/HEAD und Byte-Ranges. Die öffentliche URL ist nur mit gültiger Signatur bis zum Ablauf nutzbar; nicht teilen oder in Screenshots zeigen. Keine Änderung der Datenschutz- oder Production-Freigaben wird dadurch behauptet.

1. In TikTok for Developers → Manage Apps → URL Properties die Domain bzw. das URL-Präfix `https://app.rm-solvetec.de/public/media/` verifizieren und der betreffenden App zuordnen. Bereits erfolgte Verifizierung erneut kontrollieren; nur eine verifizierte Website-Domain ist nicht automatisch eine dem Content-Posting-Produkt zugeordnete URL Property.
2. In Render vorhandene Werte prüfen: `TIMESAVE_MEDIA_BASE_URL=https://app.rm-solvetec.de` und `TIKTOK_VERIFIED_MEDIA_PREFIX=https://app.rm-solvetec.de/public/media/`. Nur falls nötig ergänzen/korrigieren. Alternativ vorhandene App-Konfiguration nutzen, soweit die effektive Medienbasis passt; Cloud-ENV hat bei den Einstellungen Vorrang. Die Medienbasis wird auch von anderen Plattformen verwendet; bei Änderung Instagram/Facebook/Threads erneut testen. Keine Änderung von DATABASE_URL, Verschlüsselung, Docker oder TLS.
3. Unter Einstellungen → Kunden & Einladungen → Production-Vorbereitung den Konfigurationscheck ausführen. Er bestätigt nur die lokale Übereinstimmung. Danach einen ausdrücklich genehmigten privaten TikTok-Testbeitrag mit kurzem MP4 planen; Status bis zur endgültigen Bestätigung verfolgen. Bei unklarer Antwort zuerst TikTok und den bestehenden Auftrag prüfen, nicht automatisch erneut veröffentlichen. Die bisherige 100-MiB-Grenze bleibt. Offene Aufträge ohne passende Medienkonfiguration können manuell zu prüfen sein.
4. Kein FILE_UPLOAD-Fallback, keine automatische Aktivierung des Inbox-Modus, keine Scope-Änderung und keine Production-Einreichung. Die tatsächliche Erreichbarkeit aus TikToks Netzwerk, Domainfreigabe und Live-Provider-Veröffentlichung müssen noch geprüft werden. V22.99 bleibt bestätigte Code-Rückfallversion.

## V22.99 – Systemprüfung

Keine neuen Umgebungsvariablen oder Änderungen an Docker, TLS, Neon, Datenbankschema oder Abhängigkeiten. Der standardmäßige Markenuntertitel `BY SOLVETEC · Vxx.xx` wird bei der Anzeige auf die aktuelle App-Version gebracht; individuelle Untertitel bleiben unverändert. Nach Deployment Versionsanzeige, Health-Check, Inhaber- und Prüferzugang sowie einen ausdrücklich freigegebenen Testbeitrag überprüfen. Die lokalen Tests verwenden SQLite und künstliche Testdaten, ersetzen keinen Live-Test auf Render oder Neon. WhatsApp-Status und native Apps bleiben separate Themen. V22.98 ist die bestätigte Code-Rückfallversion.

## V22.98 – Automatisierung und Sofortplanung

Keine neuen Umgebungsvariablen oder Änderungen an Docker, TLS, Neon, Datenbankschema oder Abhängigkeiten. Sofortaufträge werden direkt mit gemeinsamem fälligem Termin gespeichert; nach Commit wird der vorhandene Scheduler geweckt. Auch ausdrücklich ausgelöste Wiederholungen, manuelle Bestätigungen und das Aktivieren der Cloud-Automatik lösen eine Weckanforderung aus. Der reguläre 12-Sekunden-Takt bleibt erhalten; laufende Veröffentlichungen, Pausen, Berechtigungen und Backoff gelten weiterhin. Kein automatischer Neuversand unklarer Beiträge. Nach Deployment mit einem ausdrücklich freigegebenen Testbeitrag den Status prüfen. Bei unklarer API-Antwort zunächst die Planung und Zielplattform prüfen, statt denselben Beitrag erneut anzulegen. V22.97 ist die bestätigte Code-Rückfallversion.

## V22.97 – Medienverarbeitung

Keine neuen Umgebungsvariablen oder Änderungen an Docker, TLS, Neon, Datenbankschema oder Abhängigkeiten. Telegram-Story-Fotos und Diashow-Frames benötigen weniger temporäre Vollbildkopien; Originale und Ausgabeparameter bleiben unverändert. Lokale Vergleichsmessungen sind nicht auf Render übertragbar. Nach Deployment Telegram-Fotostory und Diashow praktisch testen und Inhaber-Systemüberwachung bei großen Bildern prüfen. V22.96 ist die bestätigte Code-Rückfallversion.

## V22.96 – Stabilitätskorrektur der Video-Warteschlange

Keine neuen Umgebungsvariablen oder Änderungen an Docker, Neon, TLS, Abhängigkeiten oder Datenbankschema. Die gemeinsame Statussperre wird bei der Registrierung nicht mehr über die Datenbank-Schreiboperation gehalten. Registrierungen bleiben serialisiert; Kunden- und Ressourcenlimits bleiben gleich. Ein abgebrochener Auftrag wartet auf einen bereits begonnenen Journal-Schreibvorgang, bevor ein widersprechender Endstatus geschrieben werden kann. Das kann bei gestörter Datenbank länger dauern, verhindert aber die getestete Überschreibung durch den alten Status. Fehlgeschlagene Journal-Schreibvorgänge können weiterhin einen veralteten gespeicherten Status hinterlassen. Keine automatische Neuverarbeitung. Nach Neustarts Mediathek und Auftragsstatus prüfen, bevor ein Auftrag neu gestartet wird. V22.95 ist die bestätigte Code-Rückfallversion.

## V22.95 – Regression und Videoaufträge

Keine neuen Umgebungsvariablen oder Änderungen an Docker, Neon, TLS, Abhängigkeiten oder Datenbankschema. Die verpflichtende Tarifprüfung bleibt aktiv. Bei einer tatsächlich abgebrochenen Anfrage während der Videoauftragsregistrierung kann ein bereits registrierter Auftrag als unterbrochen angezeigt werden. Danach kann ein neuer Auftrag mit neuer Exportkennung gestartet werden; bestehende Aufträge werden nicht automatisch wiederholt. Falls die Journal-Aktualisierung fehlschlägt, Render-Logs und Mediathek prüfen. Die bestehende Neustart-Wiederherstellung markiert offene Journalaufträge als unterbrochen. Der vorherige erfolgreich deployte Stand V22.94 bleibt die Code-Rückfallversion.

Die historischen Regressionstests wurden lokal aktualisiert und separat vom Deployment ausgeführt: aktuelle Kontotabellen und verpflichtende Berechtigungsprüfung, verschachtelte FastAPI-Abhängigkeiten, isoliertes Videojournal und Browser-Simulationen. Die drei neuen Abbruchtests prüfen gezielt Registrierung, bestehende Aufträge und Freigabe der In-Memory-Kapazität bei einem Journalfehler. Weitere Live-Tests und die offenen Production-Anforderungen in V22.94 bleiben erforderlich.

## V22.94 – Production-Vorbereitung (keine Einreichung oder Freigabe)

### Lokaler Konfigurationscheck
Unter Einstellungen → Kunden & Einladungen → Production-Vorbereitung → Konfiguration prüfen zeigt der Inhaber-Check die hinterlegte öffentliche HTTPS-Origin, fehlende Anbieterangaben, Anzahl gültiger befristeter Prüferfreigaben und fünf OAuth-Konfigurationen (TikTok, Meta/Facebook, Instagram Unified, Threads, Google/YouTube). Nur Vorhandensein der Zugangsdaten, keine Werte; Rückrufadressen nur bei gültiger HTTPS-Domain und exaktem Pfad ohne Parameter, Fragment oder Benutzerinfo. Abweichende Origin ist ein Hinweis, kein Beweis einer fehlerhaften Registrierung. Keine externen Anfragen und keine Schreiboperationen; kein Nachweis der Freigabe oder Erreichbarkeit. Keine neuen Environment-Variablen.

### Vor dem nächsten Review
- Öffentliche Website `https://app.rm-solvetec.de/`, Datenschutz `/legal/privacy`, Bedingungen `/legal/terms`, Datenlöschung `/legal/data-deletion`, Kontakt `/contact` und Impressum `/impressum` ohne Anmeldung aufrufen. Anbieterangaben und Datenschutzhinweise sachlich und rechtlich überprüfen. Website beschreibt die laufende Testphase weiterhin ehrlich. Das bestehende Logo im Anbieterportal mit dem App-Logo abgleichen.
- Eigenes reguläres Prüferkonto in der Kundenverwaltung erstellen, zeitlich begrenzt freischalten, separat anmelden, Kernfunktionen und Kontotrennung testen. Keine Inhaberrechte, keinen Master-Token, keine persönlichen Produktionskonten oder Zugangsdaten in Demo-Videos übermitteln. Prüferzugang bei Bedarf für die tatsächliche Review-Dauer verlängern bzw. anschließend widerrufen.
- TikTok: Website und Video müssen dieselbe eingereichte Domain zeigen. Für Erstprüfung ohne vorherige Freigabe Sandbox verwenden. Tatsächlich gewählte Produkte und Scopes vollständig demonstrieren. Aktuell fordert der OAuth-Code `user.info.basic,video.publish,video.upload` an; Inbox-Entwurf und Foto-Direct-Post sind in der Starter-Oberfläche deaktiviert bzw. pausiert. Prüfen, ob video.upload tatsächlich für das beantragte Produkt notwendig ist und welche Konfiguration das Portal zulässt. Direct Post muss ausdrücklich bestätigt werden, Sichtbarkeit und Interaktionen dürfen nicht vorausgewählt sein. Aktueller Video-Publisher nutzt serverseitigen FILE_UPLOAD; die aktuellen TikTok-Richtlinien verlangen für serverseitig gespeicherte Medien PULL_FROM_URL. Dies separat mit verifiziertem Medienpräfix, signierten Medienlinks, Laufzeit und Statusabfrage umsetzen und testen; in V22.94 bewusst nicht geändert. Keine Freigabe vor Abschluss der offenen Tests.
- Meta: exakte Callback-URIs und im Dashboard tatsächlich beantragte Berechtigungen abgleichen. Für jede Berechtigung und Funktion einen nachvollziehbaren Screencast und Testanleitung bereitstellen. Unified-Login-Berechtigungen anhand der tatsächlichen Konfiguration prüfen. Keine ungenutzten Rechte behaupten oder beantragen.
- Google/YouTube: Branding, autorisierte Domain und exakte Redirect-URI prüfen; youtube.readonly und youtube.upload anhand Kanalauswahl und beauftragtem Video-Upload demonstrieren. OAuth-Verifizierung und YouTube-API-Compliance/Audit getrennt prüfen. Kontotrennung, externer Widerruf sowie Löschung und Aufbewahrungsdauer gespeicherter API-Daten praktisch und rechtlich prüfen. Eine funktionierende Kontoverbindung ist kein Audit-Nachweis.
- Historische Regressionstests, echte PostgreSQL-Tests und vollständige Provider-Workflows bleiben offene Freigabekriterien. Keine Echtgeldzahlung aktivieren; OPEN_SIGNUP nicht automatisch ändern. WhatsApp und native Apps bleiben separate Themen.

Offizielle Referenzen (abgerufen 10.12.2026):
- https://developers.tiktok.com/docs/en/app-review-guidelines
- https://developers.tiktok.com/docs/en/content-sharing-guidelines
- https://developers.facebook.com/docs/app-review/submission-guide/screen-recordings
- https://developers.google.com/youtube/terms/developer-policies

## V22.28 – Google / YouTube Production-Vorbereitung

- Google Auth Platform: Branding mit Homepage `https://app.rm-solvetec.de`, Datenschutz `/legal/privacy`, Bedingungen `/legal/terms` (absolute HTTPS-URLs) und autorisierter Domain `rm-solvetec.de`; Domaininhaberschaft in Search Console bestätigen.
- Im vorhandenen Web-OAuth-Client die neue exakte Redirect-URI `https://app.rm-solvetec.de/oauth/google/callback` zusätzlich registrieren. Alte URI behalten.
- Erst danach optional `TIMESAVE_GOOGLE_OAUTH_BASE_URL=https://app.rm-solvetec.de` in Render setzen. Entfernen der Variable stellt bisherige OAuth-Basis wieder her. Kein Wechsel anderer Provider.
- YouTube Data API v3 aktiviert lassen. Beantragte Scopes: youtube.readonly (Kanalauswahl) und youtube.upload (Videoveröffentlichung). OAuth-Verifizierung in Google Auth Platform prüfen; YouTube-Quota/Compliance separat prüfen. Prüferkonto und tatsächlichen Ablauf demonstrieren. Keine Freigabe durch Deployment allein.
- Test: Google neu verbinden, Kanalanzeige, privates Testvideo, geplante Veröffentlichung und Trennung prüfen. Bestehende Tokens nicht absichtlich löschen.

## V22.27 – Meta-Domain schrittweise umstellen

Zuerst die exakten neuen Callback-URLs in den jeweiligen Meta-Produkten registrieren, alte Adressen behalten. Danach optional einzeln in Render setzen (Wert jeweils `https://app.rm-solvetec.de`):

- `TIMESAVE_META_OAUTH_BASE_URL` → `/oauth/meta/callback`
- `TIMESAVE_INSTAGRAM_UNIFIED_OAUTH_BASE_URL` → `/oauth/instagram_unified/callback`
- `TIMESAVE_THREADS_OAUTH_BASE_URL` → `/oauth/threads/callback` (überschreibt einen gespeicherten Threads-Redirect).

Ohne diese Variablen bleibt die bisherige Konfiguration aktiv. Zum Rückwechsel die jeweilige Variable entfernen. Jede Anmeldung separat testen, Prüferkonto ohne Administratorrechte bereitstellen, Berechtigungen und tatsächliche Veröffentlichungen im Prüfvideo zeigen. Keine Freigabe durch dieses Deployment allein.

## V22.21 – Eigene Domain / gestaffelte URL-Umstellung

- Render Environment: `TIMESAVE_APP_URL=https://app.rm-solvetec.de` setzen. Die bisherige Render-Domain und `TIMESAVE_PUBLIC_URL` unverändert lassen.
- OAuth und öffentliche Medien behalten zunächst ihre bisherige Basisadresse. `TIMESAVE_OAUTH_BASE_URL` erst nach Registrierung der neuen Callback-URLs setzen; explizite Provider-Redirects haben weiterhin Vorrang. `TIMESAVE_MEDIA_BASE_URL` erst nach Prüfung der Medienabrufe und des TikTok-Präfixes setzen.
- Meta und Google verwenden beim Token-Tausch die im OAuth-State gespeicherte Redirect-Adresse. Einladungslinks und Rückkehrlinks verwenden die neue App-Adresse. PWA bleibt origin-relativ, separate Browser-Sitzungen sind normal.
- Stripe/PayPal-Rückkehradressen und Webhooks bleiben absichtlich unverändert, bis separat getestet. Keine erzwungene Weiterleitung der alten Domain. Resend-Codes bleiben unverändert.
- Neue Callback-Kandidaten: `https://app.rm-solvetec.de/oauth/meta/callback`, `/oauth/instagram_unified/callback`, `/oauth/threads/callback`, `/oauth/google/callback`, `/oauth/tiktok/callback` (jeweils mit neuer HTTPS-Origin). TikTok-Medienpräfix: `https://app.rm-solvetec.de/public/media/`.
- Vor Freigabe: Live-Anmeldung, Medienabruf, Plattform-Callbacks, Zahlungsrückkehr und PWA auf neuer Origin testen. Render Free ist nicht persistent.

## V22.20 – Sichere Vorbereitung der Kontolöschung

Inhaber prüft Löschanfragen und Bestände, sperrt auf ausdrückliche Bestätigung das Konto, beendet Sitzungen und storniert geplante Beiträge. Laufende Veröffentlichungen blockieren die Vorbereitung. Abrechnung, externe Berechtigungen, Dateien und endgültige Löschung bleiben separat zu bearbeiten. Keine neuen Render-Variablen.

## V22.19 – Kontolöschanfragen

Passwortbestätigte Löschanfrage im Profil, Anzeige in der Inhaber-Kundenverwaltung. Keine automatische Löschung, Kündigung oder Stornierung. Keine neuen Umgebungsvariablen.

## V22.18 – Verbindliche Abo-Prüfung
Die Abo-Prüfung ist nicht mehr abschaltbar. Nur der authentifizierte Inhaber ist ausgenommen. Starter behält Upload, Editor und direkte Foto- und Videoaufnahme. Die Zahlungsintegration bleibt Sandbox-only. Eigene Daten und Kündigung bleiben erreichbar. Ältere Hinweise zur optionalen Rechteprüfung sind überholt.

## V22.04 – Manuelle Passwortwiederherstellung

In der Kundenverwaltung als Inhaber nach sicherer Identitätsprüfung auf Einmalcode klicken und den Code ausschließlich über einen verifizierten privaten Kanal übermitteln. Kunde wählt auf der Anmeldeseite Passwort vergessen. Code ist 30 Minuten gültig und einmal verwendbar. Neuer Code ersetzt alten. Kein E-Mail-Dienst erforderlich. OPEN_SIGNUP bleibt unverändert.

## V22.03 – Kundenregistrierung

Registrierungsansicht berücksichtigt die vorhandene serverseitige Einstellung `OPEN_SIGNUP=true` (optional; ohne Einstellung weiterhin Einladung erforderlich). Passwortbestätigung, Eingabeprüfung und gemeinsame Sperre für manuelle Anmeldewege. Registrierung erstellt kein kostenpflichtiges Abo. Bestehende Stripe- und Berechtigungslogik unverändert.

## V22.02 – Automatische Zugangsaktualisierung

Keine neuen Variablen. Mit einem angemeldeten Testkonto in einem sichtbaren Tab den gespeicherten Abostatus ändern und auf die automatische Aktualisierung des Zugangshinweises warten oder zum Tab zurückkehren. Die automatische Abfrage liest nur den serverseitigen Status; sie ersetzt keine Stripe-Webhooks oder manuelle Stripe-Synchronisierung.

## V22.01 – Berechtigungsprüfung

Nach Rückkehr aus Checkout oder Kundenportal wird der Stripe-Abgleich im Abo-Menü angestoßen und anschließend der serverseitige Zugang erneut geladen. Bei Verbindungsfehlern Status erneut prüfen. Keine neuen Variablen.

Für einen verbindlichen Sandbox-Zugangstest `TIMESAVE_SANDBOX_ENTITLEMENTS=true` setzen (im Stripe-Sandbox-Kundenpilot automatisch aktiv). Ohne diese Aktivierung bleibt der bisherige Entwicklungsmodus möglich. Mit einem normalen Konto ohne Abo die geschützten API-Aktionen testen (403); eigene Originaldateien herunterladen/löschen, Abmelden, Verbindungen trennen und Jobs abbrechen müssen weiterhin möglich sein. Inhaberkonto und aktives Starter-Abo separat testen. Bereits laufende Exporte werden nicht rückwirkend gestoppt. Keine Live-Zahlungsfreigabe.

## V21.99.4 – Starter-Verkaufsstart

Nur Starter ist buchbar. Das Stripe-Sandbox-Kundenportal nutzt automatisch die aktive Standardkonfiguration. Tarif- und Mengenwechsel dort deaktivieren. `STRIPE_STARTER_PORTAL_CONFIGURATION` ist optional; eine explizite ID wird weiterhin geprüft. Die bisherige Starter-Preis-ID bleibt bestehen. Ältere Hinweise zu Pro, Business, LinkedIn und Tarifwechsel gelten derzeit nicht für den Verkaufsstart.

Anmeldung und Registrierung sind pro Serverprozess und ASGI-Client-IP begrenzt (20 bzw. 8 Anfragen pro 5 Minuten). Bei HTTP 429 Wartezeit beachten. Die vertrauenswürdige Proxy-Konfiguration muss die echte Client-IP liefern; bei gemeinsam genutzten IPs gilt das Limit gemeinsam. Keine neuen Variablen.

## V21.74 – Export-Abnahme

Keine neuen Variablen. Videos mit und ohne Ton sowie mit Hintergrundton in allen vier Formaten exportieren; Dauer, Ton und Abmessungen kontrollieren. Die zusätzliche FFprobe-Prüfung validiert Metadaten, nicht jedes einzelne Bild oder hörbare Audioqualität. Ohne FFprobe bleibt die bisherige portable FFmpeg-Dauerprüfung verfügbar.

## V21.73 – Kamera-Abnahme

Keine neuen Variablen. Auf Desktop und Smartphone Foto, Video, Abbruch, erneute Aufnahme, Kamerawechsel sowie Teleprompter und Aufnahmevorschau prüfen. Insbesondere unmittelbar nach dem Stoppen nicht gespeicherte Aufnahmen kontrollieren.

## V21.70 – Speicherdiagnose & Backup

Die Speicheranzeige unterscheidet jetzt PostgreSQL-Datenbank und Mediendateien. Ein Neon-Anschluss allein macht Uploads nicht dauerhaft. Die Anzeige beschreibt die Konfiguration, nicht den Nachweis eines dauerhaft eingebundenen Datenträgers. Für den späteren Produktivbetrieb den persistenten Datenträger einrichten, die bestehenden Daten vorher sichern, `TIMESAVE_DATA_DIR` auf dessen Mount-Unterordner setzen und `TIMESAVE_PERSISTENT_STORAGE=1`, `TIMESAVE_FREE_PREVIEW=0` konfigurieren. Siehe `render.persistent.example.yaml`. Vor Umstellung bestehende Datenbank, Medien und Verschlüsselungsschlüssel sichern; Schlüssel nicht wechseln. Nach Umstellung eine Testdatei hochladen und über Neustart und Deployment hinweg prüfen. Backup-Archive enthalten Zugangsdaten und Schlüssel: vertraulich und verschlüsselt aufbewahren. Fehlende, leere oder ungültig benannte Medien werden im Backup-Hinweis gezählt; keine automatische Löschung. Keine neuen Variablen und keine automatische Umstellung in diesem Update.

## V21.67 – Release-Phase (aktuell)

Die KI-Integration ist zurückgestellt; ältere KI-Anleitungen in diesem Dokument sind historische Versionshinweise und gelten nicht für V21.67. OPENAI_API_KEY und OPENAI_CLIP_MODEL werden hierfür nicht benötigt. Externe KI-Routen sind nicht registriert; kein neuer Konfigurationsschalter. Die V21.66 separat archivieren, nicht in den Release-Ordner entpacken. Keine neuen Render-Variablen.

### Abnahme vor Verkaufsstart

- [ ] Registrierung, Anmeldung, Passwort/Kontoverwaltung und Trennung der Kundendaten praktisch testen.
- [ ] Kamera und Mikrofon auf Desktop (inkl. OBS) und Smartphone; Aufnahme speichern/verwerfen, Übergabe ans Studio.
- [ ] Bild-/Videoexport, vier Formate, Ton, Texte, Medienauswahl, manuelle Untertitel und Karussell-Entwurf prüfen.
- [ ] Story-Teilen, Veröffentlichungen pro Plattform, Planung, Fehler und Wiederholungen mit realen Testkonten prüfen; notwendige Plattformfreigaben verifizieren.
- [ ] Medien nach Neustart/Deployment wiederfinden; Backup und Wiederherstellung testen.
- [ ] Stripe-Sandbox mit normalen Kunden: Zahlung, Wechsel, Erstattung, Kündigung, Ablauf, erneute Buchung; serverseitige Tarifrechte separat abschließend prüfen.
- [ ] Business-Funktionen und Mitarbeiterrechte vor deren Verkauf fertigstellen oder Angebot entsprechend begrenzen.
- [ ] Datenschutz, Rechtstexte, Produktionskonfiguration, Sicherheit, Last und Ressourcenverbrauch abschließend prüfen.

Dies ist eine Vorbereitungsfassung, keine Freigabe für den Verkauf. Keine Tarifänderungen.

## V21.32 – Testhinweise

Keine neuen Umgebungsvariablen. MP4 im Studio und Composer öffnen, im Browser-Netzwerk HTTP 206 prüfen, längere Videos vorspulen, mehrere zeitlich überlappende Texte und Schnittstart testen. Vorschautickets gelten zwei Stunden und sind vertraulich; bei Ablauf Medium erneut auswählen. Keine Änderungen an Stripe oder Tarifrechten.

## V21.31 – Testhinweise

Keine neuen Environment-Variablen. Nach Deployment und Neuladen: längeres MP4 auswählen, mehrfach 9:16/16:9 wechseln, Ausschnitt mit 0,5× exportieren und Ausgabe prüfen. Vorschau-Downloads werden reduziert, aber weiterhin als vollständige Blob-Dateien geladen. Tarifmatrix und Browser-/Render-Performance bleiben separat zu prüfen.

## V21.27 – Stripe Checkout Recovery (Sandbox)

- Offene unbezahlte Checkout-Sitzungen können nach serverseitiger Prüfung fortgesetzt oder über Stripe ausdrücklich beendet werden. Erst bestätigte abgelaufene Sitzungen ohne Abonnement geben die lokale Reservierung frei.
- Statusabgleich beim Öffnen des Abo-Menüs, deutsche Meldungen und umbrechende Schaltflächen. Abgeschlossene oder laufende verzögerte Zahlungen bleiben geschützt. Keine neuen Render-Variablen oder Datenbanktabellen.
- Sandbox-Test: Starter öffnen, Browserfenster schließen, Abo-Menü erneut öffnen, Zahlung fortsetzen; danach erneut öffnen und Zahlung abbrechen, neuen Tarif wählen. Bei unklarer API-Antwort bleibt die Reservierung erhalten. Praktische Stripe-/Neon-Tests stehen aus.

## V21.24 – Rückerstattungsprüfung (Sandbox)

- Signierte Rückerstattungsereignisse werden einem eindeutig lokal zugeordneten Stripe-Kunden zugewiesen, auch wenn sie vor dem Checkout-Ereignis eintreffen. Das Abo-Menü zeigt die notwendige manuelle Prüfung an.
- Rechnungen mit nachträglichen Gutschriften (post_payment_credit_notes_amount ungleich null) werden nicht als neuer Berechtigungsnachweis akzeptiert. Bestehende Sperren bei charge.refunded bleiben bestehen. Keine automatische Auszahlung oder Wiederfreigabe.
- Rückzahlungen ausschließlich im Stripe-Sandbox-Dashboard prüfen und gegebenenfalls manuell durchführen. Vorher Rechnung, ursprüngliche Zahlung, bisherige Rückzahlungen und bereits gewährte Kundenguthaben abgleichen, damit keine doppelte Erstattung entsteht. Eine negative Tarifwechselrechnung ist keine automatische Rückzahlung. Keine neuen Variablen oder Datenbanktabellen. Live-Betrieb gesperrt.
- Direkte PayPal-Neubuchungen bleiben gesperrt; Altbestand und Historie bleiben erhalten. Praktische Stripe-/Neon-Tests und vollständige automatische Erstattungslogik offen.

## V21.23 – Stripe-Gutschriften (Sandbox)

- Null-Euro-Rechnungen für Tarifwechsel werden nur mit bereits verifizierter Berechtigung desselben Kunden, Abos und Abrechnungsendes akzeptiert. Bei Upgrade muss Stripe ein ausreichendes Anfangsguthaben und einen positiven Rechnungsbetrag melden. Keine Freischaltung bei offenem Kleinbetrag oder unbelegter Erstbuchung. Positive Rechnungsposition für den neuen Tarif bleibt erforderlich.
- Keine automatische Rücküberweisung; Rückerstattungsereignisse bleiben in manueller Prüfung. Guthaben über Periodengrenzen ohne vorherigen Nachweis sowie Sonderfälle bleiben gesperrt. Keine neuen Variablen; Stripe bleibt Sandbox-Pilot.
- 46 lokale Tests; echte Stripe-/Neon-Tests offen.

## V21.16 – Gemeinsame Abrechnungsübersicht (Sandbox)

- Anbieterneutraler Tarifkatalog in Cent und gemeinsame Lese-Schnittstelle für Zahlungsanbieter; PayPal-Sandbox-Leseadapter integriert, Stripe ausdrücklich noch nicht verfügbar.
- Neue authentifizierte GET-Routen `/api/billing/providers` und `/api/billing/history`. Die Historie zeigt ausschließlich dem angemeldeten Konto zugeordnete Vorgänge; Zahlungen, Erstattungen und Webhook-Beobachtungen werden getrennt gekennzeichnet. Maximal 100 Einträge, keine vollständige Buchhaltung oder Saldenberechnung. Keine historischen Daten werden verändert.
- Gemeinsame Zahlungsübersicht und Anbieterstatus im Abo-Menü statt dreier getrennter Journale. Keine Änderung an PayPal-Checkout, Tarifwechsel, Erstattung, Berechtigungsprüfung, Neon-Schema oder Environment. Keine Live-Zahlungen.
- Zahlungsanbieter-übergreifende Schreibschnittstelle, Stripe, beliebige Wechselketten sowie Kündigung während offener Upgrades bleiben offen. Echte Browser-, Neon- und PayPal-Tests stehen aus.

## V21.12 – Sandbox-Rückerstattung

Inhaber kann ein separat bezahltes Upgrade im selben Abrechnungszeitraum auf den ursprünglichen Tarif zurückwechseln. Nach PayPal-Bestätigung ist eine anteilige Erstattung der ursprünglichen Orders-v2-Capture möglich. Unklare POST-Antworten werden nicht wiederholt; offene Rückwechsel ohne Bestätigung benötigen manuelle Prüfung. Keine allgemeinen Downgrades, keine Live-Zahlungen, keine neue Kundenrechtefreigabe.

## V21.11.1 – Anzeige der Upgrade-Nachzahlung

- Gemeinsamer EUR-Formatierer für Tarifvorschau und Sofort-Upgrade; behebt `euro is not defined` vor dem Rendern des PayPal-Buttons und bei bereits bezahlten Upgrades.
- Cache und Versionsnummer aktualisiert. Keine neuen Environment-Variablen oder Änderungen am Zahlungsbackend. Weiterhin Inhaber-Sandbox; Rückerstattung und normale Kundenrechte noch offen.

## V21.10.1 – Einheitlicher PayPal-Checkout (Sandbox)

- Alte REST-Kauf- und Fortsetzungsrouten sowie eigene Weiterleitung für Tarifwechsel entfernt. Neukäufe weiterhin per bestehendem SDK.
- Tarifwechsel per `actions.subscription.revise` auf der vorhandenen Abo-ID. Server prüft Tarif, Produkt, Preis, Mitgliedschaft und protokolliert den Versuch vor SDK-Aufruf. Browserbestätigung allein vergibt keine Rechte.
- Alte AWAITING/UNCERTAIN-Wechsel können nach Prüfung nur zum selben Ziel erneut bestätigt werden. Alte PayPal-Fenster vorher schließen; keine alten Links verwenden. REQUESTED ohne Rückmeldung bleibt zur Prüfung gesperrt.
- Keine sofortige anteilige Zahlung oder Rückerstattung; Wechsel weiterhin ab bestätigter Folgezahlung. Keine Änderungen an Environment oder Datenbankschema erforderlich. Nur Inhaber-Sandbox.
- GitHub: vollständiges Paket, alte Dateien außerhalb des Pakets nicht automatisch gelöscht.
- Tests mit simulierten PayPal-Antworten; echter Browser-/PayPal-Test offen.

## V21.10 – Tarifwechsel-Diagnose (Teilausbau)
- Archivierte Sandbox-Hinweise nicht mehr dauerhaft im normalen Menü; Archiv und spätere Statusprüfung bleiben erhalten.
- Offenen Tarifwechsel serverseitig abgleichen; gespeicherten Zustimmungslink nur öffnen, wenn PayPal ihn aktuell identisch zurückliefert. Kein automatischer erneuter revise-Aufruf. Ohne bestätigten Link bleibt die Sperre bestehen.
- Sofortige Nachzahlungen, Rückerstattungen und sofortige Rechtevergabe sind weiterhin nicht implementiert. Wechsel weiterhin erst nach bestätigter Folgezahlung. Keine neuen Umgebungsvariablen.

## V21.9.1 – Sandbox-Statusfix
Keine neuen Environment-Variablen. Nach Deployment Abo-Menü öffnen und PayPal-Status aktualisieren. Ein archivierter, bei PayPal fehlender Testkauf soll keine allgemeine Fehlermeldung mehr erzeugen. Aktives Starter-Abo nicht kündigen. Tarifwechsel weiterhin erst zum nächsten Abrechnungstermin; keine sofortige Nachzahlung oder Rückerstattung.

# Solvetec TimeSave Social V17.15 · Meta Unified Login auf Render

## Was wurde implementiert?
- Neues **Meta Unified Login** mit `config_id` und isoliertem OAuth-State.
- Server tauscht Authorization Code gegen Meta-Token und sucht freigegebene Instagram-Konten.
- **Instagram ohne obligatorische Facebook-Seite**, aber mit Business-Portfolio und Meta Business Login-Konfiguration.
- Verbindung verschlüsselt und als `instagram`-Zielkonto gespeichert (bestehende Beitragsplanung kann Konto auswählen).
- Facebook-Login, altes Instagram-Login, TikTok, YouTube, Telegram, Kreativstudio und Videoeditor bleiben erhalten.
- Alte Facebook-Kontosynchronisierung überschreibt die neue Unified-Instagram-Verbindung nicht.
- Bei leerer Kontenliste bricht die Verbindung mit Erklärung ab, statt irgendetwas zu speichern.

## 1. GitHub aktualisieren
Lade den **INHALT** dieser ZIP (nicht `data`, keine `.env`) in das PRIVATE GitHub-Repository hoch: `app/main.py`, `static` (inkl. neuer `v1715.js`) und vorhandene Deployment-Dateien. Commit → Render Deploy latest commit.

## 2. Meta Weiterleitungsadresse
Nach dem Deploy: TimeSave Social → Einstellungen → Meta Unified Login. Die **exakt angezeigte Callback-URL** bei Meta → `API setup with Unified login` als OAuth Redirect URI registrieren.
Das Format ist: `https://app.rm-solvetec.de/oauth/instagram_unified/callback`.
Verwende nicht den alten `/oauth/instagram/callback` und nicht die Shopify-URL.

## 3. Konfiguration
In Render → Webservice → Environment (bevorzugt für Demo, weil Daten auf Free flüchtig):
- `META_APP_ID`: Meta App-ID deiner App
- `META_APP_SECRET`: Meta App Secret (geheim)
- `INSTAGRAM_UNIFIED_CONFIG_ID`: die bereits erstellte `config_id`
WICHTIG: `ADMIN_TOKEN` bleibt unverändert. Keine Secrets auf GitHub hochladen.
Alternativ kannst du die drei Werte innerhalb TimeSave Social unter Einstellungen speichern. Auf Render Free gehen diese lokalen Einstellungen bei Neustarts verloren.

## 4. Test
TimeSave Social → Konten & Plattformen → „Instagram mit Unified Login verbinden“. Bei Meta Instagram-Unternehmensressourcen freigeben. Nach Callback wird eine Erfolgsmeldung angezeigt. Danach Verbindungen aktualisieren und Instagram API prüfen.
Wenn Meta bei `GET /me/assigned_instagram_accounts` keine Konten liefert: Meta-Business-Portfolio, Unternehmensressourcen und Berechtigungen prüfen. Eine freigegebene IG-Ressource in der UI ist nicht automatisch API-seitig abrufbar; Metas Verhalten kann variieren.

## Wichtige Sicherheit
Render Free: flüchtiges Dateisystem und Sleep. **Nicht für produktive Konten und automatische Veröffentlichungen verwenden.** Nur Testaccount/App-Rolle verwenden. Der Scheduler bleibt dort gesperrt. Zunächst die Testanmeldung prüfen, danach kostenpflichtigen Persistent Disk und zuverlässige Backups für Produktivbetrieb einrichten.

Weder OAuth-Token noch Meta App Secret an ChatGPT schicken. Ein erfolgreicher Offline-Test ersetzt keinen echten Meta-Login. Dieser muss mit deinem Meta-Testkonto erfolgen.


# Versionsbezogene Einrichtungsnotizen


---

## V21_1_EINRICHTUNG_ABO_HINWEISE.md

# TimeSave Social by Solvetec – Version 21.1

## Neu: Video-Schnellstart nach der ersten Anmeldung

- Die Einführungsansicht öffnet sich nach dem erfolgreichen Login, wenn das Benutzerkonto die Anleitung noch nicht abgeschlossen hat. Das funktioniert auch nach PWA-Installation auf dem Handy.
- Der Nutzer kann zunächst die Anleitung schließen („Später fortfahren“) oder über drei Navigationseinträge Plattformen, Mediathek und Beitragsplanung öffnen.
- Mit „Einrichtung abschließen“ wird die Einführung pro Benutzerkonto verschlüsselt in der vorhandenen Datenbank als erledigt gespeichert; danach erscheint sie nicht mehr automatisch.
- Unter **Einstellungen > Erste Schritte & Video-Anleitung** kann der Benutzer sie erneut öffnen und die automatische Begrüßung zurücksetzen.
- Für die spätere Produktion einer Video-Anleitung: öffentliche MP4-Datei als `static/onboarding/einrichtung.mp4` hinzufügen und neu deployen. Die App zeigt dann einen Player und einen Downloadlink. **Die Datei fehlt absichtlich im Paket**, weil noch kein Erklärvideo aufgenommen/mitgeliefert wurde.
- Video nur mit fiktiven Accounts, anonymisierten Screenshots und **ohne echte Zugangsdaten, Tokens oder Kundendaten** aufnehmen; die MP4 ist öffentlich erreichbar. Auf Dauer großen Video-Content per Cloud-Storage/CDN ausliefern.

## Neu: Abomodell-Vorbereitung

- Unter Einstellungen erscheint „Tarife & Mitgliedschaft“ mit **ausdrücklich unverbindlichen** Vorschlagspreisen: Starter 12,90 €, Pro 24,90 €, Team 49,90 € pro Monat.
- Backend liefert einen schreibgeschützten Entwurf über `GET /api/billing/overview`; eine Tabelle `billing_subscriptions` reserviert den Platz für die spätere Zuordnung von bezahlten Abos und verifizierten Statusänderungen.
- **Kein Checkout, keine Zahlung, keine automatische Abbuchung, keine Paywall und keine Tariflimits in Version 21.1.** Deshalb darf Version 21.1 nicht als fertige Bezahl-App vermarktet werden.
- Später: Authentifizierte Stripe-Checkout-Sessions für direkte PWA-/Website-Käufe, verifizierte Stripe-Webhooks und Kundenportal. Für Store-Distribution: die für den jeweiligen Store/Region geltenden In-App-Payment-Vorschriften separat erfüllen. Keine Kaufberechtigungen anhand von Frontend-Angaben setzen.
- Zahlungs- und Rechnungssystem erst aktivieren, wenn Speicher, Backups, Datenschutz, Widerruf/Kündigung, Steuern und Live-Kosten geklärt sind.

## Veröffentlichen

1. Das ZIP vollständig über den bestehenden Quellcode der Anwendung übernehmen (neu insbesondere `static/v211.js`, `static/v211.css`, `static/onboarding/ANLEITUNG.txt`, Änderungen in `static/index.html`, `app/main.py`, `static/sw.js`).
2. Private Zugangsdaten, `data/`, `.env`, lokale Datenbanken oder laufende Schlüsseldateien nicht hochladen oder überschreiben.
3. Vor Installation auf echten Konten einmal mit einem Testbenutzer anmelden und kontrollieren: Video-Platzhalter erscheint; „Später“ schließt das Dialogfenster; nach „Einrichtung abschließen“ erscheint es nach erneutem Login nicht automatisch; unter Einstellungen lässt es sich öffnen.
4. Wichtig: Render-Free-Daten sind nicht dauerhaft. Die Erledigt-Markierung kann dort nach Deploy/Neustart wieder verloren gehen. Für echte Kunden PostgreSQL oder anderen persistenten Speicher und verlässliche Backups verwenden.

## Lokale Funktionsprüfung

- Python `py_compile` für `app/main.py` und `app/db.py`: erfolgreich.
- Node.js `--check` für `static/v211.js`: erfolgreich.
- FastAPI-Testclient: Unauthentifizierte Zugriffe auf Onboarding gesperrt, Status lesen/speichern/zurücksetzen, Billing-Entwurf abrufen und statische Dateien erreichbar: erfolgreich.
- Reale Interaktion auf Render und im mobilen Browser noch zu prüfen; kein echter Zahlungsprovider eingebunden.


---

## V21_2_PAYPAL_SANDBOX.md

# V21.2 – PayPal Sandbox
1. https://developer.paypal.com/dashboard/ öffnen, Sandbox REST-App erstellen. Client ID und Secret in Render Environment hinterlegen, niemals in GitHub.
2. Sandbox Produkt und aktive monatliche EUR-Pläne ohne Testphase, Steuern oder Einrichtungsgebühren erstellen (Starter 19,99; Pro 24,99; Team 49,99). Unbegrenzte reguläre Monatszyklen. Plan-IDs in PAYPAL_PLAN_STARTER/PRO/TEAM speichern.
3. PAYPAL_RETURN_BASE auf die HTTPS-Origin der App setzen (ohne Pfad). Webhook in derselben Sandbox-App auf https://DEINE-APP/api/billing/paypal/webhook registrieren. BILLING.SUBSCRIPTION.* Ereignisse und PAYMENT.SALE.COMPLETED, PAYMENT.SALE.REFUNDED, PAYMENT.SALE.REVERSED abonnieren. Webhook-ID in PAYPAL_WEBHOOK_ID speichern.
4. PAYPAL_MODE=sandbox, BILLING_ENABLED=true setzen und deployen. Einstellungen → Tarife & Mitgliedschaft → Mit PayPal testen. Mit Sandbox-Käuferkonto anmelden, zurückkehren, Status aktualisieren. Kündigung im Sandbox-PayPal-Konto testen.

Kein Live-Modus, keine Freischaltung, keine echten Zahlungen. Status ist nicht gleich Zahlungsnachweis. SQLite auf Render Free kann beim Deploy verloren gehen; vor Livebetrieb dauerhafte Datenbank, Zahlungsledger, Abgleich, Schutz gegen Doppelabos, Kündigung, Rückerstattungen, Inhaberrechte und Zugriffskontrolle implementieren. Keine automatische Tarifmigration. Nur Syntax geprüft; reale Sandbox-Integration noch nicht getestet.


---

## V21_3_STARTER_CHECKOUT.md

# Starter-Checkout (Sandbox)
In Render PAYPAL_PLAN_STARTER auf die im PayPal-Dashboard erzeugte Starter-Plan-ID setzen. Keine Zugangsdaten in den Quellcode übernehmen. PAYPAL_MODE=sandbox und BILLING_ENABLED=true nur für Sandbox-Tests; PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_WEBHOOK_ID und PAYPAL_RETURN_BASE müssen ebenfalls vorhanden sein. Pro und Team können leer bleiben. Starter muss bei PayPal aktiv sein und 19,99 EUR monatlich ohne Zusatzgebühren oder Testphase berechnen. Die App prüft den Tarif serverseitig vor dem Checkout. Unter Einstellungen → Tarife & Mitgliedschaft den PayPal-Test starten und ein Sandbox-Käuferkonto verwenden. Rückkehr aktualisiert den gespeicherten Status, bestätigt aber keine Zahlung oder Premium-Freischaltung. Bei Bedarf manuell aktualisieren. Live-Zahlungen sind gesperrt; dauerhafte Datenbank, vollständiger Doppelabo-Schutz und Zahlungsprüfung vor Produktivbetrieb notwendig.


---

## V21_4_PAYPAL_DIAGNOSE.md

# V21.4 – PayPal-Diagnose
Sandbox only. Render-Variablen unverändert lassen. Im Abo-Menü zuerst PayPal-Verbindung testen. Der Test meldet OAuth-, Plan- oder Netzwerkfehler mit HTTP-Code und ggf. PayPal-Debug-ID; keine Zugangsdaten oder Rohantworten. Er erstellt kein Abo. Danach Mit PayPal testen. Fehler bleiben im Tarif sichtbar. Der goldene Button ist ein eigener Weiterleitungsbutton, nicht das PayPal JS SDK. Keine Premium-Freischaltung oder Live-Zahlungen. Echte Sandbox-Verbindung noch zu testen.


---

## V21_5_MEMBERSHIP.md

# V21.5 – Mitgliedschaft (Sandbox)
- Business nutzt intern weiterhin `team`; `PAYPAL_PLAN_BUSINESS` hat Vorrang vor `PAYPAL_PLAN_TEAM`.
- Starter 19,99 €, Pro 24,99 €, Business 49,99 €. Keine echten Zahlungen oder Rechtebeschränkungen.
- Aktive Mitgliedschaft wird priorisiert, ältere offene Versuche zusammengefasst. Status und nächste Abbuchung stammen aus der lokalen, mit PayPal synchronisierten Historie.
- Neue Käufe sind bei offenen/aktiven Abos gesperrt. Offene Abos können nur über einen von PayPal gelieferten Fortsetzungslink fortgesetzt werden. Alte offene Abos müssen ggf. im PayPal-Konto geklärt werden; kein automatisches Löschen.
- Bei unklarem Ausgang einer Checkout-Erstellung bleibt die DB-Sperre bewusst bestehen. Betreiber muss zunächst PayPal und die lokale Historie abgleichen; erst dann kann die entsprechende Zeile in billing_checkout_guard manuell entfernt werden. Kein automatischer Ablauf, um Doppelkäufe zu vermeiden.
- Schutz gilt nur bei intakter gemeinsamer Datenbank und für neue Checkouts in dieser App; bereits erzeugte externe Links können nicht automatisch widerrufen werden. Render Free kann lokale Daten verlieren. Kein Live-Betrieb.
- Kündigung betrifft ausschließlich das eigene Sandbox-Abo; kein Anspruch auf eine automatische Erstattung. Tarifwechsel und bezahlte Zugangsperioden sind noch nicht implementiert.
- Automatische Rechtevergabe, Inhaberzugang, Business-Mitarbeiter, dauerhafte Datenbank und echte PayPal-Tests folgen.
- Tests: python -m unittest discover -s tests -v (simulierte PayPal-Antworten, SQLite); node --check static/v211.js; python -m compileall -q app. Kein PostgreSQL-/Browser-/Live-Sandbox-End-to-End-Test.


---

## V21_6_DATENBANK.md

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


---

## V21_7_TARIFRECHTE.md

# V21.7 – Sandbox-Tarifrechte
Die neue Rechteprüfung ist zunächst optional (`TIMESAVE_SANDBOX_ENTITLEMENTS=true` in Render). Ohne Variable bleibt die bisherige Nutzung erhalten. Inhaber: ausschließlich das bestehende Admin-Token-Konto (`owner`), keine gewöhnliche Admin-Rolle. Test der Kundentarife mit getrennten Benutzerkonten. Starter: Basisoperationen; Pro/Business zusätzlich erweiterte Videooperationen. Mitarbeiterverwaltung und Statistiken sind noch nicht implementiert. Die Prüfung umfasst ausgewählte Schreib-/Video-Endpunkte und den Versand geplanter Jobs; Datenzugriff, Löschen, Aboverwaltung bleiben verfügbar. Bei Sperre eines fälligen Jobs wird dieser zur Prüfung markiert und muss später manuell erneut eingereiht werden. Aktive Sandbox-Abos brauchen eine eindeutige Zuordnung, zukünftigen nächsten Zahlungstermin und Statusabgleich innerhalb der letzten 24 Stunden; bei Bedarf PayPal-Status im Abo-Menü aktualisieren. Dies ist keine verifizierte Zahlungsbuchhaltung; Kündigung sperrt die getesteten Rechte sofort. Keine Live-Zahlungen. Kein vollständiger Audit aller API-Pfade, keine visuelle Sperre aller Studio-Bedienelemente. Vor Produktion: Zahlungsjournal, automatische Statusaktualisierung, bezahlte Restlaufzeit, vollständiger Zugriffsaudit und Mandantentrennung.


---

## V21_8_2_CHECKOUT.md

# V21.8.2 – Sandbox Checkout

- Bestehender Redirect bleibt verfügbar. Zusätzlich SDK v6 (Sandbox) mit serverseitig erzeugter bzw. bestehender Abo-ID; keine neuen Client-Secrets im Browser.
- Bei Rückkehr/Fokus und SDK-Rückmeldungen wird der Status serverseitig geprüft. Kein Erfolg allein aufgrund eines Browser-Callbacks.
- Offene Kaufversuche können bei PayPal zum Abbruch angefragt werden. Wenn PayPal den Abbruch eines unbestätigten Abos ablehnt, bleibt die Sperre erhalten. Inhaberprüfung für fehlende Einträge bleibt verfügbar.
- Keine neuen Environment-Variablen oder Datenbankmigrationen. Keine Live-Zahlungen, keine tatsächlichen Tarifwechsel.
- Test: alten Checkout im SDK-Fenster fortsetzen; nur bei bestätigtem Abbruch erneut kaufen. Sandbox-Händlerkonto und Zahlungsstatus prüfen.
- SDK-Dokumentation: https://developer.paypal.com/sdk/js/reference und https://developer.paypal.com/sdk/js/set-up
- Lokale Syntax- und simulierte Backendtests; echte SDK-Browserintegration und PayPal-Anmeldeschleife auf Render noch nicht überprüft.


---

## V21_8_3_NATIVE_CHECKOUT.md

# V21.8.3 – Originale PayPal-Abonnementbuttons (Sandbox)

- Offizielles JavaScript SDK v5 (`paypal.Buttons`, `actions.subscription.create`) mit einem SDK-Script und je einem Button pro Tarif. Client-ID und Plan-IDs kommen weiterhin aus Render. Kein Client Secret im Browser.
- Serverseitige Preisprüfung, dauerhafte Checkout-Reservierung, zufällige custom_id und serverseitige Zuordnung per PayPal REST. onApprove sowie verifizierte Webhooks aktualisieren den Status. Kein Vertrauen in einen Browser-Status allein.
- Alte Weiterleitungs-/V6-Buttons nicht mehr in der Oberfläche. Alte Endpunkte bleiben kompatibel. Bereits offene alte Kaufversuche werden nicht automatisch freigegeben. Wenn PayPal diese nicht mehr findet, kann der Inhaber nach Prüfung die bestehende Funktion zur Archivierung nutzen. Wenn PayPal den Eintrag findet, aber Kündigung ablehnt, bleibt die Sperre bestehen; im Händlerkonto/mit PayPal klären. Keine automatische Löschung.
- Wenn ein neuer SDK-Aufruf fehlschlägt, bevor eine Abo-ID bekannt ist, bleibt die Reservierung aus Sicherheitsgründen bestehen. Wenn die ID bekannt ist, kann der Nutzer sie über „PayPal-Kauf anhand Abo-ID prüfen“ verifizieren. Eine sichere Freigabe ohne ID ist noch nicht implementiert.
- Neon erhält beim App-Start die zusätzliche Tabelle billing_native_intents. Keine neuen Environment-Variablen. Preise unverändert. Live-Zahlungen bleiben gesperrt.
- Browser-/PayPal-Sandbox- und Neon-Integrationstests stehen aus. Die aktuelle Version ist kein produktionsreifes Abrechnungssystem. Anteiliges Billing bleibt Vorschau.

Dokumentation: https://developer.paypal.com/subscriptions/multiple-buttons/ und https://developer.paypal.com/platforms/subscriptions/integrate/


---

## V21_8_4_SANDBOX_RESET.md

# V21.8.4 — Sandbox Checkout Reset
Nur für Solvetec-Inhaber mit Admin-Token und aktivierter Sandbox. Vor Verwendung alle alten Checkout-Fenster schließen und im richtigen Verkäuferkonto Zahlungseingänge prüfen. Der Server prüft den Status, versucht eine Kündigung und fragt erneut ab. Bei 404/422 beim Kündigen und weiterhin eindeutig unbestätigtem, unbezahltem Status kann der Versuch lokal archiviert werden. Das ist keine PayPal-Kündigung: alte Links nicht erneut bestätigen. Archivierte IDs bleiben gespeichert; Webhooks, manuelle Aktualisierung und der nächste native Checkout prüfen sie erneut. Eine spätere Aktivierung sperrt weitere Käufe, kann aber bereits entstandene parallele Sandbox-Abos nicht rückgängig machen. Unklare Zahlungen, sonstige Fehler und unbekannte Checkout-Reservierungen bleiben gesperrt. Keine Änderungen an Render-Variablen oder Datenbankschema. Keine Live-Zahlungen. Tests mit simuliertem PayPal, kein echter Browser-Checkout-Test.


---

## V21_8_TARIFWECHSEL.md

# Tarifwechsel-Vorschau
Nach dem Deployment im Abo-Menü beim gewünschten anderen Tarif auf „Tarifwechsel berechnen“ klicken. Die vorhandenen PayPal- und Neon-Variablen bleiben unverändert. Die Vorschau liest PayPal-Daten und aktualisiert den Status des bestehenden Abos. Sie löst keine Zahlung, Kündigung, Erstattung oder Tarifänderung aus. Der letzte Zahlungszeitpunkt ist nur eine Näherung für den Periodenbeginn; verspätete Zahlungen oder abweichende Abrechnungsperioden müssen vor der echten Abrechnung anhand eines Zahlungsjournals geprüft werden. PayPal muss beide Pläne demselben Produkt zuordnen. Live-Modus bleibt gesperrt. Tests: Python-Syntax, JS-Syntax und fünf lokale Unit-Tests; kein echter Sandbox-Aufruf.


# V21.9: Upgrade und GitHub-Bereinigung

Nur Sandbox: Der Inhaber mit PostgreSQL kann einen echten PayPal-Planwechsel zum nächsten Abrechnungszeitpunkt anfordern. Keine sofortigen Nachzahlungen oder Rückerstattungen; deren Berechnung bleibt Vorschau. Die bisherige Abo-ID bleibt erhalten. Bei PayPal zustimmen und danach Status aktualisieren. Bis zur bestätigten Folgezahlung gilt kein neuer bezahlter Tarif; bei Ablauf des alten Zeitraums ohne bestätigte Folgezahlung werden Rechte gesperrt. Offene/unklare Revisionen werden nicht automatisch freigegeben. Das Zahlungsjournal enthält nur neu empfangene, signaturgeprüfte und zuordenbare Ereignisse, keine vollständige historische Buchhaltung. Kündigungsrechte bis zum Periodenende sind noch nicht umgesetzt.

## Entfernte Pfade

Beim GitHub-Webupload werden alte Dateien nicht automatisch gelöscht. Die folgenden Pfade sind zusammengeführt und können im Repository entfernt werden (nicht die Neon-Datenbank oder `.git` löschen):

- `V21_1_EINRICHTUNG_ABO_HINWEISE.md`
- `V21_2_PAYPAL_SANDBOX.md`
- `V21_3_STARTER_CHECKOUT.md`
- `V21_4_PAYPAL_DIAGNOSE.md`
- `V21_5_MEMBERSHIP.md`
- `V21_6_DATENBANK.md`
- `V21_7_TARIFRECHTE.md`
- `V21_8_2_CHECKOUT.md`
- `V21_8_3_NATIVE_CHECKOUT.md`
- `V21_8_4_SANDBOX_RESET.md`
- `V21_8_TARIFWECHSEL.md`
- `RENDER_UNIFIED_SETUP.md`
- `static/v5.css`
- `static/v7.css`
- `static/v8.css`
- `static/v9.css`
- `static/v10.css`
- `static/v12.css`
- `static/v13.css`
- `static/v15.css`
- `static/v16.css`
- `static/v17.css`
- `static/v175.css`
- `static/v176.css`
- `static/v177.css`
- `static/v178.css`
- `static/v179.css`
- `static/v1713.css`
- `static/v1712.css`
- `static/v1714.css`
- `static/v1723.css`
- `static/v1724.css`
- `static/v1725.css`
- `static/v18.css`
- `static/v182.css`
- `static/v189.css`
- `static/v19.css`
- `static/v192.css`
- `static/v195.css`
- `static/v197.css`
- `static/v203.css`
- `static/v211.css`

### V21.11 – Inhaber-Sandbox: anteilige Upgrade-Nachzahlung
Keine neuen Umgebungsvariablen. Bestehenden bestätigten Tarifwechsel beibehalten. Im Abo-Menü bei bestätigtem Wechsel den goldenen Nachzahlungsbutton verwenden. PayPal muss die ursprüngliche Monatszahlung als abgeschlossene Transaktion melden; bei nicht eindeutigem Zeitraum bleibt die Zahlung gesperrt. Die einmalige Order wird in PostgreSQL festgehalten. Bei unterbrochenem Capture „Nachzahlung prüfen / abschließen“ verwenden; nach Ablauf des Angebots oder bei unklarer Order nicht erneut bezahlen, sondern im Sandbox-Verkäuferkonto prüfen. Die Anzeige dokumentiert den anteilig bezahlten Zieltarif; normale Kundenrechte, Rückerstattungen, Rückbuchungsabgleich und mehrere Wechsel pro Zeitraum sind nicht Teil dieser Teststufe. Keine echten Zahlungen.


## V21.13 – Test des Folgewechsels (Sandbox)

Nach einem bereits bezahlten Upgrade im selben Monat zunächst über den vorhandenen PayPal-Button zum ursprünglichen Tarif zurückwechseln und die anteilige Erstattung bestätigen. Im neuen Bereich „Nachzahlungen und Rückerstattungen (Sandbox)“ muss die Erstattung als abgeschlossen angezeigt werden. Danach kann ein weiterer Tarifwechsel gestartet werden, sofern PayPal den früheren Zahlungsvorgang und die Rückerstattung eindeutig bestätigt. Bei unklarer Rückerstattung keinen weiteren Kauf starten. Alle Environment-Variablen unverändert lassen. Dieser Teilausbau bleibt auf den Systeminhaber beschränkt.

### V21.14: Kundenrechte in der Sandbox testen
Optional im Render-Webservice `TIMESAVE_SANDBOX_CUSTOMER_BILLING=true` setzen (Standard false). Bestehende Sandbox-Variablen und PostgreSQL beibehalten, `TIMESAVE_SANDBOX_ENTITLEMENTS=true` für tatsächliche Rechteprüfung. Die Tabelle billing_upgrade_access wird beim Start angelegt. Mit einem separaten normalen TimeSave-Konto und dessen eigenem Sandbox-Käuferkonto Starter buchen, auf Pro wechseln, die Differenz bezahlen und PayPal-Status aktualisieren. Im Rechtebereich muss Pro erscheinen. Der Inhaber ist für diesen Test ungeeignet, da er alle Rechte hat. Rückwechsel zur Ausgangsstufe und Erstattung testen; zusätzliche Rechte müssen entfallen. Prüfungen sind lokal maximal 24 Stunden gültig; bei Fehlern Status neu prüfen. Für Capture-Erstattungen können zusätzlich die entsprechenden Capture-Webhooks im Sandbox-Dashboard aktiviert werden. Diese Version unterstützt weiterhin nur die bisherigen Upgrade/Rückwechsel-Zyklen; kein Live-Betrieb und keine beliebigen Downgrade-Ketten. Die Übersicht des regulär bezahlten Abos kann weiterhin den Basistarif zeigen, während der Rechtebereich das bezahlte Upgrade anzeigt.


### V21.15: Reguläre Downgrades und Kündigung testen

1. Vollständiges Paket über die bestehende GitHub-Version deployen. Keine neue Environment-Variable nötig. `PAYPAL_MODE=sandbox`, `BILLING_ENABLED=true`, `TIMESAVE_SANDBOX_ENTITLEMENTS=true` und `TIMESAVE_SANDBOX_CUSTOMER_BILLING=true` verwenden; Neon und den Verschlüsselungsschlüssel nicht ändern. Vor dem Deployment Daten sichern. Tabelle `billing_regular_refunds` wird beim Start angelegt.
2. Mit einem separaten normalen TimeSave-Konto ein reguläres Business- oder Pro-Abo abschließen und den vollständigen Monatsbetrag im Sandbox-Verkäuferkonto prüfen. Ein bereits separat bezahltes Upgrade (z. B. Starter → Pro) bleibt im bisherigen Rückwechsel-Ablauf; es ist keine reguläre Pro-Monatszahlung.
3. Originalen PayPal-Button für den niedrigeren Tarif bestätigen. Dann unter dem bestätigten Tarifwechsel „Jetzt anteilige Rückerstattung bestätigen“ wählen. Vor der Bestätigung wird der Höchstbetrag angezeigt. Nur bei eindeutig zugeordneter, vollständig bezahlter und noch unveränderter Monatszahlung wird eine Rückzahlung gestartet. Wenn PayPal das Sale-GET nicht unterstützt oder einen 404 meldet, nicht erneut auslösen; Diagnose prüfen.
4. Status und Rückerstattung in der App und unter Activity im Sandbox-Verkäufer-/Käuferkonto kontrollieren. Für die verbleibende Zeit müssen die Rechte des niedrigeren Tarifs angezeigt werden. Die Erstattung regulärer Zahlungen steht separat im Journal. Ungeklärte Antworten sperren neue Buchungen; niemals mit einer zweiten Auszahlung beheben. Bekannte Erstattungs-IDs werden beim Statusabgleich ohne neuen POST gelesen.
5. Für den Kündigungstest ein normales Testkonto mit einem eindeutig vollständig bezahlten regulären Monat (ohne offenen Tarifwechsel) verwenden. Kündigen; „Gekündigt · Restlaufzeit aktiv“ und „Bezahlt bis“ prüfen. Kein neuer Kauf vor Ablauf. Danach PayPal-Status aktualisieren. Eine Kündigung nach einem bestätigten regulären Downgrade ist ebenfalls abgedeckt. Bei offenen Upgradezahlungen, früheren nicht belegten Kündigungen oder nicht verifizierbarer Zahlung bleibt eine manuelle Prüfung nötig. Der Inhaber hat unabhängig vom Tarif immer volle Rechte.
6. Die lokale Rechteprüfung verlangt wie bisher eine maximal 24 Stunden alte Statusprüfung. Die PayPal-Webhooks für Sale-Abschluss, Sale-Erstattung und Sale-Rückbuchung sowie die relevanten Subscription- und Capture-Ereignisse sollen aktiviert sein. Die Tests simulieren Providerantworten; externe PayPal-API und echtes PostgreSQL müssen separat in der Sandbox geprüft werden. Keine echten Zahlungen freischalten.

Grenzen: ein direktes Downgrade pro regulärer Sale-Zahlung. Beliebige Folgewechsel innerhalb derselben bereits veränderten Periode, automatische Wiederherstellung unbekannter Erstattungsantworten sowie der allgemeine Kündigungs-/Restlaufzeitfall bei offenen bezahlten Upgrades sind noch nicht abgeschlossen. Die dokumentierte Payments-v1-Sale-Refund-API ist von PayPal als veraltet gekennzeichnet (https://developer.paypal.com/api/deprecated/payments/v1/sale-refund/); die vorhandene Orders-v2-Integration bleibt unverändert. Kein ungeprüfter Fallback auf andere Refund-Endpunkte.

### V21.20
Keine neuen Pflichtvariablen. Stripe bleibt deaktiviert (`STRIPE_ENABLED=false`), bis ein gezielter Inhaber-Test freigegeben wird. Direkte PayPal-Neubuchungen sind gesperrt. Alte PayPal-Abos und Zahlungsdaten werden nicht gelöscht; Alt-Abos können weiterhin abgeglichen und gekündigt werden. Für PayPal über Stripe die Zahlungsmethode im Stripe-Dashboard prüfen.

### V21.21 Stripe-Kundenpilot
Standardmäßig aus (`STRIPE_CUSTOMER_PILOT=false`). Siehe STRIPE_INTEGRATION_TODO.md. Nur kontrollierte Sandbox-Tests; bestehende PayPal-Daten und Variablen behalten.

### V21.22
Keine neuen Render-Variablen. Wiederbuchung nach endgültigem Stripe-Vertragsende über „Stripe-Status prüfen“. Weiterhin nur Sandbox; siehe STRIPE_INTEGRATION_TODO.md.

### V21.25 Sandbox-Abnahme
Siehe STRIPE_INTEGRATION_TODO.md, Abschnitt V21.25. Keine neuen Environment-Variablen. Kundenportal überprüft Checkout direkt bei Stripe. Bestehende PayPal-Altbestände nicht löschen. Keine Live-Freigabe.

### V21.26: PayPal-Altbestand abschließen
Im Inhaber-Abo-Menü unter Altbestand „Gekündigtes Testabo abschließen“ wählen. Nur bei bestätigtem CANCELLED auf der PayPal-Sandbox wird der lokale Status abgeschlossen. Restlaufzeitdatum und Zahlungshistorie bleiben gespeichert. Keine neuen Variablen. Andere offene Vorgänge blockieren weiterhin.

### V21.29
Keine neuen Variablen. Im Stripe-Sandbox-Kundenpilot (`STRIPE_CUSTOMER_PILOT=true`) wird die bestehende Tarifprüfung automatisch erzwungen. Mit einem normalen Konto ohne Abo Upload, Planung und Videoexport testen: HTTP 403 erwartet. Inhaber bleibt unabhängig. Im Videostudio ohne Textlayer zwischen allen vier Ausgabeformaten wechseln; anschließend exportieren und Maße prüfen (Querformat 1280×720). Browser- und Render-Praxistest erforderlich.


### V21.33 Kamera
HD (720p) oder Full HD (1080p) in Kamera, Mikrofon & Qualität auswählen. Aufnahme nach dem Stoppen lokal prüfen, dann speichern oder verwerfen. Die Kamera kann eine niedrigere native Auflösung liefern; die Zielauflösung garantiert keine höhere Detailqualität. Bei fehlender Canvas-Aufnahme die native Handy-Kamera verwenden. Keine neuen Render-Variablen.


### V21.34 Tonstudio
Im Schnitt+ Menü Tonstudio öffnen. Originalton auf 0, 50 oder 100 Prozent setzen oder Regler verwenden. Ein-/Ausblenddauer in Ausgabesekunden; Hintergrundton aus einem eigenen MP4 mit Tonspur wählen. Hintergrundton wird wiederholt, nicht mit dem Originaltempo verändert. Zum Prüfen exportieren. Keine neuen Render-Variablen.


### V21.36 – Direct Creative Studio
Keine neuen Render-Variablen. Nach Deployment Seite neu laden. Im Videostudio ein Medium auswählen und die Werkzeuge direkt an der Vorschau testen. Text hinzufügen, antippen, verschieben und exportieren. Im Querformat sowie auf dem Handy prüfen. Die bestehende Exportlogik bleibt unverändert.


### V21.37 – Ein einziges Videomenü
Im Einzelvideo-Studio über „Medium“ ein Video auswählen. Alle Einstellungen öffnen sich innerhalb der Vorschau; „Fertig“ im Einstellungsfenster schließt es, „Ansicht“ blendet die Werkzeugleiste aus. Bei Querformat und kleinen Displays kann sich die Vorschaufläche beim Öffnen vergrößern. Keine neuen Render-Variablen.


### V21.39
Medienfeld öffnen, Ordner oder Datei anhand der Vorschau auswählen und bestätigen. Lokale Ordner müssen zunächst vom Betriebssystem freigegeben werden. Ordnerimport hängt vom Browser ab; Systemauswahl bleibt verfügbar. Keine neuen Render-Variablen.

### V21.42
Im Videostudio unter Text → Textkontur & Effekte Schatten, Leuchten und Effektfarbe wählen. Für die Textanimation eine Dauer zwischen 0 und 2 Sekunden einstellen und das Video abspielen. Beim Pausieren ist der ausgewählte Text vollständig sichtbar. Export prüfen. Keine neuen Render-Variablen.


### V21.43
Keine neuen Variablen. Kreativstudio öffnen, Bild oder MP4 über gemeinsame Auswahl öffnen, Bild erstellen, JPG exportieren und im Karussell zusammenstellen. Karussell an TikTok-Publisher übergeben und Konto/Termin prüfen. Video erstellen nutzt vorhandene Bildmontage (2–12 Bilder); fertiges MP4 anschließend im Studio öffnen. Karussellliste nicht dauerhaft gespeichert. Browser- und Render-Test offen.


### V21.44
Karussell aus JPGs erstellen, Reihenfolge ändern, Browser neu laden und mit demselben Zugang anmelden. Einzelbild über Karussell bearbeiten und normal speichern: neues JPG soll das alte im Entwurf ersetzen. Entwürfe sind browserlokal, nicht geräteübergreifend; gelöschte oder fehlende Medien werden entfernt. Keine neuen Render-Variablen.


### V21.45
Keine neuen Variablen. Im Kreativstudio neue Bildfarbe wählen, Bild erstellen und Text > Kontur & Texteffekte sowie Farben > Individueller Rahmen ausprobieren. JPG speichern und Ergebnis prüfen. Karussell-Einzelbildbearbeitung startet neutral; Original bleibt erhalten.

### V21.46 – Kreativstudio
Kreativstudio öffnen, Aufgabe auswählen, bei Bild/Video über die visuelle Mediathek bestätigen. Im Editor über Format → Medium wechseln. Über Übersicht zurück zur Aufgabenauswahl. Fotovideo ist eine manuelle MP4-Montage aus mindestens zwei Bildern, keine KI-Erstellung. Leere Farbfläche optional. Keine neuen Render-Variablen.


### V21.47 – Darstellung
Keine neuen Variablen. Hell/Dunkel umschalten und insbesondere Anmeldung, Medienauswahl, Kreativstudio, Abo-Dialog und Veröffentlichung prüfen. Benutzerdefinierte Medienfarben werden nicht verändert.


### V21.51 Kamera
Keine neuen Variablen. Foto oder Video starten; Optionen im Sucher öffnen, Aufnahmeformat wählen, Mikrofonstatus prüfen und Aufnahme lokal ansehen. Der Pegel hängt von Web Audio und der Browserfreigabe ab. Die Tonspur-Erkennung bereits gespeicherter Videos ist noch nicht enthalten.


### V21.52 Kamera Live Plus
Keine neuen Variablen. Zoom im Sucher, Farben in Optionen > Farben individuell. Licht, Belichtung und Neu fokussieren erscheinen nur bei unterstützten Geräten; digitaler Zoom kann Details reduzieren. Aufnahme und Mikrofon auf echten Geräten prüfen.


### V21.58
Keine neuen Variablen. FFprobe ist im bestehenden Dockerfile über FFmpeg enthalten. Im Kreativstudio MP4 mit und ohne Ton auswählen und unter Ton/Schnitt bzw. Format → Videoinformationen prüfen. Keine Spracherkennung oder KI-Analyse in dieser Version.


### V21.59 Teleprompter
Videokamera starten → Optionen → Teleprompter → Sprechertext eingeben → anzeigen. Lesetempo, Farbe und Position anpassen. Optional mit Aufnahme starten. Text ist nur im aktuellen Browserseitenzustand vorhanden; Neuladen löscht ihn. Keine neuen Render-Variablen.


### V21.60
Teleprompter im Video-Kameramodus über Aa Textlauf öffnen, Text einfügen, anzeigen und Start drücken. Unter Text → Automatische Untertitel entweder SRT/eigenen Text verwenden oder nach Zustimmung Sprache erkennen. Für externe Spracherkennung ist OPENAI_API_KEY serverseitig in Render erforderlich; Nutzung kann Kosten verursachen. Keine API-Schlüssel im Browser oder Repository. Pausenentfernung unter Ton/Schnitt. Beide Sonderexporte verwenden das Originalvideo ohne andere Studioeffekte. Keine weiteren neuen Variablen.

### V21.61
Video laden, unter Text → Automatische Untertitel zeitlich zugeordnete Untertitel erstellen oder SRT einfügen. Videoausschnitte vorschlagen öffnen, Zielcliplänge wählen und Vorschlag übernehmen. Unter Ton/Schnitt kontrollieren und normal exportieren. Keine neuen Variablen. Vorschläge verwenden Zeitabstände, keine semantische KI.


### V21.64
Unter Text → Automatische Untertitel → Videoausschnitte vorschlagen: optional mit KI bewerten. Bestehenden OPENAI_API_KEY verwenden; ohne Schlüssel lokale Suche nutzen. Optional OPENAI_CLIP_MODEL konfigurieren. Die Texte werden nach Zustimmung an OpenAI gesendet; nutzungsabhängige Kosten. Keine dauerhafte Kostenbegrenzung pro Nutzer in dieser Version.


### V21.65 KI-Beitragstexte
Im Kreativstudio unter Text → Automatische Untertitel → KI-Beitragstext & Hashtags. Eigenen Text eingeben oder Untertitel übernehmen, Zielplattform wählen, KI-Anfrage bestätigen. OPENAI_API_KEY erforderlich; vorhandenes OPENAI_CLIP_MODEL wird genutzt. Ergebnisse prüfen, kopieren oder in Begleittext übernehmen. Medium und Plattform separat im Veröffentlichungsmenü prüfen. Keine automatische Veröffentlichung.


### V21.68 – Release-Test
Keine neuen Variablen. Geplanten Beitrag verschieben, stornieren und regulär veröffentlichen. Nach unklarem Versand zuerst die Zielplattform prüfen. Render Free bietet keine zuverlässige Dauerplanung; Live-Plattformtests, persistente Speicherung und produktiver PostgreSQL-Test sind weiterhin erforderlich.


### V21.69 – Abnahme Mediathek
Mehrfach dieselbe Datei auswählen, kurze MP4 prüfen, Medien herunterladen und zwischen zwei Testkonten wechseln. Private Antworten werden nicht im HTTP-Cache gespeichert; serverseitige Vorschaubilder bleiben wiederverwendbar. Keine neuen Einstellungen.

### V21.71 Kontosicherheit
Mit zwei Browsern am selben Testkonto anmelden, Passwort ändern, zweite Sitzung prüfen (401 erwartet), aktuelle Sitzung bleibt aktiv. Rollenwechsel eines separaten Testkontos prüfen. Einladungscode darf nur einmal erfolgreich genutzt werden. Keine neuen Variablen.


### V21.72 – Vorschau-Sicherheit
Keine neuen Variablen oder DB-Migrationen. Nach dem Deployment Browser neu laden und Video erneut auswählen. Mit zwei normalen Testanmeldungen prüfen, dass nach Passwortwechsel die alte Sitzung keine neuen Video-Teilabrufe mehr erhält. Direkter ADMIN_TOKEN-Zugang bleibt schlüsselgebunden.

### V21.76 – Backup-Sicherheit
Vollständige Sicherungen enthalten sämtliche Kundendaten und den aktiven Verschlüsselungsschlüssel. Nur die Inhaber-Anmeldung darf sie erstellen oder importieren. Archive verschlüsselt und getrennt aufbewahren. Die Sperre gilt pro Serverprozess; keine verteilte Backup-Sperre. Keine neuen Umgebungsvariablen.

## V22.05 – System-E-Mails (optional)

Im Render-Dashboard unter Environment konfigurieren, nicht im Repository:

- `TIMESAVE_MAIL_ENABLED=false` (erst nach Einrichtung auf `true` setzen)
- `TIMESAVE_MAIL_API_KEY`: Resend API-Schlüssel mit Versandberechtigung
- `TIMESAVE_MAIL_FROM`: z. B. `TimeSave Social <support@rm-solvetec.de>` (nur nach Verifizierung der Absenderdomain beim Anbieter)
- `TIMESAVE_MAIL_LOGO_URL`: optional öffentliche HTTPS-Adresse des Original-Logos, z. B. die eigene App-URL plus `/static/icons/icon-192.png`.
- `TIMESAVE_MAIL_WELCOME`, `TIMESAVE_MAIL_PASSWORD_CHANGED`, `TIMESAVE_MAIL_RECOVERY`, `TIMESAVE_MAIL_TEST`: jeweils `false` zum separaten Abschalten (Standard `true`, wenn Hauptschalter aktiv).

Resend über HTTPS statt SMTP; Domain-Verifizierung/DNS beim Anbieter abschließen. Unter Einstellungen → System-E-Mails als Inhaber Status prüfen und eine Test-E-Mail senden. Anbieterannahme ist keine Zustellbestätigung. Keine Marketing-E-Mails. Vor Produktivbetrieb Datenschutz/AV-Vertrag und Absenderdomain prüfen.

Passwort-Wiederherstellung: nur aktive Kundenkonten, keine Admin-/Inhaberkonten. Existierende gültige Codes werden nicht überschrieben; bei fehlender Zustellung kann der Inhaber nach Identitätsprüfung wie bisher einen neuen Code erstellen. Keine Klartext-Codes in der Datenbank. Versand erfolgt nach Antwort innerhalb des Webprozesses, ohne dauerhafte Warteschlange; Neustarts können Nachrichten verlieren. Bei unklarer Providerantwort kein automatischer Neuversand. Render Free ist nicht dauerhaft verfügbar. Abrechnung, E-Mail-Verifizierung, Veröffentlichungsbenachrichtigungen, Vorlageneditor und persistenter Versandverlauf folgen separat.

## V22.06 – E-Mail-Verifizierung und Versandverlauf
Bestehende Resend-Variablen bleiben unverändert. Optional `TIMESAVE_MAIL_VERIFY=false` deaktiviert den Versand von Bestätigungscodes (Standard: true, sofern der globale Versand aktiv ist). Angemeldete E-Mail-Konten können im Profil einen Code anfordern und bestätigen. Die Bestätigung ist freiwillig; bisherige Konten und Login bleiben unverändert. Codes sind 30 Minuten gültig, nur als Hash gespeichert und an Konto und Adresse gebunden. Erneute Anforderung frühestens nach fünf Minuten. Der Inhaber sieht im Adminbereich die letzten 100 Versandversuche aus den letzten 30 Tagen (Bereinigung bei Versand oder Abruf). Keine Empfänger, Inhalte oder Codes im Verlauf. Angenommen bedeutet API-Annahme, nicht Zustellung. Datenbankpersistenz ist erforderlich, um Verlauf und Bestätigungsstatus über Deployments zu erhalten. Kein Empfang, keine Zustell-Webhooks oder automatische Wiederholungen in diesem Release.

## Anbieterangaben V22.24
In Render Environment: TIMESAVE_OPERATOR_NAME, TIMESAVE_OPERATOR_OWNER, TIMESAVE_OPERATOR_ADDRESS, TIMESAVE_CONTACT_EMAIL, TIMESAVE_CONTACT_PHONE. Optional, soweit vorhanden: TIMESAVE_OPERATOR_VAT_ID, TIMESAVE_OPERATOR_BUSINESS_ID, TIMESAVE_OPERATOR_REGISTER. Angaben vor öffentlicher Freigabe prüfen. Keine private Steuernummer eintragen.


## V22.25 – Plattform-Prüfzugang
Im Inhaberkonto unter Benutzerverwaltung separates Mitglied erstellen, anschließend Prüfzugang (14 Tage) wählen. Keine echten Kundendaten verwenden. Zugang nach Prüfung widerrufen. OPEN_SIGNUP bleibt unverändert. Ohne dauerhafte Datenbank kann der Zugang bei Neustart verloren gehen.


## V22.26 – TikTok Production

1. Im TikTok Developer Portal die Website https://app.rm-solvetec.de und die tatsächlich erreichbaren Datenschutz- und Nutzungsbedingungen hinterlegen.
2. Web-Redirect https://app.rm-solvetec.de/oauth/tiktok/callback registrieren. Erst danach TIKTOK_REDIRECT_URI in Render auf diese Adresse setzen. Andere Provider nicht umstellen.
3. Für Foto-Direct-Post das URL-Präfix https://app.rm-solvetec.de/public/media/ über TikTok URL Properties verifizieren. Bei Dateiverifizierung TIKTOK_VERIFY_FILENAME und TIKTOK_VERIFY_CONTENT gemäß der gelieferten Datei setzen. Erst nach erfolgreicher Verifizierung TIMESAVE_MEDIA_BASE_URL=https://app.rm-solvetec.de und TIKTOK_VERIFIED_MEDIA_PREFIX=https://app.rm-solvetec.de/public/media/ setzen. Die Medienbasis wirkt auch auf andere Provider; diese erneut testen.
4. Login und Direct Post mit einem separaten Prüfzugang testen. Scopes nur entsprechend der tatsächlich demonstrierten Funktionen beantragen; Sichtbarkeit aktiv auswählen, Einwilligung und tatsächlichen Veröffentlichungsstatus zeigen.
5. Demo-Video auf der neuen Domain aufnehmen, alle beantragten Scopes zeigen und Ablehnungsgründe einzeln beantworten. Prüferkonto bis zum Ende der Prüfung gültig und dauerhaft verfügbar halten.
6. Keine öffentliche Freigabe versprechen, bis TikTok die App und Direct Post genehmigt hat.


## V22.31 – Dauerbetrieb vorbereiten
Free bleibt unverändert nutzbar. Vor einem Wechsel zuerst ein vollständiges Backup sicher herunterladen; ein neuer PostgreSQL-Server übernimmt SQLite-Daten nicht automatisch. Den vorhandenen Fernet-Schlüssel aus einer gesicherten Installation beibehalten, niemals im Repository speichern. Für einen späteren abgesicherten Betrieb: PostgreSQL über DATABASE_URL, fester TIMESAVE_ENCRYPTION_KEY, persistenter Datenträger (z. B. /var/data), TIMESAVE_DATA_DIR=/var/data/timesave, TIMESAVE_PERSISTENT_STORAGE=1, TIMESAVE_FREE_PREVIEW=0, TIMESAVE_PERSISTENT_MOUNT=/var/data. Erst nach Einrichtung TIMESAVE_REQUIRE_PERSISTENCE=1 aktivieren. Der Start wird dann bei unvollständiger Konfiguration verweigert. Mount-Prüfung ist eine technische Plausibilitätsprüfung, keine Garantie für Datenerhalt. Vor Kundenbetrieb Neustart, Wiederherstellung und Medienzugriff testen.


## V22.32 – Datensicherung

Für Neon zusätzlich native PostgreSQL-Sicherungen und separate externe Kopien des Medienordners verwenden. Das App-Archiv ist ein SQLite-Datenexport und kein PostgreSQL-Restore. Es enthält den Schlüssel und vertrauliche Daten aller Kunden unverschlüsselt; niemals auf GitHub hochladen. Für konsistente Medienkopien Schreibvorgänge und Veröffentlichungen pausieren. Wiederherstellung nur in einer isolierten leeren Testinstallation erproben.
