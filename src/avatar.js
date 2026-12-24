// Der Käfer im Modus «Krabbeln»: Position, Bild und Blickrichtung.

// x, y: Mittelpunkt in Pixeln. size: Durchmesser.
export default class Avatar {
    constructor(x, y, image) {
        this.x = x;
        this.y = y;
        this.size = 40; // Größe verdoppelt
        this.direction = 'up'; // Anfangsausrichtung
        this.image = image; // Bild des Avatars
    }

    // dx, dy: Bewegung in Pixeln
    move(dx, dy) {
        this.x += dx;
        this.y += dy;
        if (Math.abs(dx) > Math.abs(dy)) {
            this.direction = dx > 0 ? 'right' : 'left';
        } else if (dy !== 0) {
            this.direction = dy > 0 ? 'down' : 'up';
        }
    }

    // Dreht das Bild in die Laufrichtung. Winkel stehen im Bogenmass: Math.PI = 180 Grad.
    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);

        switch (this.direction) {
            case 'up':
                ctx.rotate(0);
                break;
            case 'down':
                ctx.rotate(Math.PI);
                break;
            case 'left':
                ctx.rotate(-Math.PI / 2);
                break;
            case 'right':
                ctx.rotate(Math.PI / 2);
                break;
        }

        ctx.drawImage(this.image, -this.size / 2, -this.size / 2, this.size, this.size);

        ctx.restore();
    }
}
