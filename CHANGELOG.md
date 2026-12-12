## V24.11 – Security signal monitoring

- Aggregate rejected authentication and browser-origin requests in bounded 60-second windows; log threshold crossings only, without personal request data. Existing blocking rules unchanged.

## V24.10 – Browser security

- Render TikTok reachability errors and WhatsApp clip metadata as text. Reject sibling-site and malformed Fetch Metadata on API writes; require origin or same-origin metadata for remember-cookie writes.

## V24.09 – Dependency security

- Raise python-multipart minimum to 0.0.18 (CVE-2024-53981). Add read-only GitHub Actions dependency audit on push, pull request, weekly and manual runs. Live advisory scan remains pending until network access is available.

## V24.08 – Customer isolation

- Validate draft account references against customer and platform; allow empty selections. Add authenticated HTTP isolation regression across media, drafts, jobs and connections.

## V24.07 – Browser API write protection

- Reject foreign browser origins and cross-site Fetch Metadata on modifying API requests before body processing. Preserve signed billing webhooks and authenticated non-browser clients.

## V24.06 – Concurrent customer workers

- Two workers per provider lane, one active queue per customer and lane. Shared adaptive global limit unchanged (1–7); shared 100-claim pass budget and durable dispatch checks retained.

## V24.05 – Fair customer scheduling

- Interleave due jobs by customer within each provider lane, retaining chronological order within each customer. Use a stable ID-only snapshot; preserve claims, retries and story predecessor checks.

## V24.04 – Independent provider lanes

- Split YouTube, Facebook and Threads from the shared lane. Seven serial lanes share adaptive admission; 16 GiB/4 CPU allows six slots and 32 GiB/8 CPU seven. Preserve per-platform ordering, existing claims and conservative load fallback.

## V24.03 – Adaptive publication admission

- Adapt cloud scheduler admission to container memory/CPU capacity and load, with immediate reductions and two-sample increases. Preserve serial platform lanes, in-flight jobs and local two-slot behavior. Maximum four scheduled uploads; missing or stale metrics fall back to one.

## V24.02 – Nonblocking platform multipart uploads

- Move Telegram channel and Facebook feed video multipart disk reads and requests to a worker. Retain the publication slot until worker completion on cancellation; preserve retry and confirmation behavior.

## V24.01 – Google OAuth token integrity

- Validate Google OAuth credentials and expiry before channel discovery or token storage. Preserve existing refresh tokens when omitted; persist valid rotated refresh tokens. Add regression coverage.

## V24.00 – Release quality and offline cache isolation

- Restrict service worker offline fallback to explicitly versioned public shell assets in the current cache. Align remaining app script and install icon cache versions. Add regression coverage for private routes, old versions, query variations and cross-origin requests.

## V23.99 – Planning integrity checks

- Warn about invalid TikTok image lists, duplicate or blank IDs, and lists exceeding the existing 35-image limit before dispatch. Preserve legacy empty lists.

## V23.98 – Creative media picker usability

- Preserve existing local selections on reopening; exclude unavailable selections; ignore stale native picker callbacks and delayed close events.

## V23.97 – Password change rate limiting

- Apply the existing bounded authentication rate limiter to password changes before password verification: eight attempts per peer per five minutes.

## V23.96 – Capacity monitoring availability

- Warn when no valid resource measurement has arrived for three minutes, including initial startup and repeated empty samples. Zero remains valid.

## V23.95 – Responsive calendar design

- Improve narrow calendar layouts, touch targets, wrapping, date input and dark-mode selection. No scheduling changes.

## V23.94 – Consistent story predecessor ordering

- Recognize legacy NULL positions as part one in dispatch; prefer unconfirmed predecessors at equal timestamps in both scheduler and archive, with deterministic ID ordering.

## V23.93 – Image import integrity

- Decode image pixels before registration to reject truncated JPEGs; flatten transparent WebP onto white before JPEG conversion. Preserve original JPEG/PNG bytes and existing limits.

## V23.92 – Studio audio track detection

- Identify audio via structured FFprobe stream metadata; use anchored FFmpeg stream headers on portable installations. Reject failed probes instead of silently treating them as silent audio. Regression covers actual silent MP4 with misleading comment and successful silent export.

## V23.91 – TikTok credential response validation

- Validate token fields and expiry before initial account lookup or refresh storage. Reject malformed credentials without disclosing their contents.

## V23.90 – Customer administration safeguards

- Serialize account updates and reviewer grants on the user row; reject blank display names and explicit owner demotion. No billing changes.

## V23.89 – Practical studio integration regression

- Exercise real FFmpeg photo-to-video export with looped background audio, timed text, square format, owner-scoped registration and unchanged source files. No production processing changes.

## V23.88 – Server diagnostic freshness

- Show monotonic sample age, stale sampling after three intervals, valid measurement counts, local maintenance lane and translated resource warnings. No change to scheduling or sampling interval.

## V23.87 – Bounded TikTok media preflight concurrency

- Check up to three carousel media URLs concurrently using one HTTP client; preserve error priority, stop before subsequent batches on failure, and retain all existing validation and posting limits.

## V23.86 – Publication feedback localization

- Localize known dispatch recovery, account disconnect and publication progress messages in the archive; search both original and displayed results. Preserve captions, raw job data and unknown provider messages.

## V23.85 – Scoped dispatch recovery

- Recover the current dispatch claim after unexpected local processing or status-write errors: unsent jobs return to schedule; sent jobs require review. Never alter another active claim or replay an uncertain upload. If the database remains unavailable, startup recovery remains necessary.

## V23.84 – Mobile camera setup and review

- Responsive camera setup, native capture entry points and recording review actions; 44px touch targets, wrapping labels, single-column actions on narrow screens. Live viewfinder and capture logic unchanged.

## V23.83 – Media staging storage exhaustion

- Report HTTP 507 for disk-full and quota errors during staging file creation, writes and final buffered flush/close. Preserve other I/O errors; no automatic deletion or quota changes.

## V23.82 – Video soundtrack verification

- Reject exports with truncated or unverifiable audio tracks before registering them. Add real slow-motion portrait export coverage with trimmed source and audio fades.

## V23.81 – Resilient platform disconnection

- Handle unreadable OAuth credentials without exposing secrets or blocking local disconnection. Prefer Google refresh tokens. Handle malformed connection metadata and conservatively retain potentially shared Meta sessions.

## V23.80 – Calendar grouping and chronological ordering

- Group weekly jobs in one pass by local date, skip invalid dates and sort by actual timestamp, including mixed UTC offsets. Archive sorting also compares actual timestamps. No stored dates are changed.

## V23.79 – Media availability filter

- Filter the library by available or missing files, combined with existing search, type and sorting. Reset the filter on session change; preserve records and publication references. Normalize each searched filename once per filter pass.

## V23.78 – Independent Telegram publication lane

- Separate Telegram posts and stories from other providers while retaining their shared sequential lane and the global two-dispatch limit per scheduler. Use consistent grouping for due-job scans and claim revalidation; add localized diagnostics and regression coverage.

## V23.77 – Independent local maintenance

- Run local session, temporary file and studio history cleanup independently of provider token refresh, retaining existing retry intervals and migration guard.

## V23.76 – Video feedback localization

- Localize video render validation, progress, completion and preview errors in the selected language. Preserve unknown server messages and user content.

## V23.75 – Mobile media library usability

- Responsive media filters, touch targets, narrow-screen single-column cards and bounded preview dialog. Desktop layout unchanged.

## V23.74 – Speed-aware video export

- Adapt intermediate frame rate to playback speed (up to 50 fps at 2x), retaining 25 fps output and reducing repeated frames in fast-motion exports. Real FFmpeg regression verifies motion, duration, dimensions and unchanged source.

## V23.73 – Platform revocation confirmation

- Reject ambiguous TikTok revoke response bodies instead of reporting confirmed external revocation. Preserve local disconnect and empty successful responses.

## V23.72 – Calendar date navigation

- Jump directly to a calendar week using a date input, with DST-safe civil date arithmetic. Clear stale day filters when navigating outside their week; support keyboard selection and pressed state. No changes to stored schedules.

## V23.71 – Cancellation-safe media workers

- Keep import admission and temporary workspace alive until running copy, image conversion, video encoding or verification workers exit on request cancellation. Preserve cancellation and existing limits; do not launch additional workers or retry uploads.

## V23.70 – Nonblocking media staging

- Copy incoming media in bounded 4 MiB blocks in a worker thread instead of performing synchronous disk writes on the request event loop. Preserve disk reserve checks, size limits and atomic final placement.

## V23.69 – Meta and TikTok validation

- Share verified media-prefix validation across TikTok photo and video posts; reject malformed carousel identifiers and cover values. Reject malformed or unsafe Meta upload addresses before transfer. No publication replay or billing changes.

## V23.68 – Camera frame recovery

- Restore canvas state on drawing failures; recover photo controls after synchronous capture failures; stop recording cleanly if the frame loop fails. Preserve recording profiles and output dimensions.

## V23.67 – Remembered session isolation

- Revoke obsolete remembered sessions only for the authenticated account, preserve the current bearer, and reject raw administrator keys in resume cookies.

## V23.66 – Connection and reviewer messages

- Localize known API errors, connectivity warnings and reviewer access confirmations. Preserve unknown server messages and request/retry behavior.

## V23.65 – Accessible planning and review dialogs

- Name native dialogs with their headings; label the planning editor close control in both languages. Bound planning and review dialogs to the visible viewport and enlarge mobile close targets. Full local browser navigation remains blocked by environment policy.

## V23.64 – Storage status efficiency

- Derive media count from the owner-scoped filename snapshot; use a single non-following filesystem metadata probe per file. Preserve missing, empty, directory and symlink handling. No schema or billing changes.

## V23.63 – Scheduled YouTube metadata editing

- Edit title and visibility for scheduled YouTube videos; preserve existing values when older clients omit fields. Validate metadata before saving; no schema or billing changes.

## V23.62 – Camera session isolation

- Ignore stale camera permission and native capture results after session reset; guard upload progress, refresh, completion and delayed editor navigation. Release camera busy state on reset.

## V23.61 – Creative media picker

- Match multiple search terms across normalized file paths, count only media in the current folder subtree, and skip preview jobs aborted before execution. Preserve selections and original filenames.

## V23.60 – Backup, storage and editor localization

- Translate fixed backup warnings, storage labels and video editor feedback; preserve filenames, numeric values and server responses.

## V23.59 – Responsive navigation and keyboard accessibility

- Keep background workspace inert while the mobile menu is open; move and restore keyboard focus, cycle Tab within the open menu, and handle desktop transitions. Improve wrapping on narrow screens. No billing or publishing changes.

## V23.58 – Malformed credential handling

- Reject malformed public media signatures and expiry values before comparison; support Unicode-safe constant-time comparisons for owner credentials and TikTok verification filenames. Add regression tests. No billing or publishing changes.

## V23.57 – Planning archive efficiency

- Share bounded tenant-scoped reference loading between the background monitor and archive; avoid loading unrelated media and connections. Chunk story series queries and handle legacy NULL positions consistently.
- Regression: 402 jobs, 201 series, 250 media records, only one referenced medium. Local SQLite only.

## V23.56 – Long-range scheduler regression

- Normalize legacy NULL story positions to 1 in due-job keyset pagination and predecessor checks; add matching partial index.
- Exercise 250 persisted jobs (220 initially due, 30 over the following 30 simulated days), bounded pages, safe retry and restart recovery with mocked provider dispatch. No real platform or PostgreSQL load test.

## V23.55 – Text-only quick start

- Remove setup video player, placeholder, download, backend video lookup and unused styles/translations. Preserve the three interactive setup steps and completion preference.

## V23.52 – Camera device refresh and video transport

- Ignore stale device enumeration results after camera generation changes or newer refresh requests. Commit pending scrub target on pointer cancellation or window blur; ignore slider events without a valid source.
- Add transport regression tests. Real camera and browser tests remain pending. No publishing or billing changes.

## V23.51 – Media library search and picker privacy

- Debounce library search, match multiple terms and normalized Unicode filenames without changing stored names. Translate publishing media selection empty states and preview labels.
- Close and clear creative media picker on session reset; ignore native picker results after account changes. No publishing or billing changes.

## V23.50 – Onboarding and scheduled-post editor localization

- Localize 47 additional static UI elements, including the quick-start guide, scheduled-post edit dialog and selected connection/status labels. Preserve form values and publishing logic.
- Add regression coverage for dialog localization and stable format values. Remaining dynamic messages and real browser tests are pending.

## V23.49 – Bounded planning database reads

- Fetch referenced media and account records in tenant-scoped batches of at most 200 IDs; deduplicate repeated filesystem readiness checks within a batch.
- Add partial index for the scheduled-job diagnostic cursor (automatically created on startup). No job schema, billing, provider consent or publishing changes.
- Test query counts, tenant isolation, fresh checks on later passes and parameter bounds. Production latency and PostgreSQL performance remain unmeasured.

## V23.48 – Private validation errors

- Return bounded validation codes without echoing submitted passwords, tokens, arbitrary field names or request bodies. Preserve HTTP 422 and no-store.
- Add HTTP regression tests. No billing, scheduling or database changes.

## V23.47 – Independent recurring publishing lanes

- Instagram, TikTok and other providers scan independently with separate wake events and backoff; shared two-dispatch limit retained. No changes to persisted jobs or provider consent.
- Add regression for a second TikTok pass while Instagram is still blocked.

## V23.46 – Story and subscription localization

- Localize daily story cards, counts, actions and dates; discard obsolete story responses after account or request changes.
- Localize owned Stripe/PayPal subscription labels, confirmation prompts and entitlement notices; currency/date display only. Billing details refresh through existing controls; no billing logic changes.
- No additional files or database changes. Browser and external provider tests remain open.

## V23.45 – Media runtime localization

- Localize upload queue progress, completion, known errors, library preview and video export/audio-analysis messages. Unknown provider messages remain unchanged.
- No billing, scheduling or API changes.

## V23.44 – Creative workspace localization

- Localize the media picker, carousel and image controls; preserve filenames and option values. Browser verification still required.

## V23.43 – Customer management localization

- Localize dynamic customer cards, invitation cards, account actions and recovery prompts.
- Re-render cached owner-only customer lists on language changes; preserve user-provided values.
- Validate translation keys and placeholders; retain 84 deployment files.

## V23.42 – Systemdiagnose / localization

- English runtime diagnostics, scheduler states, connection setup and confirmation prompts. Provider messages remain unchanged. No API or billing changes.

## V23.41 – Google / YouTube review preparation

- Centralized existing Google scopes; bilingual local review inventory and scope consistency regression test. No publishing or permission changes. External verification and live tests remain open.

## V23.40 – TikTok-Prüfvorbereitung

- Zentrale TikTok-OAuth-Scope-Liste und zweisprachige lokale Auditübersicht. Keine Änderung der Scopes oder Versandlogik. URL-Besitz und Audit bleiben extern zu prüfen.

## V23.38 – Datenschutz und Löschdialog

- Lokale signierte Medienlinks nach vorbereiteter Kontolöschung sperren; Instagram-JPEG nicht mehr zwischenspeichern. Englische Betreiber-Löschdialoge und Sitzungsprüfung ergänzt. Externe Cloud-Links und Backups bleiben separat zu behandeln.

## V23.37 – Einstellungen und Systemmeldungen

- English settings labels, profile verification, deletion status and mail history. Existing deletion confirmation remains LÖSCHEN. Partial localization; dynamic admin cards still pending.

## V23.36 – Entwürfe und Benachrichtigungen

- Englische dynamische Entwurfsaktionen, Datumsanzeigen und bekannte Planungswarnungen ergänzt. Keine Änderung der gespeicherten Warnungen, API-Werte oder Tariflogik. Weitere Systemtexte und Live-Browsertests offen.

## V23.35 – Veröffentlichungswarteschlangen

- Instagram, TikTok und übrige Plattformen in getrennte Versandgruppen aufgeteilt; maximal zwei gleichzeitige Aufträge im Scheduler, Reihenfolge innerhalb der Gruppe bleibt erhalten. Abbruch vor Versand kann erneut eingeplant werden; unklarer Versand bleibt prüfpflichtig. 49 Python- und 23 JavaScript-Tests bestanden, einschließlich simulierter blockierter Instagram-Veröffentlichung. Keine Schema- oder Tarifänderung. Live- und RAM-Tests offen.

## V23.34 – Codezusammenführung

- 19 direkt aufeinanderfolgende JavaScript-Module in fünf thematische Dateien zusammengeführt; ursprüngliche Reihenfolge und Quelltexte erhalten. 32 auf 18 externe Skripteinbindungen, 98 auf 84 Deployment-Dateien. Keine Änderung der Tarif-, Veröffentlichungs- oder OAuth-Logik. 48 Python- und 23 JavaScript-Tests bestanden. Browserstart durch Testumgebung blockiert; vor produktivem Einsatz praktisch prüfen.

## V23.33 – Übersetzungskontrolle und Planungsarchiv

- Statische Beschriftungen in Entwürfen und Planungsarchiv sowie dynamische Archivkarten übersetzt. Technische Filterwerte, persönliche Inhalte und API-Meldungen unverändert. Veralteten Hinweis zu Wiederholungen in beiden Sprachen korrigiert. Automatische Prüfung markierter Übersetzungsschlüssel und stabiler Optionswerte; fehlende Übersetzungen werden nicht als undefined angezeigt. Weitere dynamische Texte und Live-Browsertests offen.

## V23.32 – Kameraübersetzung und Deployment-Dateilimit

- Gezielte englische Kamerabeschriftungen und ausgewählte Statusmeldungen; Nutzerskripte, Gerätenamen und Dateinamen bleiben unverändert. Separate Browser-Testskripte aus dem Deployment ausgelagert. Weitere dynamische Systemmeldungen offen.

## V23.31 – Story-Freigabe und Sprachperformance

- Deutsch/Englisch im mobilen und Desktop-Story-Freigabedialog, einschließlich QR-Hinweisen. Übersetzungsdefinitionen zwischengespeichert, DOM-Änderungen pro Animationsframe gebündelt. Kamera und weitere dynamische Meldungen noch offen.

## V23.30 – Internationalisierung Teil 5

- Englische Fassungen der fünf öffentlichen Rechts- und Kontaktseiten, Sprachwechsel und sprachgerechte Links. Fünf System-E-Mail-Vorlagen in Deutsch und Englisch; Sprache wird beim jeweiligen Vorgang mitgegeben. Keine rechtliche Neubewertung, keine Änderung der Löschlogik. Weitere dynamische Arbeitsbereichstexte noch offen.

## V23.29 – Internationalisierung Teil 4

- Veröffentlichungsoberfläche, TikTok-Einwilligungen, YouTube-Sichtbarkeit und abschließender Prüfungsdialog auf Deutsch/Englisch. Ausgewählte dynamische Validierungs- und Statusmeldungen sowie TikTok-Richtlinienhinweise übersetzt; technische Werte und Nutzereingaben bleiben unverändert. Weitere dynamische Zielkarten, WhatsApp, Kamera, serverseitige Meldungen und Rechtstexte noch nicht vollständig übersetzt.

## V23.28 – Internationalisierung Teil 3

- Statische Übersetzungen für Dashboard, Mediathek, Upload-Panel und Kreativstudio (Bild, Video, Fotovideo); ausgewählte dynamische Upload- und Mediathektexte. Explizit markierte UI-Texte statt globaler Ersetzung; Dateinamen, Formulareingaben und technische Optionswerte bleiben unverändert. Teilübersetzung: dynamisch erzeugte Studio- und Kameraoberflächen, weitere Statusmeldungen, Veröffentlichungsdialoge und Rechtstexte noch offen.

## V23.27 – Internationalisierung Teil 2

- Deutsch/Englisch für Anmeldeformulare, Einladung, Passwortwiederherstellung, Hauptnavigation und ausgewählte Authentifizierungsmeldungen. Sprachwahl lokal im Browser, englische Produktseite verlinkt auf englische Anmeldung. Arbeitsbereiche, Rechtstexte und E-Mails noch nicht vollständig übersetzt. Keine Änderung an Tarif- oder API-Logik.

## V23.23 – Responsive Arbeitsoberfläche

- Mobile Kopfzeile mit aufklappbaren Systemaktionen, Desktop zeigt dieselben Bedienelemente direkt. Sprungmarken für Medien, Ziele und Zeitplan, ohne Formularzustand oder Veröffentlichungseinwilligung zu ändern. Mobiler Upload-Hinweis und großzügige Touch-Ziele.

## V23.22 – Kameraqualität und Bildrate

- 24 oder 30 FPS als Aufnahmeziel, HD/Full HD weiterhin verfügbar. Tatsächliche Kamerabildrate begrenzt die Canvas-Aufnahme, Bitrate wird entsprechend angepasst. Zeitbasierte Frame-Steuerung ohne Aufholbursts. Kompakte Profilanzeige vor Kamerastart und größere mobile Auswahlfelder. Keine Änderung der Veröffentlichungslogik, Importkonvertierung oder Tarifberechnung.

## V23.21 – Schnitt-Zeitleiste

- Zwei native Schnittregler mit markiertem Ausschnitt und Zeitanzeige; Vorschau springt nach Abschluss der Auswahl. Bestehende Sekundenfelder und Export bleiben erhalten.
- Schnittgrenzen innerhalb der Quelldauer, mindestens eine Sekunde, höchstens vier Stunden. Textsprünge nutzen den sitzungsgebundenen Transport; erneute Auswahl desselben geladenen Mediums setzt den Schnitt nicht zurück.
- Fünf neue JS-Grenzwerttests. Kein neuer Medienabruf und keine Änderung der Veröffentlichung.

## V23.20 – Mediathek & Vorschau

- Gemeinsame Medienübersicht, Typfilter, korrigierte Größensortierung, Anzeige in Gruppen von 24, unbeschnittene Vorschaubilder und kompakte Aktionsmenüs.
- Private Bild-Miniatur und Video-Streaming im Vorschaufenster; Abbruch bei Navigation und Sitzungswechsel. Kein automatischer Versand. Keine Datenbankmigration.

## V23.19 – Wiederherstellung unterbrochener Aufträge

- Persistente eindeutige Versandmarkierung: vor Versand unterbrochene Scheduler-Aufträge werden beim Neustart wieder eingeplant; nach Versandbeginn bleibt eine manuelle Prüfung erforderlich.
- Alte Worker können keine neu beanspruchten Aufträge starten oder abschließen. Bestehende Bestätigungsaufträge bleiben erhalten.
- Automatische Migration der Spalte `dispatch_claim`. Drei neue SQLite-Regressionstests. Kein resumierbarer Binärtransfer; Einzelinstanzbetrieb weiterhin vorausgesetzt.

## V23.18 – Benachrichtigungszentrum
- Dauerhafte, kontogebundene Planungswarnungen direkt am Auftrag, automatisch durch Hintergrundprüfung aktualisiert. Aktuelle Aufträge mit Prüfbedarf erscheinen ebenfalls. Kompaktes aufklappbares Menü mit Aktualisierung und Link zur Planung. Zwei additive Datenbankspalten, keine Änderung der Veröffentlichungslogik. Keine Push- oder E-Mail-Benachrichtigungen.

## V23.17 – Automatische Planungsprüfung
- Separater Hintergrunddienst prüft alle geplanten Aufträge in Gruppen von 100 pro Minute, auch bei pausierter Veröffentlichung. Nur lokale Prüfungen, keine Änderungen an Aufträgen. Betreiberübersicht zeigt aggregiertes Ergebnis des letzten vollständigen Durchlaufs seit Prozessstart. Keine dauerhafte Warnhistorie oder Push-Nachrichten.

## V23.16 – Vollständiges Markenlogo
- Originalmotiv unverändert mit zusätzlichem Sicherheitsrand in allen App-Icons; separates Maskable-Icon für Systemmasken. Logo-Darstellung ohne Zuschnitt auf Website, Login, App und Installationshinweis. Manifest- und Cache-Versionen vereinheitlicht. Keine Änderungen an Uploads, Tarifen oder Datenbank.

## V23.15 – WhatsApp gerätespezifisch
- Mobil native Freigabe im Vordergrund; Desktop zwei Schritte (Datei speichern, WhatsApp Web öffnen). Zusatzfunktionen eingeklappt. Hidden-Regeln korrigiert.

## V23.14 – WhatsApp am Desktop
- Desktop-spezifische Status-Anleitung, offizielle Desktop-App und authentifizierter Handy-QR im Teilen-Dialog. Mobile native Freigabe bleibt erhalten. QR-Ressourcen bei Schließen/Sitzungswechsel bereinigt. Keine automatische Status-Veröffentlichung.

## V23.13 – Medienupload
- Gemeinsame native Dateiauswahl für Bilder und Videos, Drag-and-drop, Auswahlliste mit Größenprüfung, Einzelfortschritt und Gesamtfortschritt nach bearbeiteten Dateien.
- Teilfehler bleiben sichtbar; bestätigte Uploads werden nicht erneut gesendet. Datei-Referenzen nach Abschluss freigegeben, Auswahlliste bei Sitzungswechsel zurückgesetzt. TikTok-Zustimmung nach Änderung zurückgesetzt.
- Drei zusätzliche Node-Tests und isolierter Chromium-Test des Panels mit simulierten Uploads; vollständiger Browsertest und Live-Upload noch offen. Keine API-, Tarif- oder Schemaänderungen.

## V23.12 – Planungsdiagnose
- Lokale Vorabwarnungen in Planung und Archiv; fehlende Medien-Datensätze bleiben sichtbar. Keine Änderung der Versandlogik, Tarifberechnung oder Datenbankstruktur.
- Sechs zusätzliche Python-Tests einschließlich Kundentrennung im Auftragsabruf.

## V23.08 – Video-Transport
- Zeitposition während laufender Seek-Vorgänge nicht durch alte timeupdate-Ereignisse überschreiben; nach seeked synchronisieren.
- Transport bei Medienfehler oder emptied zurücksetzen, Slider bis zu gültigen Metadaten deaktivieren.
- Regressionstests für Transport; keine Tarif- oder API-Änderungen.

## V23.07 – Videoimport und Ressourcen
- Gemeinsamer FFmpeg-Skalierungsfilter für Hoch-, Quer- und Quadratformat. WebM/MOV-Konvertierung auf maximal 1080p (lange Kante 1920) und 30 fps begrenzt; automatische MP4-Kompression nutzt passende Orientierung und höchstens 30 fps ohne erzwungenes Hochrechnen niedriger Bildraten. Studioformat-Pfad unverändert.
- Konvertierung wählt erste Video- und optional erste Audiospur. Timeout liefert verständlichen HTTP-408-Fehler. Redundanten Import entfernt; keine aktiven Dateien gelöscht.
- Fünf echte FFmpeg-Testfälle, neun bestehende OAuth-Tests und drei Node-Tests bestanden. Keine Tarif-, Schema- oder ENV-Änderungen. Render- und Geräteprüfung ausstehend.

## V23.06 – Medienvorschau und Kamera
- Vorschau-Tickets für Composer an aktuelle Sitzung gebunden; alte Antworten nach Konto-/Medienwechsel ignoriert.
- Sitzungswechsel beendet Medienanfragen, Video-/Bildvorschauen, Musik, Analyse, Seek-Aufträge und Kamera; lokale Vorschau-URLs werden freigegeben.
- Kamera beendet Aufnahme bei Hintergrundwechsel oder Ende der Videospur, statt bewusst mit eingefrorenem Bild weiterzuzeichnen. Nicht gespeicherte Aufnahmen bei Abmeldung werden verworfen. Unbenutztes Kamera-State-Feld entfernt.
- Drei Node-Regressionstests mit simulierten DOM-/Fetch-Objekten; bestehende neun Python-OAuth-Tests bleiben erhalten. Gerätespezifische Tests noch erforderlich.
- Keine Änderung an Tarifen, öffentlichen Registrierungen, OAuth-Schlüsseln, Datenbankstruktur oder Render-Variablen.

# V23.05 – OAuth- und Datenschutz-Härtung
- Neue OAuth-States sind an die ausstellende Anmeldung gebunden. Callback nach Abmeldung einer regulären Sitzung, Entzug des Zugangs oder Schlüsselrotation des direkten Inhaberzugangs wird abgelehnt. Alte noch offene States müssen neu gestartet werden. Automatische additive Migration `oauth_states.session_binding`.
- Uvicorn-Zugriffslogs maskieren Querystrings; keine rohen Provider-Fehlertexte im OAuth-Callback. Private API-/OAuth-Antworten werden nicht gecacht.
- Nicht erreichbare LinkedIn-OAuth-Zweige entfernt; die für spätere Business-Version vorgesehene Implementierung bleibt erhalten. Keine aktiv eingebundenen JS-Dateien entfernt.
- Neun lokale SQLite-Regressionstests. Kein Live-Provider-, PostgreSQL- oder Browsertest. Keine Änderung an Tarifberechnung, Umgebungsvariablen oder Open Signup.

## V23.03 – Domainübersicht und transaktionssichere Konfiguration

- Inhaber-Production-Check zeigt neun aus der konfigurierten HTTPS-Origin erzeugte, markierbare Registrierungsadressen (Website, Datenschutz, Bedingungen, Impressum, Datenlöschung, Kontakt, TikTok-Medienpräfix-Vorschlag und zwei Zahlungs-Webhooks). Bestehende OAuth-Prüfung bleibt erhalten. Keine externe Verifizierung oder Änderung bei Anbietern.
- `/api/config` validiert nun alle Felder vor dem Schreiben und speichert die Änderungen in einer gemeinsamen Datenbanktransaktion. Ein später ungültiger Wert oder fehlgeschlagener Schreibvorgang hinterlässt keine teilweise aktualisierte Konfiguration. Bestehende Secret- und Cloud-Domain-Regeln bleiben erhalten.
- Lokal geprüft: gültiger Mehrfeld-Speichervorgang, ungültiges Feld ohne Teiländerung, Cloud-Domain-Konflikt ohne Teiländerung, SQLite-Rollback bei simuliertem Schreibfehler und neun Registrierungsadressen mit fünf gleichartigen OAuth-Origins. Python- und JavaScript-Syntax einschließlich Inline-Skript geprüft. Keine Live-Provider-, Browser-, Render-, PostgreSQL- oder vollständige Regressionstestprüfung. Keine neuen Abhängigkeiten, Tarif- oder Schemaänderungen. Rückfallpaket: hochgeladene V23.02 (Deploymentstatus nicht unabhängig geprüft).

## V23.02 – Validierte zentrale Domainkonfiguration

- Ersetzt den nicht deployten Stand V23.01. Cloud-URLs stammen aus `TIMESAVE_APP_URL`, ohne hardcodierte Solvetec-Domain, Legacy- oder Host-Header-Fallback. Fehlende oder ungültige Origin stoppt den Cloud-Start; alte onrender.com-Adressen werden abgelehnt. TikTok-Präfix bleibt separat und muss zur Origin passen. Stripe-Rückleitungen verwenden dieselbe Origin; PayPal-Sandbox-Konfigurationsprüfung benötigt im Cloud-Modus keine separate Rückleitungsvariable. Lokal bleibt die bisherige URL-Konfiguration erhalten. Render-Vorlagen und PWA-Version aktualisiert. Externe Callback-, Webhook- und Domainverifizierung weiterhin manuell. V23.00 bleibt die bestätigte Rückfallversion.

## V23.01 – Kanonische Solvetec-Domain

- Cloud-App, OAuth und signierte Medien verwenden ausschließlich die eigene Domain; alte Render- und Provider-Overrides werden ignoriert. Inhaber-Konfiguration zeigt die effektiven verwalteten URLs. TikTok-Präfix muss neu bestätigt und ausdrücklich konfiguriert werden; der Erreichbarkeitstest folgt keinen Redirects. Stripe-Rückleitungen und kopierte Einladungs-/Tageslinks nutzen die eigene Domain. Lokale URLs bleiben konfigurierbar. Keine automatische externe Verifizierung oder Deaktivierung der Render-Subdomain; siehe SETUP.md.

## V23.00 – TikTok-Videoübertragung per PULL_FROM_URL

- TikTok-Direct-Post und der bestehende (in der Starter-Oberfläche deaktivierte) Inbox-Pfad verwenden für serverseitige MP4-Dateien ausschließlich `PULL_FROM_URL`. Kein FILE_UPLOAD-Fallback, keine automatische Wiederholung bei unklarer Antwort. Ein gültiger `publish_id` startet den bestehenden Bestätigungsstatus; `PROCESSING_DOWNLOAD` ist noch keine Veröffentlichung. Einwilligung, Kontolimits, Sichtbarkeit und Interaktionsregeln bleiben aktiv. Video-Titel werden auf 2200 UTF-16-Einheiten begrenzt. Bestehende 100-MiB-Dateigrenze unverändert.
- Das bei TikTok verifizierte URL-Präfix muss ausdrücklich konfiguriert sein und zur öffentlichen HTTPS-Medienbasis passen; neue Video-Planungen ohne passende Konfiguration werden vor dem Speichern abgewiesen. Bereits geplante Videos werden bei fehlender Konfiguration als manuell zu prüfen behandelt, ohne TikTok-Initialisierung. Der vorhandene HMAC-geschützte Medienendpunkt liefert das MP4; der Link wird beim Start des Veröffentlichungsauftrags erzeugt und gilt zwei Stunden. Uvicorn-Standardzugriffslogs blenden die Query-Parameter von `/public/media/` aus; externe Proxy-Logs nicht geprüft. Die Inhaber-Production-Übersicht zeigt die lokale Präfixprüfung, nicht die tatsächliche Domainfreigabe. Foto-Übertragung bleibt unverändert.
- Lokale Regression: 178 Python-Tests (19 neue), 47 Subtests, zwei bekannte Pillow-Warnungen; 9/9 Node-Testdateien, 18 Python-, 29 JS- und zwei Inline-Skripte syntaktisch geprüft. Neue Tests prüfen simulierte Direct-/Inbox-Initialisierung, fehlende Einwilligung, ungültige Präfixe, Dateigrenzen, fehlende Bestätigung, Timeout ohne erneuten Versand, Planung, HMAC/Expiry/Range/HEAD und echte lokale FFmpeg-MP4-Datei. Keine echte TikTok-Veröffentlichung, keine öffentliche HTTPS-/Neon-/Render-/Docker-Prüfung.
- Keine neue Abhängigkeit, Docker- oder Datenbankschemaänderung. Vor Nutzung TikTok URL Properties und Medienbasis prüfen (SETUP.md). V22.99 ist die bestätigte Code-Rückfallversion; Tests bleiben außerhalb des Deployment-ZIP.

## V22.99 – Systemprüfung und konsistente Versionsanzeige

- Standard-Markenuntertitel mit alter Versionsnummer aus der Render-Umgebung wird beim API-Abruf auf die aktuelle Version aktualisiert; ausdrücklich abweichender Untertitel bleibt erhalten. Keine Änderung der Render-Variablen oder der Blueprint-Dateien erforderlich. App- und PWA-Version auf 22.99 aktualisiert.
- Lokale Regression auf dem finalen Stand: 159 Python-Tests und 47 Subtests erfolgreich, zwei bekannte Pillow-Deprecation-Warnungen; 9/9 Node-Testdateien erfolgreich. Zusätzlich 46 bestandene integrierte Prüfbedingungen mit FastAPI TestClient, zwei real angelegten Testkonten, SQLite und echten PNG-Dateien: Anmeldung, geschlossene Registrierung, verpflichtender Tarifzugang, befristete und widerrufene Prüferzugänge, Kundenisolation, Inhaberdiagnostik, signierte Medienlinks, Planung, Abmeldung und erneuter ASGI-Lifespan mit denselben Dateien und derselben Datenbank. Unterbrochener Auftrag wird auf needs_review gesetzt, keine automatische Wiederholung im Test, pausierte Cloud-Automatik bleibt aus. Externe Veröffentlichung und Wartungsaufrufe wurden im Integrationstest ersetzt; kein Live-Provider-Aufruf.
- Docker, TLS, Datenbankverbindung, Schema, Tarife und Medienverarbeitung unverändert. Kein echter Container-Build, Neon-Test, Render-Lasttest oder Production-Review. V22.98 ist bestätigte Code-Rückfallversion. Testdateien bleiben außerhalb des Deployment-ZIP.

## V22.98 – Transaktionssichere Sofortplanung und reaktionsfähiger Scheduler

- Reproduzierter Fehler: „Jetzt veröffentlichen“ legte zuerst Aufträge mit einem provisorischen Termin an und änderte diesen in einer zweiten Transaktion. Bei einem Fehler in der zweiten Transaktion blieben bereits gespeicherte Aufträge mit dem provisorischen Termin zurück. Jetzt werden alle Zielaufträge direkt mit einem gemeinsamen aktuellen UTC-Termin in derselben Transaktion gespeichert; reguläre Terminplanung und Validierungen bleiben erhalten.
- Nach erfolgreichem Commit wecken Sofortplanung, ausdrücklich manuelle Wiederholung, manuelle Veröffentlichungsbestätigung und Aktivierung der Cloud-Automatik den vorhandenen Scheduler thread-sicher. Keine zusätzlichen Worker, keine automatische Wiederholung unklarer Veröffentlichungen, keine Umgehung von Pausen-, Tarif- oder Plattformfreigaben. Der reguläre 12-Sekunden-Takt bleibt als Rückfall erhalten. Laufende Aufträge und Anbieter-Backoff können weiterhin Verzögerungen verursachen.
- Lokal: Fehler der zweiten Transaktion auf V22.97 per SQLite-Trigger reproduziert. 11 neue Tests einschließlich Rollback bei zweitem fehlgeschlagenen Insert, Fremdmedien, TikTok-Einwilligung, drei Weckpfade, pausierter Automatik und tatsächlichem Scheduler-Durchlauf mit simuliertem Anbieter. Gesamtlauf: 159 Python-Tests und 47 Subtests erfolgreich, zwei bestehende Pillow-Warnungen; 9/9 Node-Testdateien. Lokaler FastAPI-Lifespan und Health-Check erfolgreich. Keine echten Provider-Aufrufe oder Neon-/Render-/Docker-Prüfung.
- Keine neue Datenbankstruktur, Abhängigkeit oder Infrastrukturänderung. Unklarer Commit oder wiederholte Client-Anfrage kann weiterhin eine manuelle Überprüfung erfordern; keine allgemeine Exactly-once-Garantie. Testdateien nicht im Deployment.

## V22.97 – Speicheroptimierte Story-Bilder und Diashow-Frames

- Telegram-Profilstory und Diashow nutzen bereits korrekt ausgerichtete RGB-Raster direkt im lokalen Bildkontext. EXIF-Transformation und RGB-Konvertierung bleiben bei Bedarf erhalten; Dekodierung vor Größenänderung und LANCZOS-Sampling bleiben gleich. Telegram verkleinert den Vordergrund nach Erstellung des Hintergrunds ohne zusätzliche Vollbildkopie. Keine Änderung von JPEG-Qualitätsstufen, Zielformaten, Farben, Texten, Originaldateien oder Veröffentlichungslogik.
- Lokale Vergleichsmessung (6000 × 4000 JPEG, je drei frische Python-Prozesse, Median): Telegram-Story 0,542 → 0,472 s, maximaler Prozess-RSS 449,3 → 265,6 MiB; Diashow-Frame 0,520 → 0,256 s, 407,4 → 238,9 MiB. Identische SHA-256-Ausgabewerte im Benchmark. RSS enthält auch Python/App-Basisspeicher; keine Render-Messung, kein allgemeines RAM-Limit.
- 11 neue lokale Tests: 10 Varianten (JPEG/PNG, RGB, RGBA, Palette, Graustufen, CMYK, EXIF-Drehungen, kleine und große Bilder), identische Telegram-JPEG-Bytes, identische Diashow-Pixel bei beiden Formaten und unveränderte Originaldateien; zusätzlich alle vier Farbeffekte mit Text. Gesamtlauf 148 Python-Tests und 47 Subtests erfolgreich, zwei bestehende Pillow-Warnungen; 9/9 Node-Testdateien, 18 Python-/29 JS-/2 Inline-Skripte syntaktisch geprüft. Lokaler FastAPI-Lifespan und Health-Check mit SQLite erfolgreich.
- Keine neuen Abhängigkeiten, Docker-, TLS-, Neon-, Datenbank- oder Tarifänderungen. Kein Live-Provider-, Render-, Docker- oder Neon-Test. Testdateien nicht im Deployment.

## V22.96 – Stabilität der Videoaufträge bei langsamen Datenbankzugriffen und Abbrüchen

- Zwei reproduzierte Fehler in V22.95: Die Registrierung hielt die gemeinsame Status-/Fortschrittssperre während des Journal-Schreibens; ein verzögertes Datenbank-Update auf `running` konnte nach einem Abbruch den bereits gespeicherten Endstatus `error` überschreiben.
- Neue getrennte Registrierungssperre: Zulassungen bleiben serialisiert, während bestehende Aufträge ihren Fortschritt aktualisieren und den In-Memory-Status abrufen können. Kein neuer Auftrag wird vor erfolgreicher Journal-Registrierung in den In-Memory-Bestand aufgenommen. Kapazität und Kundenlimit bleiben unverändert.
- Schreibvorgänge für `running` und den Endstatus werden bei einem Task-Abbruch vollständig abgewartet; die vorhandene Schutzfunktion für Encoder-Threads wird wiederverwendet. Der Encoder startet nicht, wenn der Auftrag während des `running`-Schreibens abgebrochen wird. Keine automatische Wiederholung; bereits erfolgreich abgeschlossene Arbeit bleibt als `done` gespeichert.
- Lokale Prüfungen: Zwei neue Tests reproduzierten die Fehler auf V22.95. Nach Korrektur fünf gezielte Tests erfolgreich, einschließlich acht gleichzeitiger Registrierungen, Journal-Schreibfehler und doppelter Abbruch während der Endstatusspeicherung. Aktualisierte Regressionstests aus V22.95: insgesamt 137 Python-Tests und 47 Subtests erfolgreich, zwei Pillow-Deprecation-Warnungen; 9/9 Node-Testdateien erfolgreich. Lokaler FastAPI-Start und -Shutdown erfolgreich.
- Kein PostgreSQL-Live-Test, kein Docker-Build, keine realen Provider- oder Geräteprüfungen. Die Journal-Schreibvorgänge können bei Datenbankproblemen weiterhin warten oder fehlschlagen. Keine neue Datenbankverbindungstechnik, Schemaänderung, Tarifänderung oder Medienverarbeitungsänderung. Tests bleiben außerhalb des Deployment-ZIP.

## V22.95 – Regressionstests und sichere Videoauftragsregistrierung

- Reproduzierter Fehler: Wird die annehmende Anfrage während der in einem Thread laufenden Videoauftragsregistrierung abgebrochen, kann die Registrierung trotzdem abgeschlossen werden, ohne dass ein Video-Worker gestartet wird. Der Auftrag bleibt in `queued`, blockiert weitere Aufträge desselben Kunden und belegt einen Warteschlangenplatz.
- Neue gemeinsame asynchrone Registrierung wartet bei Abbruch auf das tatsächliche Ergebnis. Ausschließlich ein erfolgreich neu registrierter, noch wartender Auftrag wird als unterbrochen markiert und aus der aktiven Belegung genommen. Bereits existierende Aufträge werden bei einer fehlgeschlagenen Doppelregistrierung nicht verändert. Der Status wird kundenbezogen im vorhandenen Journal gespeichert; bei einem Journalfehler wird die In-Memory-Belegung trotzdem freigegeben und eine allgemeine Warnung protokolliert. Keine automatische Wiederholung.
- Gemeinsame Absicherung für Videoexport (alt und neu), Diashow, WhatsApp-Optimierung, Stille-Entfernung, Formatwechsel und Untertitel. Keine Änderung der eigentlichen Medienverarbeitung, der WhatsApp-Teilen-Oberfläche, der Tarifregeln oder des Datenbankschemas.
- Historische Testbasis: TimeSave_Social_V22.09_Tests.zip. Ausgangslauf auf V22.94: 116 bestandene Tests, 17 Fehlschläge einschließlich Subtests, 43 bestandene Subtests; 6/9 Node-Testdateien erfolgreich. Veraltete Testtabellen, die verpflichtende Tarifprüfung, verschachtelte FastAPI-Abhängigkeiten, das aktuelle Entitlement-Antwortformat und Browser-Simulationen wurden angepasst. Videoexporttests verwenden jetzt eine isolierte echte SQLite-Videoauftragshistorie und den aktuellen Statusübergang statt einer veralteten Worker-Simulation. Keine Produktionsberechtigungen abgeschwächt.
- Drei zusätzliche Tests: doppelter Abbruch während der Registrierung, Abbruch einer abgewiesenen Doppelregistrierung, Freigabe bei simuliertem Journal-Schreibfehler. Erster Test vor der Korrektur reproduziert fehlgeschlagen (`queued` statt `error`); nach Korrektur erfolgreich. Gesamtlauf lokal: 132 Tests und 47 Subtests bestanden, keine Fehler, zwei Pillow-Deprecation-Warnungen; 9/9 Node-Testdateien erfolgreich. Tests separat vom Deployment ausgeführt (nicht im ZIP).
- Keine echte Neon-Verbindung, kein Docker-Build, keine Live-Provider-Prüfung oder Geräteprüfung. Ein fehlgeschlagenes Journal-Update kann bis zur nächsten Wiederherstellung einen veralteten gespeicherten Status hinterlassen. Die bestehenden Infrastruktur- und Abhängigkeitsdateien bleiben unverändert.

## V22.94 – Production-Vorbereitung

- Neuer manueller Inhaber-Konfigurationscheck in Kunden & Einladungen für fünf OAuth-Anbieter, öffentliche HTTPS-Origin, fehlende Anbieterfelder und Anzahl gültiger Prüferfreigaben. Keine Anbieteranfragen, keine Freigabebehauptung, keine Ausgabe von Zugangsdaten, keine Datenbankänderungen. Veraltete Browserantworten bei Sitzungswechsel werden verworfen.
- Öffentliche Produktwebsite zeigt Datenschutz, Nutzungsbedingungen und Datenlöschung zusätzlich im Einstiegsbereich; neuer Workflow-Abschnitt erklärt Kontoverbindung, Bestätigung und Kontrolle. Testphase bleibt sichtbar. Datenschutzhinweise ergänzen mögliche Neon-Speicherung und Google-Widerruf.
- SETUP.md enthält konkrete Review-Schritte, offizielle Referenzen und offene Punkte (insbesondere TikTok-Videoübertragung aus serverseitigem Speicher, Scope-Bedarf, echte Review-Workflows, Datenlöschung). Keine automatische Einreichung, keine Änderung der OAuth- oder Veröffentlichungslogik, keine Live-Zahlungen.
- Lokale Tests: echte FastAPI-Endpunkte mit SQLite (Inhaber, Mitglied, weiterer Admin, nicht authentifiziert; sechs Prüferdatensätze; URL-Validierung, keine Geheimnisse in Ausgabe, öffentliche Seiten, Versionsstatus), Chromium-Website bei 320/375/1440 Pixeln und isolierter neuer Inhaber-Dialog mit simulierten Antworten (einschließlich Sitzungswechsel), Python-/JS-Syntax inkl. Inline-Skripten. Kein Live-Provider-, Neon-, Docker- oder vollständiger Regressionstest.

## V22.93 – Datenbankeffizienz bei Statusabfragen und Medienreferenzen

- TikTok- und Facebook-Bestätigungsabfragen nutzen den vorhandenen Ausdrucksindex mit einer direkt begrenzten Zeitspanne. Nie abgefragte Aufträge (NULL oder leer) bleiben enthalten; Zeitgrenzen, Sortierung, Limits, Statuszuordnungen und Wiederholungslogik bleiben erhalten.
- Drei zusätzliche nicht eindeutige Indizes: kundenbezogene Auftragsabfrage beim Trennen einer Kontoverbindung, partielle Suche nach vorhandenen TikTok-Fotoreferenzen und Suche nach gemeinsam genutzten physischen Mediendateien. Keine bestehenden Indizes entfernt, keine Datenmigration oder Löschung.
- Lokaler SQLite-Test mit 60.000 Aufträgen und 12.000 Medien: neun Abfragevergleiche vor/nach Änderung mit gleichen Ergebnissen, Nutzung der drei neuen Indizes und der Zeitgrenze im vorhandenen Bestätigungsindex nachgewiesen. Wiederholte Initialisierung und fünf Grenzwerte geprüft; Kontotrennung änderte genau die sechs erwarteten Aufträge. PostgreSQL-SQL-Übersetzung der Statusabfrage geprüft, keine echte Neon-Verbindung.
- Docker, PostgreSQL-Verbindungslogik, TLS, Abhängigkeiten und Logo unverändert. Zusätzliche Indizes benötigen Speicher und können die erste Initialisierung verlängern. WhatsApp-Status bleibt offen.

## V22.92 – Mobile Tagesmappen und Schnellnavigation

- Lange Dateinamen und Plattformbezeichnungen in den Tagesmappen umbrechen innerhalb ihrer Beitragskarte; keine horizontale Verbreiterung der Seite durch diese Inhalte. Mobile Datums-/Zeitraumfelder und Aktionsflächen sind responsiv angeordnet; Erledigt-Kontrollfelder und Schnellwechsel-Buttons mindestens 44 CSS-Pixel hoch. Vorschauen zeigen das vollständige Bild statt eines beschnittenen Ausschnitts.
- Der ausgewählte Tag wird innerhalb der horizontalen Tagesleiste sichtbar gemacht. Beim Wechsel bleiben die Tagesbuttons erhalten; Tastaturfokus bleibt beim Neuaufbau der Liste auf dem bisherigen Tag, soweit verfügbar. Der Veröffentlichungs-Schnellwechsel erhält kürzere Beschriftung und Zeilenumbruch. Keine Änderung der eigentlichen Freigabe- oder Veröffentlichungslogik.
- Chromium-Layoutprüfung mit 14 simulierten Tagen und einem langen ungetrennten Dateinamen bei 320, 375, 430, 768, 1024 und 1440 CSS-Pixeln: Tagesmappen ohne Seitenüberlauf; Schnellnavigation auf Veröffentlichungs-/Archivseite ohne gemessenen Buttonüberlauf. Tagesauswahl, Tastaturfokus, Refresh, Dunkelmodus (320 Pixel) und Übergabe an simulierte WhatsApp-/TikTok-Handler geprüft. Python-/JavaScript-Syntax einschließlich Inline-Skripten geprüft. Keine Live-API-, Geräte- oder Render-Prüfung.
- Docker, PostgreSQL, TLS, Datenbankschema, Abhängigkeiten und Logo unverändert. WhatsApp-Status-Integration bleibt ein offener Punkt.

## V22.91 – Kundenverwaltung und Inhaberübersicht

- Kundenübersicht mit Kontostatus, gültigen Prüfzugängen und Löschanfragen; aktiver Kontostatus ist ausdrücklich keine Aussage über ein bezahltes Abonnement. Suche nach Name/E-Mail, Statusfilter, Trefferanzahl, 25 Einträge pro Anzeigeschritt, Registrierung und letzte Anmeldung. Die vorhandene API liefert weiterhin die vollständige Benutzerliste.
- Responsive Kundenkarten, mobile Aktionsflächen und Einladungsliste mit Kennzeichnung abgelaufener Links. Kunden-/Einladungswerte werden als DOM-Text und nicht als interpolierte JavaScript-Handler verarbeitet. Sperren verlangt Bestätigung. Neue Einladungen und Kundenaktionen nutzen vorhandene Schnittstellen.
- Inhaberansicht verwirft veraltete Listenabrufe, löscht Kundendaten, Eingaben und Einladungsinformationen beim Abmelden und speichert keine neuen Kundendaten dauerhaft im Browser. Keine Änderung der serverseitigen Berechtigungen oder Zahlungslogik.
- Isolierter Chromium-Test (61 Benutzer, simulierte API-Antworten): Statuszahlen, Suche, Filter, Nachladen, sichere Textdarstellung und Passwort-Button, Einladungsstatus, überholte Antworten, Abmeldung und Mitgliederzugriff; Layout bei 320 und 1440 Pixeln ohne Kartenüberlauf. Python-/JavaScript-Syntax einschließlich Inline-Skripten geprüft. Keine Live-API- oder Render-Prüfung.

## V22.90 – Erweiterte Fehlerdiagnose

- Inhaber-Systemstatus zeigt für die Veröffentlichungs- und Wartungsdienste die letzte Laufdauer, laufende Dauer, Fehleranzahl seit Prozessstart, aufeinanderfolgende Fehler, letzten Abschluss und letzte Fehlerkategorie. Die Wartefrist nach einem fehlgeschlagenen Durchlauf wird angezeigt, ohne die bestehende Wiederholungslogik zu ändern.
- Bis zu 30 letzte Durchlauffehler im RAM, mit Dienst, Zeitpunkt und fester Kategorie; keine Ausnahmeinhalte, Kontodaten oder zusätzlichen Datenbankabfragen. Der Verlauf wird beim Prozessneustart zurückgesetzt. Ein abgeschlossener Durchlauf ist kein Nachweis einer Einzelveröffentlichung.
- Uvicorn-Startprotokoll nennt vier Initialisierungsphasen, Laufzeit und bei Fehlern eine feste Kategorie; Ausnahmen werden unverändert weitergegeben. Bestehende Logs bleiben unverändert. Diagnose beginnt erst in der Lifespan-Initialisierung.
- Veraltete Statusantworten werden beim Sitzungswechsel bzw. neueren Abruf verworfen; Status wird bei Abmeldung geleert.
- Lokale Prüfungen mit FastAPI/SQLite, simulierten Anbieterfehlern, Node.js-Oberflächensimulation und Syntaxprüfung erfolgreich; kein Live-Neon-Test oder Docker-Build. Docker, PostgreSQL, TLS, Datenbankschema, Abhängigkeiten und Logo unverändert.

## V22.89 – Effizientere Medien- und Kalenderabfragen

- Medienliste verwendet pro Datei nur einen Dateisystem-Stat-Aufruf statt zusätzlich `is_file()`; Dateityp und Größe stammen aus derselben Momentaufnahme. Fehlende, leere und nicht reguläre Dateien bleiben entsprechend gekennzeichnet.
- Serien-Vorgänger in der Kalender-/Archiv-API werden per binärer Suche statt linearer Wiederholung ermittelt. Die bisherige erste passende Zeile (auch bei identischen Zeitstempeln) bleibt maßgeblich; die Datenbankverbindung wird vor der Berechnung der Anzeigezustände freigegeben. Keine Änderung der Scheduler- oder Veröffentlichungslogik, Abfragegrenzen oder Kundenfilter.
- Lokale Prüfung mit 2.753 Aufträgen zweier Kunden: vollständige Ausgabe wie V22.88, 42.000 Vergleiche der Suchlogik, sechs HTTP-Prüfungen mit echter FastAPI-Anwendung; SQLite, keine externen Veröffentlichungen.
- Docker, PostgreSQL-Verbindungslogik, TLS, Datenbankschema, Abhängigkeiten und Logo unverändert.

## V22.88 – Automatische Kapazitätsüberwachung

- Unabhängige Hintergrundmessung alle 60 Sekunden (zuzüglich Messdauer), maximal 60 Messungen pro Prozess im RAM; keine zusätzlichen Datenbankabfragen oder dauerhaften Dateien. Inhaberstatus zeigt Spitzenwerte, niedrigsten freien Speicher und letzte Messzeit. Fehlende Werte bleiben unbekannt.
- Warnungen bei RAM ab 85 %, CPU ab 90 %, freiem Speicher bis 128 MiB und neu beobachteten OOM-Kills. Entwarnung erst bei RAM/CPU bis 75 % bzw. freiem Speicher ab 192 MiB. Zustandswechsel in Logs, keine automatische Tarifänderung oder Drosselung. Neustart setzt Verlauf zurück.
- Docker, PostgreSQL, TLS, Abhängigkeiten und Veröffentlichung unverändert.

## V22.87 – Sicherheits- und Belastungsprüfung

- Fehlende oder fremde Kontoverbindungen liefern in der API-Sammel-/Einzelprüfung, TikTok-Kontoinformation, Telegram-Story-Einrichtung und im optionalen Instagram-Reel-Test einheitlich HTTP 404 statt HTTP 500. Keine externen Anfragen für diese Fälle. Interne Publisher-Fehlerbehandlung bleibt erhalten.
- 50 aktuelle lokale Prüfbedingungen mit der echten FastAPI-Anwendung und frischer SQLite-Datenbank erfolgreich (einschließlich 12 konkurrierender Uploads desselben Kontos und acht paralleler Auftragsübernahmen). Anbieterantwort für erfolgreiche Telegram-Kontoprüfung simuliert; Scheduler im Test deaktiviert, keine realen Veröffentlichungen. Historische Tests enthalten weiterhin veraltete Fixtures und Erwartungen; keine Produktionsfreigabe daraus ableitbar.
- Docker, PostgreSQL-Verbindungslogik, TLS, Abhängigkeiten und Datenbankschema unverändert.

## V22.86 – Plattformprüfungen und vorübergehende API-Störungen

- Direkte Kontoabfragen bei Facebook, Instagram, YouTube, TikTok, Threads und LinkedIn behandeln HTTP 408, 429 und 5xx als vorübergehende Fehler, ohne den gespeicherten Kontostatus zu überschreiben. Transportfehler werden ebenfalls als vorübergehend behandelt. Keine neuen Wiederholungsversuche oder Veröffentlichungen.
- LinkedIn gleicht die OpenID-Sub-Kennung mit dem verknüpften Konto ab. Telegram-spezifische Prüfungen sowie Token-Erneuerungslogik bleiben unverändert. Keine Änderungen an Docker, TLS, Datenbankschema oder Abonnements.

## V22.85 – Abonnement- und Kontosicherheit

- Zentrale Tarifprüfung verlangt für Kunden eine gültige interne Sitzungsidentität und ein vorhandenes aktives Konto ohne vorbereitete Löschung. Veraltete Zahlungsnachweise können gesperrte oder entfernte Konten nicht freischalten. Inhaber-Ausnahme und bestehende Sandbox-Zahlungsregeln bleiben unverändert. Eine noch nicht vorbereitete Löschanfrage beendet den bezahlten Zugang nicht; Prüfzugänge bleiben wie bisher bei jeder Löschanfrage gesperrt. Keine Änderungen an Datenbankschema, Docker, TLS oder Tarifen.

## V22.84 – Veröffentlichungssicherheit

- TikTok- und Facebook-Statusabfragen aktualisieren nur den unveränderten Auftragsstand (Kunde, Anbieter-ID, Verbindung, letzter Abfragezeitpunkt). Veraltete Antworten werden verworfen. Manuelle Wiederholung setzt alte Anbieter-ID, Abfragezeit und Veröffentlichungszeit zurück. Keine automatische Wiederholung unklarer Veröffentlichungen. WhatsApp Desktop bleibt offen.

## V22.83 – WhatsApp-Status

- Einheitlicher Datei-Teilen-Dialog für Tagesmappen, Status-Erinnerungen und optimierte Clips. Kein Text-only-Fallback. Datei vor dem Teilen laden; WhatsApp öffnen und Datei speichern als alternative Schritte. Status-Ziel bleibt manuell in WhatsApp auszuwählen.

## V22.82 – Planung und Veröffentlichungsarchiv

- Responsive Archivkarten, echte Veröffentlichungszeit sofern vorhanden, aufklappbare Details, Trefferzahl, Filterreset und 30 Einträge pro Anzeigeschritt. Keine Änderungen an Veröffentlichung oder Infrastruktur.

## V22.81 – Ressourcenverwaltung für Medienvorschauen

- Maximal zwei gleichzeitige Anfragen für nicht aktuelle Vorschauen im Cloud-Prozess (lokal vier). Bereits aktuelle Vorschauen benötigen keinen Platz. Bei Auslastung HTTP 503 mit Retry-After; Browser wiederholt höchstens zweimal mit 2 und 4 Sekunden Wartezeit. Keine Änderungen an Encoder, Docker oder Datenbank.

## V22.80 – Übersicht der API-Prüfungen

- Fortschrittsbalken, Filter für vorübergehende und fehlgeschlagene Prüfungen, farblich und textlich gekennzeichnete Ergebnisse, mobile Darstellung. Filter verändert keine Prüfungen. Neue Prüfung setzt Filter zurück. Infrastruktur unverändert.

## V22.79 – Systemüberwachung

- Nur für den Inhaber: Container-Speicherereignisse (cgroup v2), Messzeit und Warnungen bei RAM ab 85 %, registriertem OOM-Kill oder freiem Dateisystemspeicher bis 128 MiB.
- Fehlende Messwerte bleiben unbekannt. Keine Hintergrundabfragen, keine dauerhafte Historie und keine automatische Intervention. Docker und Datenbank unverändert.

## V22.78 – Speicherplatzschutz beim Medienimport

- Prüft freien Platz auf dem Medienvolume vor dem Staging und vor jedem 4-MiB-Schreibblock. 64 MiB bleiben als angestrebte Reserve.
- Fehlender Speicherplatz beim Schreiben (ENOSPC/EDQUOT) wird als HTTP 507 gemeldet. Bestehende temporäre Verzeichnisse werden wie bisher aufgeräumt.
- Kein hartes Speicherkontingent: Multipart-Spooling, parallele Schreibvorgänge und Encoder-Ausgaben sind nicht durch diese Prüfung reserviert. Docker, Datenbank und Uploadlimits unverändert.

## V22.77 – Datenbankeffizienz

- Drei additive, nicht eindeutige Indizes für kundenbezogene Auftragslisten, Plattformkonten und Serienabfragen.
- Bestehende Indizes, Abfragen, Datenbankverbindung und Docker unverändert. Indexaufbau erfolgt beim Start; bei großen Tabellen kann dies länger dauern.

## V22.76 – Kundentrennung bei Kontotrennung

- Beide Statusänderungen beim Trennen eines Plattformkontos verlangen eine explizite Kundenkennung und filtern nach owner_id. Auch abhängige Telegram-Story-Konten werden so behandelt.
- Keine Änderung an Datenbankverbindung, Schema oder Docker.

## V22.75 – Plattformübergreifende Kontenprüfung

- API-Einzel- und Sammelprüfung bestätigt bei Facebook, Instagram (Meta), YouTube, TikTok und Threads die gespeicherte Konto-ID anhand der Antwort; leere oder fremde Konten werden nicht als erfolgreich gewertet.
- Statusaktualisierung zusätzlich auf die Kundenkennung begrenzt. Telegram-Prüfung, Infrastruktur und Veröffentlichung unverändert.
- Keine Live-Veröffentlichung oder Prüfung von Produktionsberechtigungen.

## V22.74 – Medienvorschau-Performance

- Maximal drei parallele Vorschauabrufe im Browser; identische laufende Anfragen derselben Sitzung werden gebündelt.
- Keine automatische Übertragung vollständiger Originalmedien bei Vorschaufehlern. Veraltete Ergebnisse werden verworfen.
- Infrastruktur unverändert.

## V22.73 – Mobile Kamera-Performance

- Kamera-Layout bei Fenstergrößenänderungen und ResizeObserver-Meldungen pro Browser-Frame bündeln.
- Vorschau ohne Drehung um 90/270 Grad benötigt keine erzwungene Größenmessung mehr.
- Aufnahme, Export und Infrastruktur unverändert.

## V22.72 – Videoeditor und Bedienkomfort

- Video-Zeitleiste berücksichtigt noch nicht ausgeführte Slider-Ziele beim Vor- und Zurückspringen.
- Wiedergabe-Overlay bündelt timeupdate-Ereignisse pro Browser-Frame; Pause und Seek bleiben unmittelbar.
- Zeitregler erhält einen lesbaren ARIA-Zeitwert, vermeidet redundante Textänderungen und wird beim Entladen zurückgesetzt.
- Infrastruktur und Export unverändert.

## V22.71 – Sicherheits- und Belastungsprüfung

- Lokale Tests mit frisch initialisierter SQLite-Datenbank: Kundentrennung, Sitzungswiderruf, befristeter Prüferzugang, acht konkurrierende Auftragsübernahmen und 16 konkurrierende Import-Anfragen.
- API-Größenlimits und Video-Warteschlange erneut isoliert geprüft. Keine funktionalen Änderungen; Versions- und Cache-Kennungen aktualisiert. Keine Live-Lastmessung auf Render oder Neon.

## V22.70 – Wiederherstellung und Datenträgerpflege

- Entfernt nach 48 Stunden ausschließlich erkannte temporäre Medienimporte und JPEG-Zwischendateien, die nach einem Abbruch zurückbleiben können. Frische Dateien, Symlinks, unbekannte Inhalte und Originalmedien bleiben unangetastet.
- Bestehende Neustartbehandlung für Veröffentlichungen bleibt unverändert; keine automatische Wiederholung unklarer Veröffentlichungen.
- Docker, Datenbankverbindung und Abhängigkeiten unverändert.

## V22.69 – Gemeinsame API-Kontenprüfung

- Alle verknüpften API-Konten unabhängig vom Plattformfilter prüfen; zwei parallele Gruppen, gemeinsame Anbieter nacheinander. Einzelresultate und Fortschritt bleiben in der Übersicht sichtbar.
- Bestehende autorisierte Einzelprüfungs-Endpunkte werden wiederverwendet; keine Infrastrukturänderungen.

## V22.68 – Fehlerresistenz im Veröffentlichungsdienst

- Fehlgeschlagene Scheduler-Durchläufe erhalten pro Operation eine unabhängige Wartezeit von 12 bis 60 Sekunden. Erfolg setzt diese zurück; Abbruch wird weiterhin weitergereicht. Keine automatische Wiederholung einzelner unklarer Veröffentlichungen.
- Docker, Datenbankverbindung und Abhängigkeiten unverändert.

## V22.67 – API-Anfragegrößen

- Schreibende API-Anfragen (POST, PUT, PATCH, DELETE) außerhalb der drei Medienimport-Endpunkte sind auf 10 MiB begrenzt, auch bei fehlender Content-Length. Fehlerhafte Längenangaben werden abgewiesen.
- Bestehende Uploadgrenzen, Import-Slots, Authentifizierung und Webhook-Signaturprüfung bleiben unverändert.
- Docker, Datenbank und Abhängigkeiten unverändert.

## V22.66 – Kameraqualität und Aufnahmebedienung

- Mobile Hochformat-Kamera fordert passende ideale Sensorauflösung an; bei gelockerten Qualitätsvorgaben bleibt die gewählte Blickrichtung erhalten.
- Anzeige trennt Ausgabeauflösung von tatsächlicher Kameraauflösung und gemeldeter Bildrate; Mikrofonstatus berücksichtigt stummgeschaltete Spuren.
- Abgebrochene Countdown-Vorgänge können eine neu geöffnete Kamera nicht mehr beeinflussen.
- Docker, Datenbank und Abhängigkeiten unverändert.

## V22.65 – Foto-zu-Video-Export

- Statische Fotos werden einmal skaliert und gepolstert; erst danach wiederholt FFmpeg den fertigen Frame. Ausgabeformat, Dauer, Encoder und Qualitätsparameter bleiben unverändert.
- Docker, Datenbank und Abhängigkeiten unverändert.

## V22.64 – Ressourcenoptimierung

- JPEG-Vorschaubilder nutzen Decoder-Downsampling vor der vollständigen Rasterdekodierung. Originaldateien bleiben unverändert. Vorschauen über 50 Megapixel werden wie beim Import abgelehnt.
- FFmpeg-Fortschrittsdatei wird pro Abfrage auf maximal 8192 Bytes begrenzt; nur vollständige Zeitstempel werden ausgewertet.
- Docker, TLS, Datenbankverbindung und Abhängigkeiten unverändert.

## V22.63 – Transaktionssichere Auftragsübernahme

- Scheduler übernimmt nur den zuvor geprüften Termin- und Retry-Stand einschließlich Kundenkennung. Parallel verschobene Aufträge werden beim nächsten Durchlauf neu bewertet.
- Einheitlicher Zeitpunkt für die Fälligkeitsprüfung; bestehende Statusprüfung verhindert doppelte Übernahme.
- Docker, TLS, Datenbanktreiber, Schema und Verbindungsparameter unverändert.

## V22.62 – Kundentrennung

- Medien- und Kontozugriffe verlangen explizite Kundenkennung; leere Kennungen werden abgelehnt.
- Signierte öffentliche Medienlinks behalten einen separaten Zugriff nach Signaturprüfung.
- Docker, TLS, Datenbanktreiber und Schema unverändert.

## V22.61 – Non-Root HOME und TLS

- Eigenes Home-Verzeichnis und explizite HOME/USER/LOGNAME-Umgebung beim Start. Keine Aenderung der PostgreSQL-Parameter oder TLS-Einstellungen.

## V22.60 – Nicht-root Docker-Laufzeit

- Uvicorn startet mit UID/GID 10001 und no-new-privs. Der Start migriert nur das dedizierte Datenverzeichnis (/var/data/timesave oder /tmp/timesave), ohne Symlinks zu folgen. Anwendungscode bleibt root-eigen. PostgreSQL-Parameter, Abhängigkeiten und Uvicorn-Optionen unverändert.
- Eigentümerwechsel auf dem persistenten Datenträger bleibt bei Rollback bestehen. Vor Deployment Backup erstellen.

## V22.59 – Regressionsprüfung

- Versionsstand für die Regression der stabilen V22.58; keine funktionalen Änderungen.
- Historische Tests: 117 bestanden, 13 fehlgeschlagen; 7 von 9 JavaScript-Testdateien erfolgreich. Offene Abweichungen werden separat untersucht; keine Produktionsfreigabe.

## V22.58 – Schrittweise Docker-Härtung

- Start mit setpriv --no-new-privs verhindert zusätzliche Privilegien durch exec. UID, Gruppen, Datenträgerrechte, Uvicorn-Parameter und PostgreSQL-Verbindungslogik bleiben unverändert. Kein Wechsel auf Nicht-root in diesem Schritt.
- util-linux explizit installiert; keine neuen Environment-Variablen.

## V22.57 – Vorsichtige Datenbankoptimierung

- PostgreSQL-Pool verwirft bei erneuter Ausleihe seit mindestens 120 Sekunden ungenutzte oder als defekt markierte Verbindungen. Defekte Verbindungen werden nicht erneut eingelagert.
- Verbindungsadresse, psycopg-Verbindungsparameter, Dockerfile, Abhängigkeiten, Datenbankschema und Startlogik bleiben unverändert. Keine neuen Environment-Variablen.

## V22.56 – Ressourcen und Mehrbenutzerbetrieb

- Videoarbeitsplatz bleibt bei Abbruch des wartenden Tasks bis zum Ende der laufenden Operation reserviert. Wiederholte Abbrüche geben den Platz nicht vorzeitig frei. Bereits abgeschlossene Ergebnisse bleiben erhalten.
- Dockerfile, Datenbankcode, Upload-Schutz, Abhängigkeiten und Grenzwerte unverändert. Keine neuen Environment-Variablen.

## V22.55 – Upload-Schutz

- Basis: erfolgreich deployte V22.54. Frühe Anmeldung, Tarifprüfung und separate Upload-Slots für Medien, TikTok-Fotos und Migration; tatsächliche Request-Größe wird auch ohne Content-Length begrenzt.
- Migrationslimit des bestehenden Endpunkts (3 GiB) plus Multipart-Puffer erhalten. Andere API-Routen unverändert.
- Dockerfile, Datenbankcode, Abhängigkeiten und Startlogik unverändert. Keine neuen Environment-Variablen.

## V22.54 – Sitzungsprüfung für wartende Videoaufträge

- Basis: erfolgreich deployte V22.53. Nur erneute Sitzungs- und Tarifprüfung vor Videoverarbeitung aus V22.46 übernommen.
- Dockerfile, PostgreSQL-Code und Abhängigkeiten unverändert.
- Keine neue Environment-Variable.

## V22.53 – Deployment-Basistest

- Basis: V22.45 (Rollback laut Betreiber erfolgreich).
- Dockerfile, Datenbanklogik und Abhaengigkeiten unveraendert.
- Nur Versionsanzeige und PWA-Cache aktualisiert. Spaetere Haertungen sind nicht enthalten.

## V22.45 – OAuth-Sicherheit
- OAuth-State atomar per DELETE RETURNING konsumiert, um parallele Wiederverwendung zu verhindern.
- Lokale API-Sicherheitsprüfung mit getrennten Konten und 24 parallelen State-Zugriffen bestanden.
- Historische Regressionstests: 117 bestanden, 13 fehlgeschlagen (u. a. veraltete Testschemas und Berechtigungserwartungen); weitere Prüfung erforderlich.

## V22.44 – Oberflächenbereinigung

- Veraltete Free-Hinweise in der regulären Oberfläche ersetzt; temporärer Modus weiterhin gekennzeichnet.
- Texte für Medien, Veröffentlichung, Einrichtung und Produktseite gestrafft. Sicherheits- und Freigabehinweise bleiben erhalten.
- Keine neue Environment-Variable; keine Änderung an Abonnement-, Datenbank- oder Veröffentlichungslogik.

## V22.43 – Betriebswartung

- Lokale Bereinigung läuft auch bei pausierter Veröffentlichung; externe Token-Erneuerung bleibt pausiert.
- Fehler im Veröffentlichungszyklus blockieren die Wartung nicht.
- Abgelaufene Wiederherstellungscodes und unbestätigte E-Mail-Codes werden regelmäßig entfernt; bestätigte Adressen bleiben erhalten.
- Keine neue Environment-Variable.

## V22.42 – Dauerhafter Studio-Auftragsstatus

- Auftragskennung, Eigentümer, Status und Ergebnis-IDs in PostgreSQL/SQLite; sieben Tage Aufbewahrung.
- Unterbrochene Aufträge nach Neustart sichtbar, kein automatisches Wiederanlaufen.
- Keine neue Environment-Variable; Einzelworker bleibt Voraussetzung.

## V22.41 – Fehlerbehandlung

- Videoeditor akzeptiert wartende Aufträge; Statusabfragen können bei temporären Fehlern erneut erfolgen, ohne Export erneut zu starten.
- Fehlgeschlagene Wartungsoperationen werden nach fünf Minuten erneut versucht, erfolgreiche weiterhin täglich.

## V22.40 – Mehrbenutzerprüfung

- Ältere synchrone Videoexport-Route nutzt dieselbe begrenzte Studio-Warteschlange; HTTP-Fehler bleiben erhalten.
- Client-Abbruch gibt den laufenden Exportplatz nicht vorzeitig frei.
- Lokale Mehrbenutzerprüfung; keine Live-Lastmessung.

## V22.39 – Datenbankoptimierung

- Sieben zusätzliche Indizes für Scheduler, Statusabfragen, Medienreferenzen und Sitzungsbereinigung. Automatische Anlage beim Start; keine Datenlöschung.
- Transaktionsrollback auch bei Abbruch außerhalb gewöhnlicher Exceptions; beschädigte PostgreSQL-Verbindungen werden verworfen.
- Keine neuen Environment-Variablen. Indexaufbau kann beim ersten Start bestehende Tabellen kurz belasten. Live-Neon- und Lasttests offen.

## V22.38 – Faire Medienimporte

- Gemeinsame Importbegrenzung für reguläre Medienimporte und TikTok-Fotoimporte/-vorbereitung: ein Import je Kunde, zwei insgesamt im Cloud-Prozess (lokal vier).
- Bei Auslastung HTTP 429 mit Retry-After; Freigabe auch bei Fehlern. Keine neuen Umgebungsvariablen.
- Begrenzung greift nach Multipart-Parsing; keine dauerhafte Speicherquote oder verteilte Warteschlange.

## V22.37 – Video-Warteschlange

- Bis zu acht aktive Studioaufträge pro Webprozess, maximal einer je Benutzer; FIFO-Verarbeitung mit einem Arbeitsplatz.
- Tarifprüfung erneut vor Arbeitsbeginn; abgeschlossene Historie wird begrenzt, aktive Aufträge bleiben erhalten.
- Warteschlange bleibt im Arbeitsspeicher; Neustarts unterbrechen Aufträge.

## V22.36 – Systemüberwachung

- Inhaberstatus zeigt Linux-cgroup-v2-RAM, CPU relativ zum Containerlimit und Prozess-RSS an.
- Keine zusätzliche Abfrage oder Abhängigkeit; fehlende Messwerte werden als nicht verfügbar angezeigt.
- Keine neuen Konfigurationsvariablen.

## V22.35 – Browser und Mehrbenutzerbetrieb

- Adaptive Kalenderabfragen: 3 Sekunden bei aktiven Aufträgen, 15 Sekunden im Leerlauf, 30 Sekunden nach Fehlern; keine Abfragen offline oder im Hintergrund.
- Abbruch und Zeitlimit für Kalenderabfragen, Schutz vor veralteten Antworten und unnötigem Neurendern.
- Medienauswahl: asynchrone Bilddekodierung, keine Ansammlung freigegebener lokaler Video-URLs, veraltete Observer-Rückmeldungen ignorieren.
- Keine neuen Konfigurationsvariablen.

## V22.34 – Ressourcenverbrauch

- Begrenzte parallele Bilddekodierung in Cloud-Workern.
- TikTok-Fotoimport in Worker-Thread; frühere Verkleinerung vor EXIF und Farbkonvertierung.
- Keine neuen Konfigurationsvariablen.

## V22.33 – Plattformübergreifende Statusprüfung

- Faire Statusabfragen für TikTok und Facebook nach letzter Abfrage, einschließlich NULL-Werten.
- Fehlende Status-ID oder Verbindung erfordert manuelle Prüfung; TikTok-Inbox ist keine veröffentlichte Nachricht.
- Fehlertexte bereinigt, Medien-Join auf denselben Eigentümer begrenzt.

## V22.32 – Backup-Sicherheit

- PostgreSQL-Export mit konsistentem Transaktionssnapshot und ergänzten Tabellen.
- Speicherreserve, SQLite- und ZIP-Integritätsprüfung.
- SQLite-Import prüft leere Zielinstallation und Archivpfade; alte Sitzungen werden entfernt.
- Neon-Wiederherstellung weiterhin über Datenbankanbieter; ZIP ist kein nativer PostgreSQL-Dump.

## V22.31 – Persistenz-Sicherheitsprüfung
- Optionaler Startschutz für PostgreSQL, festen Schlüssel und persistenten Mount.
- Speicherstatus zeigt Produktionskonfiguration getrennt an.
- SQLite-Import akzeptiert aktuelle oder alte DB-Dateinamen; abweichender fest konfigurierter Schlüssel wird vor Import abgelehnt.

## V22.30 – Stripe: Rechnungszugriff und Berechtigungsabgleich (Sandbox)

- Kontogebundene Stripe-Rechnungs- und PDF-Links mit HTTPS-Allowlist.
- Negativer Zahlungsstatus entwertet den gespeicherten Prüfzeitpunkt bis zum erneuten Stripe-Abgleich.
- Eindeutige Webhook-Zuordnung und Inhaber-Sitzungen. Keine Live-Zahlungen oder eigenen Rechnungen.

## V22.29 – Datenschutz: Widerruf offener Löschanfragen und erweiterte Löschprüfung

- Passwortgeschütztes Zurückziehen vor Löschvorbereitung.
- Erweiterte Bestandsprüfung; keine automatische endgültige Löschung.

## V22.28 – Google / YouTube Production-Vorbereitung

- Separate optionale Google-OAuth-Origin, HTTPS-Prüfung vor State-Erstellung, Web-Callback-Hinweise und Freigabecheckliste.
- Starter-Hinweis in SETUP korrigiert.

## V22.27 – Meta Production-Vorbereitung

- Optionale separate OAuth-Origin für Facebook, Instagram Unified und Threads; ohne Konfiguration unveränderte Adressen.
- OAuth-State erst nach Prüfung der Konfiguration erzeugen; dieselbe Redirect-Adresse für State und Autorisierungslink verwenden.

## V22.26 – TikTok Production-Konfiguration

- Web-Callback und Medienpräfix in der Oberfläche verdeutlicht; URL-Konfiguration strenger validiert. Bestehende Provider-Adressen bleiben unverändert.
- Freigabecheckliste in SETUP.md ergänzt.

## V22.25 – Befristeter Prüfzugang

Inhaber kann reguläre aktive Benutzer für 14 Tage freischalten und widerrufen. Kein Zahlungsdatensatz; Abo-Pflicht für alle anderen bleibt bestehen.

## V22.23 – Öffentliche Produktwebseite

- Öffentliche Startseite mit Funktionsübersicht, Starter und Plattformstatus. App unter /login und /dashboard; bestehende Einladungs- und Zahlungsrücklinks bleiben kompatibel. PWA startet im App-Bereich.
- Anbieterinformationen nutzen vorhandene Kontaktkonfiguration; vollständiges Impressum und Freigaben sind noch zu prüfen.

## V22.22 – TikTok Direct Post: individuelle Freigabe und Videodauer

- Keine implizite Sichtbarkeitsauswahl für Direct Post.
- Je Planung maximal ein TikTok-Ziel; aktuelle Kontolimits werden vor dem Versand geprüft.
- Kontoname und maximale Videodauer in der Oberfläche.
- Bestehende OAuth-Konfiguration bleibt erhalten.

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

## V22.18 – Starter-Videoaufnahme
- Videoaufnahme auch im aktiven Starter-Abo freigegeben; Abo-Pflicht und serverseitige Upload-Prüfung bleiben aktiv.
- Kamerahinweise und Cache-Version aktualisiert. Keine neuen Render-Variablen.

## V22.17
- Verbindliche Abo-Prüfung, separater Kamera-Videotarif und UI-Sperren.

## V22.16 – Production-Vorbereitung

- Öffentliche Datenschutzseite: konkrete Google-/YouTube-Zugriffe, System-E-Mail und technische Dienstleister.
- YouTube-Nutzungsbedingungen und Google-Berechtigungsverwaltung verlinkt; Löschhinweise präzisiert.
- OAuth-Rückkehrseite mobiloptimiert, Rückkehrlink und No-Store für OAuth, Rechtstexte und App-Einstieg.
- Keine neuen Pflichtvariablen oder Freigabebehauptungen. Rechtstexte und vollständiger Löschprozess vor Production prüfen.

## V22.15 – Verbindungsmenüs

- Übersicht ohne technische Zusatzpanels, getrennte TikTok- und YouTube-Bereiche, weitere Plattformen separat.
- Responsive Kontokarten, Kontenzähler und kompakte Sicherheitshinweise. Keine neuen Render-Variablen.

## V22.14 – Plattformverbindungen

- Google-, TikTok- und Threads-Token-Erneuerungen prüfen Antwortdaten und schützen vor Überschreiben neuer Anmeldungen.
- Temporäre Netzwerkfehler verändern bei Kontoprüfung und ausgewählter Wartung den gespeicherten Status nicht.
- API-Fehlermeldungen bereinigen URLs und erkennbare Zugangsdaten. Keine neuen Render-Variablen.

## V22.13 – Systemrechte und Mandantentrennung

- Globale Konfiguration, Cloud-Steuerung, Render-Telegram-Zugang und Datenbankdiagnose nur für Inhaber-Admins.
- Cloud-Medienvorbereitung auf eigene Dateien beschränkt; globale Diagnose nur für Inhaber.
- Videovorschau für Inhaber-E-Mail-Sitzungen korrigiert, ohne die bestehende Sitzungsprüfung zu umgehen.
- Oberfläche an die Inhaberrechte angepasst; Tariflogik unverändert.

## V22.12 – Responsive Veröffentlichung

Flexible Plattform- und Zielkarten, größere Touch-Flächen, umbruchfähige Dateinamen und Schaltflächen, begrenzter scrollbarer Bestätigungsdialog und zugängliche Beschriftungen. Keine neuen Render-Variablen.

## V22.11 – Veröffentlichungswarteschlange

Fällige Aufträge werden in Seiten zu 100 gelesen. Blockierte Serienkarten verbrauchen kein Versandkontingent mehr; maximal 100 tatsächliche Übernahmen pro Durchlauf. Cloud-Freigabe wird vor jeder weiteren Übernahme geprüft. Wecksignal während eines Durchlaufs bleibt bis zum nächsten Durchlauf erhalten. Keine neuen Render-Variablen.

## V22.10 – Videoexport und Ressourcen

Medienprüfungen teilen sich das vorhandene Encoder-Limit; hohe Bildraten werden vor aufwendigen Studiofiltern auf 25 fps normalisiert. Export meldet Encoder-Wartezeit und Finalisierung; Fehlerdiagnose liest maximal 64 KiB. Keine neuen Render-Variablen.

## V22.09 – Videovorschau und Spulen

Bei laufendem Seek bleibt nur das neueste Sprungziel vorgemerkt; schnelle Sprünge werden kumuliert. Zeitregler reagiert sofort, alte Medien und Sitzungen werden verworfen. Vorschauformat explizit proportional im Desktop- und Mobil-Layout. Keine neuen Render-Variablen.

## V22.08 – Kameravorschau und schlankes Deployment

Kamerabild startet vor Mikrofonfreigabe; veraltete Wiedergabefehler werden unterdrückt. Canvas-Aufnahme begrenzt Zeichenvorgänge bei hoher Kamerabildrate auf ungefähr 30 FPS; bei Fehler beim Hinzufügen der Tonspur wird die Canvas-Videospur freigegeben. Tests werden separat ausgeliefert; keine Änderung an Render-Variablen oder Tarifen.

## V22.04 – Passwortwiederherstellung

Inhaber kann für aktive reguläre Kunden nach Identitätsprüfung einen 30 Minuten gültigen Einmalcode erzeugen. Nur SHA-256-Hash gespeichert; atomarer Verbrauch, Sitzungswiderruf, Anfragelimit. Kein automatischer E-Mail-Versand; Admin-Konten bleiben beim bestehenden Wiederherstellungsverfahren.

## V22.03 – Kundenregistrierung

Registrierungsansicht berücksichtigt die vorhandene serverseitige Einstellung `OPEN_SIGNUP=true` (optional; ohne Einstellung weiterhin Einladung erforderlich). Passwortbestätigung, Eingabeprüfung und gemeinsame Sperre für manuelle Anmeldewege. Registrierung erstellt kein kostenpflichtiges Abo. Bestehende Stripe- und Berechtigungslogik unverändert.

## V22.02 – Automatische Zugangsaktualisierung

- Sichtbare angemeldete Sitzungen prüfen den serverseitigen Zugang alle 60 Sekunden sowie bei Fokus, Sichtbarkeit und Wiederverbindung (mindestens 10 Sekunden Abstand). Keine Stripe-Abgleichs- oder Zahlungsanforderungen im Hintergrund. Zeitlimit 15 Sekunden; alte Sitzungen und konkurrierende manuelle Abfragen werden berücksichtigt.

## V22.01 – Aktualisierung des Starter-Zugangs

- Nach Stripe-Abgleich wird der serverseitige Berechtigungsstatus erneut geladen und sowohl im Zugangshinweis als auch im Abo-Menü angezeigt. Alte Sitzungen und entfernte Ansichten werden ignoriert. Portal-Rückkehr führt zur Statusprüfung. Keine automatische Wiederholung von Zahlungsvorgängen.

## V22.00 – Starter-Zugangsstatus

- Vierstellige Versionsnummer. Sichtbarer Hinweis bei fehlendem Zugang, deaktivierter Testprüfung oder nicht abrufbarem Status; Abonnementverwaltung und manuelle Aktualisierung. Keine Änderung der serverseitigen Berechtigungen.

## V21.99.5 – Serverseitige Starter-Berechtigungen

- Zusätzliche Tarifprüfung für Medienanalyse, Instagram-Konvertierung, Plattformdiagnose, Verbindungsaktualisierung, Storykit-Aktionen, Medienumbenennung und manuellen Scheduler-Start. OAuth-Rückkehr prüft erneut Kontostatus und Tarif vor dem Token-Austausch.
- Eigene Originaldateien, Löschung, Abmeldung, Verbindungen trennen und geplante Jobs abbrechen bleiben ohne Abo erreichbar. Historische Tarifdaten und Sandbox-Schalter bleiben bestehen.

## V21.99.4 – Abonnement-Zugangsschutz

- Ungültige gespeicherte Stripe-Zahlungsdaten führen zur Sperre statt zu einem Serverfehler; Zeitstempel, Ablaufdatum und Kundenkennung werden geprüft. Bestehende Sandbox-Schalter und historische Tarife bleiben unverändert.

## V21.99.3 – Anmelde- und Registrierungslimits

- Prozesslokale, zeitlich begrenzte IP-Anfragelimits vor der Passwortableitung: 20 Anmeldungen bzw. 8 Registrierungen pro 5 Minuten, HTTP 429 mit Retry-After. Begrenzter Speicher, keine dauerhafte Kontosperre.
- Kein verteilter Schutz; korrekte vertrauenswürdige Proxy-Konfiguration erforderlich. Starter, Stripe, Logo und Production-Freigaben unverändert.

## V21.99.2 – Sitzungs- und Anmeldeschutz

- Einheitliche Passwortableitung auch bei unbekannten oder deaktivierten Konten, um offensichtliche Timing-Unterschiede zu reduzieren. Kein Brute-Force-Limit.
- Logout widerruft aktuelle und gespeicherte Sitzungen in einer Transaktion und ausschließlich für den jeweiligen Kontoinhaber.
- Logo, Starter, Stripe und Production-Freigaben unverändert.

## V21.99.1 – Offizielles Logo

- Originalmotiv des Inhabers für Login, Navigation, Rechtstexte, Favicon und PWA-Icons. Maskable-Version mit Sicherheitsrand.
- Cache-Version aktualisiert. Keine Änderung der Production-Freigaben oder Abos.

## V21.99 – Registrierung und Sitzungsstabilität

- Anmeldung prüft Passwort-Hash, Kontostatus und Rolle erneut atomar vor der Sitzungserstellung.
- Registrierung behandelt gleichzeitige Anmeldungen derselben E-Mail als Konflikt und weist reine Leerzeichen als Namen ab.
- Starter, Stripe, Studio und Production-Freigaben unverändert.

## V21.98 – Exportstart und Verbindungsabbruch

- Browser erzeugt eine zufällige Exportkennung vor dem Start. Bei unklarer Startantwort wird der bekannte Auftrag abgefragt, ohne erneut einen Export zu starten.
- Server verhindert die Wiederverwendung einer noch gespeicherten Kennung; Status bleibt benutzergebunden. Keine dauerhafte Auftragsdatenbank, Wiederherstellung nur innerhalb derselben Seite und desselben Serverprozesses.
- Studio-Layout und Starter-Tarif unverändert.

## V21.97 – Studio-Arbeitsfläche

- Desktop ab 1200 px: größere Vorschau, Werkzeugleiste oberhalb und geöffnetes Werkzeugpanel neben dem Video. Mobile Anordnung bleibt erhalten.
- Kameravorschau und Aufnahmezeit auf Desktop größer; kompaktere Optionen weiterhin im Sucher.
- Größere Zeitleisten-Bedienelemente, klarere Bezeichnungen für Einpassen/Ausfüllen, lesbarere Medienkarten. Keine Änderung der Exportgeometrie oder Tarife.

## V21.96 – Exportstatus und Wiederherstellung

- Gemeinsame Videoexport-Sperre auch im erweiterten Editor. Bekannte Aufträge nach temporären Statusfehlern weiter abfragen statt erneut starten.
- Sitzungsprüfung nach Wartezeiten und Aktualisierung; monotone Fortschrittsanzeige, verständlicher Hinweis bei erfolgreichem Export mit fehlgeschlagener Mediathek-Aktualisierung.
- Auftragswiederaufnahme nur in derselben Browserseite, keine automatische Wiederholung des Start-POST.

## V21.95 – Textgestaltung

- Textvorschau berücksichtigt vertikale Export-Sicherheitsränder anhand der sichtbaren Boxhöhe und Mindestschriftgrößen.
- Ziehen beginnt an der sichtbaren Position; veraltete Gesten nach Medien-, Ebenen- oder Sitzungswechsel werden verworfen.
- Schriftumbruch und sehr lange Texte bleiben Browser-Annäherungen.

## V21.94 – Hintergrundvorschau

- Weichgezeichneter Hintergrund aus bereits geladenem Medium, ohne zweiten Videostream; Canvas maximal 320 Pixel Kantenlänge. Aktualisierung über vorhandene Wiedergabeereignisse.
- Farblooks näher an Exportparametern, weiterhin CSS-Annäherung. Keine Änderungen an Export, Tarifen oder Stripe.
- Echte Browser- und Mobiltests stehen aus.

## V21.93 – Vorschau und Exportgeometrie

- Seitenverhältnis explizit am Vorschaucontainer setzen. Drehung um 90/270 Grad berücksichtigt vertauschte Abmessungen; Spiegelung nach Drehung wie im Export.
- Textgröße relativ zur Ausgabebreite, horizontale Begrenzung analog zum Export. Browser-Schriftarten, vertikale Begrenzung, Blur und Farbfilter bleiben Annäherungen.
- Keine Tarifänderung. Echte Browsertests stehen aus.

## V21.92 – Video-Zeitleiste

- Einheitliche Sprunglogik für Schieberegler, Tasten und Tastatur; Prüfung von Medium, Sitzung und Dauer.
- Kurze Videos erhalten die tatsächliche Reglerlänge. Ausstehende Sprünge bei Medienwechsel, Abbruch oder Fokusverlust verwerfen.
- Keine Änderung an Tarifen oder Exportqualität. Echte Browser- und Mobiltests stehen aus.

## V21.91 – Kamera: längere Aufnahmen

- Weiches Aufnahmelimit von 256 MiB mit regulärem Abschluss und Vorschau; letzte Datenblöcke bleiben erhalten.
- Veraltete Recorder-Daten werden ignoriert, doppelte Aufnahmestarts nach Countdown abgefangen.
- Referenzen auf Videoblöcke nach Erstellung der Vorschau bzw. bei Aufnahmefehler freigeben. Kein garantiertes RAM-Limit; echte Geräte noch zu testen.

## V21.90 – Kamera und Ton

- Mikrofon: bevorzugte Echounterdrückung, Rauschunterdrückung und automatische Pegelregelung; Rückfall auf bisherige Einstellungen bei nicht erfüllbaren Bedingungen. Gerätewahl bleibt erhalten.
- Fehler beim Erstellen des Aufnahme-Canvas werden abgefangen; erzeugte Spuren werden bei fehlender Videospur beendet.
- Keine Änderung an Stripe oder Tarifen. Hardware- und Synchronisationstests stehen aus.

## V21.89 – Temporäre Dateien

- Zeitgesteuerte Bereinigung löscht nur bekannte temporäre Exporte ab 48 Stunden; frische und unbekannte Dateien bleiben erhalten.
- Snapshot-Verzeichnisse mit neueren Inhalten sowie symbolische Links werden übersprungen. Telegram-Cache behält die 14-Tage-Frist.
- Keine Änderung an Stripe, Tarifen oder Originalmedien. Altersgrenze ist kein vollständiger prozessübergreifender Aktivitätsschutz.

## V21.88 – Stripe-Standardportal

- Automatische Ermittlung der aktiven Standardkonfiguration ohne zusätzliche Render-Variable.
- Explizite Portal-ID bleibt optional; Tarifwechsel bleiben gesperrt und Konfiguration wird vor jeder Portalsitzung geprüft.
- Sandbox bleibt aktiv; keine Änderung an Preisen oder Webhooks.

## V21.87 – Starter Edition

- Starter als einziger buchbarer Tarif; reguläre Funktionen inklusive erweiterter Videobearbeitung.
- Pro, Business, Tarifwechsel und LinkedIn zurückgestellt; Integrationscode bleibt erhalten.
- Kundenverwaltung auf Inhaber beschränkt; geplante LinkedIn-Aufträge werden zur Überprüfung markiert.
- Stripe-Sandbox: Kundenportal benötigt STRIPE_STARTER_PORTAL_CONFIGURATION (ohne Tarifwechsel).
- 108 lokale Python-Tests erfolgreich; Live-Stripe-, Neon- und Render-Tests stehen aus.

## V21.86 – Gleichzeitige Medienaktionen

- Transaktionsgebundene Schreibsperren auf Medien vor Löschung und vor neuen Referenzen in Beitragsplanung, Kalender, Entwürfen und Planänderungen.
- TikTok-Bilderreihen werden vollständig einbezogen; Sperren werden in stabiler ID-Reihenfolge erworben.
- Fehlende oder fremde Medien werden bei der erneuten Prüfung mit HTTP 409 abgewiesen.
- Zwei zusätzliche SQLite-Tests; keine Live-PostgreSQL-Prüfung. Keine umfassende Sperre für Backup-Importe oder Dateisystemoperationen. Vierer-Serien bleiben einzeln transaktioniert.

## V21.85 – Löschschutz der Mediathek

- TikTok-Bilderreihen im eigenen Arbeitsbereich werden auf gültige JSON-Listen geprüft; fehlerhafte Altdaten verhindern das Löschen.
- Gemeinsam referenzierte physische Originaldateien bleiben erhalten.
- Dateisystemfehler nach erfolgreichem Löschen des Datenbankeintrags werden separat gemeldet.
- 104 lokale Python-Tests erfolgreich, darunter drei neue Löschschutztests. Keine Live-Render- oder PostgreSQL-Tests; kein transaktionsübergreifender Schutz vor gleichzeitig neu angelegten Referenzen.

## V21.84 – Systemdiagnose

- Administratoren sehen den letzten Beginn des Scheduler-Durchlaufs und den letzten beobachteten Zustand der drei Veröffentlichungsschritte.
- Freier Dateisystemspeicher als Diagnose, keine Aussage über Persistenz.
- Keine Zugangsdaten oder Ausnahmeinhalte in der neuen Diagnose; Prozesszustand nicht dauerhaft gespeichert.
- 101 Python-Tests erfolgreich; kein Live-Render-Test.

## V21.83 – Veröffentlichungsstabilität

- Unterbrochene laufende Veröffentlichungen werden bei geordnetem Abbruch als prüfbedürftig markiert; keine automatische Wiederholung unklarer Veröffentlichungen.
- Fortschrittsanzeige wird auch bei Fehlern und Abbruch bereinigt.
- TikTok- und Facebook-Bestätigungen werden vor neuen Veröffentlichungen geprüft; Fehler einzelner Scheduler-Schritte blockieren nicht automatisch die anderen Schritte.
- 99 lokale Python-Tests erfolgreich, einschließlich drei neuer Scheduler-Tests. Kein Live-Plattform- oder Neon-Test.

## V21.82 – Upload-Stabilität
- Gemeinsamer XHR-Medienupload: parallele Übertragungen blockieren, unbestätigte Antworten und Abbrüche eindeutig melden, keine automatische Wiederholung.
- Fortschrittsanzeige vor alten Timern schützen; Batch-Uploads bei Anmeldungswechsel stoppen.
- Keine Änderungen an Stripe oder Tarifen.

## V21.81 – Entwurfsschutz
- Warnung bei ungespeicherten Publisher-Änderungen vor Neuladen und Ersetzen eines Entwurfs.
- Gleichzeitige Speicher- und Öffnungsvorgänge begrenzt; spätere Änderungen bleiben als ungespeichert erkennbar.
- Kein automatisches Speichern und keine automatische Veröffentlichung.

## V21.80 – Mobile Dialoge

- Mobile Dialoge auf dynamische Bildschirmhöhe und Sicherheitsabstände begrenzen; Eingaben und Schaltflächen innerhalb der Dialogbreite halten.
- Medienauswahl: flexible Kartenbreite, umbruchfähige Auswahltexte und zugängliche Fußleiste; bei geringer Bildschirmhöhe Fußleiste nicht fixieren.
- Keine Änderungen an Tarifen, Stripe oder Backend-Logik.

## V21.79 – Verbindungsstabilität

- Zentrale JSON-API: ausgewählte lesende Anfragen bei Netzwerkfehlern oder HTTP 502/503/504 einmal nach 700 ms wiederholen; keine automatische Wiederholung schreibender Anfragen oder Backups.
- Bei unterbrochenen Schreibvorgängen auf möglicherweise bereits erfolgte Ausführung hinweisen. Ungültige JSON-Antworten nicht mehr als Erfolg behandeln.
- Veraltete API-Antworten nach Anmeldungswechsel verwerfen. Online-/Offline-Hinweise ohne automatisches Neuladen oder Verändern von Entwürfen.
- 96 Python-Tests und 16 Node-Testfälle (davon 8 neue Netzwerkfälle) erfolgreich. JavaScript-Syntax einschließlich Inline-Skripte geprüft. Reale Mobilfunk-/Render-Tests offen; direkte Fetch-Aufrufe außerhalb der zentralen API bleiben unverändert.

## V21.78 – Video-Ressourcen

- Kamera-Konvertierung, Importkompression und Bild-zu-Video: FFmpeg-Threadlimit auch für Encoder anwenden; Filterthreads im Cloud-Modus begrenzen.
- Älteren direkten Studioexport in einen Worker auslagern, damit die API nicht durch synchrone Arbeit blockiert wird.
- 96 Python-Tests und alle vorhandenen JavaScript-Tests erfolgreich; tatsächlicher RAM-Verbrauch auf Render noch nicht gemessen.

## V21.77 – Live-Vorschau

- Doppelte Vorschauanfragen für dieselbe Quelle und Anmeldung unterdrücken, ohne Zeitleiste zurückzusetzen.
- Veraltete Antworten nach Medien- oder Anmeldungswechsel verwerfen; fehlgeschlagene Anfragen erneut zulassen.
- 94 Python-Tests und vier neue simulierte Vorschautests erfolgreich. Echte Browser- und Render-Tests offen.

## V21.76 – Backup-Zugriffsschutz

- Vollständige Sicherungen und Migrationsimporte ausschließlich für die Inhaber-Anmeldung (ADMIN_TOKEN oder zugehörige Sitzung); normale Administratorrollen erhalten keinen Zugriff.
- Backup-Erstellung pro Serverprozess serialisiert; parallele Anfragen erhalten einen verständlichen Konflikthinweis. Sperre wird auch bei Fehlern freigegeben.
- Bedienoberfläche zeigt Backup/Wiederherstellung nur dem Inhaber. 94 Python-Tests erfolgreich, PostgreSQL- und Wiederherstellungspraxistest offen.

## V21.75 – Medienimport & Dateiprüfung

- MP4-Import und konvertierte Videos vor Speicherung auf lesbare Videospur prüfen; Audio-only und falsche MP4-Signaturen ablehnen.
- Leere Dateien und Verzeichnisse in der Mediathek als fehlend markieren.
- 92 lokale Python-Tests erfolgreich. Keine Änderungen an Stripe, Tarifrechten oder KI.
- Metadatenprüfung ist keine vollständige Dekodierung; Render-Praxistest offen.

## V21.74 – Exportprüfung

- Videodauer anhand der Videospur statt der längeren Container-/Audiodauer bestimmen, sofern FFprobe verfügbar ist.
- Fehlende oder leere Original- und Hintergrundtondateien früh erkennen.
- Vor Registrierung eines Studioexports Auflösung, Videodauer und Vorhandensein der erwarteten Tonspur prüfen; fehlerhafte Ausgaben entfernen.
- 91 Python-Tests erfolgreich, einschließlich tatsächlichem MP4 mit längerer Tonspur. Keine neuen Tarif- oder KI-Funktionen.

## V21.73 – Kamera & Aufnahmestabilität

- Aufnahmebereinigung idempotent; alte Recorder-Ereignisse verändern keine neuere Aufnahme. Foto-Callbacks prüfen die Kamerageneration vor Zustandsänderungen. Bei Kameraabbruch wird eine ausstehende Fotokonvertierung freigegeben.
- Leere Aufnahmen und Fehler beim Stoppen werden gemeldet. Aufnahme-Timer und Zeichen-Callbacks werden freigegeben.
- 90 Python-Tests aus dem vorherigen Prüflauf, bestehende JavaScript-Funktionstests und Syntaxprüfungen erfolgreich. Kein echter Kamerahardwaretest; neue Recorder-Rennbedingungen noch nicht separat automatisiert getestet.
- Stripe, Tarifrechte und KI-Status unverändert.

## V21.72 – Sitzungsschutz für Videovorschauen

- Neue verschlüsselte Vorschautickets sind an die ausstellende Anmeldung und das einzelne Medium gebunden. Jeder neue Abruf (auch HTTP Range) prüft die Sitzung und den aktiven Kontostatus.
- Alte V1-Tickets werden abgelehnt; nach dem Update Medium erneut öffnen. Direkt per ADMIN_TOKEN ausgestellte Inhabertickets sind an den aktuellen Schlüssel gebunden und laufen nach zwei Stunden ab; sie sind nicht durch gewöhnlichen Logout widerrufbar. Bereits ausgelieferte Daten oder laufende Antworten können nicht zurückgerufen werden.
- 90 Python-Tests erfolgreich, einschließlich HTTP Range, Manipulation, Ablauf, Kontodeaktivierung und Sitzungswiderruf. PostgreSQL-/Render-Praxistest offen. Pro Abruf entsteht eine zusätzliche Sitzungsabfrage.
- Keine Änderung an Stripe, Tarifrechten, KI-Status oder Social-Media-Anbindungen.

## V21.71 – Kontosicherheit

- Passwortwechsel beendet andere Sitzungen, behält die aktuelle Sitzung. Gleichzeitige Passwortänderungen werden abgefangen.
- Einladungscodes werden beim Verbrauch atomar geprüft. Logout widerruft gespeicherte Sitzungen nur für das eigene Konto.
- Administratoren können sich nicht selbst herabstufen; Rollenänderungen widerrufen betroffene Sitzungen.
- Versionsanzeige und Service-Worker-Cache aktualisiert. Keine neuen Variablen. Stripe, Tarife und KI-Status unverändert.
- Lokale SQLite-Tests; PostgreSQL- und Browser-Praxistests offen. Vorschautickets bleiben bis zu ihrem Ablauf gültig.

## V21.70 – Speicherdiagnose & Backup

- Medienpersistenz getrennt von Datenbankpersistenz anzeigen; PostgreSQL allein bedeutet keine dauerhaften Uploads.
- Fehlende und leere Medien sowie Verzeichnisse und symbolische Links nicht als vorhandene Mediendateien zählen.
- Backup überspringt und meldet auch leere oder ungültig benannte Mediendateien; keine Löschung.
- 88 Python-Tests erfolgreich, einschließlich zwei neuer Speicherdiagnosetests. Praktische Persistenz- und Wiederherstellungstests offen.
- Keine KI-, Tarif- oder Zahlungsänderungen.

## V21.69 – Mediathek & Zugriffsschutz

- Gleichzeitige Vorschauanfragen für dieselbe Datei erzeugen pro Prozess nur ein Vorschaubild; leere und veraltete Vorschaudateien werden erneuert. Fehlende Originale liefern 404. Video-Standbilder ab Beginn statt festem Sprung um 0,2 Sekunden.
- Private Medien, Downloads und Vorschaubilder mit no-store und nosniff. Service Worker löscht nur eigene alte Shell-Caches.
- 86 Python-Tests und vorhandene Node-Tests erfolgreich. Keine Änderungen an KI, Tarifen, Stripe oder Plattformen. Kein Live-Render-Test.

## V21.68 – Release-Stabilität

- Geplante Veröffentlichungen beim atomaren Start erneut auf Fälligkeit und Retry-Zeit prüfen; nach erfolgreichem Claim aktuelle Jobdaten lesen.
- Terminänderungen bei gleichzeitigem Veröffentlichungsstart nicht fälschlich als erfolgreich melden; alte Retry-Zeit beim Bearbeiten zurücksetzen.
- Medien, TikTok-Fotolisten, Zielkonten, Statusabfragen und Reihenfolgeprüfungen im Scheduler auf den jeweiligen Eigentümer beschränken.
- 85 Python-Tests, 14 Untertests und bestehende JavaScript-Tests erfolgreich. Keine Live-Veröffentlichung, kein PostgreSQL-Integrationstest. Neustartbehandlung bleibt konservativ: unklare Sendungen manuell prüfen.
- Keine KI-, Tarif-, Stripe- oder UI-Erweiterungen.

## V21.67 – Release Preparation

- Experimentelle Smart-Edit-, externe Spracherkennungs-, KI-Clipbewertungs- und KI-Beitragstextfunktionen aus der Oberfläche entfernt; die drei externen KI-Endpunkte sind nicht mehr registriert. Keine OpenAI-Anfragen aus dem Release-Code, auch bei vorhandenem Schlüssel.
- Browserbasierte Gesichtsausrichtung zurückgestellt; manuelle Ausschnittpositionierung bleibt. Manuelle Untertitel/SRT, lokale zeitbasierte Clipvorschläge, Pausenentfernung, technische Medienanalyse und Teleprompter bleiben verfügbar.
- Ursprüngliche V21.66 als separates Entwicklungsarchiv behalten. Keine Änderung an Stripe, Tarifen, Datenbank oder Veröffentlichung.
- 84 Python-Tests und 14 Untertests erfolgreich; alle vorhandenen JavaScript-Testdateien und Syntaxprüfungen erfolgreich (Smart-Edit-Tests verbleiben im Archiv). Browser-/Geräte-/Live-Plattformtests ausstehend.

## V21.66 – Smart Edit (erste lokale Effekt-Engine)

- Textakzente anhand einer deutschen Schlüsselwortliste aus vorhandenen Untertiteln, Intensität und freie Farbe. Normale Studio-Texte mit kurzer Animation, bearbeitbar und im regulären Export enthalten.
- Hook und Beitragstext als Originaltextauszüge, einfache Hashtags. Kein zusätzlicher API-Aufruf; Spracherkennung weiterhin wie bisher.
- 82 Python-Tests, 6 neue Smart-Edit-Assertions; Browser- und echter Exporttest der neuen Bedienung offen. Keine Änderung an Tarifen oder Stripe.

## V21.65 – KI-Beitragstexte

- Optionale KI-Erstellung von Titel, Begleittext und Hashtags aus eigenem Text oder Untertiteln, mit Plattformwahl und ausdrücklicher Zustimmung.
- Ergebnisse editierbar, kopierbar und in den Veröffentlichungs-Begleittext übertragbar. Keine automatische Veröffentlichung oder Medienzuordnung.
- Vorhandene KI-Konfiguration und Tarifprüfung wiederverwendet; keine neuen Variablen oder Abhängigkeiten.
- 82 Python-Tests erfolgreich, JavaScript-Syntax geprüft. Live-API und Browserablauf noch nicht getestet.

## V21.64 – Optionale KI-Clipbewertung

- Bis zu zwölf lokal vorgeschlagene Ausschnitte optional anhand ihrer Untertitel inhaltlich bewerten und sortieren. KI-Titel und Begründungen; keine Reichweitenprognose.
- Nur nach Zustimmung externe Textübertragung, bestehender OPENAI_API_KEY, optional OPENAI_CLIP_MODEL (Standard gpt-4o-mini). Keine automatische Veröffentlichung.
- Validierte Kandidaten-IDs; Schnittzeiten bleiben lokal unverändert. Lokale Suche bleibt verfügbar. Echte API- und Browsertests stehen aus.

## V21.63 – Flexible Bildausschnitte

- Horizontale und vertikale Ausrichtung im bestehenden Formatmenü, neutraler Mittelpunkt als Standard.
- Vorschau und Export übernehmen den Ausschnitt bei statischem Cover ohne Drehung/Spiegelung.
- Optionale lokale Gesichtsausrichtung auf einem Einzelbild, ausschließlich bei Browsern mit FaceDetector. Kein kontinuierliches Tracking.
- Keine neuen Abhängigkeiten oder Tarifänderungen. Browser- und Hardwaretest offen.

## V21.62 – Intelligente Clip-Auswahl

- Lokale Rangfolge nach Satzzeichen, Pausen und Ziellänge; keine semantische KI oder Viralitätsbewertung. Titel aus Textanfängen.
- Clipkarten mit zeitlich begrenzter Vorschau und manueller Übernahme.
- Separater Untertitel-Export berücksichtigt gewählten Schnitt und verschiebt Untertitelzeiten; andere Studioeffekte bleiben separat.
- 76 Python-Tests und 13 JS-Assertions bestanden. Neuer Exportpfad und Browserbedienung noch praktisch zu testen. Keine neuen Variablen oder Tarifänderungen.

## V21.61 – Ausschnittvorschläge

- Lokale Gruppierung vorhandener Untertitel nach Zeitabständen mit Zielcliplängen 15/30/60 Sekunden. Keine semantische KI-Bewertung.
- Vorschlag übernimmt Start und Länge in den bestehenden Studio-Schnitt; Export erfolgt bewusst manuell. Keine zusätzlichen API-Aufrufe.
- Vorhandene Studio-Texte bleiben relativ zum Ausschnitt; Hinweis vor Änderung. Untertitel bleiben separate Exportfunktion.
- 76 Python-Tests und sechs neue JS-Assertions erfolgreich. Browsertest offen.

## V21.60 – Teleprompter & intelligente Bearbeitung

- Textlauf: erneuter Start am Ende, zusätzlicher Scrollraum, Layout anhand der Kamerawerkzeuge, direkter Zugang zum Sprechertext.
- Vorhandene Untertitel- und Pausenentfernungsfunktionen im gemeinsamen Studio wieder zugänglich. Untertitelvorschau, Medienwechsel-Schutz, weißer Standardstil, explizite Zustimmung zur externen Transkription.
- Pausenerkennung behandelt FFmpeg-Fehler und vollständig stille Abschnitte besser.
- Separate Exporte aus dem Original; keine kombinierte Effekt-Pipeline. Keine neuen Tarifrechte. KI-Clipauswahl, Sprecherverfolgung, Titel und Hashtags noch nicht implementiert.

## V21.59 – Kamera-Teleprompter

- Optionaler Sprechertext im Kamerabild, Start/Pause, Anfang, Lesetempo, Schriftgröße, Farbe, Hintergrunddeckkraft und Position.
- Automatischer Start nach Countdown und erfolgreichem Aufnahmestart. Text bleibt lokal im aktuellen Seitenzustand und wird nicht in die Aufnahme gezeichnet.
- Automatisches Pausieren bei verborgenem Tab, Optionen, Aufnahmeende und Kameraschließung. Kein neuer API-Schlüssel, keine Tarifänderung.
- 76 Python-Tests sowie Kamera-, Bild- und Teleprompter-JS-Tests erfolgreich. Reale Browser-/Hardwareprüfung offen.

## V21.58 – Medienanalyse

- Automatische Tonspur-Erkennung und Videometadaten im bestehenden Kreativstudio.
- Lokale FFprobe-Analyse mit Zeitlimit und maximal einer parallelen Analyse; keine KI-Dienste.
- Tonspur vorhanden bedeutet nicht zwingend hörbarer Ton. Fehler werden als unbekannt angezeigt.
- 76 Python-Tests erfolgreich, inklusive echter MP4-Dateien mit/ohne Ton; bestehende Kamera- und Bild-JS-Tests erfolgreich. Browser-/Render-Praxistest offen.

## V21.57 – Intelligente Mikrofonauswahl

- Automatisch bekannte physische Mikrofone bevorzugen; zuletzt erfolgreich verbundenes physisches Gerät merken. Virtuelle Geräte bleiben manuell auswählbar.
- Mikrofon separat von Kamera öffnen, Geräte nach Freigabe prüfen, aktive Quelle in Vorschau anzeigen. Explizite Wahl bei Fehler nicht heimlich ersetzen. Ohne Ton bleibt möglich.
- Auswahltests mit simulierten Geräten; keine Messung tatsächlicher Klangqualität oder Hardwaretests. Tariflogik unverändert.

## V21.56 – Intelligente Kameraauswahl

- Desktop bevorzugt bekannte nicht-virtuelle Kameras; OBS bleibt explizit auswählbar.
- Nach Berechtigungsfreigabe Geräte erneut prüfen; zuletzt bildbereite Kamera lokal merken.
- Aufnahme erst nach empfangenem Videobild freigeben; nach sechs Sekunden ohne Bild verständlicher Hinweis. Keine Erkennung rein schwarzer Bilder.
- Mobile Gerätewahl und Tariflogik unverändert; echte Webcam/OBS noch praktisch testen.

## V21.55 – Webcam-Erkennung

- Desktop-Standardkamera ohne mobile FacingMode-Vorgabe. Qualitäts-Fallback behält explizit gewählte Kamera. Mikrofon-Fallback mit sichtbarer Warnung.
- Geräteliste nach Freigabe aktualisieren; Geräte suchen auch vor Kamerastart sichtbar. Leere Gerätekennungen nicht als Auswahl darstellen.
- Auswahl einer Webcam startet Vorschau; verständliche Browserfehler und Abbruchschutz.
- Hardwaretests offen; keine Änderungen an Stripe oder Tarifen.

## V21.54 – Kamera Start & Aufnahme Fix

- Kamera- und Mikrofonwahl vor Start wieder sichtbar; dieselben Einstellungen wandern in die Live-Vorschau.
- Kamerastart wartet nicht mehr auf Wiedergabe oder Geräteliste; Abbruch setzt Startsperre zurück.
- Hardware-Fokus blockiert Auslöser und Kamerawechsel nicht mehr.
- Berechtigungsfehler werden angezeigt; Start abbrechbar.
- 49 bestehende Kamera-Testfälle erfolgreich. Browsertest durch Umgebung blockiert.

## V21.53 – Kamera Fokus & Ton

- Antippen der Vorschau fordert bei unterstützten Kameras Punktfokus an; Koordinaten berücksichtigen Zuschnitt, Spiegelung, Drehung und Zoom. Anzeige bestätigt nur die Anfrage, nicht die tatsächliche Schärfe.
- Bei fehlgeschlagener Mikrofonwahl zunächst Standardmikrofon versuchen, bevor ohne Ton gestartet wird.
- Nur aktive, eingeschaltete Mikrofonspuren aufnehmen; Hinweis bei fehlender Spur. Fehlerhafte Recorder-Aufnahmen nicht als fertige Aufnahme anzeigen.
- 74 Python-Tests und 49 Kamera-Testfälle erfolgreich; keine reale Hardwareprüfung. Keine Änderung an Tarifen oder Stripe.

## V21.52 – Kamera Live Plus

- Digitaler Zoom 1–3× im Sucher; identische Skalierung im Aufnahme-Canvas.
- Individuelle Helligkeit, Kontrast und Farbstärke statt fertiger Looks.
- Geräteabhängige Taschenlampe, Belichtung und Einzelfokus; nur bei gemeldeter Unterstützung sichtbar.
- Bildberechnung bei neuen Kameraframes statt starrem Intervall, mit Intervall-Fallback.
- HD/Full HD bleiben erhalten. Kein 4K, kein punktgenauer Touch-Fokus, keine neue Stabilisierung.
- Keine Tarif- oder Stripe-Änderung. 74 Python-Tests erfolgreich, 38 Kamera-Testfälle; Browsernavigation durch Testumgebung blockiert, echte Hardware ungetestet.

## V21.51 – Kamera-Sucher & Mikrofonstatus

- Kamera-Werkzeuge, Moduswahl und Auslöser direkt im Sucher; kompaktes scrollbares Optionsfenster, Teil des Livebilds bleibt sichtbar.
- Mikrofonstatus und optionaler lokaler Web-Audio-Pegel ohne Lautsprecher-Monitoring; Pegel wird beim Schließen freigegeben.
- Aufnahme blendet nicht benötigte Bedienelemente aus. Keine Änderungen an Tarifrechten, Stripe oder Backend.
- 74 Python-Tests, 34 Kamerageometrie-/Qualitätstests, 2 Bildgestaltungstests und 24 simulierte Browser-Format-/Theme-/Breitentests. Reale Geräte und hörbare Mikrofonaufnahme noch offen.

## V21.50 – Lesbare Story-Tagesmappen

- Tageskarten: neutrale Flächen, ausgewählter Tag in dunklem Violett mit weißer Schrift; Dateizahlen ohne reduzierte Deckkraft, größer und kräftiger.
- Tagesstatistik, Storykarten und Begleittexte an beide Farbmodi angepasst.
- 72 Chromium-Kontrastprüfungen der dynamisch erzeugten Tageskarten bei 320, 390 und 1280 Pixeln, Minimum 8,70:1.
- Keine Änderung an Story-Freigabe, Audio, Stripe oder Tarifrechten.

## V21.49 – Story-Dialog & Live-Ton

- Story-Teilen-Dialog mit hell/dunkel Farben, Bild-/Videovorschau und Abbruch veralteter Downloads. Dateifreigabe direkt aus dem Klick, Begleittext separat kopierbar.
- Live-Tonmischung im Videostudio mit Originalton, Hintergrundton, Lautstärke und Fades. Web Audio für Verstärkung, native Lautstärke als Rückfall. Hintergrundton folgt Vorschauzeit und pausiert beim Verlassen.
- Export, Stripe und Tarifrechte unverändert. Browser-/Gerätetest der Audioausgabe und nativen Freigabe offen.

## V21.48 – Dynamische Kontraste & Statusanzeigen

- Planungskarten, Kalenderstatus, Upload- und Verbindungsanzeigen, deaktivierte Schaltflächen und Benachrichtigungen an beide Farbmodi angepasst.
- Kamerafehler und Werkzeugmeldungen behalten ihren Fehlerstatus; reduzierte Bewegung wird berücksichtigt.
- 34 Kontrastmessungen in Chromium an isolierten UI-Beispielen (17 je Modus), alle mindestens 4,5:1. 74 Python-Tests erfolgreich. Vollständiger Praxis- und Barrierefreiheitstest bleibt offen.
- Keine Änderung an Stripe, Tarifrechten, Medienexport oder Plattformanbindungen.

## V21.47 – Helles und dunkles Design

- Gemeinsame Kontrastfarben für Text, Links, Formulare, Statusmeldungen und Fokus.
- Überarbeitet: Anmeldung, Dashboard, Kreativstudio, Mediathek-Dialog, Kamera, Veröffentlichung, Planung, Konten, Einstellungen und Abo-Karten.
- Kreative Medienfarben und Exportlogik unverändert.
- Statische Chromium-Prüfung in beiden Themes: 51 erkannte Textkontrastprobleme vor der Änderung, 0 danach im geprüften Teil (einfarbige Hintergründe, sichtbare Textknoten). Kein vollständiger Accessibility-Audit; dynamische Zustände, Verläufe und echte Medien nicht vollständig geprüft.

## V21.46 – Kreativstudio Übersicht & klare Arbeitsabläufe

- Aufgabenorientierte Startseite mit vier Aktionen: Medium bearbeiten, Karussell, Fotovideo, Kamera/Upload. Keine Erstellungsleiste oberhalb der Vorschau.
- Manuelle leere Farbfläche als optionale, erklärte Funktion; keine KI-Bilderzeugung suggeriert.
- Während der Bearbeitung nur Rückkehr zur Übersicht und die vorhandene Werkzeugleiste. Gemeinsame visuelle Medienauswahl im Format-Werkzeug beider Editoren.
- Beim Wechsel zu einem anderen Bild neutrale Gestaltung; Fotovideo und Karussell getrennt und klar bezeichnet.
- Keine Änderung an Server, Stripe, Tarifen oder Publishing. Chromium-Test mit inline geladenem Original-HTML und simulierten Mediendaten; kein echter Upload/Render/Smartphone-Test.

## V21.45 – Gemeinsame kreative Bildgestaltung

- Bildstudio erhält individuelle Konturfarbe und -stärke, Schatten und Leuchten pro Text sowie optionalen farbigen Rahmen. Vorschau und JPG-Export verwenden dieselbe Canvas-Zeichenfunktion.
- Leere Bilder mit frei gewählter Hintergrundfarbe im aktuellen Format erstellen. Neue Bildfläche und Einzelbildbearbeitung aus Karussell starten ohne übernommene alte Text- oder Farbgestaltung.
- Textverschiebung nur bei Treffer im Textbereich; Moduswechsel während Export gesperrt. Keine neuen Hauptmenüs, keine Backend- oder Tarifänderung.
- 74 Python-Tests, 34 Kamera-Testfälle, zwei Canvas-Zeichenpfade im Node-Test erfolgreich. Browser- und Smartphone-Praxistest offen. Logos, Wasserzeichen und weitere Karussell-Plattformen noch nicht enthalten.

## V21.44 – Karussell-Entwürfe & Studio-Workflow

- Karussell-Entwurf lokal im Browser speichern, getrennt nach Anmelde-Token (SHA-256, kein Klartext-Token im Speicherschlüssel). Bei erneuter Anmeldung mit gleichem Token wiederherstellen, sofern Medien vorhanden.
- Einzelbild aus Karussell bearbeiten: erfolgreicher Bildexport ohne Planung ersetzt das Bild im Entwurf und öffnet das Karussell erneut. Original bleibt erhalten.
- Vorschauelemente beim Sortieren und Auswählen wiederverwenden; Auswahlrahmen und Entwurf leeren.
- 74 Python-Tests und 34 Kamerafälle erfolgreich; JavaScript-Syntax geprüft. Neue UI-Abläufe nicht im Browser getestet. Keine Backend-, Stripe- oder Tarifänderung. TikTok weiterhin einzige Karussell-Plattform.

## V21.43 – Unified Creative Studio

- Gemeinsamer Einstieg für Bilder, Videos, Bildmontagen und TikTok-Foto-Karussells; Medientyp wird bei Auswahl automatisch erkannt.
- Bildstudio mit kompakter Werkzeugleiste, neutralen Startwerten, freier Farbgestaltung und 16:9. Leere weiße Bildfläche kann lokal erstellt und als JPG exportiert werden.
- Karussell bis 35 JPGs mit Vorschauen, Reihenfolge und Übergabe an vorhandenen TikTok-Publisher; keine automatische Veröffentlichung.
- Bestehende getrennte Render-Engines bleiben erhalten. Videoerstellung über Bildmontage oder Kamera; keine KI-Generierung, keine plattformübergreifenden Karussells. Karussellliste im Sitzungsspeicher (JS-RAM), nicht dauerhaft.
- Stripe, Tarifrechte und Backend unverändert. 74 Python-Tests und 34 Kamerafälle erfolgreich; Browsernavigation in Testumgebung blockiert, Praxistest erforderlich.

## V21.42 – Kreative Textgestaltung

- Individueller Schatten und Leuchten mit gemeinsamer frei wählbarer Effektfarbe; standardmäßig deaktiviert.
- Sanftes Ein- und Ausblenden pro Text mit 0–2 Sekunden, auf halbe Textdauer begrenzt. Vorschau während Videowiedergabe, im Pausenmodus vollständig sichtbar.
- Unveränderte Overlays bleiben bestehen; nur Deckkraft wird während der Animation aktualisiert.
- Bestehendes einklappbares Textmenü, keine neuen Hauptwerkzeuge. Keine Änderungen an Stripe oder Tarifrechten. Browser-/Smartphone-Praxistest offen; CSS und Pillow können Effekte unterschiedlich darstellen.

## V21.41 – Individuelle Konturen & Rahmen

- Textkontur mit eigener Farbe und Stärke je Ebene, vier einfügbare Textsymbole.
- Optionaler Videorahmen mit eigener Farbe und Stärke im bestehenden Farbmenü. Live-Vorschau und Export, neutraler Standard ohne Rahmen.
- Keine neuen Hauptmenüs, keine Designvorlagen. Stripe und Tariflogik unverändert.
- 72 Python-Tests inklusive FFmpeg-Rahmenexport und PNG-Konturprüfung; Browsertest noch offen.

## V21.40 – Medienvorschau Performance

- Vorschaubilder erst bei sichtbaren Karten bzw. nahe am sichtbaren Bereich laden; maximal drei laufende Vorschauaufgaben gleichzeitig.
- Lokale Videovorschauen als kleine Standbilder statt dauerhaft aktiver Videoplayer.
- Suche um 180 ms entprellt; alte Vorschauanfragen beim Navigieren abbrechen.
- Auswahlanzahl im Fußbereich, Ordner-Platzhalter und sichtbarer Tastaturfokus.
- Keine Änderung an Tarifen, Stripe, Kamera oder Veröffentlichung. Browsertests und Render-Messung noch offen.

## V21.39 – Visuelle Medienauswahl

- Gemeinsamer Medienwähler für Studio, Kalender, Veröffentlichungsauswahl, Auftragsbearbeitung und lokale Medienimporte.
- Virtuelle Mediathek-Ordner Bilder/Videos mit bis zu vier Vorschauen, Suche und Typfilter. Geräteordner nach Systemfreigabe durchsuchen und Dateien vor Übernahme ansehen.
- Native Systemauswahl als Alternative; Kameraaufnahme und Backup-Auswahl bleiben nativ. Bestehende Galerien und Uploadlogik bleiben erhalten.
- 70 Python-Tests und isolierte Chromium-UI-Tests bei 320/390/1280 px bestanden. Reale Geräte und vollständige Produktionsabläufe noch nicht getestet.

## V21.38 – Einfache Live-Bearbeitung

- Eine Werkzeugleiste auf dem Video; bei geöffneten Werkzeugen bleibt die vollständige Vorschau in derselben Oberfläche oberhalb der kompakten Einstellungen sichtbar.
- Standardfarben mit freien Reglern für Helligkeit, Kontrast und Farbstärke; keine fertigen Farb- und Textlooks im Einzelvideo-Editor.
- Text direkt eingeben, Schriftfarbe und Textfläche frei wählen; neue Texte ohne farbige Hintergrundfläche. Zeit und Zusatztext unter weiteren Optionen.
- Komplexere Zusatzkarten und doppelte Schnellwahlleisten im Einzelvideo-Editor ausgeblendet. Export, Kamera, Stripe und Tariflogik unverändert.
- 70 Python-Tests, 34 Kamerafälle und lokale Chromium-UI-Tests für vier Formate bei 320/390/1280 px bestanden. Live-Test mit echten Videos und Smartphone noch offen.

## V21.37 – Ein einziges Videomenü

- Alle bisherigen Werkzeuge befinden sich im Vorschau-Bereich: Kategorien auf dem Video und ein dort eingeblendetes, scrollbareres Einstellungsmenü. Kein zusätzliches Seiten- oder Untermenü außerhalb der Vorschau.
- Wiedergaberegler, Text-Timeline, Safe-Zones, Vorlagen, Untertitel, Formatkonvertierung und Stille-Entfernung den passenden Kategorien zugeordnet.
- Menü schließen oder vollständig ausblenden; Ausgabeformat bleibt unverändert. Bei kurzen Querformaten wird die Vorschaufläche beim Öffnen erweitert.
- Lokale Chromium-Layouttests mit eingebetteten statischen Dateien bei 320, 390 und 1280 px, jeweils alle vier Formate und fünf Kategorien. 70 Python-Tests erfolgreich. Live-Medien, Export und echte Mobilgeräte nicht erneut getestet.
- Backend, Stripe, Tarifrechte und Kamera unverändert.

## V21.36 – Direct Creative Studio

- Werkzeugleiste direkt am Video: Medium, Text, Look, Ton/Schnitt und Fertig.
- Mobil erscheinen die bestehenden Einstellungen unter der Vorschau, am Desktop daneben. Keine doppelten Eingabefelder.
- Text direkt antippen und verschieben, neue Texte per Schnellaktion hinzufügen. Menü für freie Vorschau ausblendbar.
- Querformat und Quadrat mit horizontaler Werkzeugleiste. Oberfläche wird nicht exportiert.
- Chromium-UI-Tests bei 320, 390 und 1280 px mit simulierten API-Antworten; 70 Python-Tests und 34 Kamera-Testfälle bestanden. Echte Smartphone- und Video-Praxistests offen.
- Keine Änderung an Backend, Stripe oder Tarifberechtigungen.

## V21.35 – Einfach kreativ

- Farblooks per Touch-Schaltfläche; optionale Helligkeit, Kontrast und Farbstärke in Vorschau und Export.
- Vier Textstile und Schnellwahl für die Textdauer. Neue Texte bleiben standardmäßig ab gewählter Stelle bis zum Ende sichtbar.
- Tonstudio standardmäßig eingeklappt, größere mobile Bedienelemente.
- Keine Änderungen an Stripe, Tarifrechten oder Kamera. Farbwirkung in CSS und FFmpeg kann abweichen; kein realer Browsertest.

## V21.34 – Video & Audio Studio

- Tonstudio mit Schnellwahl, Ein-/Ausblenden und wiederholtem Hintergrundton aus eigenen MP4-Dateien. Originaltempo und Schnitt werden bei der Mischung berücksichtigt; Pegelbegrenzung schützt vor digitalem Clipping.
- Ausgabelänge berücksichtigt Ausschnitt und Tempo; Schnittmarken aktualisieren die Timeline. Größere Touchflächen.
- Kamera: abgebrochene Countdowns prüfen die Stream-Generation, Recorder-Fehler räumen Referenzen auf.
- Hintergrundton und Fades sind nur im Export hörbar. Keine MP3-Importfunktion, keine neuen Tarifregeln, keine gemessene Exportbeschleunigung.
- 68 Python-Tests sowie 34 Kamera-Geometrie-/Qualitätstests erfolgreich; echte Browser-/Hardwaretests ausstehend.

## V21.33 – Kamera & Aufnahmevorschau

- HD/Full HD auswählbar, 30 FPS als Ziel; proportionaler Sucher für vier Formate.
- Lokale Wiedergabe vor dem Speichern, Verwerfen oder erneut speichern bei Uploadfehler.
- Größere Touchflächen, einklappbare Geräteoptionen, Auflösung und Tonstatus sichtbar.
- Drehung ohne Zwischen-Canvas; Einstellungen während Aufnahme gesperrt.
- Stripe und Tarifrechte unverändert. Hardware-/Browsertests noch offen.

## V21.32 – Streaming & Mehrfachtexte

- MP4-Vorschau im Studio und Composer über private, mediengebundene 2-Stunden-Tickets mit HTTP Range statt vollständigem Blob-Download.
- Überlappende Haupt- und Untertexte gleichzeitig sichtbar; ausgewählter Text bleibt im Pausenmodus editierbar.
- Timeline-Zeit relativ zum Ausschnitt; Regler beim Ziehen nicht durch Wiedergabe überschrieben.
- Responsive Studio-Spalten, aktualisierter Browsercache.
- Stripe, Tarifberechtigungen und Exportencoder unverändert. Mehrfach-Badges, exakter Vorschau/Export-Abgleich und Browser-/Render-Benchmarks noch offen.

## V21.31 – Video Studio Performance & Schnitt

- Veröffentlichungs-Vorschau lädt dasselbe MP4 nicht erneut; veraltete Downloads werden abgebrochen, alte Bildquellen entfernt.
- Unveränderte Vorschau-Overlays und leere Timeline werden nicht erneut aufgebaut. Beim Abspielen berücksichtigt die Textvorschau den Schnittstart; bei Überlappungen wird die oberste Ebene angezeigt (Export kann mehrere Ebenen enthalten).
- Tempo und Lautstärke nach Laden der Videometadaten erneut anwenden; ungültige Schnitte und Export vor geladenen Metadaten abfangen.
- Video und Audio vor Tempoänderung auf die ausgewählte Cliplänge begrenzen. Größenoptimierung eines Studioexports erhält Auflösung und Bildrate.
- 65 Python-Tests inkl. echtem FFmpeg-Test für Zeitlupe, Ausschnitt und Querformat-Nachkomprimierung; Browser-/Render-Praxistest offen. Keine Änderung an Stripe oder Tarifrechten, keine neuen Variablen.

## V21.30 – Video Studio Stabilität

- Metadaten und Zeitregler vor dem Medienwechsel zurücksetzen; keine nachträgliche Überschreibung der Videodauer.
- Scrubber-Eingaben pro Animationsframe bündeln und bei Quellenwechsel verwerfen.
- Schwarze Textboxfarbe korrekt darstellen.
- FFmpeg-Skalierung und Zoom-Zwischengrößen auf gerade Pixelmaße begrenzen.
- 64 Python-Tests und 8 FFmpeg-Format-Smoke-Tests erfolgreich; kein Browser- oder Render-Praxistest.

## V21.28 – Smart Abo-Dashboard (Sandbox)

- Aktueller Tarif aus Stripe-Abonnement statt ursprünglicher Checkout-Auswahl, Abonnementstatus, letzte Rechnung, Monatsbetrag und Periodenende bzw. Kündigungstermin. Bis zu zehn aktuelle Rechnungen mit Status und Betrag. Historische PayPal-Daten bleiben gespeichert, Altbestandsmenü nur bei Blockade sichtbar.
- Read-only Endpunkt mit Sandbox- und Kontozuordnungsprüfung; keine Änderung an Zahlungs- oder Berechtigungslogik. Keine neuen Variablen. Praktischer Stripe-/Neon- und Browsertest offen.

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

## V21.15 – Reguläre Monatserstattungen und bezahlte Restlaufzeit (Sandbox)

- Alle drei direkten Downgrades aus einem unveränderten, regulär bezahlten Monat: Business → Pro, Business → Starter, Pro → Starter. Bestehende Upgrade- und Rückwechsel-Routinen bleiben erhalten. Nach PayPal-SDK-Tarifbestätigung kann eine anteilige Teilrückzahlung der zugeordneten regulären Sale-Zahlung ausdrücklich bestätigt werden.
- Neue Tabelle `billing_regular_refunds` (automatische additive Migration, eindeutige Sale-/Erstattungs-ID, Backup). Vor Auszahlung werden Abo, Plan, Preis, laufende Periode, Transaktionsliste und Sale-Zuordnung serverseitig geprüft. Unklare POST-Antworten werden nicht erneut ausgelöst; bekannte Erstattungs-IDs werden gelesen und abgeglichen. Der Zahlungsstatus blockiert weitere Käufe.
- Nach bestätigter Teilrückzahlung wird der günstigere Tarif sofort als `DOWNGRADE_PAID` wirksam. Weitere direkte Wechsel nach einer Monatserstattung werden erst nach bestätigter regulärer Folgezahlung freigegeben. Keine beliebigen Wechselketten innerhalb desselben Monats.
- Bei einer bestätigten Kündigung eines unveränderten bezahlten Monats bleibt der Tarif nach Transaktionsprüfung bis zum bekannten Laufzeitende nutzbar (`CANCELLED_PAID`); danach erneut buchen. Auch ein bestätigtes reguläres Downgrade kann gekündigt werden (`DOWNGRADE_CANCELLED`). Unklare Restlaufzeiten, externe Rückbuchungen und bereits offene Upgrade-/Tarifwechsel brauchen weiterhin Prüfung. Keine rückwirkende Freischaltung alter Kündigungen ohne belegte Laufzeit.
- Originaler PayPal-SDK-Checkout, Orders-v2-Upgradezahlung, Neon, Preise und bestehende Umgebungsvariablen unverändert. Neue Funktionen nur mit `TIMESAVE_SANDBOX_CUSTOMER_BILLING=true` und persistentem PostgreSQL, kein Live-Betrieb. Für reguläre Sale-Erstattungen wird die dokumentierte, aber von PayPal als veraltet markierte Payments-v1-Schnittstelle verwendet; wenn PayPal die Sale-ID nicht eindeutig lesen kann, wird keine Erstattung gestartet. Echte Sandbox-, Browser- und Neon-Tests offen.
- Keine zusätzliche CSS-/JS-Aufteilung; neue Tests für alle drei direkten Downgrades, Kündigung, Rechte, Rückbuchungen, ausstehende/ungeklärte Erstattungen. 59 Dateien, ZIP-Level 9, kein Cache.

## V21.13 – Sandbox-Folgewechsel und Abrechnungsübersicht (Teilausbau)

- Nach vollständig verifiziertem Rückwechsel zum ursprünglichen Tarif ist ein weiterer Wechsel im gleichen Zeitraum möglich. PayPal-Erstattung und ursprüngliche Capture werden vor dem neuen Wechsel abgeglichen; offene/unklare Erstattungen blockieren weiterhin.
- Neue Übersicht der Upgrade-Zahlungen und Rückerstattungen mit Status im Abo-Menü (Inhaber, Sandbox).
- PostgreSQL-Backup enthält nun auch die Tabelle billing_upgrade_refunds.
- Keine neue Environment-Variable. Originaler PayPal-SDK-Checkout bleibt erhalten.
- Erweiterten Test für Wiederwechsel, ungeklärte Erstattung, Historie und Sperre ausgeführt. Echter Sandbox-Test offen.
- Grenzen: keine allgemeinen sofortigen Downgrades, keine direkte Kette ohne Rückwechsel zum ursprünglichen Monatstarif, keine sofortige Rechtevergabe für normale Kunden. Keine Live-Zahlungen.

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
- Archivierte SANDBOX_RESET-Abos: ausschließlich RESOURCE_NOT_FOUND (404 beim Abo-Abruf) wird beim Statusabgleich, nativen Checkout und Reset anderer Kaufversuche toleriert. Datensatz bleibt erhalten; spätere Aktivierung wird weiterhin erkannt. Andere Fehler und aktive Abos bleiben strikt geprüft. Webhooks bleiben unverändert streng.

# V21.3 – Starter Checkout
- Starter 19,99 EUR; Sandbox-Konfigurationsdiagnose, PayPal-Schaltfläche und Rückkehr mit serverseitiger Statusaktualisierung.
- Kein Live-Modus oder Premium-Zugriff. Plan-ID bleibt in Render.

# TimeSave Social by Solvetec – Aktueller Stand (V21.0)

- **Einziges, sauberes Upload-Menü (V21.0):** Das alte lila `+`-Plattform-Menü (`#composer`) ist komplett deaktiviert; über *Jetzt posten & planen* sowie nach dem Bild-/Video-Export öffnet sich ausschließlich das moderne Menü mit der Format-Leiste (**Alle | ◌ Stories | ▧ Beiträge | ▶ Video & Reels**).
- **Typografie, Farben & Lesbarkeit (V21.0):** Jedes Textfeld im Bild- und Video-Editor bietet jetzt gut lesbare Schriftarten (Arial, Verdana, Trebuchet, Impact, Georgia, Courier), **Fettdruck**, **Kontur/Schatten**, freie **Textfarbe** + Schnellfarben, freie **Hintergrundbox-Farbe** + Schnellfarben sowie **Deckkraft-Regler**.
- **Magnetische Ausrichtungslinien / Waage & Mitte (V21.0):** Beim Verschieben von Textfeldern auf Bildern und Videos rastet der Text sanft in der **waagerechten und senkrechten Mitte (50 %)**, bei **25 % / 75 %** sowie auf der Achse anderer Textfelder ein und blendet goldene Ausrichtungslinien ein.
- **Unbegrenzte Textfelder & 2.000 Zeichen (V20.9):** Beliebig viele Text-Layer ohne Start-Pflichtfelder, jeweils bis zu 2.000 Zeichen.
- **Bereinigt & unter 100 Dateien (V20.10):** Nur 74 aktive Projektdateien ohne Altlasten oder QR-Code-Dialoge.

## V21.2
- Sandbox PayPal checkout, signaturgeprüfte Webhooks und Statusabgleich. Kein Livebetrieb oder Paywall.

## V21.4
- Sandbox-Diagnose und sichere PayPal-Fehlercodes im Abo-Menü.

## V21.5
- Sandbox-Mitgliedschaft, Business-Alias, Checkout-Sperre, Fortsetzung und Kündigung. Siehe V21_5_MEMBERSHIP.md.

## V21.5.1
- Monatspreise: Starter 19,99 EUR, Pro 24,99 EUR, Business 49,99 EUR. PayPal-Pläne müssen dieselben Preise verwenden.

## V21.6
- Bestehenden PostgreSQL-Adapter für die Datenbankeinrichtung gehärtet; falsche URL und fehlender fester Schlüssel werden nicht stillschweigend akzeptiert.
- Datenbank-Status im Abo-Menü, Healthcheck mit Datenbankabfrage, klarer Text beim PayPal-Diagnosetest.
- Manuelle Wiederzuordnung eigener aktiver Sandbox-Abos nur durch den Systeminhaber, mit serverseitiger Tarif- und Konfliktprüfung.
- PostgreSQL-Backup-Export enthält auch Abo-Zuordnungen und Checkout-Sperren.
- Keine automatische Migration, kein Live-Betrieb; Medien bleiben separat.

## V21.7
- Optionale Sandbox-Tarifrechte, Inhaberzugang, Rechteübersicht und serverseitige Prüfungen ausgewählter Operationen.

## V21.8 – Tarifwechsel-Vorschau (Sandbox)
- Vorschau für alle sechs Tarifwechsel anhand des letzten PayPal-Zahlungszeitpunkts und nächsten Abrechnungstermins.
- Serverseitige Prüfung von Eigentümer, aktivem Abo, Produkt, Preis und Währung.
- Keine neue Abbuchung, Rückerstattung oder Änderung des Abonnements; dies folgt nach Aufbau eines Zahlungsjournals.

## V21.8.1 – PayPal Status & Checkout
- Statusabgleich pro Abo; ein fehlerhafter Eintrag verhindert nicht die Aktualisierung anderer Abos.
- Bestätigte Kündigungen und abgelaufene Abos werden beim normalen Statusabgleich übersprungen.
- Systeminhaber kann fehlende unbestätigte Sandbox-Kaufversuche nach manueller Prüfung im Händlerkonto und erneutem RESOURCE_NOT_FOUND archivieren. Keine Löschung, keine automatische Freigabe aktiver oder unklarer Abos; ein bestehender Checkout-Guard bleibt erhalten.
- Kein Live-Zahlungsbetrieb, keine automatische Rückerstattung. Sechs lokale Tests mit simulierten Antworten bestanden.

## V21.8.2
- Alternative PayPal-Sandbox-SDK-v6-Sitzung, Statusabgleich bei Rückkehr, kontrollierter Abbruch offener Checkouts.

## V21.8.3 – Originale PayPal-Abonnementbuttons
- SDK v5 mit direkter Subscription-Erstellung, serverseitiger Zuordnung über custom_id und Checkout-Reservierung. Alte Kaufversuche bleiben geschützt. Siehe V21_8_3_NATIVE_CHECKOUT.md.

## V21.8.4
- Inhaber-Sandbox-Reset für bestätigtermaßen offene unbezahlte Testversuche; archivierte IDs bleiben erhalten und werden erneut geprüft.
- Cache-Version aktualisiert.


## V21.9
- Inhaber-Sandbox: echter PayPal-Planwechsel ab nächstem Abrechnungszyklus mit dauerhaftem Wechseljournal und Schutz vor mehrfachen Anfragen.
- Signaturgeprüfte, zuordenbare Zahlungsereignisse werden dedupliziert gespeichert.
- Anteilsbeträge bleiben Vorschau; keine Zusatzabbuchung oder Erstattung.
- Stylesheets und Einrichtungsdokumente zusammengeführt.

## V21.11 – Instant Billing (Inhaber-Sandbox, erste Stufe)
- Nach bestätigter Tarifrevision: separate anteilige Upgrade-Zahlung über originales PayPal Orders-v2-SDK, eigener SDK-Namespace; altes Abonnement bleibt bestehen.
- Prüfungen von bezahltem Zeitraum, Planpreis, Käufer, Order und Capture; dauerhafte Order-/Capture-Zuordnung und stabile PayPal-Request-IDs.
- Nur Inhaber-Test mit PostgreSQL, ein Upgrade pro offenem Tarifwechsel. Keine automatischen Erstattungen, keine Mehrfachwechsel im Zeitraum, keine Kundenfreischaltung; Inhaber besitzt bereits alle vorhandenen Rechte. Kein Live-Betrieb.

## V21.14 – Kundenrechte (optionaler Sandbox-Test)
- Authentifizierte Kunden können bei expliziter Aktivierung die bestehenden Tarifwechsel- und Upgrade/Rückwechsel-Abläufe für das eigene Abo nutzen.
- Bezahlte Upgrade-Rechte werden nach PayPal-Abfrage der Capture-ID, Betrag, Währung, Käufer und Abrechnungszeitraum zeitlich begrenzt anerkannt. Bei begonnener Erstattung oder fehlender Verifikation gelten keine zusätzlichen Rechte.
- Abgeleitete Rechte werden nicht aus Backups übernommen; Status neu prüfen. Capture-Erstattungswebhooks invalidieren die abgeleiteten Rechte konservativ.
- Kein Live-Betrieb. Allgemeine Downgrades, beliebige Wechselketten und bezahlte Kündigungsrestlaufzeit sind weiterhin nicht umgesetzt.

## V21.17 – Stripe Sandbox foundation
- Disabled-by-default owner-only hosted Checkout endpoint; Studio fields, server-selected prices and persistent pilot reservation. No customer checkout or fulfillment yet. See STRIPE_INTEGRATION_TODO.md.

## V21.18 – Stripe Sandbox Event Pilot
Signaturprüfung, dedupliziertes Ereignisjournal, Inhaber-Testschaltflächen und persönliches Testportal. Keine automatische Rechtevergabe; direkte PayPal-Zahlungslogik unverändert.

## V21.19 – Stripe Sandbox Statusabgleich
- Früh eintreffende Rechnungsereignisse werden nach bekannter Checkout-Zuordnung nachträglich verknüpft; alte und neue Invoice-Subscription-Felder werden unterstützt.
- Inhaber können den gespeicherten Checkout serverseitig bei Stripe prüfen. Nur eindeutig abgelaufene, unbezahlte Sitzungen ohne Abo geben den Testplatz frei.
- Keine Kundenfreischaltung, kein automatischer Refund, keine Live-Zahlungen. PayPal bleibt unverändert.

## V21.20 – Stripe als einziger neuer Checkout (Sandbox)
- Vereinfachtes Tarifmenü ohne direkte PayPal-Kauf- und Wechselbuttons; alte Abos bleiben sichtbar und kündbar.
- Serverseitige Sperre für neue direkte PayPal-Käufe und Tarifwechsel; alte Abwicklung, Webhooks und Historie bleiben erhalten.
- Stripe-Checkout blockiert auch bei einem noch vorhandenen PayPal-Checkout-Guard.
- Weiterhin ausschließlich Inhaberpilot. Stripe-Kundenrechte und vollständige Abrechnung noch nicht implementiert. Keine Live-Zahlungen.

## V21.21 – Stripe-Kundenrechte (abgesicherter Sandbox-Teilausbau)
- Neue persistente, kundenbezogene Stripe-Berechtigungen aus direkt abgefragter Subscription und bezahlter aktueller Rechnung, mit Preis-, Eigentümer- und Laufzeitprüfung.
- Optionaler, standardmäßig deaktivierter Kundenpilot; manueller Statusabgleich und zugeordnete Webhooks aktualisieren Rechte. Keine Freischaltung allein durch Checkout-Rückleitung.
- Geplante Kündigung bleibt bis zum bestätigten Periodenende aktiv; Erstattungen erfordern manuelle Prüfung. Unbezahlte oder nicht eindeutig zuordenbare Rechnungen schalten nicht frei. Kein automatischer Neuabschluss nach beendeter Subscription; kein Live-Betrieb.

## V21.22 – Stripe Wiederbuchung (Sandbox)
- Statusabgleich gibt die Checkout-Reservierung nach verifiziertem terminalem Stripe-Abo frei, sofern kein gespeicherter zukünftiger bezahlter Zeitraum vorliegt.
- Alte Ereignisse bleiben erhalten; die alte Berechtigung wird beim Freigeben entfernt.
- Portalverfügbarkeit bezieht sich auf die aktuelle Checkout-Sitzung, nicht auf historische Ereignisse.
- Keine automatische Rückzahlung; bestehende Sicherheitsgrenzen bleiben aktiv.

## V21.25 – Stripe Portal- und Webhook-Absicherung (Sandbox)
- Kundenportal überprüft die lokal reservierte Checkout-Sitzung direkt bei Stripe; kein Checkout-Webhook als Voraussetzung. Fremde, offene und Live-Sitzungen werden abgelehnt.
- Rechnungsereignisse werden anhand von Kunden- UND Abonnement-ID eindeutig zugeordnet; bei fehlendem Checkout-Ereignis kann ein bereits serverseitig verifizierter Berechtigungsdatensatz zur Zuordnung dienen.
- Keine Änderung an PayPal-Altbestand, Tarifpreisen oder Live-Sperren. Keine automatische Auszahlung. Praktische Sandbox-Tests weiterhin erforderlich.

## V21.26 – Sandbox-Migration
- Inhaber kann eine bei PayPal serverseitig bestätigte Kündigung mit Test-Restlaufzeit abschließen. Keine Erstattung, keine Löschung, keine Kundenfreigabe.
- Aktualisierung zeigt PayPal-Fehler an; andere Checkout-Sperren bleiben bestehen.

## V21.29 – Vorschau und Tarifprüfung
- Format und Hintergrund werden auch ohne Textlayer aktualisiert (9:16, 1:1, 4:5, 16:9).
- Unveränderte Timeline- und Textchip-Listen werden nicht erneut aufgebaut. Bereits geladene Medien werden wiederverwendet; veraltete Vorschau-Downloads werden abgebrochen.
- Stripe-Kundenpilot aktiviert die bestehende serverseitige Tarifprüfung unabhängig vom alten optionalen Schalter. Hinweis im Abo-Menü bei deaktivierter Prüfung.
- Bestehende Tarife: Starter Basis, Pro/Business erweiterte Videooperationen. Kein vollständiger Zugriffsaudit oder neues Business-Rechtemodell. Lesezugriff und Datenlöschung bleiben verfügbar. Kein Live-Betrieb.

## V22.05 – Optionale System-E-Mails
- HTTPS-Versandadapter (Resend), standardmäßig deaktiviert; getrennte Schalter für Willkommen, Passwortänderung, Wiederherstellung und Test.
- Automatische Kunden-Wiederherstellung mit neutraler Antwort, Kontosperre gegen parallele Code-Erstellung und bestehender Einmalcode-Logik.
- Inhaber-Testversand und Konfigurationsstatus; manueller Wiederherstellungsweg bleibt erhalten.
- Kein dauerhafter Versandqueue oder Zustelltracking in dieser Version.

## V22.06
- Freiwillige E-Mail-Bestätigung im Profil mit kontogebundenen Einmalcodes und Anfragelimit.
- Inhaber-exklusiver Versandverlauf mit datensparsamen Statusinformationen und 30-Tage-Bereinigung bei Nutzung.
- Bestehende Resend-Konfiguration, Registrierung und Passwortwiederherstellung bleiben erhalten.
- PWA-Cache und Versionsanzeigen aktualisiert.

## V22.07 – Stabilität der Kernfunktionen
- Bildimport: Prüfung und WebP-Konvertierung laufen außerhalb des asynchronen Server-Eventloops; tatsächliches Dateiformat wird geprüft, EXIF-Orientierung bei WebP berücksichtigt.
- Scheduler-Wartung: Meta-, Instagram- und Threads-Tokenpflege sowie Sitzungs- und Dateibereinigung sind separat fehlertolerant und im bestehenden Scheduler-Diagnosestatus sichtbar. Sitzungsbereinigung läuft im Worker.
- Keine neuen Tarifgrenzen, E-Mail-Funktionen oder Render-Variablen. Live-Tests auf Render und echten Mobilgeräten bleiben erforderlich.

## 22.24
Zentrale Anbieterinformationen, Impressum und Links, Anbieterfooter für System-E-Mails.

## V23.04
- Finaler Veröffentlichungscheck zeigt Begleittext und Sichtbarkeit; zusätzlicher YouTube-Hinweis. TikTok-Zustimmung bei Inhaltsänderungen zurücksetzen.
- Grundfunktion der Videovorschau aktualisiert alle vier Seitenverhältnisse.
- Docker-Build-Kontext bereinigt; alle geladenen historischen JS-Module erhalten. Review-Checkliste ergänzt.

## V23.09 – Langzeitplanung Instagram / TikTok
Persistente begrenzte Retry-Termine (1, 5, 15, 60, 120 Minuten), keine Wiederholung unklarer finaler Veröffentlichungen. TikTok-Token aus aktuellem Datenbankstand mit prozesslokaler Sperre erneuern, regelmäßige Tokenpflege; Medien-HEAD-Prüfung vor TikTok-Init. Fehlende Originale bei Planung zurückweisen. Kein Wechsel des Render-Tarifs, keine Tarifberechnungsänderung. Offene Fehler aus Altversionen nicht automatisch erneut senden.

## V23.10 – Instagram-Transfer und TikTok-Domain-Diagnose
- Instagram: Bei abgelehnter Binärübertragung (HTTP 400/5xx) neuer Video-Container mit frisch signierter HTTPS-Adresse; HEAD prüft Typ und Größe. Kein Publish des verlassenen Containers.
- TikTok: HTTP 403 url_ownership_unverified als manueller Konfigurationsfehler mit tatsächlichem Medienhost. Keine blinden Wiederholungen und kein Wechsel zu FILE_UPLOAD für Servermedien.
- Live-API-Tests und persistenter 30-Tage-Betrieb weiterhin erforderlich.

## V23.11 – Unabhängige Scheduler-Zyklen
- Neue getrennte asynchrone Zyklen für fällige Aufträge, TikTok-Status, Facebook-Status und Wartung. Netzwerkwartezeiten einer Statusabfrage blockieren nicht mehr die gesamte Planung.
- Eigenständige Backoff-Zustände, gemeinsamer kontrollierter Shutdown. Weiterhin nur eine serielle Versandspur; unklare Veröffentlichungen werden nicht automatisch wiederholt.
- Zwei Regressionstests für unabhängigen Fortschritt und Backoff.

## V23.24 – Lokale Kontolöschung
- Inhabergeschützter, zweistufiger Löschabschluss mit Schutz für Cloud-, Abrechnungs- und offene Auftragsdaten.
- Lokale Medien, Vorschaubilder, Kontodaten und Sitzungen werden bei erfolgreichem Abschluss entfernt. Externe Widerrufe, Backups und Altdateien separat prüfen.

## V23.25 – Serverseitige Zugriffskontrolle
- Kernberechtigung als Voraussetzung aller geschützten Funktionsprüfungen; fehlende V19-Berechtigungsabhängigkeiten führen zum Startfehler statt zum Rückfall auf reine Anmeldung.
- E-Mail-Inhabersitzungen benötigen ein aktives, nicht zur Löschung vorbereitetes Konto. Wartende Videoaufträge mit direktem Inhaberschlüssel werden nach Schlüsselwechsel abgelehnt. OAuth unterscheidet Inhaber-E-Mail-Sitzungen, gespeicherte Inhaberschlüssel-Sitzungen und direkte Schlüsselanmeldung.
- HTTP-Regressionstests für fehlenden Zugang, Upload, OAuth, V19 und weiterhin erreichbare eigene Medien. Keine Änderung der Tarifmatrix oder Abrechnung.

## 23.26 – Internationalisierung, Teil 1
- Englische öffentliche Produktwebsite mit Sprachwechsel und eigenem Sprachkennzeichen.
- Deutsche Anwendung und Rechtstexte bleiben unverändert; englische Website weist ausdrücklich darauf hin.
- Übersetzungskatalog für öffentliche Website und Tests für Links, Sprache und Hinweise.

## V23.39 – Meta-Prüfvorbereitung
- Gemeinsame Definition für bestehende Facebook-Login-Berechtigungen und Betreiberdiagnose; keine Änderung der angeforderten Scopes.
- Aufklappbare zweisprachige Prüfanleitung pro Berechtigung, klare Trennung von lokalem Code, Unified-Login-Konfiguration und externer Freigabe.
- Regressionstest für Übereinstimmung von OAuth-Anfrage und Berechtigungsinventar; keine neue Datenbankmigration oder Umgebungsvariable.

## V23.53
- Separate optional YouTube title in composer, drafts, confirmation and persisted jobs; validate metadata before scheduling and sending. Existing scheduled jobs keep fallback titles. Added SQLite schema and metadata tests. English title labels added. No new files or environment variables.

## V23.54
- Localize dynamic publishing destination cards, TikTok carousel labels and weekly calendar summaries. Refresh these displays on language change.
- No changes to stored schedule times or publication API values.
