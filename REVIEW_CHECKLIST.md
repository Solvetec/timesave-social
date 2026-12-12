# TimeSave Social V23.52 – Freigabe-Checkliste

Stand: 2026-12-11. Keine Freigabe garantiert. Vor Einreichung auf realem Deployment prüfen.

## Gemeinsam
- Öffentliche Produktseite, Impressum, Datenschutz, AGB, Kontakt und Datenlöschung ohne Anmeldung aufrufen. Betreiberangaben vollständig prüfen. OAuth-Redirects exakt mit Developer-Portalen abgleichen.
- Eigenes, zeitlich begrenztes Prüfkonto mit funktionsfähigen Berechtigungen bereitstellen; keine privaten Inhaberzugänge. Einladung / Zugang testen, obwohl Open Signup deaktiviert bleibt.
- Bildschirmaufnahmen mit tatsächlicher Domain, Logo und App-Namen erstellen. Für jede beantragte Berechtigung den realen Ablauf zeigen (Anmeldung, Autorisierung, Auswahl, Veröffentlichung, Ergebnis, Trennung). Englische Erklärungen und soweit verfügbar englische UI.
- Datenlöschung tatsächlich durchführen und Fristen, Aufbewahrung, Rechtsgrundlagen und Dienstleister in Datenschutzerklärung juristisch überprüfen. Kein bloßer Löschantrag als Nachweis abgeschlossener Löschung.

## TikTok
Quelle: https://developers.tiktok.com/docs/en/content-sharing-guidelines
- Produkt für externe Creator, nicht ausschließlich interne Konten. Testerzugang auch bei geschlossener Registrierung ermöglichen.
- Creator-Info aktuell abrufen; Kontoname, zulässige Sichtbarkeiten ohne Vorauswahl, Interaktionen ohne Vorauswahl und maximale Videodauer prüfen. Änderungen müssen erneute Zustimmung auslösen.
- Vorschau des tatsächlichen Mediums, editierbare Texte, kommerzielle Kennzeichnung, Music Usage Confirmation / Branded Content Policy inklusive offizieller Links, explizite Zustimmung vor Versand. Veröffentlichungsstatus prüfen. Kein App-Wasserzeichen.
- Verifizierten Medien-URL-Präfix, HTTPS-Abruf und tatsächlichen Direct Post testen. Audit-Beschränkungen nicht umgehen. Inbox-Modus nur falls tatsächlich beantragt und demonstriert.

## Google / YouTube
Quellen: https://developers.google.com/youtube/terms/developer-policies und https://developers.google.com/youtube/terms/api-services-terms-of-service-emea
- Nur youtube.upload und youtube.readonly, soweit für tatsächliche Funktionen erforderlich. Testnutzer, Domain und OAuth-Client prüfen.
- Upload-Warnhinweis in allen unterstützten Sprachen gemäß der für das Konto geltenden offiziellen Fassung wortgetreu prüfen; V23.04 ergänzt einen deutschen Hinweis, kein Nachweis vollständiger Konformität.
- Kanal, Titel/Beschreibung, Sichtbarkeit und bewusste Upload-Bestätigung demonstrieren. Widerruf, Datenlöschung und Google-Datenschutzhinweise prüfen. Testmodus erst nach vollständiger Vorbereitung verlassen.

## Meta
Quelle: https://developers.facebook.com/docs/app-review/submission-guide/common-mistakes
- Nur tatsächlich verwendete Berechtigungen beantragen; pro Berechtigung Bildschirmaufnahme und reproduzierbare Prüfschritte. Facebook-/Instagram-Kontotypen, OAuth, Veröffentlichungen und Datenlöschung live prüfen.
- Unternehmensverifizierung und ggf. Data Use Checkup / Data Protection Assessment kontrollieren.

## V23.05 – zusätzliche Sicherheitsprüfung vor Einreichung
- OAuth in einem angemeldeten Prüfkonto starten; Abbruch, abgelaufenen State, Abmeldung vor Rückkehr und erneuten Verbindungsaufbau testen. Nach Deployment begonnene alte OAuth-Vorgänge neu starten.
- OAuth-Codes, Einladungsparameter und Medien-Tickets dürfen in Uvicorn-Zugriffsprotokollen nicht im Klartext erscheinen. Separat auch Render-/Proxy-Logs prüfen.
- Private API-Antworten auf Cache-Control: no-store kontrollieren. Bestehende Konten und Medien nach Deployment überprüfen.
- Lokale Regression: `python -m unittest discover -s tests -v`. PostgreSQL und reale Provider-Callbacks sind zusätzlich auf einem Testdeployment zu prüfen.

## V23.06 – Medien und Kamera
- Bei Abmeldung oder Kontowechsel laufende Videovorschauen, Hintergrundmusik, Kameravorschau und ausstehende Medienanfragen prüfen. Ein zweites Prüfkonto darf keine Vorschau des ersten sehen. Die neuen Node-Tests decken die Vorschau-Anfragen mit simuliertem DOM ab, nicht sämtliche UI-Daten.
- Auf Android, iOS und Desktop: Aufnahme starten, App in den Hintergrund legen, zurückkehren, Vorschau prüfen und speichern. Kamera-/Mikrofonfreigabe nach Abmeldung und Unterbrechung kontrollieren. Hardware-Trennung während Aufnahme testen.
- Videoeditor und Composer: Medium wechseln, schnell vorspulen, abmelden und erneut anmelden; Hintergrundmusik, Bild-/Videoformat und Export prüfen. Keine neuen Provider-Berechtigungen.
- Lokale Tests: `node --test tests/test_media_preview.cjs` zusätzlich zur Python-Suite. Reale Geräte und Plattformprüfungen stehen aus.

## V23.07 – Importformate und Ressourcen
- Hoch-, Quer- und Quadratformat beim WebM/MOV-Import und bei automatischer MP4-Kompression prüfen; keine erzwungene Hochskalierung und maximal 30 fps in diesen Pfaden. Studio-Exporte mit explizitem Format behalten ihre bisherige Behandlung.
- Kurze und lange Clips inklusive Audio auf tatsächlichen Geräten prüfen; Ergebnis vor Veröffentlichung mit Vorschau vergleichen. Timeout bei Konvertierung führt zu HTTP 408, nicht zu einem allgemeinen Serverfehler.
- Lokale echte FFmpeg-Testencodes: `python -m unittest discover -s tests -v`. Render-RAM und echte Provider-Uploads separat prüfen.

## V23.08 – Transport
- Slider bei fehlendem Medium und Fehler deaktiviert, nach Metadaten wieder verfügbar; bei schnellen Sprüngen und Medienwechsel Uhr und tatsächliches Bild vergleichen. Tastatur, Touch und Maus sowie Abmeldung prüfen. Node-Tests simulieren Transportereignisse, kein realer Browsertest.

### V23.09 – Langzeitplanung
- TikTok: frische Medien-URLs, HEAD-Prüfung ohne Redirect, Token-Erneuerung aus aktuellem DB-Stand. Begrenzte Wiederholungen nur bei sicherem Fehler vor Veröffentlichung oder explizit fehlgeschlagenem Direct Post (interner Fehler, Pull-Fehler nur nach Erreichbarkeitsprüfung).
- Instagram: Wiederholung von temporären Fehlern vor `media_publish`; bei unklarer finaler Antwort keine automatische Neuveröffentlichung.
- Langzeittest mit realem Server (24/7, persistente Medien und Datenbank, stabiler Verschlüsselungsschlüssel) über 24 Stunden, 7 und 30 Tage bleibt erforderlich. Free-Render ist dafür ungeeignet.

### V23.10 Transferprüfung
- TikTok: URL Properties in der tatsächlich verwendeten App/Umgebung kontrollieren; Domain muss den effektiven Medienhost abdecken. Ein lokaler Präfix-Eintrag beweist keine externe Verifizierung.
- Instagram: Binärfehler und HTTPS-Fallback mit echten Reels/Stories testen; nur den fertigen Container veröffentlichen. Kein Wiederholen eines unklaren media_publish.

### V23.11 – Scheduler-Zuverlässigkeit
- Lokale Regression: blockierte TikTok-Statusabfrage hindert fällige Aufträge, Facebook-Status und Wartung nicht am Start; Fehler-Backoff getrennt.
- Offen: echte parallele Providerantworten, Tokenpflege, Neustart während Versand, 7-/30-Tage-Planung mit dauerhaftem Server und persistentem Speicher. Einzelne Uploads bleiben seriell, unklare Ergebnisse erfordern Kontrolle vor erneuter Veröffentlichung.

### V23.12 – Planungsdiagnose
- Geplante Aufträge zeigen lokale Warnungen zu Originaldateien (auch TikTok-Fotoreihen), Zielkonto, möglichem Tokenablauf ohne Refresh-Token und TikTok-HTTPS-Präfix/Zustimmung. Fehlende Medien-Datensätze bleiben im Archiv sichtbar.
- Prüfung beim Abruf der Auftragsliste, keine Provider-Anfragen, keine Änderung des Auftragsstatus. Keine Aussage über tatsächliche Domainverifizierung, zukünftige Tokenverlängerung oder API-Verfügbarkeit.
- Vor Freigabe: echte zeitversetzte Uploads, Neustart und persistente Medien sowie Prüferzugänge testen.

### V23.13 – Medienimport
- Dateiauswahl ist von Veröffentlichung getrennt; keine automatische Veröffentlichung oder Zustimmung. Nach Übernahme neuer Medien ist TikTok-Zustimmung erneut erforderlich.
- Uploadliste wird bei Sitzungswechsel bereinigt; unklare Upload-Antworten werden nicht automatisch wiederholt.
- Vor Einreichung echten Upload mit Smartphone/Desktop und vollständigen Veröffentlichungsablauf demonstrieren.

- V23.14: WhatsApp-Status bleibt manuell; Desktop-Dateiübergabe und optionaler privater, zeitlich begrenzter QR-Link. Keine inoffizielle WhatsApp-Automation.

- V23.15: Mobil und Desktop getrennte Freigabemenüs; Status weiterhin manuell bestätigen. Echte Geräte vor Einreichung testen.

### V23.17 – Hintergrundprüfung
- Lokale Prüfung geplanter Aufträge mit kundengebundenen Medien- und Kontoabfragen. Keine Provider-Aufrufe, keine automatische Veröffentlichung oder Änderung der Zustimmung. Vollständigen Durchlauf und Warnzahl in Betreiberdiagnose prüfen; Live-Tests und dauerhafte Benachrichtigungen noch offen.

### V23.18 – Planungswarnungen
- Hinweise kontogebunden, ohne Tokens oder Provider-Rohfehler. Keine automatische Wiederveröffentlichung. Vor Review im Browser mit zwei Konten, PostgreSQL und Neustart prüfen.

### V23.19 – Wiederherstellung
- [x] Vor Versand unterbrochene Aufträge sicher erneut einplanen; unklare Versandresultate nicht automatisch wiederholen.
- [ ] Neustart während tatsächlicher Plattformübertragung und PostgreSQL-Migration praktisch prüfen.

## V23.20 – Mediathek
- Vorschau, Auswahl und Bearbeiten mit Prüfkonto demonstrieren; Video-Ticket bleibt sitzungsgebunden, keine automatische Veröffentlichung. Reale Geräte und Kontowechsel prüfen.

### V23.21 – Schnitt
- Schnittregler, Vorschau und tatsächlichen Export auf Mobil/Desktop demonstrieren; keine automatische Veröffentlichung oder Änderung vorhandener Aufträge.

### V23.22 – Kamera
- [ ] HD/Full HD und 24/30 FPS auf realen Mobil- und Desktop-Kameras prüfen, tatsächlich gespeicherte Auflösung, Bildrate und Ton kontrollieren. Kamera-/Mikrofonberechtigung, Abbruch, Abmeldung und ausdrückliche Veröffentlichungseinwilligung demonstrieren. Keine automatische Veröffentlichung durch Kameraaufnahme.

### V23.23 – Responsive Oberfläche
- [ ] Mobil und Desktop: Medien, Zielauswahl, Sichtbarkeit, Zustimmung und Vorschau vollständig demonstrieren. Sprungmarken ändern keine Eingaben und lösen keine Veröffentlichung aus. Abmelden und Systemaktionen bleiben erreichbar.

### V23.24 – Datenschutz
- Lokale Kontolöschung mit separater endgültiger Bestätigung prüfen.
- Externe Token-Widerrufe, Cloud-Dateien, Backup-Aufbewahrung, Abrechnungsdaten und laufende Requests separat prüfen; keine vollständige Plattformfreigabe behaupten.

### V23.25 – Zugriffskontrolle
- [x] Lokale HTTP-Prüfung: ohne aktiven Zugang keine neuen Uploads, OAuth-Verbindungen oder geschützte V19-Aktionen; vorhandene eigene Medien und Zugangsstatus bleiben erreichbar.
- [x] Befristete Prüferfreigabe, Ablauf, Widerruf, unbekannte Funktion und Wechsel des Inhaberschlüssels bei wartenden Medienaufträgen lokal prüfen.
- [ ] Reale Prüferkonten, PostgreSQL, abgelaufene Abos und geplante Veröffentlichungen im Deployment prüfen. Die Tarifmatrix ist weiterhin identisch für Starter, Pro und Business; keine kommerzielle Tarifdifferenzierung behaupten.

### Internationalisierung 23.26 (Teil 1)
- Öffentliche Produktwebsite auf Englisch verfügbar (`/?lang=en`).
- Login, Anwendung, dynamische Meldungen und Rechtstexte noch nicht vollständig englisch; keine vollständige englische Prüferstrecke behaupten.

### Internationalisierung 23.27 (Teil 2)
- [x] Englische Anmeldung und Hauptnavigation, lokale Sprachwahl, bekannte Authentifizierungsmeldungen.
- [ ] Vollständige englische Arbeitsbereiche, E-Mails, Rechtstexte und dynamische Meldungen; reale Prüferstrecke testen.

### V23.28 – Sprachabdeckung
- Statische Medienoberflächen und ausgewählte dynamische Mediathek-/Upload-Aktionen übersetzt. Englische Prüferoberfläche weiterhin unvollständig; insbesondere Kamera, Veröffentlichungsbestätigung, Einwilligungen und dynamische Fehler vor Einreichung vollständig prüfen. Nutzerinhalte und API-Werte unverändert lassen.

### V23.29 – Publishing localization
- [x] Statische Haupt-Veröffentlichungsoberfläche, TikTok-Einwilligung und YouTube-Sichtbarkeit übersetzt.
- [x] Isolierter Browsercheck: Sprachwechsel erhält Sichtbarkeitswert, Begleittext und Zustimmung.
- [ ] Dynamische Zielkarten, Plattformmeldungen, vollständige englische Prüferabläufe und Live-API-Tests abschließen.

### V23.30 – English legal pages and transactional emails
- Verify all five public pages in both languages on the production domain; review legal completeness and configured operator details before submission. Translation does not certify legal compliance.
- Verify actual email delivery in both languages; the local tests mock the provider. Remaining untranslated workspace messages must be reviewed before claiming full English support.

## V23.31
- Story-Freigabedialog auf Deutsch/Englisch prüfen; keine automatische Veröffentlichung, Dateinamen unverändert. Kamera und weitere dynamische Meldungen noch auf Vollständigkeit prüfen.

## V23.32
- Kamera: englische Bedienoberfläche und ausgewählte Fehlermeldungen ergänzt; echte Geräte und vollständige dynamische Übersetzung noch prüfen.
- Deployment: weniger als 100 Dateien; Browser-Testskripte separat.

## V23.33 – Übersetzungskontrolle
- Markierte UI-Texte auf vorhandene nichtleere Übersetzung und stabile Select-Werte prüfen. Im echten Browser DE/EN wechseln, Archivfilter und Nutzertexte unverändert prüfen; dynamische Resttexte separat abarbeiten. Keine vollständige englische Prüferoberfläche oder Freigabe behaupten.
- Deployment-ZIP immer maximal 99 Dateien; lokale Browser-QA getrennt halten.

## V23.34 – Codezusammenführung
- Browser-Smoke-Test nach Deployment: Anmeldung, Navigation, Medienauswahl, Kontoverbindungen, Planung, Sprachwechsel und Freigabedialoge prüfen. Alte Modulpfade im Repository entfernen; neue Skripteinbindungen nutzen. Keine vollständige Plattformfreigabe oder gemessene Performanceverbesserung behaupten.

## V23.35 – Versandgruppen
- Gleichzeitig geplante Instagram- und TikTok-Beiträge auf echter Infrastruktur testen; RAM, API-Limits, Reihenfolge und Neustart kontrollieren. Unklaren Versand nicht automatisch wiederholen. Keine Garantie für Monatsplanung ohne persistenten Speicher und laufenden Server.

## V23.36 – Drafts and notices
- Verify English draft actions and planning warnings in both languages; preserve user-authored titles and captions. Unknown server messages remain unchanged. Full English coverage and live browser tests remain open.

## V23.37 – Settings localization
- Check English profile, email verification, deletion confirmation and configuration labels in a real browser. Dynamic admin cards and remaining provider errors still require review.

## V23.38 – Deletion privacy
- Verify signed local media URLs return 404 after deletion preparation; already downloaded files and external cloud signed URLs cannot be recalled by this change. Check English owner deletion dialogs and preserve exact confirmation tokens.

## V23.39 – Meta review inventory
- Under Settings / Production preparation, run the configuration check as the owner and expand the Meta permission inventory. It reflects the explicit Facebook Login scopes, not granted permissions. Unified Login uses a Developer Portal configuration ID; verify its permissions separately. No permissions have been added or removed.
- Record separate reproducible flows for each requested permission. In particular, demonstrate business portfolio discovery only if `business_management` is retained; confirm whether it is necessary for the actual product. Show independent TimeSave sign-in, Meta authorization, Page/account selection, user-approved content, publication result and disconnect. Use English UI where available and English captions for remaining German elements.
- Check whether Meta Tech Provider access verification and Advanced Access are required for the selected permissions and business configuration; they are distinct from business verification. Do not claim approval based on local diagnostics.
- Check public data deletion instructions, a real test-account deletion, externally granted permissions and retention separately; no automated Meta deletion callback is implemented by this version.
- Official references: https://developers.facebook.com/docs/app-review/submission-guide/screen-recordings/ ; https://developers.facebook.com/docs/app-review/submission-guide/common-mistakes ; https://developers.facebook.com/docs/development/release/tech-providers/

## V23.40 – TikTok audit preparation
- Check the exact client used by Sandbox and Production, including registered callback and verified media URL property. Local configuration is not proof of ownership or approval. Demonstrate server-side PULL_FROM_URL, no automatic promotional watermarks, and accessible media.
- Demonstrate creator nickname, current allowed privacy options without default selection, duration limit, editable caption, interaction restrictions, commercial disclosure and explicit consent. Show processing notice and actual status result. Test video and photo separately. Check scheduled posts after account changes; never silently change user privacy.
- Demonstrate inbox only if requested video.upload scope is needed. Verify private-account and SELF_ONLY restrictions for unaudited direct posting. Prepare a genuine external customer workflow and reviewer account; no claim of audit success.
- Official references: https://developers.tiktok.com/docs/en/content-sharing-guidelines ; https://developers.tiktok.com/docs/en/content-posting-api-reference-direct-post ; https://developers.tiktok.com/docs/en/content-posting-api-media-transfer-guide

## V23.41 – Google / YouTube review
- Compare the two requested scopes with Google Auth Platform; verify branding, authorized domain, exact callback, privacy policy and terms. Demonstrate consent, channel discovery, video title/description, privacy selection, community guidelines confirmation and actual upload result. Check whether a separate editable title and audience controls are required; current upload derives title from caption or filename.
- Test disconnect/revocation, shared authorization, deletion and retention; check seven-day refresh-token expiry in external testing mode before month-long planning. Do not promise uninterrupted Google scheduling in testing mode.
- OAuth verification and YouTube quota/compliance audit are separate. Current YouTube documentation no longer requires an audit solely for public/unlisted uploads within default quota. Verify project-specific restrictions and current rules before submission. No external approval checked.
- References: https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification ; https://developers.google.com/youtube/terms/developer-policies-guide ; https://developers.google.com/youtube/data/guides/quota_and_compliance_audits

## V23.42 – Localization

- Runtime and connection diagnostic labels translated; verify English and German in a live browser. Provider messages may remain in their original language.

## V23.43 – Customer management localization
- [x] Localized customer cards and invitation actions; preserve account names, notes and codes.
- [x] Automated catalog and placeholder checks.
- [ ] Verify language switching with real owner sessions, desktop and mobile browsers.
- [ ] Complete remaining dynamic translations before review.

### V23.44
- Verify English and German media picker, carousel and image controls in a real browser, including selection preservation and unchanged filenames.

### V23.45
- Check English upload progress, partial failure, media preview and video export on desktop and mobile. Unknown provider errors remain original. Full bilingual browser review still required.

## V23.46 – Sprachkontrolle
- Story-Tagesmappen in DE/EN prüfen; Dateinamen, Captions und technische Zielwerte unverändert. WhatsApp/TikTok Stories bleiben manuelle Freigaben.
- Englische Mitgliedschaftsanzeige, Stripe-/PayPal-Bestätigungen und Rückwechsel prüfen. Bereits geöffnete Abrechnungsdetails über bestehenden Aktualisieren-Button neu laden. Keine echten Testzahlungen für bloße Sprachprüfung auslösen.

## V23.47 – Scheduler
- Verify new due jobs on TikTok while an Instagram request is still in progress (and vice versa); verify shared concurrency limit, no duplicate posts and preserved consent. Test on persistent single-instance deployment; multi-instance rolling recovery remains unverified.

## V23.48 – Validation privacy
- Verify malformed login and API requests return HTTP 422 without exposing submitted data. Check user-facing validation messages in both languages; external cloud links and revocation remain open.

## V23.49 – Planning performance
- Verify long-term scheduled jobs, missing/restored media warnings and background scan duration on the persistent production-like database. No provider calls added. PostgreSQL startup/index creation and actual latency remain to be tested.

## V23.50 – Language coverage
- [x] Localized onboarding and scheduled-post editing labels; checked stable format values.
- [ ] Verify language switching in a real browser, including remaining dynamic platform messages and reviewer workflows.

## V23.51 – Media selection
- Verify media picker closes on logout and account switch, including an outstanding native file selection. Test multilingual filename search and English empty states on desktop and mobile. No changes to provider consent or publishing permissions.

## V23.52
- Test camera device changes and interrupted video scrubbing on real mobile and desktop browsers; verify consent and final preview remain correct.

## V23.53 – YouTube metadata
- Verify separate optional title, per-target description, privacy and final confirmation in both languages; validate 100-character title and 5,000-byte description limits, including emoji and forbidden angle brackets. Legacy jobs without an explicit title retain derived titles. Review scheduled-job editing (stored title retained), and confirm actual title in YouTube Studio. No provider permission change or external approval. Reference: https://developers.google.com/youtube/terms/required-minimum-functionality

## V23.54 – Dynamic localization
- Verify both languages in the publishing destination cards, TikTok carousel and weekly calendar. Check media names, selected account, privacy and consent remain intact. Live browser verification remains required.

## V23.56 – Scheduling regression
- Local SQLite simulation covers 250 jobs, a 30-day simulated clock, legacy NULL positions, retry timing and duplicate prevention. Verify real 7/30-day publishing, persistent media, provider authorization and PostgreSQL on Render before production.

## V23.57 – Planning archive
- Verify archive warnings and story order after deployment; no provider call or publishing side effect from archive. PostgreSQL and live UI checks pending.

## V23.58 – Security regression
- Verify malformed media credentials return 403 and invalid owner credentials return 401, without exposing secrets. Live deployment checks remain pending.

## V23.59 – Navigation accessibility
- Verify mobile menu keyboard focus, Escape, backdrop, navigation and desktop resize; check narrow-screen labels in both languages.

- V23.60: Check English backup confirmations, storage status labels and trim feedback in a live browser. Backup/API behavior unchanged.

- V23.61: Verify media picker multi-term search, folder counts, selection retention and preview cancellation on real devices.

- V23.62: Verify camera upload and native picker during account switches, logout, and delayed editor navigation on real mobile devices. No upload replay or cancellation guarantee for requests already accepted by the server.

- V23.63: Verify scheduled YouTube title/visibility edits in the live UI, including private/unlisted/public and automatic title fallback. Local database regression only; platform approval and real uploads not verified.

- V23.64: Verify storage counts and missing-file warnings on Render; local test covers regular, empty, missing, directory and symlink entries. Live resource measurements pending.

- V23.65: verify planning and review dialog names, close controls, internal scrolling at 320px and desktop; full authenticated browser test remains open.

- V23.66: verify English connection loss/recovery, uncertain write outcomes and reviewer grant/revoke messages in live browser; unknown provider errors remain unchanged.

- V23.67: Test old remembered-session revocation, active bearer preservation, foreign-session isolation and rejection of raw administrator keys in resume cookies. Live browser verification remains open.

- V23.68: Verify camera frame failure recovery and photo controls on real devices, including landscape and portrait recordings. Local canvas tests use mocks; no actual camera quality or frame-rate measurement.

- V23.69: Verify TikTok photo and video with the configured verified media prefix and actual Meta resumable upload URLs in production. Local validation tests only; external approvals remain pending.

- V23.70: Measure import responsiveness and simultaneous health requests on Render; verify disk-full and cancellation behavior on the deployed volume. Local bounded-copy regression is not a network throughput benchmark.

- V23.71: Verify cancelled imports retain their slot until the active worker exits; local regression covers repeated cancellation and worker failure. Real disconnects and Render resource measurements remain pending.

### V23.72
- [x] Local date jump, year boundary and DST arithmetic; stale day filter and keyboard selection regression tests.
- [ ] Verify native date picker and keyboard interaction on real mobile and desktop browsers.

### V23.73
- [x] Mocked TikTok revocation response validation and token privacy.
- [ ] Verify actual provider revocation and reconnection during platform review.

- V23.74: Real local FFmpeg 50 fps source / 2x landscape export tested for distinct decoded frames, duration, resolution and source integrity. Device, audio/overlay speed combinations and Render resource measurements remain open.

- V23.75: verify media library at 320/360/390px, long names, filter controls and preview close button on Android/iOS; desktop layout unchanged.

- V23.76: verify video render feedback in both languages; real browser and platform checks remain pending.

- V23.77: Local maintenance independence, paused publishing, migration guard and retry timing covered by local regression tests; real long-running Render monitoring pending.

- V23.78: Independent Telegram lane and disjoint due-job grouping covered by local regression tests; actual concurrent provider uploads and Render resource measurements pending.

## V23.79 media library
- Verify availability filter with missing and present media, both languages, pagination and session change on deployed devices. No automatic deletion.

## V23.80 calendar
- Local regression covers mixed offsets, cancelled and invalid calendar entries and unchanged records. Verify deployed calendar on mobile and desktop.

### V23.81
- Local regression coverage for unreadable OAuth credentials, malformed Meta metadata and Google refresh-token revocation. Live provider revocation remains to be verified.

### V23.82
- Verify audio duration during studio export; local FFmpeg slow-motion portrait test and truncated-audio regression. Live device and Render performance checks pending.

### V23.83
- Regression covers ENOSPC, EDQUOT and unrelated EIO during staging open/write/close. Real disk exhaustion and Render storage monitoring remain pending.

## V23.84 – Mobile camera
- Verify camera setup, native capture and review controls at 320–600px on Android/iOS; test actual camera permissions and recording separately.

- V23.85: simulated local progress and final status-write failures; claim-scoped recovery. Live database outage and provider confirmation tests remain open.

- V23.86: verify English recovery messages, original German results, unknown provider details and unchanged captions. Live browser verification remains open.

### V23.87
- Verify carousel preflight with mocked concurrent HEAD responses, bounded concurrency and failure before later batches. Live provider and Render latency checks remain open.

### V23.88
- Verify capacity freshness after 180 seconds, missing versus zero readings, bounded sample history and recovery after sampling resumes. Live Render diagnostics remain unverified.

### V23.89
- Local FFmpeg integration regression checks square photo export, repeated background audio, text visibility before/during/after its interval, source hashes and output ownership. Live browser and Render tests remain open.

### V23.90
- Verify owner-only updates, blank-name rejection, owner role protection, session and reviewer grant revocation on deactivation. PostgreSQL concurrency and live UI checks remain open.

- V23.91: TikTok token response validation tested locally; verify real login and refresh on the deployed app.

- V23.92: verify silent MP4 with misleading audio metadata exports correctly, FFmpeg-only fallback, failed probe handling and existing audio exports. Live Render and device tests remain open.

- V23.93: regression for truncated JPEG pixel data, intact original bytes and transparent WebP conversion. Live device imports pending.

- V23.94: test legacy story positions and conflicting predecessor statuses at identical timestamps; verify real scheduled story sequences separately.

## V23.95 – Calendar design
- Verify calendar controls, dark-mode selection, date input and narrow workspace layout on real devices.

- V23.96: capacity availability regression covers missing first sample, empty samples and recovery; verify on Render.

### V23.97
- Regression: password-change attempts limited before hashing, HTTP 429 with Retry-After, valid change after window expires. Live proxy behavior still requires verification.

### V23.98
- Check existing file selection, unavailable media and stale picker results. Real mobile file picker tests pending.

### V23.99
- Regression checks malformed, duplicate, blank and oversized TikTok image lists in read-only planning diagnostics. Live platform checks remain pending.

### V24.00 – Offline cache isolation
- Regression: only current public shell assets use offline fallback; API, OAuth, navigation and arbitrary assets bypass it.
- Pending: live PWA update and offline checks on Android/iOS and Render.

### V24.01 Google OAuth
- Local regression: malformed credentials do not overwrite stored tokens; refresh rotation and omission handled. Live Google consent and refresh remain to be verified.

### V24.02 – Multipart publishing
- Local mock-transport regression checks worker thread, multipart bytes, fields and confirmation for Telegram channel and Facebook feed video. Live platform and resource measurements pending.

### V24.03
- Verify adaptive admission on Render with valid cgroup CPU/RAM samples; check downgrade without cancelling running jobs, and growth after two healthy samples. Existing four serial lanes remain the ceiling. No multi-instance scaling or provider rate-limit changes.

### V24.04
- Verify separate provider queues, partition of due jobs and seven-slot admission locally. Live load tests and multi-instance coordination remain pending; one lane per provider, Telegram variants share a lane.

### V24.05
- Verify fair customer turns across the former 100-row page boundary, no duplicate dispatch, and deferred retries. Snapshot size scales with due jobs; PostgreSQL and live load verification pending.

### V24.06 – Concurrent customer workers
- Local regression: distinct customers can overlap on one provider, same customer remains serial, global admission and shared pass budget retained. Live provider quotas and multi-instance coordination remain unverified.

### V24.07 – Browser API security
- Test foreign origins, null origins, same-origin requests, canonical cloud origin and exact webhook exemptions. Origin checks supplement endpoint authorization; independent penetration testing, full tenant isolation review and live proxy tests remain pending.

### V24.08 customer isolation
- Local HTTP regression with two customers: foreign media, drafts, jobs and connections; draft account and media references. Production PostgreSQL and external penetration testing remain open.

## V24.09 – Dependency security
- Run the GitHub Actions Python dependency security workflow and inspect every finding before production. Configure branch protection and coordinate Render auto-deploy separately; a failed check alone does not block Render. Audit the deployed image and OS packages separately. Local pip-audit installation blocked by DNS; no clean audit claim.

### V24.10
- Verify literal error rendering and WhatsApp clip metadata; verify remember-cookie origin protection, same-site rejection and existing webhooks. Full CSP migration and live browser tests remain open.

### V24.11
- Verify bounded security signal counters, threshold crossings and reset; inspect Render logs in staging. No persistent or cross-instance detection; no automatic IP bans.
