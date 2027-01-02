// Joystick on one half of the screen (touch or mouse), plus arrow keys / WASD
const Controls = {
  x: 0, z: 0, keys: {}, swapped: false,
  init(area) {
    const stick = document.getElementById('stick'), knob = document.getElementById('knob');
    const hint = document.getElementById('hint'), swap = document.getElementById('swap');
    let id = null, startX = 0, startY = 0;

    const reset = () => {                 // joystick goes back to its resting place
      id = null;
      this.x = this.z = 0;
      stick.classList.add('idle');
      stick.style.left = stick.style.top = stick.style.bottom = '';
      knob.style.transform = '';
    };
    const setSides = swapped => {
      this.swapped = swapped;
      document.body.classList.toggle('swapped', swapped);
      hint.textContent = `Drag on the ${swapped ? 'right' : 'left'} half to walk`;
      swap.textContent = swapped ? 'Left side: combat\nRight side: walking\n⇄ Tap to swap' : 'Left side: walking\nRight side: combat\n⇄ Tap to swap';
      reset();
    };

    let saved = false;
    try { saved = localStorage.getItem('fuzzlekins-swapped') === 'yes'; } catch (err) { /* private mode */ }
    setSides(saved);
    swap.addEventListener('click', () => {
      setSides(!this.swapped);
      swap.blur();
      try { localStorage.setItem('fuzzlekins-swapped', this.swapped ? 'yes' : 'no'); } catch (err) { /* private mode */ }
    });

    area.addEventListener('pointerdown', e => {
      const onRight = e.clientX > innerWidth / 2;
      if (id !== null || onRight !== this.swapped) return;   // other half is for combat
      id = e.pointerId; startX = e.clientX; startY = e.clientY;
      area.setPointerCapture(id);
      stick.style.left = startX + 'px';
      stick.style.top = startY - 55 + 'px';
      stick.style.bottom = 'auto';
      stick.classList.remove('idle');
      hint.hidden = true;
    });
    area.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      let dx = e.clientX - startX, dy = e.clientY - startY;
      const d = Math.hypot(dx, dy), max = 45;
      if (d > max) { dx *= max / d; dy *= max / d; }
      this.x = dx / max; this.z = dy / max;
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
    });
    const end = e => { if (e.pointerId === id) reset(); };
    area.addEventListener('pointerup', end);
    area.addEventListener('pointercancel', end);
    this.stopZoom(area);
    addEventListener('keydown', e => { this.keys[e.key.toLowerCase()] = true; hint.hidden = true; });
    addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; });
    addEventListener('blur', () => { this.keys = {}; reset(); });
  },
  // Safari on iPhone zooms the page on fast taps or two fingers, so switch that off
  stopZoom(area) {
    const stop = e => { if (e.cancelable) e.preventDefault(); };
    const hard = { passive: false };      // lets us cancel Safari's own gestures
    [area, document.getElementById('attack')].forEach(part =>
      ['touchstart', 'touchmove', 'touchend'].forEach(type => part.addEventListener(type, stop, hard)));
    ['gesturestart', 'gesturechange', 'gestureend', 'dblclick'].forEach(type => document.addEventListener(type, stop, hard));
    document.addEventListener('touchstart', e => { if (e.touches.length > 1) stop(e); }, hard);
    document.addEventListener('touchmove', e => { if (e.touches.length > 1) stop(e); }, hard);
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