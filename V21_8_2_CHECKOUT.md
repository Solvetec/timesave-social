# V21.8.2 – Sandbox Checkout

- Bestehender Redirect bleibt verfügbar. Zusätzlich SDK v6 (Sandbox) mit serverseitig erzeugter bzw. bestehender Abo-ID; keine neuen Client-Secrets im Browser.
- Bei Rückkehr/Fokus und SDK-Rückmeldungen wird der Status serverseitig geprüft. Kein Erfolg allein aufgrund eines Browser-Callbacks.
- Offene Kaufversuche können bei PayPal zum Abbruch angefragt werden. Wenn PayPal den Abbruch eines unbestätigten Abos ablehnt, bleibt die Sperre erhalten. Inhaberprüfung für fehlende Einträge bleibt verfügbar.
- Keine neuen Environment-Variablen oder Datenbankmigrationen. Keine Live-Zahlungen, keine tatsächlichen Tarifwechsel.
- Test: alten Checkout im SDK-Fenster fortsetzen; nur bei bestätigtem Abbruch erneut kaufen. Sandbox-Händlerkonto und Zahlungsstatus prüfen.
- SDK-Dokumentation: https://developer.paypal.com/sdk/js/reference und https://developer.paypal.com/sdk/js/set-up
- Lokale Syntax- und simulierte Backendtests; echte SDK-Browserintegration und PayPal-Anmeldeschleife auf Render noch nicht überprüft.
