// Spielmodus «Krabbeln»: die Wiese von oben
//
// Hier schaut man von oben auf das Feld. Positionen sind direkt Pixel:
// x von links nach rechts, y von oben nach unten.
import Avatar from './avatar.js';
import { createMeadow, drawGoal, drawStart } from './meadow.js';
import { HEARING_RANGE, placeObstacles } from './obstacles.js';
import { clamp, gapBetween, nearness } from './utils.js';

const NUMBER_OF_OBSTACLES = 10;
const RELEASE_DELAY = 0.12; // Sekunden
// Tempo pro Level in Pixeln pro Sekunde. auto: der Käfer krabbelt von selbst weiter
const LEVELS = [
    { speed: 110, auto: false },
    { speed: 40, auto: true },
    { speed: 60, auto: true },
    { speed: 85, auto: true },
    { speed: 115, auto: true }
];

// Dieser Modus hat dieselben Funktionen wie FlightMode, damit game.js beide gleich behandeln kann.
export default class CrawlMode {
    level = 1;

    // «get»: wird wie ein Wert gelesen (mode.startText), aber jedes Mal neu berechnet.
    get startText() {
        return LEVELS[this.level - 1].auto ? 'Los! Gib dem Käfer eine Richtung.' : 'Los! Krabble zur weissen Blume.';
    }

    // Start unten links, Ziel oben rechts.
    constructor(ctx, width, height, pixelRatio, image) {
        this.ctx = ctx;
        this.width = width;
        this.height = height;
        this.image = image;
        this.meadow = createMeadow(width, height, pixelRatio);
        this.startField = { x: 20, y: height - 40, size: 20 };
        this.goalField = { x: width - 40, y: 20, size: 20 };
        this.obstacles = [];
        this.backToStart();
    }

    // Neue Runde: Hindernisse neu verteilen.
    newRound() {
        this.obstacles = placeObstacles(NUMBER_OF_OBSTACLES, this.width, this.height, [this.startField, this.goalField]);
        this.backToStart();
    }

    // Käfer zurück an den Start, ohne Richtung.
    backToStart() {
        this.avatar = new Avatar(this.startField.x, this.startField.y, this.image);
        this.atWall = false;
        this.heading = { x: 0, y: 0 };
        this.releaseTime = 0;
    }

    // Liefert 'crash', 'goal' oder null
    update(seconds, keys, audio) {
        this.move(seconds, keys, audio);
        const { avatar, goalField } = this;
        if (this.obstacles.some(obstacle => gapBetween(avatar, obstacle) <= 0)) return 'crash';
        if (Math.hypot(avatar.x - goalField.x, avatar.y - goalField.y) < goalField.size + 10) return 'goal';
        return null;
    }

    // Bewegt den Käfer. Die Richtung wird auf die Länge 1 gebracht, sonst wäre er
    // schräg schneller als gerade.
    move(seconds, keys, audio) {
        const { auto, speed } = LEVELS[this.level - 1];
        const direction = auto ? this.autoDirection(seconds, keys) : keys;
        const length = Math.hypot(direction.x, direction.y);
        if (length === 0) {
            this.atWall = false;
            return;
        }
        const { avatar } = this;
        avatar.move(direction.x / length * speed * seconds, direction.y / length * speed * seconds);

        // Am Rand stoppen und beim ersten Anstossen den Wandton spielen.
        const margin = avatar.size / 2;
        const x = clamp(avatar.x, margin, this.width - margin);
        const y = clamp(avatar.y, margin, this.height - margin);
        const hitsWall = x !== avatar.x || y !== avatar.y;
        if (hitsWall && !this.atWall) audio.playWall();
        this.atWall = hitsWall;
        avatar.x = x;
        avatar.y = y;
    }

    // Der Käfer behält seine Richtung bei, bis eine neue kommt.
    // Vor der ersten Richtung wartet er am Start.
    autoDirection(seconds, keys) {
        const { heading } = this;
        if (keys.x === 0 && keys.y === 0) {
            this.releaseTime = 0;
            return heading;
        }
        // Beim Loslassen einer Schräge gehen die zwei Tasten nie genau gleichzeitig hoch.
        // Darum gilt eine einzelne übrig gebliebene Taste erst nach kurzer Zeit.
        const leftover = heading.x !== 0 && heading.y !== 0 &&
            ((keys.x === heading.x && keys.y === 0) || (keys.y === heading.y && keys.x === 0));
        this.releaseTime = leftover ? this.releaseTime + seconds : 0;
        if (!leftover || this.releaseTime > RELEASE_DELAY) this.heading = { ...keys };
        return this.heading;
    }

    // Richtet jedes Hindernisgeräusch aus und lässt es je nach Abstand klingen.
    updateSounds(audio) {
        const { avatar } = this;
        this.obstacles.forEach(obstacle => {
            obstacle.source.setDirection(obstacle.x - avatar.x, obstacle.y - avatar.y);
            audio.pulse(obstacle, nearness(gapBetween(avatar, obstacle), HEARING_RANGE));
        });
    }

    // Wiese, Start, Ziel, allenfalls Hindernisse, zuletzt der Käfer.
    draw(showObstacles) {
        const { ctx } = this;
        ctx.drawImage(this.meadow, 0, 0, this.width, this.height);
        drawStart(ctx, this.startField);
        drawGoal(ctx, this.goalField);
        if (showObstacles) this.obstacles.forEach(obstacle => obstacle.draw(ctx));
        if (this.image.complete) this.avatar.draw(ctx);
    }
}
