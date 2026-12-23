import CrawlMode from './crawl.js';
import FlightMode from './flight.js';
import GameAudio from './audio.js';
import { setupTouchpad } from './touchpad.js';
import { clamp } from './utils.js';

const WIDTH = 800;
const HEIGHT = 600;
const CRASH_PAUSE = 1000; // Millisekunden
const KEYS = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0]
};

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
// Auf hochauflösenden Bildschirmen feiner zeichnen, gerechnet wird immer mit 800 x 600
const pixelRatio = clamp(window.devicePixelRatio || 1, 1, 2);
canvas.width = WIDTH * pixelRatio;
canvas.height = HEIGHT * pixelRatio;
ctx.scale(pixelRatio, pixelRatio);

const startButton = document.getElementById('startButton');
const stopButton = document.getElementById('stopButton');
const colorButton = document.getElementById('colorButton');
const statusText = document.getElementById('status');
const modeButtons = document.querySelectorAll('[data-mode]');
const levelButtons = document.querySelectorAll('[data-level]');

const avatarImage = new Image();
avatarImage.onload = draw;
avatarImage.src = 'assets/images/bugy.png';

const modes = {
    krabbeln: new CrawlMode(ctx, WIDTH, HEIGHT, pixelRatio, avatarImage),
    fliegen: new FlightMode(ctx, WIDTH, HEIGHT, avatarImage, false),
    hoehenflug: new FlightMode(ctx, WIDTH, HEIGHT, avatarImage, true)
};

const pressed = new Set();
let audioContext = null;
let audio = null;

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

startButton.addEventListener('click', () => {
    startButton.blur(); // Sonst würde die Leertaste den Knopf nochmals drücken
    if (game.state === 'playing' || game.state === 'crashed') pause();
    else if (game.state === 'paused') resume();
    else startGame();
});
stopButton.addEventListener('click', () => chooseMode(document.body.dataset.mode));
colorButton.addEventListener('click', () => setObstaclesVisible(!game.showObstacles));
modeButtons.forEach(button => button.addEventListener('click', () => chooseMode(button.dataset.mode)));
levelButtons.forEach(button => button.addEventListener('click', () => {
    setLevel(Number(button.dataset.level));
    chooseMode(document.body.dataset.mode);
}));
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
document.addEventListener('keyup', event => pressed.delete(event.key));
window.addEventListener('blur', () => pressed.clear());
// App gewechselt, Tab gewechselt oder Bildschirm gesperrt
document.addEventListener('visibilitychange', () => {
    if (document.hidden && (game.state === 'playing' || game.state === 'crashed')) pause();
});

if (navigator.maxTouchPoints > 0) document.documentElement.classList.add('touch');
setupTouchpad(document.getElementById('touchpad'), keys => {
    pressed.clear();
    keys.forEach(key => pressed.add(key));
});

// iOS hält den Ton an, wenn man die App wechselt oder das Gerät sperrt
['pointerup', 'keydown'].forEach(type => document.addEventListener(type, () => {
    if (audio && audioContext.state !== 'running') audioContext.resume();
}));

setLevel(1);
chooseMode('krabbeln');

function setLevel(level) {
    game.level = level;
    levelButtons.forEach(button => button.setAttribute('aria-pressed', Number(button.dataset.level) === level));
}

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

function releaseSources() {
    Object.values(modes).forEach(mode => mode.obstacles.forEach(obstacle => {
        obstacle.source?.dispose();
        obstacle.source = null;
    }));
}

async function startGame() {
    startButton.disabled = true;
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

function pause() {
    if (game.state === 'crashed') game.mode.backToStart();
    pressed.clear();
    game.pauseTime = performance.now();
    setState('paused');
    setStatus('Pause');
}

function resume() {
    game.startTime += performance.now() - game.pauseTime; // Die Pause zählt nicht zur Zeit
    pressed.clear();
    setState('playing');
    setStatus(`Level ${game.level}: Weiter geht’s!`);
}

// mood: '' | 'crash' | 'win', färbt das Schild
function setStatus(text, mood = '') {
    statusText.textContent = text;
    statusText.dataset.mood = mood;
}

function gameLoop(now) {
    // Nach einer Pause (z.B. Tab im Hintergrund) keinen grossen Sprung machen
    const seconds = clamp((now - game.lastFrame) / 1000, 0, 0.05);
    game.lastFrame = now;

    if (game.state === 'crashed' && now - game.crashTime > CRASH_PAUSE) {
        game.mode.backToStart();
        setState('playing');
    }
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

function crash(now) {
    setState('crashed');
    game.crashTime = now;
    game.crashes++;
    audio.playCrash();
    setStatus(`Autsch! Zurück zum Start. Zusammenstösse: ${game.crashes}`, 'crash');
}

function win(now) {
    game.nextLevel = game.level < levelButtons.length ? game.level + 1 : null;
    setState('won');
    audio.playWin();
    setObstaclesVisible(true);
    const time = Math.round((now - game.startTime) / 1000);
    setStatus(`Level ${game.level} geschafft! Zeit: ${time} s, Zusammenstösse: ${game.crashes}`, 'win');
}

function setObstaclesVisible(visible) {
    game.showObstacles = visible;
    colorButton.textContent = visible ? 'Hindernisse verstecken' : 'Hindernisse zeigen';
    draw();
}

function draw() {
    game.mode.draw(game.showObstacles);
    if (game.state === 'paused') drawPause();
}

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
