# Hörkäfer

Dies ist ein einfaches JavaScript-Spiel, in dem ein Avatar in Form eines Marienkäfers mit den Pfeiltasten über ein Spielfeld navigiert. Der Spieler muss akustischen Hindernissen im Dunkeln ausweichen.

## Projektstruktur

```
Hoerkaefer
├── src
│   ├── game.js          # Einstiegspunkt: Modus-Auswahl, Ablauf, Eingabe
│   ├── crawl.js         # Modus «Krabbeln» (von oben)
│   ├── flight.js        # Modi «Fliegen» und «Höhenflug» (3D)
│   ├── avatar.js        # Definition der Avatar-Klasse
│   ├── audio.js         # Räumlicher Klang (Web Audio, HRTF)
│   ├── meadow.js        # Wiese, Start und Ziel
│   ├── obstacleArt.js   # Zeichnungen der Hindernisse
│   ├── touchpad.js      # Steuerkreuz für Handy und iPad
│   ├── sounds.js        # Die zehn Geräusche der Hindernisse
│   ├── obstacles.js     # Hindernis-Klasse und zufällige Platzierung
│   └── utils.js         # Hilfsfunktionen
├── assets
│   ├── sounds
│   │   └── obstacle-sound.mp3  # Audio-Datei für Hindernisse
│   └── images
│       └── bugy.png            # Bild des Marienkäfers
├── index.html          # Haupt-HTML-Datei
├── styles.css          # CSS-Stile für das Spiel
└── README.md           # Dokumentation
```

## Code verstehen

Wie die Dateien zusammenhängen und wo man beginnt, steht in [AUFBAU.md](AUFBAU.md).

## Starten

Das Spiel braucht einen lokalen Webserver, ein Doppelklick auf `index.html` genügt nicht:

```
python3 -m http.server 8799
```

Danach http://localhost:8799 im Browser öffnen.

## Spielmodi

- **Krabbeln:** die Wiese von oben, der Käfer läuft in alle Richtungen. Ab Level 2 krabbelt er von selbst weiter, man gibt nur die Richtung an.
- **Fliegen:** 3D, der Käfer fliegt von selbst vorwärts, man lenkt links und rechts.
- **Höhenflug:** wie Fliegen, zusätzlich hoch und runter. Hindernisse über dem Käfer klingen höher und steigend, Hindernisse darunter tiefer und fallend.

Jeder Modus hat fünf Levels mit steigendem Tempo. Nach einem Sieg führt der Startknopf ins nächste Level.

## Nutzung

- Kopfhörer aufsetzen (links und rechts richtig herum) und das Spiel starten.
- Mit den Pfeiltasten den Marienkäfer steuern, auf Handy und iPad mit dem Steuerkreuz. Die Hindernisse sind unsichtbar.
- Das Ziel ist die grosse weisse Blume oben rechts.
- Jedes Hindernis hat ein eigenes Geräusch: je näher, desto schneller und lauter.
- «Hindernisse zeigen» blendet die Hindernisse mit dem Namen ihres Geräusches ein.
- Oben auf dem Spielfeld ist vorne. Was hinter dem Käfer (unten) liegt, klingt dumpfer.
- Pause: roter Knopf, Leertaste oder Esc. Beim Wechsel in eine andere App pausiert das Spiel von selbst.
- Bei einem Zusammenstoss geht es zurück zum Start, die Hindernisse bleiben am gleichen Ort.

## Einstellungen

- `src/crawl.js`: Anzahl Hindernisse, Tempo der Levels beim Krabbeln
- `src/obstacles.js`: Hörweite, Mindestabstände beim Krabbeln
- `src/flight.js`: Grösse des Gartens, Tempo der Levels, Hörweite beim Fliegen
- `src/sounds.js`: Klang der einzelnen Hindernisse
- `src/audio.js`: Lautstärke der Hindernisse

## Lizenz

Dieses Projekt ist unter der MIT-Lizenz lizenziert.
