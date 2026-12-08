# Bekannte Einschränkungen

- **Ein Nutzer.** Es gibt keine Konten. Wer den Server erreicht, sieht alle
  Sitzungen. Für mehrere Personen braucht es getrennte Instanzen mit eigenem
  `TAFEL_DATA_DIR`.
- **Zugang im Netz nur mit Token.** Mit `HOST=0.0.0.0` und ohne `TAFEL_TOKEN`
  startet der Server trotzdem und warnt nur. Dann ist er für jedes Gerät im Netz
  offen.
- **Siezen für alle.** Auch fiktive Figuren wie Ernie oder Pippi siezen. Ein
  Duzen ist nicht vorgesehen.
- **Alte Sitzungen** behalten die Profile vom Zeitpunkt ihres Starts. Neue
  Stimmen wirken erst in neuen Sitzungen.
- **Stimmen kosten Länge.** Seit den Stimmprofilen sind Beiträge länger. Eine
  Sitzung mit drei Figuren kostete im Vergleich 2,27 statt 1,22 USD, bei vier
  statt zwei Runden.
- **Figurentreue ist nicht garantiert.** Das Modell trifft die Stimme meist,
  aber nicht immer. Fakten zu realen Personen stammen aus dem Modellwissen und
  sind nicht einzeln geprüft.
- **Vibration** funktioniert nur auf Android. Safari unterstützt
  `navigator.vibrate` nicht.
- **Ohne Internet kein Rat.** Das Modell läuft bei Anthropic, OpenAI oder Google.
- **Kosten sind Schätzungen** nach Listenpreis. Beim Anbieter Claude Code
  rechnet Anthropic über das Claude-Konto ab.
  Bei ChatGPT und Gemini ist der Betrag ein Richtwert nach Claude-Listenpreis;
  das Abo des Anbieters zählt eigene Nutzungsgrenzen.
- **ChatGPT und Gemini sind weniger erprobt als Claude.** Die Anweisungen wurden
  mit Claude entwickelt. Gemini hält die Antwortform nicht von selbst ein; die
  Tafelrunde prüft und fragt einmal nach. Mit Gemini lief bisher keine echte Beratung.
- **Codex und Gemini CLI ändern sich schnell.** Neue Fassungen können Schalter
  umbenennen. Die Tafelrunde versucht es dann einmal ohne die Sparschalter.
