// Abstand zwischen dem Rand des Käfers und dem Rand des Hindernisses (<= 0: Zusammenstoss)
export function gapBetween(avatar, obstacle) {
    return Math.hypot(avatar.x - obstacle.x, avatar.y - obstacle.y) - avatar.size / 2 - obstacle.size;
}

// 0 = an der Hörgrenze oder weiter weg, 1 = Berührung
export function nearness(gap, range) {
    return Math.min(1, Math.max(0, 1 - gap / range));
}

export function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}
