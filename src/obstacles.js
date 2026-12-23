import { drawLabel } from './meadow.js';
import { drawObstacleArt } from './obstacleArt.js';

export const HEARING_RANGE = 105; // Ab diesem Abstand (Rand zu Rand) ist ein Hindernis hörbar

const RINGS = [35, 70, HEARING_RANGE];
const MIN_SPACING = 115;     // Zwischen zwei Hindernissen passt der Käfer immer durch
const MIN_FIELD_SPACING = 130; // Start und Ziel bleiben frei

export default class Obstacle {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.size = 20;
        this.sound = null; // { name, buffer }
        this.nextPulse = 0;
        this.source = null;
    }

    draw(ctx) {
        // Schallwellen: der äusserste Kreis zeigt die Hörgrenze
        ctx.lineWidth = 2;
        RINGS.forEach((distance, i) => {
            ctx.strokeStyle = `rgba(255, 255, 255, ${0.55 - i * 0.15})`;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size + distance, 0, Math.PI * 2);
            ctx.stroke();
        });
        drawObstacleArt(ctx, this.sound.name, this.x, this.y);
        const below = this.y <= 540;
        drawLabel(ctx, this.sound.name, this.x, this.y + (below ? 41 : -30), below);
    }
}

export function placeObstacles(count, width, height, freeFields) {
    const farEnough = (a, b, min) => Math.hypot(a.x - b.x, a.y - b.y) >= min;
    for (;;) {
        const placed = [];
        for (let tries = 0; tries < 1000 && placed.length < count; tries++) {
            const spot = { x: 20 + Math.random() * (width - 40), y: 20 + Math.random() * (height - 40) };
            if (freeFields.every(f => farEnough(spot, f, MIN_FIELD_SPACING)) &&
                placed.every(o => farEnough(spot, o, MIN_SPACING))) {
                placed.push(new Obstacle(spot.x, spot.y));
            }
        }
        if (placed.length === count) return placed;
    }
}
