// Tap-to-continue story bubbles
const Dialogue = {
  open: false,
  init() {
    this.box = document.getElementById('dialogue');
    this.who = document.getElementById('who');
    this.line = document.getElementById('line');
    this.box.addEventListener('click', () => this.next());
    document.getElementById('skip').addEventListener('click', e => {
      e.stopPropagation();
      this.close();
    });
    addEventListener('keydown', e => {
      if (this.open && !Menu.open && !e.repeat && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        this.next();
      }
    });
  },
  start(lines, done) {
    this.lines = lines; this.index = 0; this.done = done; this.open = true;
    this.box.hidden = false;
    this.show();
  },
  show() {
    const l = this.lines[this.index];
    this.who.textContent = l.who;
    Sound.talk(l.who);
    this.line.textContent = l.text;
  },
  next() {
    if (!this.open) return;
    if (++this.index < this.lines.length) this.show();
    else this.close();
  },
  close() {
    if (!this.open) return;
    this.open = false;
    this.box.hidden = true;
    const done = this.done;
    this.done = null;
    if (done) done();
  }
};