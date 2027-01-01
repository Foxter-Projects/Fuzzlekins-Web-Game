// Remembers progress in this browser
const Save = {
  key: 'fuzzlekins-save',
  // at: 'start', 'village' or a level number. reached: highest level unlocked. pieces: crystal pieces returned
  data: { at: 'start', reached: 0, pieces: 0, carrying: false },

  load() {
    try {
      const saved = JSON.parse(localStorage.getItem(this.key));
      if (saved) Object.assign(this.data, saved);
    } catch (err) { /* no saved game, or private mode */ }
  },

  set(changes) {
    Object.assign(this.data, changes);
    try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (err) { /* private mode */ }
  },

  get started() { return this.data.reached > 0 || this.data.pieces > 0; }
};