// Die Geräusche der Hindernisse. Jedes ist kurz und beginnt mit einem Klick,
// weil das Gehör die Richtung vor allem am Anfang eines Geräusches erkennt.
// wave(t) liefert den Klang zum Zeitpunkt t (Sekunden).

// Die Geräusche (ausser der Grille) werden nicht geladen, sondern Zahl für Zahl
// berechnet. Eine Tonaufnahme ist eine lange Liste von Werten zwischen -1 und 1.
const TARGET_LOUDNESS = 0.16;
const CLICK = 0.5; // Anteil des Klicks

// Grundbausteine: Sinuston (weich), Sägezahn (rau), Rauschen, Ausklingen.
const sine = (f, t) => Math.sin(2 * Math.PI * f * t);
const saw = (f, t) => 2 * ((f * t) % 1) - 1;
const noise = () => Math.random() * 2 - 1;
const fade = (t, speed) => Math.exp(-t * speed);
// Ton, der gleichmässig von Frequenz a nach b gleitet
const glide = (a, b, duration, t) => Math.sin(2 * Math.PI * (a * t + (b - a) * t * t / (2 * duration)));

// Ein Eintrag pro Geräusch: Name, Dauer in Sekunden und die Formel dafür.
// Der Name muss auch in obstacleArt.js vorkommen (dort steht die Zeichnung).
const SYNTHESIZED = [
    { name: 'Holz', duration: 0.09, wave: t => (sine(850, t) + 0.6 * sine(1430, t)) * fade(t, 60) },
    { name: 'Bongo', duration: 0.16, wave: t => (sine(390, t) + 0.5 * sine(820, t)) * fade(t, 28) + 0.8 * noise() * fade(t, 90) },
    { name: 'Rassel', duration: 0.16, wave: t => noise() * (fade(t, 60) + (t > 0.07 ? fade(t - 0.07, 45) : 0)) },
    { name: 'Glas', duration: 0.25, wave: t => (sine(1900, t) + 0.6 * sine(3170, t) + 0.4 * sine(5230, t)) * fade(t, 14) },
    { name: 'Frosch', duration: 0.2, wave: t => (saw(170, t) + 0.4 * noise()) * Math.max(0, sine(16, t)) ** 2 },
    { name: 'Vogel', duration: 0.13, wave: t => glide(1500, 3600, 0.13, t) * Math.sin(Math.PI * t / 0.13) },
    { name: 'Biene', duration: 0.2, wave: t => (saw(235, t) + saw(241, t) + 0.5 * noise()) * Math.sin(Math.PI * t / 0.2) },
    { name: 'Tropfen', duration: 0.1, wave: t => glide(420, 1500, 0.1, t) * fade(t, 25) },
    { name: 'Blech', duration: 0.22, wave: t => (Math.sign(sine(547, t)) + Math.sign(sine(813, t)) + Math.sign(sine(1361, t))) * fade(t, 20) }
];

// Liefert eine Liste von { name, buffer }. Die Grille ist der eigene Sound aus der mp3-Datei.
export function createObstacleSounds(ctx, sample) {
    const cricketStart = Math.max(0, sample.getChannelData(0).findIndex(v => Math.abs(v) > 0.1));
    const cricket = sample.getChannelData(0).slice(cricketStart, cricketStart + 0.12 * ctx.sampleRate);
    return [
        { name: 'Grille', buffer: toBuffer(ctx, cricket) },
        ...SYNTHESIZED.map(({ name, duration, wave }) => {
            const data = Float32Array.from({ length: Math.round(duration * ctx.sampleRate) }, (_, i) => wave(i / ctx.sampleRate));
            return { name, buffer: toBuffer(ctx, data) };
        })
    ];
}

// Macht aus den Zahlen ein abspielbares Geräusch: gleiche Spitze, Klick am Anfang,
// sanftes Ende und für alle etwa gleich laut.
function toBuffer(ctx, data) {
    const rate = ctx.sampleRate;
    const peak = data.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
    const fadeOut = 0.01 * rate;
    data = data.map((v, i) => {
        const click = CLICK * noise() * fade(i / rate, 250);
        return (v / peak + click) * Math.min(1, (data.length - i) / fadeOut); // Ohne Knacken enden
    });

    const gain = Math.min(TARGET_LOUDNESS / loudness(data, rate), 2);
    const buffer = ctx.createBuffer(1, data.length, rate);
    buffer.copyToChannel(data.map(v => v * gain), 0);
    return buffer;
}

// Tiefe Töne wirken leiser, darum zählen sie hier weniger (einfacher Hochpass bei 500 Hz)
function loudness(data, rate) {
    const k = Math.exp(-2 * Math.PI * 500 / rate);
    let low = 0;
    let energy = 0;
    data.forEach(v => {
        low = k * low + (1 - k) * v;
        energy += (v - low) ** 2;
    });
    return Math.sqrt(energy / (0.15 * rate));
}
