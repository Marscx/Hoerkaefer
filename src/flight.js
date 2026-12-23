// Spielmodi «Fliegen» und «Höhenflug»: der Käfer fliegt durch einen Garten in 3D.
// x = rechts, y = Höhe, z = Richtung Ziel. Der Käfer fliegt von selbst vorwärts.
import { drawDaisy, drawLabel, seededRandom } from './meadow.js';
import { drawObstacleArt } from './obstacleArt.js';
import { clamp, nearness } from './utils.js';

const HALF_WIDTH = 500;     // Der Garten ist 1000 breit ...
const LENGTH = 1500;        // ... und 1500 lang
const CEILING = 260;
// Tempo pro Level: speed und climb in Einheiten, turn in Bogenmass pro Sekunde
export const LEVELS = [
    { speed: 35, turn: 1.1, climb: 50 },
    { speed: 55, turn: 1.3, climb: 65 },
    { speed: 78, turn: 1.5, climb: 80 },
    { speed: 105, turn: 1.7, climb: 95 },
    { speed: 140, turn: 2.1, climb: 120 }
];
const HEARING_RANGE = 260;
const NUMBER_OF_OBSTACLES = 10;
const OBSTACLE_RADIUS = 40;
const BEETLE_RADIUS = 16;
const MIN_SPACING = 180;    // Zwischen zwei Hindernissen kommt der Käfer immer durch
const GOAL_RADIUS = 75;
const GOAL_HEIGHT = 90;

// Kamera hinter dem Käfer
const FOCAL = 520;
const HORIZON = 200;
const CAMERA_BACK = 150;
const CAMERA_UP = 55;

export default class FlightMode {
    startText = 'Los! Fliege zur weissen Blume.';
    hasLevels = true;
    level = 1;

    constructor(ctx, width, height, image, withHeight) {
        this.ctx = ctx;
        this.width = width;
        this.height = height;
        this.image = image;
        this.withHeight = withHeight;
        this.scenery = createScenery();
        this.goal = { x: 0, z: LENGTH - 90 };
        this.obstacles = [];
        this.backToStart();
    }

    newRound() {
        this.goal = { x: (Math.random() - 0.5) * 600, z: LENGTH - 90 };
        this.obstacles = placeInGarden(this.goal, this.withHeight);
        this.backToStart();
    }

    backToStart() {
        const start = { x: 0, z: 60 };
        this.beetle = {
            ...start,
            y: this.withHeight ? 120 : OBSTACLE_RADIUS,
            heading: Math.atan2(this.goal.x - start.x, this.goal.z - start.z),
            roll: 0
        };
        this.atWall = false;
    }

    update(seconds, keys, audio) {
        const { beetle, goal } = this;
        const { speed, turn, climb } = LEVELS[this.level - 1];
        beetle.heading += keys.x * turn * seconds;
        beetle.roll += (keys.x * 0.45 - beetle.roll) * Math.min(1, seconds * 8);
        const x = beetle.x + Math.sin(beetle.heading) * speed * seconds;
        const z = beetle.z + Math.cos(beetle.heading) * speed * seconds;
        const y = beetle.y - (this.withHeight ? keys.y * climb * seconds : 0);

        beetle.x = clamp(x, -HALF_WIDTH + 25, HALF_WIDTH - 25);
        beetle.z = clamp(z, 25, LENGTH - 25);
        beetle.y = clamp(y, 25, CEILING);
        const hitsWall = beetle.x !== x || beetle.z !== z || beetle.y !== y;
        if (hitsWall && !this.atWall) audio.playWall();
        this.atWall = hitsWall;

        if (this.obstacles.some(obstacle => this.gap(obstacle) <= 0)) return 'crash';
        if (Math.hypot(beetle.x - goal.x, beetle.z - goal.z) < GOAL_RADIUS) return 'goal';
        return null;
    }

    gap(obstacle) {
        const { beetle } = this;
        return Math.hypot(obstacle.x - beetle.x, obstacle.y - beetle.y, obstacle.z - beetle.z) - OBSTACLE_RADIUS - BEETLE_RADIUS;
    }

    // Lage aus Sicht des Käfers: wie weit rechts, wie weit voraus
    fromBeetle({ x, z }) {
        const { beetle } = this;
        const sin = Math.sin(beetle.heading);
        const cos = Math.cos(beetle.heading);
        const dx = x - beetle.x;
        const dz = z - beetle.z;
        return { right: dx * cos - dz * sin, ahead: dx * sin + dz * cos };
    }

    updateSounds(audio) {
        this.obstacles.forEach(obstacle => {
            const { right, ahead } = this.fromBeetle(obstacle);
            const above = obstacle.y - this.beetle.y;
            obstacle.source.setDirection(right, -ahead, above);
            // Oben und unten kann das Gehör über Kopfhörer kaum unterscheiden.
            // Darum klingt höher, was über dem Käfer ist, und tiefer, was unter ihm ist.
            audio.pulse(obstacle, nearness(this.gap(obstacle), HEARING_RANGE), clamp(above / 110, -1, 1));
        });
    }

    // Punkt im Garten -> Punkt auf dem Bild. scale = Pixel pro Einheit
    project(point, y = 0) {
        const { right, ahead } = this.fromBeetle(point);
        const depth = ahead + CAMERA_BACK;
        const scale = FOCAL / Math.max(depth, 1);
        return {
            depth,
            scale,
            x: this.width / 2 + right * scale,
            y: HORIZON + (this.beetle.y + CAMERA_UP - y) * scale
        };
    }

    draw(showObstacles) {
        const { ctx, scenery, goal, beetle } = this;
        this.drawBackground();

        scenery.tufts.forEach(tuft => {
            const p = this.project(tuft);
            if (p.depth > 40 && p.depth < 800 && this.onScreen(p, 20)) drawTuft(ctx, p, tuft);
        });

        // Von hinten nach vorne zeichnen
        const things = [];
        const add = (point, radius, y, paint) => {
            const p = this.project(point, y);
            if (p.depth > 45 && this.onScreen(p, radius)) things.push({ depth: p.depth, paint: () => paint(p) });
        };
        // Was zwischen Kamera und Käfer steht, würde die Sicht verdecken und wird ausgeblendet
        const fading = paint => p => {
            ctx.globalAlpha = clamp((p.depth - CAMERA_BACK) / 60, 0, 1);
            paint(p);
            ctx.globalAlpha = 1;
        };
        scenery.bushes.forEach(bush => add(bush, 50, 0, fading(p => drawBush(ctx, p, bush))));
        scenery.trees.forEach(tree => add(tree, 110, 0, fading(p => drawTree(ctx, p, tree))));
        add(goal, 80, GOAL_HEIGHT, p => this.drawGoalFlower(p));
        if (showObstacles) {
            this.obstacles.forEach(obstacle => add(obstacle, 60, obstacle.y, p => this.drawObstacle(obstacle, p)));
        }
        add(beetle, 60, beetle.y, p => this.drawBeetle(p));
        things.sort((a, b) => b.depth - a.depth).forEach(thing => thing.paint());

        this.drawGoalHint();
    }

    onScreen(p, radius) {
        return p.x > -radius * p.scale && p.x < this.width + radius * p.scale;
    }

    drawBackground() {
        const { ctx, width, height, beetle } = this;
        const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
        sky.addColorStop(0, '#7cc3ee');
        sky.addColorStop(1, '#e3f4fb');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, width, HORIZON);

        // Wolken und Hügel sind weit weg: sie verschieben sich nur beim Drehen
        const turn = Math.PI * 2;
        const angleAt = x => beetle.heading + (x - width / 2) / FOCAL;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        this.scenery.clouds.forEach(cloud => {
            const offset = ((cloud.angle - beetle.heading + Math.PI) % turn + turn) % turn - Math.PI;
            const x = width / 2 + offset * FOCAL;
            if (x < -120 || x > width + 120) return;
            [[-34, 4, 20], [-8, -8, 27], [24, 0, 23], [48, 7, 14]].forEach(([dx, dy, r]) => {
                disc(ctx, x + dx * cloud.size, cloud.y + dy * cloud.size, r * cloud.size);
            });
        });
        const hills = (color, base, wave) => {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(0, HORIZON + 2);
            for (let x = 0; x <= width; x += 10) ctx.lineTo(x, HORIZON - base - wave(angleAt(x)));
            ctx.lineTo(width, HORIZON + 2);
            ctx.fill();
        };
        hills('#a9cfae', 26, a => 13 * Math.sin(3 * a) + 9 * Math.sin(7 * a + 1));
        hills('#86ba7c', 11, a => 6 * Math.sin(5 * a + 2) + 4 * Math.sin(11 * a));

        const ground = ctx.createLinearGradient(0, HORIZON, 0, height);
        ground.addColorStop(0, '#9ccb6b');
        ground.addColorStop(0.35, '#7db548');
        ground.addColorStop(1, '#68a03a');
        ctx.fillStyle = ground;
        ctx.fillRect(0, HORIZON, width, height - HORIZON);
    }

    drawShadow(point, radius) {
        const p = this.project(point);
        this.ctx.fillStyle = 'rgba(30, 60, 20, 0.28)';
        this.ctx.beginPath();
        this.ctx.ellipse(p.x, p.y, radius * p.scale, radius * 0.3 * p.scale, 0, 0, Math.PI * 2);
        this.ctx.fill();
    }

    drawObstacle(obstacle, p) {
        this.drawShadow(obstacle, OBSTACLE_RADIUS);
        drawObstacleArt(this.ctx, obstacle.sound.name, p.x, p.y, OBSTACLE_RADIUS * p.scale / 20, false);
        if (p.depth < 650) drawLabel(this.ctx, obstacle.sound.name, p.x, p.y - (OBSTACLE_RADIUS + 8) * p.scale, false);
    }

    drawBeetle(p) {
        if (!this.image.complete) return;
        const { ctx, beetle } = this;
        this.drawShadow(beetle, BEETLE_RADIUS);
        const size = BEETLE_RADIUS * 2 * p.scale;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(beetle.roll);
        ctx.drawImage(this.image, -size / 2, -size / 2, size, size);
        ctx.restore();
    }

    drawGoalFlower(p) {
        const { ctx, goal } = this;
        const foot = this.project(goal);
        ctx.strokeStyle = '#3c7d34';
        ctx.lineWidth = 9 * p.scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(foot.x, foot.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.save();
        ctx.translate(p.x, p.y);
        drawDaisy(ctx, 38 * p.scale);
        ctx.restore();
        drawLabel(ctx, 'Ziel', p.x, p.y - 62 * p.scale, false);
    }

    // Ist die Blume nicht im Bild, zeigt ein Pfeil am Rand, wohin man drehen muss
    drawGoalHint() {
        const { ctx, width } = this;
        const p = this.project(this.goal, GOAL_HEIGHT);
        if (p.depth > 45 && p.x > 10 && p.x < width - 10) return;
        const side = this.fromBeetle(this.goal).right < 0 ? -1 : 1;
        const x = side < 0 ? 34 : width - 34;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#234a1c';
        ctx.lineWidth = 4;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(x + side * 18, HORIZON);
        ctx.lineTo(x - side * 12, HORIZON - 20);
        ctx.lineTo(x - side * 12, HORIZON + 20);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
        drawLabel(ctx, 'Ziel', x, HORIZON + 42);
    }
}

function placeInGarden(goal, withHeight) {
    const height = () => (withHeight ? OBSTACLE_RADIUS + Math.random() * (CEILING - 2 * OBSTACLE_RADIUS) : OBSTACLE_RADIUS);
    const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const start = { x: 0, z: 60 };
    // Einige stehen ungefähr auf dem direkten Weg, sonst könnte man einfach geradeaus fliegen
    const onTheWay = withHeight ? [0.24, 0.38, 0.52, 0.66, 0.8] : [0.26, 0.52, 0.78];
    for (;;) {
        const placed = onTheWay.map(t => ({
            x: start.x + (goal.x - start.x) * t + (Math.random() - 0.5) * 80,
            z: start.z + (goal.z - start.z) * t,
            y: height()
        }));
        for (let tries = 0; tries < 500 && placed.length < NUMBER_OF_OBSTACLES; tries++) {
            const spot = {
                x: (Math.random() - 0.5) * 2 * (HALF_WIDTH - 60),
                z: 60 + Math.random() * (LENGTH - 120),
                y: height()
            };
            if (distance(spot, start) > 280 && distance(spot, goal) > 170 &&
                placed.every(other => distance(spot, other) >= MIN_SPACING)) placed.push(spot);
        }
        if (placed.length === NUMBER_OF_OBSTACLES) {
            // Mischen, damit nicht immer die gleichen Geräusche auf dem Weg liegen
            return placed.map(spot => ({ ...spot, order: Math.random(), nextPulse: 0, sound: null, source: null }))
                .sort((a, b) => a.order - b.order);
        }
    }
}

function createScenery() {
    const random = seededRandom(11);
    const between = (min, max) => min + random() * (max - min);
    const tufts = Array.from({ length: 1500 }, () => ({
        x: between(-HALF_WIDTH, HALF_WIDTH),
        z: between(-200, LENGTH),
        size: between(7, 16),
        color: random() < 0.5 ? '#4f8a30' : '#b4d96f',
        flower: random() < 0.14 ? ['#ffe066', '#f7b6d2', '#c9b6f2'][Math.floor(random() * 3)] : null
    }));
    const bushes = [];
    const bush = (x, z) => bushes.push({ x: x + between(-8, 8), z: z + between(-8, 8), size: between(30, 42) });
    for (let x = -HALF_WIDTH; x <= HALF_WIDTH; x += 50) {
        bush(x, -10);
        bush(x, LENGTH + 20);
    }
    for (let z = 0; z <= LENGTH; z += 50) {
        bush(-HALF_WIDTH - 20, z);
        bush(HALF_WIDTH + 20, z);
    }
    // Bäume stehen nur ausserhalb der Hecke, damit man sie nicht für Hindernisse hält
    const trees = Array.from({ length: 46 }, (_, i) => {
        const size = between(80, 150);
        if (i % 4 === 0) return { x: between(-900, 900), z: between(LENGTH + 120, LENGTH + 600), size };
        if (i % 4 === 1) return { x: between(-900, 900), z: between(-600, -150), size };
        return { x: (i % 4 === 2 ? -1 : 1) * between(HALF_WIDTH + 110, 1100), z: between(-200, LENGTH + 200), size };
    });
    const clouds = Array.from({ length: 11 }, (_, i) => ({
        angle: i / 11 * Math.PI * 2 + between(-0.15, 0.15),
        y: between(35, 105),
        size: between(0.7, 1.3)
    }));
    return { tufts, bushes, trees, clouds };
}

function disc(ctx, x, y, radius) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
}

function drawTuft(ctx, p, tuft) {
    const size = tuft.size * p.scale;
    ctx.strokeStyle = tuft.color;
    ctx.lineWidth = Math.max(0.8, 1.6 * p.scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    [-0.6, 0, 0.6].forEach(lean => {
        ctx.moveTo(p.x + lean * size * 0.3, p.y);
        ctx.lineTo(p.x + lean * size, p.y - size);
    });
    ctx.stroke();
    if (tuft.flower) {
        ctx.fillStyle = tuft.flower;
        disc(ctx, p.x, p.y - size, 3.6 * p.scale);
        ctx.fillStyle = '#e8912d';
        disc(ctx, p.x, p.y - size, 1.4 * p.scale);
    }
}

function drawBush(ctx, p, bush) {
    const size = bush.size * p.scale;
    ctx.fillStyle = '#2f6b2e';
    disc(ctx, p.x, p.y - size * 0.6, size);
    ctx.fillStyle = '#3f8239';
    disc(ctx, p.x - size * 0.2, p.y - size * 0.85, size * 0.62);
}

function drawTree(ctx, p, tree) {
    const size = tree.size * p.scale;
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(p.x - size * 0.09, p.y - size * 0.9, size * 0.18, size * 0.9);
    ctx.fillStyle = '#3c7a3a';
    disc(ctx, p.x - size * 0.33, p.y - size * 1.05, size * 0.4);
    disc(ctx, p.x + size * 0.33, p.y - size * 1.05, size * 0.4);
    ctx.fillStyle = '#4b9145';
    disc(ctx, p.x, p.y - size * 1.4, size * 0.48);
}
