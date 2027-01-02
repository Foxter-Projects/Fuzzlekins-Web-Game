// Enemy types. Add new ones here. Their bodies are in villains.js
const Enemies = {
  types: {
    shadowfelon: { name: 'Shadowfelon', hp: 6, speed: 2.4, size: 1 },
    thornling:   { name: 'Thornling',   hp: 2, speed: 3.0, size: 0.75 },
    slinger:     { name: 'Cone Slinger', hp: 3, speed: 1.8, size: 0.85, shooter: true },
    creeper:     { name: 'Root Creeper', hp: 3, speed: 1.6, size: 0.9, trapper: true },
    skitter:     { name: 'Frost Skitter', hp: 3, speed: 3.4, size: 0.8, dasher: true },
    spitter:     { name: 'Snowspitter', hp: 3, speed: 1.6, size: 0.9, spitter: true },
    wisp:        { name: 'Mist Wisp', hp: 3, speed: 2, size: 0.95, misty: true },
    hopper:      { name: 'Mudhopper', hp: 3, speed: 2, size: 0.9, hopper: true },
    sporeling:   { name: 'Sporeling', hp: 3, speed: 1.5, size: 0.9, sporer: true },
    mimic:       { name: 'Mimic Moss', hp: 3, speed: 2, size: 0.95, mimic: true },
    hulk:        { name: 'Stump Hulk', hp: 18, speed: 2.0, size: 1.5, boss: true, slammer: true },
    snag:        { name: 'Snag', hp: 30, speed: 2.2, size: 1.3, boss: true, caster: true, helpers: 'thornling' },
    lump:        { name: 'Ice Lump', hp: 15, speed: 1.7, size: 1.5, boss: true, lobber: true, ice: 9 },
    puff:        { name: 'Puff', hp: 27, speed: 1.9, size: 1.35, boss: true, blower: true, helpers: 'skitter' },
    belly:       { name: 'Bog Belly', hp: 20, speed: 1.5, size: 1.4, boss: true, burper: true },
    mottle:      { name: 'Mottle', hp: 27, speed: 2, size: 1.3, boss: true, licker: true },
    echo:        { name: 'Copy', hp: 1, speed: 2, size: 1.3, licker: true, copy: true }
  },

  create(type, x, z) {
    const stats = this.types[type];
    const { model, limbs } = Villains.make(type);
    // soft purple glow underneath, so enemies show up in the dark
    const glow = new THREE.Mesh(this.glowShape, this.glowPaint);
    glow.position.y = 0.08;
    glow.rotation.x = -Math.PI / 2;
    model.add(glow);
    const lane = stats.dasher ? Effects.lane(model) : stats.spitter || stats.misty || stats.licker ? Effects.aimLine(model) : null;
    // Puff and Bog Belly: three rows of orange arrows that show where the wind or the bubbles will go
    const lanes = stats.blower || stats.burper ? [-0.42, 0, 0.42].map(turn => { const l = Effects.lane(model); l.rotation.y = turn; return l; }) : null;
    model.position.set(x, 0, z);
    model.scale.setScalar(stats.size);
    const warn = stats.misty ? Effects.glow('orange', 3.6, model, 1) : stats.sporer ? Effects.glow('green', 3.6, model, 1.5) : null;      // light before an attack
    if (warn) warn.visible = false;
    if (stats.mimic) limbs.disguise.scale.setScalar(1 / stats.size);      // as big as a real mirror
    return { type, stats, model, limbs, glow, disguised: !!stats.mimic, turned: 0, sweep: 0, tilt: Math.round(x + z) % 2 ? Math.PI / 4 : -Math.PI / 4, lane, lanes, blow: 0, gape: 0, lick: 0, warn, misty: !!stats.misty, ice: stats.ice || 0, dash: 0, hp: stats.hp, stun: 0, windup: 0, rest: 1, awake: false,
      home: { x, z }, time: Math.random() * 3, walk: 0, stride: 0, strike: 0, hitTime: 0, pose: [...Villains.poses[type].rest] };
  },

  glowShape: new THREE.CircleGeometry(0.9, 20),
  glowPaint: new THREE.MeshBasicMaterial({ color: 0xb96cff, transparent: true, opacity: 0.35 })
};