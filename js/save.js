// Remembers progress in this browser
const Save = {
  key: 'fuzzlekins-save',
  // at: 'start', 'village' or a level number. reached: highest level unlocked. pieces: crystal pieces returned
  // carrying: number of the piece Pip still has to give to the Elder
  data: { at: 'start', reached: 0, pieces: 0, carrying: 0 },

  load() {
    try {
      const saved = JSON.parse(localStorage.getItem(this.key));
      if (saved) Object.assign(this.data, saved);
      // bringing a piece home opens the next chapter, also for games saved before it existed
      if (this.data.pieces) this.data.reached = Math.max(this.data.reached, this.data.pieces * 4 + 1);
    } catch (err) { /* no saved game, or private mode */ }
  },

  set(changes) {
    Object.assign(this.data, changes);
    try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (err) { /* private mode */ }
  },

  get started() { return this.data.reached > 0 || this.data.pieces > 0; }
};