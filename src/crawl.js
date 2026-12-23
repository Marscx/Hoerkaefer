// Spielmodus «Krabbeln»: die Wiese von oben
import Avatar from './avatar.js';
import { createMeadow, drawGoal, drawStart } from './meadow.js';
import { HEARING_RANGE, placeObstacles } from './obstacles.js';
import { clamp, gapBetween, nearness } from './utils.js';

const NUMBER_OF_OBSTACLES = 10;
const SPEED = 110; // Pixel pro Sekunde

export default class CrawlMode {
    startText = 'Los! Krabble zur weissen Blume.';
    hasLevels = false;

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

    newRound() {
        this.obstacles = placeObstacles(NUMBER_OF_OBSTACLES, this.width, this.height, [this.startField, this.goalField]);
        this.backToStart();
    }

    backToStart() {
        this.avatar = new Avatar(this.startField.x, this.startField.y, this.image);
        this.atWall = false;
    }

    // Liefert 'crash', 'goal' oder null
    update(seconds, keys, audio) {
        this.move(seconds, keys, audio);
        const { avatar, goalField } = this;
        if (this.obstacles.some(obstacle => gapBetween(avatar, obstacle) <= 0)) return 'crash';
        if (Math.hypot(avatar.x - goalField.x, avatar.y - goalField.y) < goalField.size + 10) return 'goal';
        return null;
    }

    move(seconds, keys, audio) {
        const length = Math.hypot(keys.x, keys.y);
        if (length === 0) {
            this.atWall = false;
            return;
        }
        const { avatar } = this;
        avatar.move(keys.x / length * SPEED * seconds, keys.y / length * SPEED * seconds);

        const margin = avatar.size / 2;
        const x = clamp(avatar.x, margin, this.width - margin);
        const y = clamp(avatar.y, margin, this.height - margin);
        const hitsWall = x !== avatar.x || y !== avatar.y;
        if (hitsWall && !this.atWall) audio.playWall();
        this.atWall = hitsWall;
        avatar.x = x;
        avatar.y = y;
    }

    updateSounds(audio) {
        const { avatar } = this;
        this.obstacles.forEach(obstacle => {
            obstacle.source.setDirection(obstacle.x - avatar.x, obstacle.y - avatar.y);
            audio.pulse(obstacle, nearness(gapBetween(avatar, obstacle), HEARING_RANGE));
        });
    }

    draw(showObstacles) {
        const { ctx } = this;
        ctx.drawImage(this.meadow, 0, 0, this.width, this.height);
        drawStart(ctx, this.startField);
        drawGoal(ctx, this.goalField);
        if (showObstacles) this.obstacles.forEach(obstacle => obstacle.draw(ctx));
        if (this.image.complete) this.avatar.draw(ctx);
    }
}
