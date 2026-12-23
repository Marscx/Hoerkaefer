import Avatar from './avatar.js';
import GameAudio from './audio.js';
import { createMeadow, drawGoal, drawStart } from './meadow.js';
import { HEARING_RANGE, placeObstacles } from './obstacles.js';
import { setupTouchpad } from './touchpad.js';
import { clamp, gapBetween, nearness } from './utils.js';

const WIDTH = 800;
const HEIGHT = 600;
const NUMBER_OF_OBSTACLES = 10;
const SPEED = 110;        // Pixel pro Sekunde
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
const meadow = createMeadow(WIDTH, HEIGHT, pixelRatio);
const startButton = document.getElementById('startButton');
const colorButton = document.getElementById('colorButton');
const statusText = document.getElementById('status');

const startField = { x: 20, y: HEIGHT - 40, size: 20 };
const goalField = { x: WIDTH - 40, y: 20, size: 20 };

const avatarImage = new Image();
avatarImage.onload = draw;
avatarImage.src = 'assets/images/bugy.png';

const pressed = new Set();
let audioContext = null;
let audio = null;

export const game = {
    state: 'ready', // ready, playing, crashed, won
    avatar: new Avatar(startField.x, startField.y, avatarImage),
    obstacles: [],
    showObstacles: false,
    crashes: 0,
    startTime: 0,
    crashTime: 0,
    lastFrame: 0,
    atWall: false
};

startButton.addEventListener('click', startGame);
colorButton.addEventListener('click', () => setObstaclesVisible(!game.showObstacles));
document.addEventListener('keydown', event => {
    if (!(event.key in KEYS) || game.state === 'ready') return;
    event.preventDefault(); // Seite nicht scrollen
    pressed.add(event.key);
});
document.addEventListener('keyup', event => pressed.delete(event.key));
window.addEventListener('blur', () => pressed.clear());

if (navigator.maxTouchPoints > 0) document.documentElement.classList.add('touch');
setupTouchpad(document.getElementById('touchpad'), keys => {
    pressed.clear();
    keys.forEach(key => pressed.add(key));
});

// iOS hält den Ton an, wenn man die App wechselt oder das Gerät sperrt
['pointerup', 'keydown'].forEach(type => document.addEventListener(type, () => {
    if (audio && audioContext.state !== 'running') audioContext.resume();
}));

async function startGame() {
    startButton.disabled = true;
    startButton.blur();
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
    game.obstacles.forEach(obstacle => obstacle.source.dispose());
    game.obstacles = placeObstacles(NUMBER_OF_OBSTACLES, WIDTH, HEIGHT, [startField, goalField]);
    // Die Plätze sind zufällig, darum genügt es, die Geräusche der Reihe nach zu verteilen
    game.obstacles.forEach((obstacle, i) => {
        obstacle.source = audio.createSource();
        obstacle.sound = audio.obstacleSounds[i % audio.obstacleSounds.length];
    });
    game.crashes = 0;
    game.startTime = performance.now();
    setObstaclesVisible(false);
    backToStart();
    document.body.classList.add('started');
    setStatus('Los! Krabble zur weissen Blume.');
    startButton.textContent = 'Neues Spiel';
    startButton.disabled = false;
    if (firstRound) {
        game.lastFrame = performance.now();
        requestAnimationFrame(gameLoop);
    }
}

// mood: '' | 'crash' | 'win', färbt das Schild
function setStatus(text, mood = '') {
    statusText.textContent = text;
    statusText.dataset.mood = mood;
}

function backToStart() {
    game.avatar = new Avatar(startField.x, startField.y, avatarImage);
    game.atWall = false;
    game.state = 'playing';
}

function gameLoop(now) {
    // Nach einer Pause (z.B. Tab im Hintergrund) keinen grossen Sprung machen
    const seconds = clamp((now - game.lastFrame) / 1000, 0, 0.05);
    game.lastFrame = now;

    if (game.state === 'crashed' && now - game.crashTime > CRASH_PAUSE) backToStart();
    if (game.state === 'playing') {
        moveAvatar(seconds);
        checkCrashAndGoal(now);
    }
    if (game.state === 'playing') updateSounds();

    draw();
    requestAnimationFrame(gameLoop);
}

function moveAvatar(seconds) {
    let dx = 0;
    let dy = 0;
    pressed.forEach(key => {
        dx += KEYS[key][0];
        dy += KEYS[key][1];
    });
    const length = Math.hypot(dx, dy);
    if (length === 0) {
        game.atWall = false;
        return;
    }

    const { avatar } = game;
    avatar.move(dx / length * SPEED * seconds, dy / length * SPEED * seconds);

    const margin = avatar.size / 2;
    const x = clamp(avatar.x, margin, WIDTH - margin);
    const y = clamp(avatar.y, margin, HEIGHT - margin);
    const hitsWall = x !== avatar.x || y !== avatar.y;
    if (hitsWall && !game.atWall) audio.playWall();
    game.atWall = hitsWall;
    avatar.x = x;
    avatar.y = y;
}

function checkCrashAndGoal(now) {
    const { avatar } = game;
    if (game.obstacles.some(obstacle => gapBetween(avatar, obstacle) <= 0)) {
        game.state = 'crashed';
        game.crashTime = now;
        game.crashes++;
        audio.playCrash();
        setStatus(`Autsch! Zurück zum Start. Zusammenstösse: ${game.crashes}`, 'crash');
    } else if (Math.hypot(avatar.x - goalField.x, avatar.y - goalField.y) < goalField.size + 10) {
        game.state = 'won';
        audio.playWin();
        setObstaclesVisible(true);
        const time = Math.round((now - game.startTime) / 1000);
        setStatus(`Geschafft! Zeit: ${time} Sekunden, Zusammenstösse: ${game.crashes}`, 'win');
    }
}

function updateSounds() {
    const { avatar } = game;
    const now = audio.ctx.currentTime;

    game.obstacles.forEach(obstacle => {
        obstacle.source.setDirection(obstacle.x - avatar.x, obstacle.y - avatar.y);
        const near = nearness(gapBetween(avatar, obstacle), HEARING_RANGE);
        if (near > 0 && now >= obstacle.nextPulse) {
            audio.playObstacle(obstacle.source, obstacle.sound, 0.25 + 0.75 * near * near);
            obstacle.nextPulse = now + 0.65 - 0.53 * near; // Je näher, desto schneller
        }
    });
}

function setObstaclesVisible(visible) {
    game.showObstacles = visible;
    colorButton.textContent = visible ? 'Hindernisse verstecken' : 'Hindernisse zeigen';
    draw();
}

function draw() {
    ctx.drawImage(meadow, 0, 0, WIDTH, HEIGHT);
    drawStart(ctx, startField);
    drawGoal(ctx, goalField);
    if (game.showObstacles) game.obstacles.forEach(obstacle => obstacle.draw(ctx));
    if (avatarImage.complete) game.avatar.draw(ctx);
}
