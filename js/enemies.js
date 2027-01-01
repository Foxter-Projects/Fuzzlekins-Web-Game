// Enemy types. Add new ones here.
const Enemies = {
  types: {
    shadowfelon: { name: 'Shadowfelon', hp: 6, speed: 2.4, size: 1,    color: 0x35294a },
    thornling:   { name: 'Thornling',   hp: 2, speed: 3.0, size: 0.75, color: 0x4a3a5e, spikes: true },
    slinger:     { name: 'Cone Slinger', hp: 3, speed: 1.8, size: 0.85, color: 0x453261, shooter: true },
    creeper:     { name: 'Root Creeper', hp: 3, speed: 1.6, size: 0.9, color: 0x554066, trapper: true },
    hulk:        { name: 'Stump Hulk', hp: 18, speed: 2.0, size: 1.5, color: 0x5d4860, boss: true, slammer: true, body: 'stump' },
    snag:        { name: 'Snag', hp: 30, speed: 2.2, size: 1.3, color: 0x6b4c3c, boss: true, caster: true, body: 'snag' }
  },

  create(type, x, z) {
    const stats = this.types[type];
    const model = new THREE.Group();
    const skin = new THREE.MeshLambertMaterial({ color: stats.color, flatShading: true });
    const eye = new THREE.MeshBasicMaterial({ color: 0xd98cff });
    const add = (geo, mat, px, py, pz) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(px, py, pz);
      model.add(m);
      return m;
    };
    if (stats.body) this[stats.body](add, skin, eye);
    else this.felon(stats, model, add, skin, eye);
    // soft purple glow underneath, so enemies show up in the dark
    const glow = add(new THREE.CircleGeometry(0.8, 20),
      new THREE.MeshBasicMaterial({ color: 0xb96cff, transparent: true, opacity: 0.35 }), 0, 0.08, 0);
    glow.rotation.x = -Math.PI / 2;
    model.position.set(x, 0, z);
    model.scale.setScalar(stats.size);
    return { stats, model, hp: stats.hp, stun: 0, windup: 0, rest: 1, awake: false };
  },

  // Stump Hulk: a walking tree stump with a mossy top
  stump(add, skin, eye) {
    const mat = color => new THREE.MeshLambertMaterial({ color, flatShading: true });
    const moss = mat(0x7fa04a), wood = mat(0xc9a877);
    add(new THREE.CylinderGeometry(0.62, 0.72, 1.3, 9), skin, 0, 1.05, 0);
    add(new THREE.CylinderGeometry(0.54, 0.54, 0.06, 9), wood, 0, 1.72, 0);
    add(new THREE.IcosahedronGeometry(0.24, 0), moss, -0.3, 1.74, 0.1);
    add(new THREE.IcosahedronGeometry(0.17, 0), moss, 0.3, 1.74, -0.2);
    [-1, 1].forEach(s => {
      add(new THREE.IcosahedronGeometry(0.14, 0), eye, 0.26 * s, 1.3, 0.6);
      add(new THREE.CylinderGeometry(0.2, 0.28, 0.9, 6), skin, 0.9 * s, 0.95, 0.1).rotation.z = 0.35 * s;
      add(new THREE.IcosahedronGeometry(0.33, 0), skin, 1.05 * s, 0.45, 0.15);
      add(new THREE.IcosahedronGeometry(0.22, 0), moss, 0.78 * s, 1.45, 0);
      add(new THREE.CylinderGeometry(0.2, 0.3, 0.5, 6), skin, 0.35 * s, 0.25, 0);
    });
  },

  // Snag: hooded root creature with antlers, holding the crystal piece
  snag(add, skin, eye) {
    const cloak = new THREE.MeshLambertMaterial({ color: 0x4a3d5c, flatShading: true });
    const shard = new THREE.MeshBasicMaterial({ color: 0x8fe4ff });
    add(new THREE.ConeGeometry(0.62, 1.3, 8), cloak, 0, 0.75, -0.08);
    add(new THREE.IcosahedronGeometry(0.5, 1), cloak, 0, 1.45, -0.08);
    add(new THREE.IcosahedronGeometry(0.38, 1), skin, 0, 1.4, 0.18);
    const branch = new THREE.CylinderGeometry(0.04, 0.08, 0.75, 5), twig = new THREE.CylinderGeometry(0.03, 0.05, 0.4, 5);
    [-1, 1].forEach(s => {
      add(new THREE.IcosahedronGeometry(0.1, 0), eye, 0.17 * s, 1.45, 0.52);
      add(branch, skin, 0.5 * s, 2.05, 0).rotation.z = -0.6 * s;            // antlers
      add(twig, skin, 0.5 * s, 2.3, 0).rotation.z = 0.35 * s;
      add(twig, skin, 0.8 * s, 2.25, 0).rotation.z = -1.1 * s;
      add(new THREE.CylinderGeometry(0.07, 0.09, 0.7, 5), skin, 0.55 * s, 0.95, 0.25).rotation.x = -1;
    });
    add(new THREE.OctahedronGeometry(0.2), shard, 0.55, 1.2, 0.6).scale.y = 1.6;
  },

  felon(stats, model, add, skin, eye) {
    add(new THREE.IcosahedronGeometry(0.5, 1), skin, 0, 0.55, 0);
    add(new THREE.IcosahedronGeometry(0.48, 1), skin, 0, 1.25, 0);
    [-1, 1].forEach(s => {
      add(new THREE.ConeGeometry(0.17, 0.45, 4), skin, 0.3 * s, 1.75, 0).rotation.z = -0.3 * s;
      add(new THREE.IcosahedronGeometry(0.11, 0), eye, 0.18 * s, 1.3, 0.43);
    });
    if (stats.spikes) {
      const spike = new THREE.ConeGeometry(0.12, 0.5, 4);
      [[0, 1.85, 0], [0, 1.6, -0.4], [0, 1.2, -0.55], [0, 0.65, -0.55]]
        .forEach(p => add(spike, skin, p[0], p[1], p[2]).rotation.x = p[2] ? -1.1 : 0);
      [-1, 1].forEach(s => add(spike, skin, 0.55 * s, 0.75, 0).rotation.z = -1.4 * s);
    } else if (stats.shooter) {
      const cone = new THREE.MeshLambertMaterial({ color: 0xa8603c, flatShading: true });
      add(new THREE.ConeGeometry(0.62, 0.9, 7), cone, 0, 1.95, 0);          // pinecone helmet
      add(new THREE.ConeGeometry(0.68, 0.35, 7), cone, 0, 1.65, 0);
      [-1, 1].forEach(s => add(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 5), cone,
        0.18 * s, 1.0, 0.65).rotation.z = -0.4 * s);                        // slingshot
    } else if (stats.trapper) {                  // low body with curling roots
      model.children.forEach(c => { c.position.y *= 0.65; });
      const root = new THREE.MeshLambertMaterial({ color: 0x9a6a45, flatShading: true });
      [-1, 1].forEach(s => [-0.35, 0.35].forEach(z =>
        add(new THREE.CylinderGeometry(0.05, 0.14, 1, 5), root, 0.7 * s, 0.3, z).rotation.z = 1.1 * s));
    } else {
      const cloak = new THREE.MeshLambertMaterial({ color: 0x6b2f78, flatShading: true });
      add(new THREE.ConeGeometry(0.55, 0.35, 7), cloak, 0, 0.9, 0);
    }
  }
};