const DEAD_ZONE = 0.12; // Anteil der Breite: in der Mitte steht der Käfer still

// Steuerkreuz für den Finger. Meldet bei jeder Änderung die gedrückten Richtungen
// als Namen der Pfeiltasten, schräg sind es zwei. Der Finger darf liegen bleiben und gleiten.
export function setupTouchpad(pad, onChange) {
    let activePointer = null;

    const update = event => {
        const box = pad.getBoundingClientRect();
        const dx = (event.clientX - box.left) / box.width - 0.5;
        const dy = (event.clientY - box.top) / box.height - 0.5;
        const keys = [];
        if (Math.hypot(dx, dy) > DEAD_ZONE) {
            // Acht gleich grosse Sektoren: tan(22.5°) trennt gerade von schräg
            const limit = Math.tan(Math.PI / 8);
            if (Math.abs(dx) > Math.abs(dy) * limit) keys.push(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
            if (Math.abs(dy) > Math.abs(dx) * limit) keys.push(dy > 0 ? 'ArrowDown' : 'ArrowUp');
        }
        show(keys);
    };

    const show = keys => {
        pad.querySelectorAll('[data-key]').forEach(arrow => {
            arrow.classList.toggle('active', keys.includes(arrow.dataset.key));
        });
        onChange(keys);
    };

    const release = event => {
        if (event.pointerId !== activePointer) return;
        activePointer = null;
        show([]);
    };

    pad.addEventListener('pointerdown', event => {
        if (activePointer !== null) return;
        event.preventDefault();
        activePointer = event.pointerId;
        update(event);
        pad.setPointerCapture(event.pointerId);
    });
    pad.addEventListener('pointermove', event => {
        if (event.pointerId === activePointer) update(event);
    });
    pad.addEventListener('pointerup', release);
    pad.addEventListener('pointercancel', release);
    pad.addEventListener('lostpointercapture', release);
    pad.addEventListener('contextmenu', event => event.preventDefault());
}
