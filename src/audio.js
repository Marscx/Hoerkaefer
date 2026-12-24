// Räumlicher Klang für Kopfhörer (Web Audio, HRTF).
// Die Karte ist fest: oben auf dem Spielfeld = vor dir, rechts = rechts.
// Ein Ton von rechts heisst also immer: Das Hindernis liegt in Richtung Pfeil rechts.

// So funktioniert Web Audio: Man steckt Bausteine («Nodes») wie Kabel hintereinander:
// Tonquelle -> Lautstärke -> Filter -> Richtung (Panner) -> Lautsprecher.
// HRTF ist ein Modell, wie Kopf und Ohren einen Ton aus einer Richtung verändern.
// Damit hört man über Kopfhörer, wo etwas steht.
import { createObstacleSounds } from './sounds.js';

const LAUTSTAERKE_HINDERNIS = 0.47;

// Eine «class» ist ein Bauplan. «constructor» läuft einmal beim Erzeugen mit «new».
// «this.…» sind die Werte, die dieses eine Objekt sich merkt.
export default class GameAudio {
    constructor(ctx) {
        this.ctx = ctx;
        // Der Limiter verhindert Übersteuern, wenn mehrere Hindernisse gleichzeitig klingen
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -8;
        limiter.ratio.value = 12;
        limiter.connect(ctx.destination);
        this.out = limiter;
        this.noise = createNoise(ctx);
        this.obstacleSounds = [];
    }

    // Lädt die mp3-Datei und baut daraus die Liste der Hindernis-Geräusche (siehe sounds.js).
    async load(url) {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`${url}: ${response.status}`);
        const sample = await this.ctx.decodeAudioData(await response.arrayBuffer());
        this.obstacleSounds = createObstacleSounds(this.ctx, sample);
    }

    // Jedes Hindernis bekommt seine eigene Tonquelle mit eigener Richtung.
    createSource() {
        return new SpatialSource(this.ctx, this.out);
    }

    // Lässt ein Hindernis im Takt klingen. near: 0 = Hörgrenze, 1 = Berührung.
    // above: -1 = weit unter dem Käfer, 0 = gleich hoch, 1 = weit darüber
    pulse(obstacle, near, above = 0) {
        const now = this.ctx.currentTime;
        if (near <= 0 || now < obstacle.nextPulse) return;
        this.playObstacle(obstacle.source, obstacle.sound, 0.25 + 0.75 * near * near, above);
        obstacle.nextPulse = now + 0.65 - 0.53 * near; // Je näher, desto schneller
    }

    // Spielt ein Geräusch einmal ab. «playbackRate» ändert Tempo und damit die Tonhöhe.
    playObstacle(source, sound, volume, above = 0) {
        const t = this.ctx.currentTime;
        const node = this.ctx.createBufferSource();
        const gain = this.ctx.createGain();
        node.buffer = sound.buffer;
        // Über dem Käfer: höher und steigend. Darunter: tiefer und fallend.
        node.playbackRate.setValueAtTime(2 ** (above * 0.4), t);
        node.playbackRate.exponentialRampToValueAtTime(2 ** (above * 1.1), t + 0.15);
        gain.gain.value = volume * LAUTSTAERKE_HINDERNIS;
        node.connect(gain).connect(source.input);
        node.start();
    }

    // Zusammenstoss: fallender rauer Ton plus kurzes Rauschen.
    playCrash() {
        const t = this.ctx.currentTime;
        this.playTone(this.out, 160, t, 0.5, 0.5, 'sawtooth', 50);
        this.playBuffer(this.noise, this.out, t, 0, 0.25, 0.4, 0.5);
    }

    // Anstossen am Rand: kurzer tiefer Ton.
    playWall() {
        this.playTone(this.out, 110, this.ctx.currentTime, 0.12, 0.4, 'sine', 70);
    }

    // Ziel erreicht: vier aufsteigende Töne (Frequenzen in Hertz: c, e, g, c).
    playWin() {
        [523, 659, 784, 1047].forEach((f, i) => {
            this.playTone(this.out, f, this.ctx.currentTime + i * 0.14, 0.4, 0.3, 'triangle');
        });
    }

    // Spielt einen Ausschnitt aus einer fertigen Tonaufnahme («Buffer»).
    playBuffer(buffer, target, time, offset, duration, volume, rate) {
        const node = this.ctx.createBufferSource();
        node.buffer = buffer;
        node.playbackRate.value = rate;
        node.connect(this.envelope(target, time, duration, volume));
        node.start(time, offset);
        node.stop(time + duration);
    }

    // Erzeugt einen Ton direkt («Oscillator»), der von einer Frequenz zur andern gleiten kann.
    playTone(target, frequency, time, duration, volume, type, endFrequency = frequency) {
        const node = this.ctx.createOscillator();
        node.type = type;
        node.frequency.setValueAtTime(frequency, time);
        node.frequency.exponentialRampToValueAtTime(endFrequency, time + duration);
        node.connect(this.envelope(target, time, duration, volume));
        node.start(time);
        node.stop(time + duration);
    }

    // Lautstärkeverlauf («Hüllkurve»): in 3 Millisekunden laut, dann ausklingen.
    // Ohne diesen Verlauf würde es beim Start und Ende knacken.
    envelope(target, time, duration, volume) {
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.exponentialRampToValueAtTime(Math.max(volume, 0.0002), time + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
        gain.connect(target);
        return gain;
    }
}

// Eine Tonquelle mit Richtung. Kette: input -> filter -> panner -> Ausgang.
// Der Filter («lowpass») lässt nur Töne unter einer Grenzfrequenz durch, das klingt dumpfer.
class SpatialSource {
    constructor(ctx, out) {
        this.ctx = ctx;
        this.input = ctx.createGain();
        this.filter = ctx.createBiquadFilter();
        this.filter.type = 'lowpass';
        this.filter.Q.value = 0;
        this.panner = ctx.createPanner();
        this.panner.panningModel = 'HRTF';
        this.panner.rolloffFactor = 0; // Die Distanz regelt das Spiel selbst
        this.input.connect(this.filter).connect(this.panner).connect(out);
        this.setDirection(0, -1, 0, true);
    }

    // Vektor vom Käfer zur Schallquelle: dx = rechts, dy = hinten, above = oben
    setDirection(dx, dy, above = 0, immediately = false) {
        const length = Math.hypot(dx, dy, above) || 1;
        const right = dx / length;
        const behind = dy / length; // 1 = genau hinter dem Käfer (unten)
        // Vorne und hinten klingen über Kopfhörer sehr ähnlich.
        // Darum wird alles hinter dem Käfer zusätzlich hörbar dumpfer.
        const cutoff = 18000 * Math.pow(2000 / 18000, Math.max(0, behind));
        const set = (param, value) => {
            if (immediately) param.value = value;
            else param.setTargetAtTime(value, this.ctx.currentTime, 0.02);
        };
        // Koordinaten des Panners: X = rechts, Y = oben, Z = hinten.
        set(this.panner.positionX, right);
        set(this.panner.positionY, above / length);
        set(this.panner.positionZ, behind);
        set(this.filter.frequency, cutoff);
        set(this.input.gain, 1 + 0.6 * Math.max(0, behind)); // Gleicht die Dämpfung des Filters aus
    }

    // Kabel ziehen, wenn das Hindernis nicht mehr gebraucht wird.
    dispose() {
        this.input.disconnect();
        this.filter.disconnect();
        this.panner.disconnect();
    }
}

// Eine halbe Sekunde Rauschen: lauter Zufallszahlen zwischen -1 und 1.
function createNoise(ctx) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
}
