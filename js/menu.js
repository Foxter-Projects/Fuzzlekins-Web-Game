// Title screen, level map, pause, settings and help
const Menu = {
  open: true,
  stack: [],          // screens on top of each other, so Back works
  lastLevel: 8,       // highest level built so far
  // where each level sits on map.jpg, in % from the left and top
  spots: [
    [35, 96.8], [51, 91.9], [59.5, 86.6], [47, 81.8],          // Pine Forest
    [32, 79.3], [20.5, 75.2], [28, 69.7], [42.3, 66.3],            // Frozen Lake
    [60.5, 63], [66, 56.6], [76.5, 52], [60, 49.6],            // Misty Marsh
    [47, 45.2], [33, 43], [18.5, 38.7], [34.5, 35.2],          // Twilight Cliffs
    [54, 32.4], [43.5, 28.4], [28.5, 25], [45, 19.8]           // Hex's Fortress
  ],

  // actions: { play, newGame, level(n), restart, home }
  init(actions) {
    this.actions = actions;
    const on = (id, run) => document.getElementById(id).addEventListener('click', e => {
      e.currentTarget.blur();         // so Space and Enter don't press it again
      run();
    });
    on('play', actions.play);
    on('new-game', () => this.show('confirm'));
    on('confirm-yes', actions.newGame);
    on('resume', () => this.close());
    on('restart', actions.restart);
    on('to-title', actions.home);
    on('pause', () => this.show('paused'));
    document.querySelectorAll('[data-show]').forEach(b =>
      b.addEventListener('click', () => { b.blur(); this.show(b.dataset.show); }));
    document.querySelectorAll('[data-back]').forEach(b =>
      b.addEventListener('click', () => { b.blur(); this.back(); }));
    const play = document.getElementById('play');
    play.textContent = Save.started ? 'Continue' : 'Play';
    play.disabled = false;
    document.getElementById('new-game').hidden = !Save.started;
  },

  show(name) {
    this.stack.push(name);
    this.draw();
    if (name === 'map') this.drawMap();
  },

  back() {
    this.stack.pop();
    this.draw();
  },

  close() {
    this.stack = [];
    this.draw();
  },

  draw() {
    const top = this.stack[this.stack.length - 1];
    document.querySelectorAll('.screen').forEach(s => { s.hidden = s.id !== top; });
    this.open = !!top;
  },

  drawMap() {
    const map = document.getElementById('map-picture');
    map.querySelectorAll('button').forEach(b => b.remove());
    const reached = Math.min(Save.data.reached, this.lastLevel);
    this.spots.forEach(([x, y], i) => {
      const n = i + 1, open = n <= reached, b = document.createElement('button');
      b.className = 'spot' + (open ? '' : ' locked') + (n % 4 ? '' : ' boss') +
        (n === reached ? ' now' : '');
      b.style.left = x + '%';
      b.style.top = y + '%';
      b.style.setProperty('--chapter', Math.floor(i / 4));      // each chapter has its own button
      b.textContent = open ? n : '';
      b.disabled = !open;
      b.setAttribute('aria-label', `Level ${n}` + (open ? '' : ', locked'));
      b.addEventListener('click', () => this.actions.level(n));
      map.appendChild(b);
    });
    const scroller = document.getElementById('map');
    const spot = this.spots[Math.max(0, reached - 1)];
    scroller.scrollTop = map.offsetHeight * spot[1] / 100 - scroller.clientHeight * 0.6;
  }
};