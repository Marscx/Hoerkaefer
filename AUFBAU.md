# Den Code verstehen

Diese Seite erklärt, wie das Spiel gebaut ist. Wie man es spielt und startet, steht in der [README](README.md).

## Die drei Sorten Dateien

| Datei | Sprache | Aufgabe |
|---|---|---|
| `index.html` | HTML | **Was** auf der Seite ist: Titel, Knöpfe, Spielfeld |
| `styles.css` | CSS | **Wie** es aussieht |
| `src/*.js` | JavaScript | **Was passiert** |

## Wer braucht wen

```
index.html
└── src/game.js                Start, Eingaben, Spielschleife
    ├── crawl.js               Modus «Krabbeln» (von oben)
    │   ├── avatar.js          der Käfer
    │   ├── obstacles.js       die Hindernisse
    │   └── meadow.js          Wiese, Start, Ziel
    ├── flight.js              Modi «Fliegen» und «Höhenflug» (3D)
    ├── audio.js               Klang aus einer Richtung
    │   └── sounds.js          die Geräusche
    ├── touchpad.js            Steuerkreuz für den Finger
    └── utils.js               kleine Rechenhilfen
obstacleArt.js                 Zeichnungen der Hindernisse (für beide Modi)
```

Einige Dateien werden mehrfach gebraucht: `flight.js` holt sich zum Beispiel auch Blume und Schrift aus `meadow.js`. Was eine Datei braucht, steht immer zuoberst bei den `import`-Zeilen.

## Lesereihenfolge

1. `index.html`: Welche Knöpfe gibt es, und wie heissen sie?
2. `src/game.js`: zuerst `game` (der Zustand), dann `startGame` und `gameLoop`.
3. `src/crawl.js`: der einfache Modus. Hier sieht man die Idee des Spiels am besten.
4. `src/audio.js`: Wie entsteht der Klang von links, rechts, vorne, hinten?
5. `src/flight.js`: dasselbe in 3D. Das ist der schwierigste Teil.
6. Der Rest nach Lust: Geräusche, Zeichnungen, Steuerkreuz.

## Was während des Spiels passiert

```
Klick auf «Spiel starten»
  → startGame: Ton vorbereiten, Hindernisse verteilen
  → gameLoop, etwa 60 Mal pro Sekunde:
       1. mode.update        Käfer bewegen, Zusammenstoss? Ziel?
       2. mode.updateSounds  jedes Hindernis: Richtung und Abstand → Ton
       3. draw               Bild zeichnen
```

Das Spiel ist immer in genau einem **Zustand** (`game.state`):

| Zustand | Bedeutung | weiter mit |
|---|---|---|
| `ready` | bereit | Startknopf → `playing` |
| `playing` | läuft | Zusammenstoss → `crashed`, Ziel → `won`, Pause → `paused` |
| `crashed` | kurz angehalten | nach 1 Sekunde → `playing` |
| `paused` | Pause | «Weiter» → `playing` |
| `won` | Ziel erreicht | nächstes Level oder neues Spiel |

## Wörter, die oft vorkommen

| Im Code | Bedeutet |
|---|---|
| `const`, `let` | ein Name für einen Wert; `let` darf sich ändern |
| `function name(…) {…}` | ein Rezept, das man aufrufen kann |
| `(x) => …` | kurze Schreibweise für eine Funktion («Pfeilfunktion») |
| `class`, `new`, `this` | Bauplan, daraus gebautes Objekt, «dieses Objekt» |
| `import`, `export` | aus einer anderen Datei holen, für andere freigeben |
| `async`, `await` | auf etwas warten (z. B. Laden), ohne die Seite zu blockieren |
| `const { x, y } = punkt` | zwei Werte auf einmal aus einem Objekt nehmen |
| `...liste` | alle Einträge einzeln einsetzen |
| `a ??= b` | a nur setzen, wenn es noch leer ist |
| `a?.b` | `b` nur holen, wenn es `a` gibt |
| `forEach`, `map`, `filter` | für jeden Eintrag etwas tun, umwandeln, aussortieren |
| `ctx.…` | Zeichenbefehle für das Spielfeld |

## Zum Ausprobieren

Am besten lernt man, indem man einen Wert ändert, speichert und die Seite neu lädt.

| Versuch | Wo |
|---|---|
| Käfer schneller machen | `LEVELS` in `src/crawl.js` |
| Weniger Hindernisse | `NUMBER_OF_OBSTACLES` in `src/crawl.js` |
| Hindernisse früher hören | `HEARING_RANGE` in `src/obstacles.js` |
| Neues Geräusch | `SYNTHESIZED` in `src/sounds.js`: Frequenz ändern |
| Andere Farben der Seite | `:root` in `styles.css` |

Rückgängig machen geht mit `git checkout -- .`. Achtung: Das verwirft alle Änderungen im Projekt, die noch nicht mit Git festgehalten (committet) sind.
