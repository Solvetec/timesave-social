# V21.8.3 – Originale PayPal-Abonnementbuttons (Sandbox)

- Offizielles JavaScript SDK v5 (`paypal.Buttons`, `actions.subscription.create`) mit einem SDK-Script und je einem Button pro Tarif. Client-ID und Plan-IDs kommen weiterhin aus Render. Kein Client Secret im Browser.
- Serverseitige Preisprüfung, dauerhafte Checkout-Reservierung, zufällige custom_id und serverseitige Zuordnung per PayPal REST. onApprove sowie verifizierte Webhooks aktualisieren den Status. Kein Vertrauen in einen Browser-Status allein.
- Alte Weiterleitungs-/V6-Buttons nicht mehr in der Oberfläche. Alte Endpunkte bleiben kompatibel. Bereits offene alte Kaufversuche werden nicht automatisch freigegeben. Wenn PayPal diese nicht mehr findet, kann der Inhaber nach Prüfung die bestehende Funktion zur Archivierung nutzen. Wenn PayPal den Eintrag findet, aber Kündigung ablehnt, bleibt die Sperre bestehen; im Händlerkonto/mit PayPal klären. Keine automatische Löschung.
- Wenn ein neuer SDK-Aufruf fehlschlägt, bevor eine Abo-ID bekannt ist, bleibt die Reservierung aus Sicherheitsgründen bestehen. Wenn die ID bekannt ist, kann der Nutzer sie über „PayPal-Kauf anhand Abo-ID prüfen“ verifizieren. Eine sichere Freigabe ohne ID ist noch nicht implementiert.
- Neon erhält beim App-Start die zusätzliche Tabelle billing_native_intents. Keine neuen Environment-Variablen. Preise unverändert. Live-Zahlungen bleiben gesperrt.
- Browser-/PayPal-Sandbox- und Neon-Integrationstests stehen aus. Die aktuelle Version ist kein produktionsreifes Abrechnungssystem. Anteiliges Billing bleibt Vorschau.

Dokumentation: https://developer.paypal.com/subscriptions/multiple-buttons/ und https://developer.paypal.com/platforms/subscriptions/integrate/
