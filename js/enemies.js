// Enemy types. Add new ones here.
const Enemies = {
  types: {
    shadowfelon: { name: 'Shadowfelon', hp: 6, speed: 2.4, size: 1,    color: 0x35294a },
    thornling:   { name: 'Thornling',   hp: 2, speed: 3.0, size: 0.75, color: 0x4a3a5e, spikes: true },
    slinger:     { name: 'Cone Slinger', hp: 3, speed: 1.8, size: 0.85, color: 0x453261, shooter: true },
    creeper:     { name: 'Root Creeper', hp: 3, speed: 1.6, size: 0.9, color: 0x554066, trapper: true }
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
    // soft purple glow underneath, so enemies show up in the dark
    const glow = add(new THREE.CircleGeometry(0.8, 20),
      new THREE.MeshBasicMaterial({ color: 0xb96cff, transparent: true, opacity: 0.35 }), 0, 0.08, 0);
    glow.rotation.x = -Math.PI / 2;
    model.position.set(x, 0, z);
    model.scale.setScalar(stats.size);
    return { stats, model, hp: stats.hp, stun: 0, windup: 0, rest: 1, awake: false };
  }
};