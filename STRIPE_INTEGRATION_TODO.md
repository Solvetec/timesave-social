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

# Stripe integration – V21.17 (Sandbox foundation)

Scenario B: no existing Stripe Checkout call was found in V21.16. Minimal FastAPI endpoint in [app/stripe_checkout.py](app/stripe_checkout.py), registered in [app/main.py](app/main.py). Uses existing httpx dependency and authentication/database helpers, no SDK or API version override.

## Values to replace
No hardcoded sample prices or URLs: mode is `subscription`; price is resolved from the three STRIPE_PRICE_* environment variables; success/cancel URLs use STRIPE_RETURN_BASE (optional; defaults to existing PAYPAL_RETURN_BASE). HTTPS origin only. Success URL retains `{CHECKOUT_SESSION_ID}`. Use sandbox keys only. Keep STRIPE_ENABLED=false and STRIPE_CHECKOUT_PILOT=false until reviewed. The latter is a separate owner-only pilot gate, not required for normal deployment. No client-side secret.

## Configured parameters
In [app/stripe_checkout.py](app/stripe_checkout.py): `ui_mode=hosted_page`, `billing_address_collection=required`, `phone_number_collection.enabled=false`, `automatic_tax.enabled=false`, `allow_promotion_codes=false`, `payment_method_collection=always`, `submit_type=auto`, `name_collection.individual.enabled=true`, `integration_identifier=hosted_web_0002`, `origin_context=web`. These are Checkout Studio inputs; current account API compatibility must be confirmed in Stripe sandbox (public documentation did not verify every new field). Do not silently drop unsupported parameters. No explicit Stripe API version or SDK is used; verify hosted_page against account API version.

## Setup and next steps
- Prices and test API keys already configured by owner; keep them on Render. No change to PayPal or Neon credentials.
- POST /api/billing/stripe/checkout with authenticated owner and JSON {"plan_code":"starter"} (also pro, team). Returns hosted URL; no UI button yet. One persisted test reservation per owner, blocking repeats even after an uncertain API response; session ID stored in billing_stripe_pilot. Manual reconciliation required before clearing reservation; do not clear if subscription/payment exists. Existing nonterminal subscriptions block pilot. Not a global cross-provider concurrency guard.
- No payment fulfillment, Stripe entitlement updates, webhook handler or portal yet. No customer payments allowed. Return URL alone never grants access. Next: signed webhook verification, event deduplication, retrieve sessions/subscriptions, persistent customer/subscription IDs, provider-wide checkout guard, portal, cancellation, renewals, UI and refunds. Existing backup/export does not include pilot table; Neon persistence via database.
- Configure STRIPE_WEBHOOK_SECRET only after webhook route exists. Test card 4242 4242 4242 4242, future expiration, any valid-format CVC, sandbox only. Test delayed payment methods separately. Do not enable live payments.
- Review Stripe payment methods (including PayPal eligibility) and portal settings separately.
- References: https://docs.stripe.com/payments/checkout ; https://support.stripe.com ; https://docs.stripe.com/mcp

## V21.18: Sandbox-Webhook und Inhaberportal
- In Stripe Sandbox / Workbench einen Snapshot-Event-Endpunkt auf `https://DEINE-RENDER-DOMAIN/api/billing/stripe/webhook` einrichten.
- Events: checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed, checkout.session.expired, invoice.paid, invoice.payment_failed, customer.subscription.updated, customer.subscription.deleted, charge.refunded.
- Signing secret als STRIPE_WEBHOOK_SECRET in Render hinterlegen. STRIPE_MODE=sandbox. Webhook kann bei STRIPE_ENABLED=false getestet werden.
- Erst nach Prüfung, und ohne paralleles PayPal-Abo: STRIPE_ENABLED=true und STRIPE_CHECKOUT_PILOT=true für Inhabertest. Unklare Checkout-Vorgänge manuell abgleichen; kein automatischer Reset.
- Ereignisse sind ein Journal, kein Zahlungsnachweis für Berechtigungen. Nicht zuordenbare Ereignisse bleiben ohne Besitzer; Reihenfolge und Wiederabgleich noch offen. Keine normalen Kunden, keine Live-Zahlungen, keine automatischen Erstattungen. Portal-Konfiguration in Stripe erforderlich.

## V21.19 Statusabgleich
Inhaber-Testmodus: „Stripe-Status prüfen“ fragt die gespeicherte Checkout-Sitzung direkt bei Stripe ab. Nur `expired` + `unpaid` + keine Subscription erlaubt einen neuen Test. Unklare Sitzungen ohne gespeicherte ID weiterhin manuell abgleichen. Kundenrechte, allgemeine Abonnementabrechnung und beidseitiger Doppelbuchungsschutz sind noch nicht umgesetzt. Webhook und Checkout im echten Sandbox-Konto prüfen. Für den gezielten Inhabertest müssen STRIPE_ENABLED und STRIPE_CHECKOUT_PILOT beide true sein; bis dahin false lassen.

## V21.20 Umstellung
Stripe ist der einzige neue Checkout. PayPal als Stripe-Zahlungsmethode muss im Stripe-Dashboard verfügbar und für Abos freigegeben sein. Bestehende direkte PayPal-Abos separat kündigen bzw. abgleichen, keine automatische Migration. Alte Schlüssel vorerst behalten, damit Altbestand aktualisiert werden kann. STRIPE_ENABLED=false beibehalten, bis zum gezielten Inhaber-Test. Automatische Kundenrechte, echte Erstattungen und praktische Sandbox-Tests bleiben offen.

## V21.21 Kundenrechte
- Vorerst `STRIPE_ENABLED=false` beibehalten. Inhabertest getrennt mit `STRIPE_ENABLED=true` und `STRIPE_CHECKOUT_PILOT=true` nach Prüfung des Altbestands. Erst nach erfolgreichem Inhabertest optional `STRIPE_CUSTOMER_PILOT=true` für kontrollierten Kunden-Sandboxtest, mit `TIMESAVE_SANDBOX_ENTITLEMENTS=true`, Testschlüssel und Webhook-Secret. Keine Live-Zahlungen.
- Kundenrechte werden bei zugeordnetem Webhook bzw. manuellem Statusabgleich anhand der direkt bei Stripe abgefragten aktuellen bezahlten Rechnung und Subscription geprüft. Gültigkeit maximal 24 Stunden, danach erneut prüfen. Keine automatische Rückerstattung. Jede erfasste Rückerstattung desselben Kunden sperrt die neuen Rechte bis zur manuellen Prüfung; eine Wiederfreigabe-UI fehlt. Unbezahlte Tarifwechsel können auch bisherige Rechte vorübergehend sperren. Sofortige Kündigung, Wiederabschluss, Gutschriften ohne positive Tarifposition und endgültige Altbestandsmigration bleiben offen. Kundenpilot nicht öffentlich aktivieren.
- Tatsächliche Checkout-API-Kompatibilität, PayPal über Stripe, Webhook-Zustellung, Neon und Kundenportal in der Sandbox testen. Keine weiteren Pflichtvariablen für das deaktivierte Deployment.

### V21.22: Wiederbuchung testen
Nach Ablauf eines gekündigten Abos oder terminalem `incomplete_expired` im Abo-Menü Stripe-Status prüfen. Erst nach serverseitiger Bestätigung und Ablauf einer gespeicherten Restlaufzeit wird eine neue Buchung angeboten. Ereignisjournal bleibt erhalten. Aktive, pausierte oder ungeklärte Abos werden nicht freigegeben. Keine neuen Variablen. Stripe bleibt standardmäßig deaktiviert. Sofortige Erstattungen und Kunden-Gutschriften benötigen weitere Tests/Implementierung; keine Live-Freigabe.

## V21.25 – Praktischer Sandbox-Test
1. ZIP deployen, zunächst STRIPE_ENABLED=false beibehalten. Webhook-Ziel und whsec_-Schlüssel prüfen.
2. Nur für einen kontrollierten Inhabertest: bestehende direkte PayPal-Testabos vorher klären; STRIPE_ENABLED=true, STRIPE_CHECKOUT_PILOT=true, STRIPE_CUSTOMER_PILOT=false, STRIPE_MODE=sandbox.
3. Starter mit Stripe-Testkarte 4242 4242 4242 4242, künftigem Ablaufdatum und Test-CVC buchen. Webhook-Zustellung und Statusabgleich prüfen. Kundenportal öffnen und Tarifwechsel/Kündigung prüfen.
4. Erst danach kontrollierter normaler Testkunde mit STRIPE_CUSTOMER_PILOT=true und TIMESAVE_SANDBOX_ENTITLEMENTS=true; keine öffentliche Freigabe. SEPA ausstehend/erfolgreich/fehlgeschlagen separat prüfen, ebenso PayPal-Verfügbarkeit innerhalb Stripe.
5. Nach Tests Pilotvariablen wieder deaktivieren. Keine Live-Zahlungen. Automatische tatsächliche Erstattungen und Wiederfreigabe nach Refund sind weiterhin offen; Gutschriften nicht doppelt auszahlen.
