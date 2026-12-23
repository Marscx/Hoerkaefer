// Räumlicher Klang für Kopfhörer (Web Audio, HRTF).
// Die Karte ist fest: oben auf dem Spielfeld = vor dir, rechts = rechts.
// Ein Ton von rechts heisst also immer: Das Hindernis liegt in Richtung Pfeil rechts.

import { createObstacleSounds } from './sounds.js';

const LAUTSTAERKE_HINDERNIS = 0.47;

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

    async load(url) {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`${url}: ${response.status}`);
        const sample = await this.ctx.decodeAudioData(await response.arrayBuffer());
        this.obstacleSounds = createObstacleSounds(this.ctx, sample);
    }

    createSource() {
        return new SpatialSource(this.ctx, this.out);
    }

    playObstacle(source, sound, volume) {
        const node = this.ctx.createBufferSource();
        const gain = this.ctx.createGain();
        node.buffer = sound.buffer;
        gain.gain.value = volume * LAUTSTAERKE_HINDERNIS;
        node.connect(gain).connect(source.input);
        node.start();
    }

    playCrash() {
        const t = this.ctx.currentTime;
        this.playTone(this.out, 160, t, 0.5, 0.5, 'sawtooth', 50);
        this.playBuffer(this.noise, this.out, t, 0, 0.25, 0.4, 0.5);
    }

    playWall() {
        this.playTone(this.out, 110, this.ctx.currentTime, 0.12, 0.4, 'sine', 70);
    }

    playWin() {
        [523, 659, 784, 1047].forEach((f, i) => {
            this.playTone(this.out, f, this.ctx.currentTime + i * 0.14, 0.4, 0.3, 'triangle');
        });
    }

    playBuffer(buffer, target, time, offset, duration, volume, rate) {
        const node = this.ctx.createBufferSource();
        node.buffer = buffer;
        node.playbackRate.value = rate;
        node.connect(this.envelope(target, time, duration, volume));
        node.start(time, offset);
        node.stop(time + duration);
    }

    playTone(target, frequency, time, duration, volume, type, endFrequency = frequency) {
        const node = this.ctx.createOscillator();
        node.type = type;
        node.frequency.setValueAtTime(frequency, time);
        node.frequency.exponentialRampToValueAtTime(endFrequency, time + duration);
        node.connect(this.envelope(target, time, duration, volume));
        node.start(time);
        node.stop(time + duration);
    }

    envelope(target, time, duration, volume) {
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.exponentialRampToValueAtTime(Math.max(volume, 0.0002), time + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
        gain.connect(target);
        return gain;
    }
}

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
        this.setDirection(0, -1, true);
    }

    // dx, dy: Vektor vom Käfer zur Schallquelle in Spielfeld-Pixeln
    setDirection(dx, dy, immediately = false) {
        const length = Math.hypot(dx, dy) || 1;
        const right = dx / length;
        const behind = dy / length; // 1 = genau hinter dem Käfer (unten)
        // Vorne und hinten klingen über Kopfhörer sehr ähnlich.
        // Darum wird alles hinter dem Käfer zusätzlich hörbar dumpfer.
        const cutoff = 18000 * Math.pow(2000 / 18000, Math.max(0, behind));
        const set = (param, value) => {
            if (immediately) param.value = value;
            else param.setTargetAtTime(value, this.ctx.currentTime, 0.02);
        };
        set(this.panner.positionX, right);
        set(this.panner.positionZ, behind);
        set(this.filter.frequency, cutoff);
        set(this.input.gain, 1 + 0.6 * Math.max(0, behind)); // Gleicht die Dämpfung des Filters aus
    }

    dispose() {
        this.input.disconnect();
        this.filter.disconnect();
        this.panner.disconnect();
    }
}

function createNoise(ctx) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
}
