# V21.5 – Mitgliedschaft (Sandbox)
- Business nutzt intern weiterhin `team`; `PAYPAL_PLAN_BUSINESS` hat Vorrang vor `PAYPAL_PLAN_TEAM`.
- Starter 19,99 €, Pro 24,90 €, Business 49,90 €. Keine echten Zahlungen oder Rechtebeschränkungen.
- Aktive Mitgliedschaft wird priorisiert, ältere offene Versuche zusammengefasst. Status und nächste Abbuchung stammen aus der lokalen, mit PayPal synchronisierten Historie.
- Neue Käufe sind bei offenen/aktiven Abos gesperrt. Offene Abos können nur über einen von PayPal gelieferten Fortsetzungslink fortgesetzt werden. Alte offene Abos müssen ggf. im PayPal-Konto geklärt werden; kein automatisches Löschen.
- Bei unklarem Ausgang einer Checkout-Erstellung bleibt die DB-Sperre bewusst bestehen. Betreiber muss zunächst PayPal und die lokale Historie abgleichen; erst dann kann die entsprechende Zeile in billing_checkout_guard manuell entfernt werden. Kein automatischer Ablauf, um Doppelkäufe zu vermeiden.
- Schutz gilt nur bei intakter gemeinsamer Datenbank und für neue Checkouts in dieser App; bereits erzeugte externe Links können nicht automatisch widerrufen werden. Render Free kann lokale Daten verlieren. Kein Live-Betrieb.
- Kündigung betrifft ausschließlich das eigene Sandbox-Abo; kein Anspruch auf eine automatische Erstattung. Tarifwechsel und bezahlte Zugangsperioden sind noch nicht implementiert.
- Automatische Rechtevergabe, Inhaberzugang, Business-Mitarbeiter, dauerhafte Datenbank und echte PayPal-Tests folgen.
- Tests: python -m unittest discover -s tests -v (simulierte PayPal-Antworten, SQLite); node --check static/v211.js; python -m compileall -q app. Kein PostgreSQL-/Browser-/Live-Sandbox-End-to-End-Test.
