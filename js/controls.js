// Floating joystick (touch or mouse) plus arrow keys / WASD
const Controls = {
  x: 0, z: 0, keys: {},
  init(area) {
    const stick = document.getElementById('stick'), knob = document.getElementById('knob');
    const hint = document.getElementById('hint');
    let id = null, startX = 0, startY = 0;
    const reset = () => { id = null; this.x = this.z = 0; stick.hidden = true; knob.style.transform = ''; };
    area.addEventListener('pointerdown', e => {
      if (id !== null) return;
      id = e.pointerId; startX = e.clientX; startY = e.clientY;
      area.setPointerCapture(id);
      stick.style.left = startX + 'px'; stick.style.top = startY + 'px';
      stick.hidden = false; hint.hidden = true;
    });
    area.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      let dx = e.clientX - startX, dy = e.clientY - startY;
      const d = Math.hypot(dx, dy), max = 45;
      if (d > max) { dx *= max / d; dy *= max / d; }
      this.x = dx / max; this.z = dy / max;
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
    });
    area.addEventListener('pointerup', reset);
    area.addEventListener('pointercancel', reset);
    addEventListener('keydown', e => { this.keys[e.key.toLowerCase()] = true; hint.hidden = true; });
    addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; });
    addEventListener('blur', () => { this.keys = {}; reset(); });
  },
  read() {
    const k = this.keys;
    let x = this.x + (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0);
    let z = this.z + (k.s || k.arrowdown ? 1 : 0) - (k.w || k.arrowup ? 1 : 0);
    const d = Math.hypot(x, z);
    if (d > 1) { x /= d; z /= d; }
    return { x, z };
  }
};
