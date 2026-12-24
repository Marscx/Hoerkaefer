// =============================================================================
// Hörkäfer: Hier beginnt das Programm
// =============================================================================
// Diese Datei verbindet alles: Sie holt sich die Elemente der Seite (Knöpfe,
// Spielfeld), reagiert auf Eingaben und hält das Spiel in Gang.
// Das Spielen selbst steckt in den beiden «Modi»: crawl.js (Krabbeln, von oben)
// und flight.js (Fliegen und Höhenflug, 3D). Beide haben dieselben Funktionen
// (newRound, backToStart, update, updateSounds, draw). Darum muss diese Datei
// nicht wissen, welcher Modus gerade läuft.
// Eine Übersicht über alle Dateien steht in AUFBAU.md.

// «import» holt Funktionen und Klassen aus anderen Dateien (Modulen).
import CrawlMode from './crawl.js';
import FlightMode from './flight.js';
import GameAudio from './audio.js';
import { setupTouchpad } from './touchpad.js';
import { clamp } from './utils.js';

// Grösse des Spielfelds. Alle Positionen im Spiel sind in diesen Einheiten.
const WIDTH = 800;
const HEIGHT = 600;
const CRASH_PAUSE = 1000; // Millisekunden
// Welche Pfeiltaste welche Richtung bedeutet: [x, y].
// x: -1 links, 1 rechts. y: -1 oben, 1 unten (auf dem Bildschirm zeigt y nach unten).
const KEYS = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0]
};

// «canvas» ist die Zeichenfläche der Seite, «ctx» der Stift, mit dem darauf gezeichnet wird.
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
// Auf hochauflösenden Bildschirmen feiner zeichnen, gerechnet wird immer mit 800 x 600
const pixelRatio = clamp(window.devicePixelRatio || 1, 1, 2);
canvas.width = WIDTH * pixelRatio;
canvas.height = HEIGHT * pixelRatio;
ctx.scale(pixelRatio, pixelRatio);

// Die Elemente aus index.html, gefunden über ihre id oder ihr data-Attribut.
const startButton = document.getElementById('startButton');
const stopButton = document.getElementById('stopButton');
const colorButton = document.getElementById('colorButton');
const statusText = document.getElementById('status');
const modeButtons = document.querySelectorAll('[data-mode]');
const levelButtons = document.querySelectorAll('[data-level]');

// Das Bild des Käfers. Sobald es geladen ist, wird neu gezeichnet.
const avatarImage = new Image();
avatarImage.onload = draw;
avatarImage.src = 'assets/images/bugy.png';

// Die drei Spielmodi werden einmal erzeugt und danach wiederverwendet.
// Fliegen und Höhenflug sind dieselbe Klasse; der letzte Wert sagt, ob man auch hoch und runter kann.
const modes = {
    krabbeln: new CrawlMode(ctx, WIDTH, HEIGHT, pixelRatio, avatarImage),
    fliegen: new FlightMode(ctx, WIDTH, HEIGHT, avatarImage, false),
    hoehenflug: new FlightMode(ctx, WIDTH, HEIGHT, avatarImage, true)
};

// Gerade gedrückte Pfeiltasten. Ein «Set» enthält jeden Eintrag nur einmal.
// Der Ton entsteht erst beim ersten Start (siehe startGame), darum hier noch «null» (leer).
const pressed = new Set();
let audioContext = null;
let audio = null;

// Der Spielzustand: alles, was sich während des Spiels ändert, an einem Ort.
export const game = {
    state: 'ready', // ready, playing, crashed, paused, won
    mode: modes.krabbeln,
    level: 1,
    nextLevel: null,   // nach einem Sieg: Level, das der Startknopf als nächstes startet
    showObstacles: false,
    crashes: 0,
    startTime: 0,
    crashTime: 0,
    pauseTime: 0,
    lastFrame: 0
};

// ---------- Eingaben ----------
// «addEventListener» heisst: Wenn dieses Ereignis passiert, führe die Funktion aus.
// «() => { … }» ist eine kurze Schreibweise für eine Funktion.
// Derselbe Knopf startet, pausiert und setzt fort, je nach Zustand.
startButton.addEventListener('click', () => {
    startButton.blur(); // Sonst würde die Leertaste den Knopf nochmals drücken
    if (game.state === 'playing' || game.state === 'crashed') pause();
    else if (game.state === 'paused') resume();
    else startGame();
});
// Beenden, Hindernisse zeigen, Modus und Level wählen.
stopButton.addEventListener('click', () => chooseMode(document.body.dataset.mode));
colorButton.addEventListener('click', () => setObstaclesVisible(!game.showObstacles));
modeButtons.forEach(button => button.addEventListener('click', () => chooseMode(button.dataset.mode)));
levelButtons.forEach(button => button.addEventListener('click', () => {
    setLevel(Number(button.dataset.level));
    chooseMode(document.body.dataset.mode);
}));
// Taste gedrückt: Leertaste und Esc pausieren, Pfeiltasten werden gemerkt.
document.addEventListener('keydown', event => {
    const pauseKey = event.key === 'Escape' || (event.key === ' ' && event.target.tagName !== 'BUTTON');
    if (pauseKey && !event.repeat && ['playing', 'crashed', 'paused'].includes(game.state)) {
        event.preventDefault();
        if (game.state === 'paused') resume();
        else pause();
        return;
    }
    if (!(event.key in KEYS) || game.state === 'ready') return;
    event.preventDefault(); // Seite nicht scrollen
    pressed.add(event.key);
});
// Taste losgelassen. Verliert das Fenster den Fokus, gelten alle Tasten als losgelassen.
document.addEventListener('keyup', event => pressed.delete(event.key));
window.addEventListener('blur', () => pressed.clear());
// App gewechselt, Tab gewechselt oder Bildschirm gesperrt
document.addEventListener('visibilitychange', () => {
    if (document.hidden && (game.state === 'playing' || game.state === 'crashed')) pause();
});

// Handy und iPad: Die Klasse «touch» schaltet in styles.css das Steuerkreuz ein.
// Das Steuerkreuz trägt dieselben Tastennamen ein wie die Tastatur, so braucht es nur eine Steuerlogik.
if (navigator.maxTouchPoints > 0) document.documentElement.classList.add('touch');
setupTouchpad(document.getElementById('touchpad'), keys => {
    pressed.clear();
    keys.forEach(key => pressed.add(key));
});

// iOS hält den Ton an, wenn man die App wechselt oder das Gerät sperrt
['pointerup', 'keydown'].forEach(type => document.addEventListener(type, () => {
    if (audio && audioContext.state !== 'running') audioContext.resume();
}));

// ---------- Start der Seite ----------
setLevel(1);
chooseMode('krabbeln');

// Merkt sich das Level und markiert den passenden Knopf.
function setLevel(level) {
    game.level = level;
    levelButtons.forEach(button => button.setAttribute('aria-pressed', Number(button.dataset.level) === level));
}

// Wechselt den Modus (oder beendet das laufende Spiel) und stellt alles auf Anfang.
function chooseMode(name) {
    pressed.clear();
    game.mode = modes[name];
    game.nextLevel = null;
    setState('ready');
    document.body.dataset.mode = name;
    document.body.classList.remove('started');
    modeButtons.forEach(button => button.setAttribute('aria-pressed', button.dataset.mode === name));
    releaseSources();
    game.mode.obstacles = [];
    game.mode.backToStart();
    colorButton.disabled = true; // Hindernisse gibt es erst nach dem Start
    setStatus('Bereit?');
    setObstaclesVisible(false);
}

// Meldet die Tonquellen der alten Hindernisse ab, damit nichts weiterklingt.
// «?.» heisst: nur ausführen, wenn es das Objekt überhaupt gibt.
function releaseSources() {
    Object.values(modes).forEach(mode => mode.obstacles.forEach(obstacle => {
        obstacle.source?.dispose();
        obstacle.source = null;
    }));
}

// Startet eine neue Runde: Ton vorbereiten, Hindernisse verteilen, Spielschleife anwerfen.
// «async» und «await»: Die Funktion wartet, bis das Laden fertig ist, ohne die Seite zu blockieren.
async function startGame() {
    startButton.disabled = true;
    // Ton vorbereiten. Geht dabei etwas schief, fängt «catch» den Fehler ab und meldet ihn.
    try {
        // Browser erlauben Ton erst nach einem Klick, darum entsteht der AudioContext hier
        // und muss auf iOS noch vor dem ersten await gestartet werden.
        audioContext ??= new AudioContext();
        const resumed = audioContext.resume();
        // Auf dem iPhone auch dann Ton, wenn es stummgeschaltet ist
        if (navigator.audioSession) navigator.audioSession.type = 'playback';
        if (!audio) {
            const newAudio = new GameAudio(audioContext);
            await newAudio.load('assets/sounds/obstacle-sound.mp3');
            audio = newAudio;
        }
        await resumed;
    } catch (error) {
        console.error(error);
        setStatus('Der Ton konnte nicht geladen werden. Bitte nochmals versuchen.');
        startButton.disabled = false;
        return;
    }

    // Neue Runde aufbauen. «lastFrame» ist nur ganz am Anfang 0.
    const firstRound = game.lastFrame === 0;
    releaseSources();
    if (game.nextLevel) setLevel(game.nextLevel);
    game.nextLevel = null;
    game.mode.level = game.level;
    game.mode.newRound();
    // Die Plätze sind zufällig, darum genügt es, die Geräusche der Reihe nach zu verteilen
    game.mode.obstacles.forEach((obstacle, i) => {
        obstacle.source = audio.createSource();
        obstacle.sound = audio.obstacleSounds[i % audio.obstacleSounds.length];
    });
    game.crashes = 0;
    game.startTime = performance.now();
    setState('playing');
    setObstaclesVisible(false);
    document.body.classList.add('started');
    setStatus(`Level ${game.level}: ${game.mode.startText}`);
    startButton.disabled = false;
    colorButton.disabled = false;
    if (firstRound) {
        game.lastFrame = performance.now();
        requestAnimationFrame(gameLoop);
    }
}

// Wechselt den Zustand und beschriftet den Startknopf passend.
function setState(state) {
    game.state = state;
    document.body.classList.toggle('paused', state === 'paused');
    startButton.textContent = {
        ready: 'Spiel starten',
        playing: 'Pause',
        crashed: 'Pause',
        paused: 'Weiter',
        won: game.nextLevel ? `Zu Level ${game.nextLevel}` : 'Neues Spiel'
    }[state];
}

// Pause: Eingaben vergessen und den Zeitpunkt merken.
function pause() {
    if (game.state === 'crashed') game.mode.backToStart();
    pressed.clear();
    game.pauseTime = performance.now();
    setState('paused');
    setStatus('Pause');
}

// Weiterspielen nach der Pause.
function resume() {
    game.startTime += performance.now() - game.pauseTime; // Die Pause zählt nicht zur Zeit
    pressed.clear();
    setState('playing');
    setStatus(`Level ${game.level}: Weiter geht’s!`);
}

// Schreibt den Text ins Schild unter dem Spielfeld.
// mood: '' | 'crash' | 'win', färbt das Schild
function setStatus(text, mood = '') {
    statusText.textContent = text;
    statusText.dataset.mood = mood;
}

// Die Spielschleife. Der Browser ruft sie etwa 60 Mal pro Sekunde auf
// («requestAnimationFrame»). Jedes Mal: Zustand weiterrechnen, Töne setzen, zeichnen.
// «seconds» ist die Zeit seit dem letzten Durchgang. Alle Bewegungen rechnen damit,
// so läuft das Spiel auf schnellen und langsamen Geräten gleich schnell.
function gameLoop(now) {
    // Nach einer Pause (z.B. Tab im Hintergrund) keinen grossen Sprung machen
    const seconds = clamp((now - game.lastFrame) / 1000, 0, 0.05);
    game.lastFrame = now;

    if (game.state === 'crashed' && now - game.crashTime > CRASH_PAUSE) {
        game.mode.backToStart();
        setState('playing');
    }
    // Der Modus bewegt den Käfer und meldet, was passiert ist: 'crash', 'goal' oder nichts.
    if (game.state === 'playing') {
        const event = game.mode.update(seconds, direction(), audio);
        if (event === 'crash') crash(now);
        else if (event === 'goal') win(now);
        else game.mode.updateSounds(audio);
    }

    draw();
    requestAnimationFrame(gameLoop);
}

// Gedrückte Pfeile als Richtung: x -1 bis 1 (rechts), y -1 bis 1 (unten)
function direction() {
    let x = 0;
    let y = 0;
    pressed.forEach(key => {
        x += KEYS[key][0];
        y += KEYS[key][1];
    });
    return { x, y };
}

// Zusammenstoss: Ton, Zähler, Meldung. Zurück zum Start geht es in gameLoop.
function crash(now) {
    setState('crashed');
    game.crashTime = now;
    game.crashes++;
    audio.playCrash();
    setStatus(`Autsch! Zurück zum Start. Zusammenstösse: ${game.crashes}`, 'crash');
}

// Ziel erreicht: nächstes Level vormerken, Hindernisse aufdecken, Zeit anzeigen.
function win(now) {
    game.nextLevel = game.level < levelButtons.length ? game.level + 1 : null;
    setState('won');
    audio.playWin();
    setObstaclesVisible(true);
    const time = Math.round((now - game.startTime) / 1000);
    setStatus(`Level ${game.level} geschafft! Zeit: ${time} s, Zusammenstösse: ${game.crashes}`, 'win');
}

// Hindernisse ein- oder ausblenden.
function setObstaclesVisible(visible) {
    game.showObstacles = visible;
    colorButton.textContent = visible ? 'Hindernisse verstecken' : 'Hindernisse zeigen';
    draw();
}

// Zeichnet das aktuelle Bild.
function draw() {
    game.mode.draw(game.showObstacles);
    if (game.state === 'paused') drawPause();
}

// Grüner Schleier mit dem Pausenzeichen (zwei Balken).
function drawPause() {
    ctx.fillStyle = 'rgba(31, 77, 34, 0.55)';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = '#fffbea';
    [-46, 14].forEach(x => {
        ctx.beginPath();
        ctx.roundRect(WIDTH / 2 + x, HEIGHT / 2 - 55, 32, 110, 9);
        ctx.fill();
    });
}
