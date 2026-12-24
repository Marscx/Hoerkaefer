// Zeichnungen der Hindernisse, passend zu den Namen in sounds.js.
// Jede füllt ungefähr einen Kreis mit Radius 20 um den Nullpunkt: so gross ist das Hindernis im Spiel.

// Zeichenbefehle kurz erklärt: moveTo setzt den Stift an, lineTo zieht eine Gerade,
// quadraticCurveTo und bezierCurveTo ziehen Bögen, arc und ellipse Kreise und Ovale,
// fill füllt die Form, stroke zieht den Rand.
const INK = '#2b2118';
const TAU = Math.PI * 2;

// Zeichnet das Hindernis «name» an die Stelle x, y. Das ist die einzige Funktion,
// die andere Dateien aufrufen.
export function drawObstacleArt(ctx, name, x, y, scale = 1, shadow = true) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (shadow) {
        ctx.fillStyle = 'rgba(30, 60, 20, 0.28)';
        ctx.beginPath();
        ctx.ellipse(2, 5, 21, 19, 0, 0, TAU);
        ctx.fill();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ART[name](ctx);
    ctx.restore();
}

// Hilfen, damit die Zeichnungen unten kurz bleiben: beliebige Form, Oval, Linien, Auge.
function shape(ctx, fill, build, outlined = true) {
    ctx.beginPath();
    build();
    ctx.fillStyle = fill;
    ctx.fill();
    if (outlined) ctx.stroke();
}

function oval(ctx, fill, x, y, rx, ry = rx, angle = 0, outlined = true) {
    shape(ctx, fill, () => ctx.ellipse(x, y, rx, ry, angle, 0, TAU), outlined);
}

// points: Liste von Linienzügen [[x, y], [x, y], ...]
function lines(ctx, color, width, ...paths) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    paths.forEach(path => path.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))));
    ctx.stroke();
    ctx.restore();
}

function eye(ctx, x, y, radius) {
    oval(ctx, '#ffffff', x, y, radius);
    oval(ctx, INK, x, y, radius * 0.5, radius * 0.5, 0, false);
}

// Pro Geräusch eine Zeichnung. Die Namen müssen zu sounds.js passen.
// Um ein neues Hindernis zu ergänzen, braucht es je einen Eintrag hier und dort.
const ART = {
    Grille(ctx) {
        lines(ctx, INK, 2,
            [[-5, 4], [-17, -5], [-19, 17]], [[5, 4], [17, -5], [19, 17]],
            [[-5, -3], [-14, -10]], [[5, -3], [14, -10]],
            [[-3, -14], [-10, -21]], [[3, -14], [10, -21]]);
        oval(ctx, '#8a5a2b', 0, 5, 8, 14);
        shape(ctx, '#b57d3f', () => { ctx.ellipse(-3, 7, 4, 11, 0.15, 0, TAU); });
        shape(ctx, '#b57d3f', () => { ctx.ellipse(3, 7, 4, 11, -0.15, 0, TAU); });
        oval(ctx, '#6d431c', 0, -10, 7, 6);
        eye(ctx, -4, -12, 2.6);
        eye(ctx, 4, -12, 2.6);
    },
    Holz(ctx) {
        oval(ctx, '#7a4a25', 0, 0, 20);
        oval(ctx, '#e2b77d', 0, 0, 16, 16, 0, false);
        ctx.strokeStyle = '#b07f45';
        ctx.lineWidth = 1.5;
        [12, 8, 4].forEach(r => { ctx.beginPath(); ctx.ellipse(1, 0, r, r * 0.92, 0.4, 0, TAU); ctx.stroke(); });
        lines(ctx, '#8c5e2e', 1.8, [[4, 2], [14, 7]], [[-6, -5], [-11, -11]]);
    },
    Bongo(ctx) {
        shape(ctx, '#c4512d', () => {
            ctx.moveTo(-18, -10);
            ctx.quadraticCurveTo(-16, 8, -11, 17);
            ctx.quadraticCurveTo(0, 22, 11, 17);
            ctx.quadraticCurveTo(16, 8, 18, -10);
            ctx.closePath();
        });
        lines(ctx, '#ffd36b', 2.2, [[-16, -2], [-9, 9], [-3, 0], [3, 10], [9, 0], [14, 6]]);
        oval(ctx, '#f7ead0', 0, -11, 18, 7);
        oval(ctx, '#e6d2a8', 0, -11, 10, 3.5, 0, false);
    },
    Rassel(ctx) {
        ctx.rotate(0.6);
        shape(ctx, '#d9a25a', () => ctx.roundRect(-3, 4, 6, 18, 3));
        oval(ctx, '#e8457a', 0, -7, 13, 14);
        lines(ctx, '#ffd84d', 3, [[-12, -4], [-6, -8], [0, -4], [6, -8], [12, -4]]);
        [[-5, -15], [5, -15], [0, 2]].forEach(([x, y]) => oval(ctx, '#ffffff', x, y, 1.8, 1.8, 0, false));
    },
    Glas(ctx) {
        shape(ctx, 'rgba(214, 240, 250, 0.9)', () => {
            ctx.moveTo(-14, -19);
            ctx.lineTo(-10, 18);
            ctx.quadraticCurveTo(0, 22, 10, 18);
            ctx.lineTo(14, -19);
            ctx.closePath();
        });
        shape(ctx, '#7cc9ea', () => {
            ctx.moveTo(-12.2, -3);
            ctx.lineTo(-9.5, 16);
            ctx.quadraticCurveTo(0, 20, 9.5, 16);
            ctx.lineTo(12.2, -3);
            ctx.closePath();
        }, false);
        oval(ctx, '#a8def3', 0, -3, 12.2, 3, 0, false);
        oval(ctx, '#eefaff', 0, -18, 14, 4);
        lines(ctx, '#ffffff', 2.5, [[-8, -10], [-6, 11]]);
    },
    Frosch(ctx) {
        oval(ctx, '#3f9b46', -14, 13, 7, 4, -0.4);
        oval(ctx, '#3f9b46', 14, 13, 7, 4, 0.4);
        oval(ctx, '#58bf55', 0, 3, 18, 15);
        oval(ctx, '#58bf55', -9, -11, 7);
        oval(ctx, '#58bf55', 9, -11, 7);
        eye(ctx, -9, -12, 4.6);
        eye(ctx, 9, -12, 4.6);
        oval(ctx, '#d6efa5', 0, 10, 11, 6, 0, false);
        ctx.beginPath();
        ctx.arc(0, -3, 11, 0.35, Math.PI - 0.35);
        ctx.stroke();
    },
    Vogel(ctx) {
        shape(ctx, '#2f6fb3', () => { ctx.moveTo(-12, 4); ctx.lineTo(-23, -3); ctx.lineTo(-21, 9); ctx.closePath(); });
        shape(ctx, '#f5a623', () => { ctx.moveTo(14, -9); ctx.lineTo(23, -5); ctx.lineTo(14, -2); ctx.closePath(); });
        lines(ctx, '#d9822b', 2.2, [[-3, 15], [-3, 21]], [[4, 15], [4, 21]]);
        oval(ctx, '#4a97dd', 0, 0, 17, 16.5);
        oval(ctx, '#fbe6c8', 4, 6, 10, 9, 0, false);
        oval(ctx, '#2f6fb3', -6, 3, 9, 6, 0.5);
        eye(ctx, 7, -7, 3.8);
    },
    Biene(ctx) {
        oval(ctx, 'rgba(235, 247, 255, 0.9)', -8, -11, 7, 10, -0.5);
        oval(ctx, 'rgba(235, 247, 255, 0.9)', 5, -12, 7, 10, 0.4);
        const body = () => ctx.ellipse(-1, 4, 18, 12, 0, 0, TAU);
        shape(ctx, '#ffc928', body);
        ctx.save();
        ctx.beginPath();
        body();
        ctx.clip();
        ctx.fillStyle = INK;
        [-14, -5, 4].forEach(x => ctx.fillRect(x, -10, 4.5, 28));
        ctx.restore();
        eye(ctx, 12, 1, 3.2);
        lines(ctx, INK, 1.8, [[12, -5], [16, -13]], [[15, -3], [21, -9]]);
    },
    Tropfen(ctx) {
        shape(ctx, '#3d9fe0', () => {
            ctx.moveTo(0, -22);
            ctx.bezierCurveTo(5, -11, 16, -3, 16, 6);
            ctx.arc(0, 6, 16, 0, Math.PI);
            ctx.bezierCurveTo(-16, -3, -5, -11, 0, -22);
        });
        ctx.strokeStyle = '#d5effc';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 6, 10, Math.PI * 0.62, Math.PI * 1.08);
        ctx.stroke();
    },
    Blech(ctx) {
        shape(ctx, '#aeb8c2', () => {
            ctx.moveTo(-15, -13);
            ctx.lineTo(-15, 14);
            ctx.ellipse(0, 14, 15, 5.5, 0, Math.PI, 0, true);
            ctx.lineTo(15, -13);
            ctx.closePath();
        });
        shape(ctx, '#d9483b', () => {
            ctx.moveTo(-15, -4);
            ctx.lineTo(-15, 9);
            ctx.ellipse(0, 9, 15, 5.5, 0, Math.PI, 0, true);
            ctx.lineTo(15, -4);
            ctx.ellipse(0, -4, 15, 5.5, 0, 0, Math.PI);
        });
        oval(ctx, '#e3e9ee', 0, -13, 15, 5.5);
        oval(ctx, '#c3ccd4', 0, -13, 10, 3.2, 0, false);
        lines(ctx, '#ffffff', 2, [[-10, 3], [-10, 10]]);
    }
};
