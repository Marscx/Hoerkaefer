// Alles rund um die Wiese: Hintergrund, Start, Ziel, Schrift und Zufall.
// Zeichnet die Wiese einmal in ein eigenes Bild, damit das Spiel flüssig bleibt.
export function createMeadow(width, height, scale) {
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    const random = seededRandom(7); // Die Wiese sieht jedes Mal gleich aus
    const spot = () => [random() * width, random() * height];

    ctx.fillStyle = '#7db548';
    ctx.fillRect(0, 0, width, height);

    // Weiche hellere und dunklere Flecken
    for (let i = 0; i < 45; i++) {
        const [x, y] = spot();
        const radius = 50 + random() * 110;
        const color = random() < 0.5 ? '160, 208, 92' : '84, 148, 52';
        const patch = ctx.createRadialGradient(x, y, 0, x, y, radius);
        patch.addColorStop(0, `rgba(${color}, 0.4)`);
        patch.addColorStop(1, `rgba(${color}, 0)`);
        ctx.fillStyle = patch;
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    // Grasbüschel
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 900; i++) {
        const [x, y] = spot();
        const size = 4 + random() * 6;
        ctx.strokeStyle = random() < 0.5 ? 'rgba(56, 112, 36, 0.45)' : 'rgba(196, 228, 120, 0.5)';
        ctx.beginPath();
        [-0.5, 0, 0.5].forEach(lean => {
            ctx.moveTo(x + lean * 3, y);
            ctx.quadraticCurveTo(x + lean * 4, y - size * 0.6, x + lean * size, y - size);
        });
        ctx.stroke();
    }

    // Kleine Blümchen, deutlich kleiner als die Hindernisse
    const colors = ['#ffe066', '#f7b6d2', '#c9b6f2'];
    for (let i = 0; i < 70; i++) {
        const [x, y] = spot();
        ctx.fillStyle = colors[Math.floor(random() * colors.length)];
        for (let petal = 0; petal < 5; petal++) {
            const angle = petal / 5 * Math.PI * 2;
            circle(ctx, x + Math.cos(angle) * 2.4, y + Math.sin(angle) * 2.4, 1.9);
        }
        ctx.fillStyle = '#e8912d';
        circle(ctx, x, y, 1.5);
    }
    return canvas;
}

// Der Startplatz: ein grünes Blatt. «bezierCurveTo» zeichnet eine geschwungene Linie
// über Hilfspunkte.
export function drawStart(ctx, { x, y, size }) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#2f7a34';
    ctx.strokeStyle = '#1f5a26';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); // Blatt
    ctx.moveTo(-size, size);
    ctx.bezierCurveTo(-size * 1.2, -size * 0.6, -size * 0.2, -size * 1.2, size * 1.2, -size * 1.1);
    ctx.bezierCurveTo(size * 1.3, size * 0.4, size * 0.5, size * 1.2, -size, size);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#8cc56b';
    ctx.beginPath();
    ctx.moveTo(-size, size);
    ctx.quadraticCurveTo(0, 0, size, -size * 0.9);
    ctx.stroke();
    ctx.restore();
    drawLabel(ctx, 'Start', x + 4, y - size - 10, false);
}

// Das Ziel: die weisse Blume mit Schild.
export function drawGoal(ctx, { x, y, size }) {
    ctx.save();
    ctx.translate(x, y);
    drawDaisy(ctx, size);
    ctx.restore();
    drawLabel(ctx, 'Ziel', x, y + size + 26);
}

// Gänseblümchen um den Nullpunkt: 12 Blätter, jeweils um 30 Grad weitergedreht.
export function drawDaisy(ctx, size) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#c3ccd6';
    ctx.lineWidth = size / 20;
    for (let petal = 0; petal < 12; petal++) {
        ctx.rotate(Math.PI / 6);
        ctx.beginPath();
        ctx.ellipse(0, -size * 0.85, size * 0.25, size * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }
    ctx.fillStyle = '#ffc62b';
    circle(ctx, 0, 0, size * 0.45);
}

// below: Die Schrift steht unter ihrem Objekt und wächst darum nach unten
export function drawLabel(ctx, text, x, y, below = true) {
    // Auf kleinen Bildschirmen grösser schreiben, damit es lesbar bleibt
    const zoom = Math.min(1.9, Math.max(1, 800 / (ctx.canvas.clientWidth || 800)));
    const size = 15 * zoom;
    ctx.save();
    ctx.font = `bold ${size}px ui-rounded, "Trebuchet MS", sans-serif`;
    const margin = ctx.measureText(text).width / 2 + 6;
    x = Math.min(800 - margin, Math.max(margin, x));
    if (below) y += size - 15;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#234a1c';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, x, y);
    ctx.restore();
}

// Ausgefüllter Kreis.
function circle(ctx, x, y, radius) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
}

// Zufallszahlen zwischen 0 und 1 mit festem Startwert («seed»): gleicher Startwert,
// gleiche Folge. Math.random() kann das nicht.
export function seededRandom(seed) {
    return () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    };
}
