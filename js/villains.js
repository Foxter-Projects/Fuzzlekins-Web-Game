// The villains' bodies and how they move. Uses the builder in models.js
const Villains = {
  ready: {},          // each villain is built once, then copied

  make(name) {
    if (!this.ready[name]) this.ready[name] = this[name]();
    const model = this.ready[name].clone();
    const limbs = {};
    model.traverse(part => { if (part.name) limbs[part.name] = part; });
    return { model, limbs };
  },

  // ---------- building blocks ----------

  // Joints shared by everyone. The torso holds the head and arms, so leaning moves them all.
  skeleton({ hip = 0.5, neck = 1, shoulder = [0.4, 0.85, 0], leg = [0.2, 0.4, 0] }) {
    const root = new THREE.Group(), j = { root };
    const joint = (name, x, y, z, parent) => {
      const g = new THREE.Group();
      g.name = name;
      g.position.set(x, y, z);
      parent.add(g);
      j[name] = g;
    };
    joint('torso', 0, hip, 0, root);
    joint('head', 0, neck - hip, 0.04, j.torso);
    joint('armLeft', shoulder[0], shoulder[1] - hip, shoulder[2], j.torso);
    joint('armRight', -shoulder[0], shoulder[1] - hip, shoulder[2], j.torso);
    joint('legLeft', leg[0], leg[1], leg[2], root);
    joint('legRight', -leg[0], leg[1], leg[2], root);
    return j;
  },

  // A bent limb, branch or tail through a list of points
  chain(part, color, points, thick, thin, options) {
    const up = new THREE.Vector3(0, 1, 0), turn = new THREE.Euler();
    for (let i = 1; i < points.length; i++) {
      const a = new THREE.Vector3(...points[i - 1]), b = new THREE.Vector3(...points[i]);
      const way = b.clone().sub(a), long = way.length();
      turn.setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, way.normalize()));
      const size = k => thick + (thin - thick) * k / (points.length - 1);
      part.add(Models.tube(size(i), size(i - 1), long * 1.12, 5), color,
        { at: a.add(b).multiplyScalar(0.5).toArray(), turn: [turn.x, turn.y, turn.z], ...options });
    }
    return part;
  },

  // Slanted glowing eyes with heavy brows
  eyes(head, { x = 0.19, y = 0.28, z = 0.4, size = 0.12, brow = 0x3a3150 }) {
    const glow = Models.part(3), brows = Models.part(4);
    [-1, 1].forEach(s => {
      glow.add(Models.ball(size, 1), 0xc060ff, { at: [x * s, y, z], size: [1.35, 0.8, 0.6], turn: [0, 0.3 * s, 0.4 * s], vary: 0.05 })
        .add(Models.ball(size * 0.6, 1), 0xf0c8ff, { at: [x * s, y, z + size * 0.38], size: [1.3, 0.75, 0.5], turn: [0, 0.3 * s, 0.4 * s], vary: 0 });
      brows.add(new THREE.BoxGeometry(size * 2.9, size * 0.55, size * 0.9), brow,
        { at: [x * s, y + size * 0.95, z + 0.01], turn: [0.2, 0.3 * s, 0.45 * s] });
    });
    head.add(glow.mesh(Models.bright), brows.mesh());
  },

  // Arm with a clawed hand, and leg with a clawed foot (s: 1 = left, -1 = right)
  arm(color, s, long = 0.42, thick = 0.1, seed = 5) {
    const p = Models.part(seed + s);
    this.chain(p, color, [[0, 0, 0], [0.13 * s, -long * 0.5, 0.02], [0.12 * s, -long, 0.14]], thick, thick * 0.75);
    p.add(Models.ball(thick * 1.15, 1), color, { at: [0.12 * s, -long - 0.04, 0.17], rough: 0.1 });
    [-1, 0, 1].forEach(i => p.add(Models.spike(0.035, 0.14), color, { at: [0.12 * s + i * 0.06, -long - 0.12, 0.23], turn: [2.5, 0, 0] }));
    return p;
  },
  leg(color, s, tall = 0.4, thick = 0.13, seed = 9) {
    const p = Models.part(seed + s);
    p.add(Models.tube(thick, thick * 1.1, tall * 0.85), color, { at: [0, -tall * 0.42, 0], rough: 0.06 })
      .add(Models.ball(thick * 1.2, 1), color, { at: [0, -tall + 0.07, 0.08], size: [1, 0.55, 1.35] });
    [-1, 0, 1].forEach(i => p.add(Models.spike(0.04, 0.14), color, { at: [i * 0.08, -tall + 0.05, 0.27], turn: [1.6, 0, 0] }));
    return p;
  },

  // A ring of pointed moss leaves. down: they hang like fur
  moss: [0x6f9440, 0x86ac4e, 0x5a7d38],
  leaves(part, count, [x, y, z], [rx, ry, rz], long, down) {
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2, tilt = down ? 2.5 : 0.9;
      part.add(Models.spike(0.13, long * (0.85 + (i % 3) * 0.14)), this.moss[i % 3], { at: [x + Math.sin(a) * rx, y + Math.cos(i * 2.4) * ry, z + Math.cos(a) * rz], turn: [Math.cos(a) * tilt, 0, -Math.sin(a) * tilt], vary: 0.14 });
    }
  },

  // ---------- the cast ----------

  // Shadowfelon: big pointed ears, ragged purple collar, curling tail
  shadowfelon() {
    const skin = 0x54496e, deep = 0x3f3556, collar = 0x93509e, { ball, spike } = Models;
    const j = this.skeleton({});
    const body = Models.part(11)
      .add(ball(0.42), skin, { at: [0, 0.08, 0], size: [1, 1, 0.9], rough: 0.05, vary: 0.12 });
    this.chain(body, skin, [[0, -0.12, -0.3], [0, -0.16, -0.55], [0.04, 0, -0.75], [0.04, 0.22, -0.8]], 0.12, 0.05);
    body.add(spike(0.1, 0.28), deep, { at: [0.04, 0.38, -0.78], turn: [0.3, 0, 0] });
    for (let i = 0; i < 11; i++) {                        // ragged collar
      const a = i / 11 * Math.PI * 2;
      body.add(new THREE.ConeGeometry(0.16, 0.34, 3), i % 2 ? collar : 0x7c4088,
        { at: [Math.sin(a) * 0.4, 0.3, Math.cos(a) * 0.38], turn: [Math.PI - Math.cos(a) * 0.55, 0, -Math.sin(a) * 0.55] });
    }
    body.add(new THREE.TorusGeometry(0.33, 0.1, 5, 12), collar, { at: [0, 0.44, 0], turn: [Math.PI / 2, 0, 0], vary: 0.12 });
    j.torso.add(body.mesh());

    const head = Models.part(13)
      .add(ball(0.47), skin, { at: [0, 0.28, 0], size: [1.08, 0.92, 0.95], rough: 0.05, vary: 0.12 })
      .add(ball(0.17, 1), skin, { at: [0, 0.14, 0.38], size: [1.3, 0.7, 0.7] })
      .add(ball(0.05, 1), 0x241c33, { at: [0, 0.2, 0.49], size: [1.3, 0.8, 0.8] });
    [-1, 1].forEach(s => {
      head.add(spike(0.2, 0.62), skin, { at: [0.35 * s, 0.78, -0.02], turn: [0, 0.6, -0.3 * s], vary: 0.14 })
        .add(spike(0.11, 0.4), 0x77558a, { at: [0.35 * s, 0.73, 0.09], turn: [0, 0.6, -0.3 * s] })
        .add(spike(0.1, 0.3), skin, { at: [0.52 * s, 0.24, 0], turn: [0, 0, -1.9 * s] })
        .add(spike(0.09, 0.26), skin, { at: [0.48 * s, 0.07, 0.02], turn: [0, 0, -2.2 * s] })
        .add(new THREE.BoxGeometry(0.13, 0.022, 0.02), 0x1b1528, { at: [0.07 * s, 0.09, 0.51], turn: [0, 0.2 * s, 0.35 * s] });
    });
    [[0, 0.3], [0.1, 0.22], [-0.1, 0.22]].forEach(([x, tall]) => head.add(spike(0.09, tall), deep, { at: [x, 0.76, 0.05], turn: [-0.3, 0, -x * 4] }));
    j.head.add(head.mesh());
    this.eyes(j.head, { brow: 0x9a62d8 });
    [['Left', 1], ['Right', -1]].forEach(([n, s]) => {
      j['arm' + n].add(this.arm(skin, s).mesh());
      j['leg' + n].add(this.leg(skin, s).mesh());
    });
    return j.root;
  },

  // Thornling: small, covered in thorns, always running
  thornling() {
    const skin = 0x66587c, thorn = 0x83739a, { ball, spike } = Models;
    const j = this.skeleton({ neck: 1.02, shoulder: [0.34, 0.9, 0.05] });
    const body = Models.part(21)
      .add(ball(0.33), skin, { at: [0, 0.14, 0], size: [1, 1.2, 0.85], rough: 0.08, vary: 0.12 });
    [[0.4, -0.25], [0.2, -0.31], [0, -0.28]].forEach(([y, z]) => body.add(spike(0.1, 0.34), thorn, { at: [0, y, z - 0.06], turn: [-1.9, 0, 0] }));
    [-1, 1].forEach(s => body.add(spike(0.07, 0.24), thorn, { at: [0.3 * s, 0.1, -0.1], turn: [-0.6, 0, -1.6 * s] })
      .add(spike(0.07, 0.2), thorn, { at: [0.14 * s, 0.24, 0.27], turn: [1.5, 0, 0] }));
    this.chain(body, skin, [[0, -0.05, -0.22], [0, -0.08, -0.5], [0, 0.04, -0.75], [0, 0.2, -0.95]], 0.11, 0.03);
    j.torso.add(body.mesh());

    const head = Models.part(23)
      .add(ball(0.45), skin, { at: [0, 0.27, 0], size: [1.05, 0.9, 0.95], rough: 0.08, vary: 0.12 })
      .add(ball(0.15, 1), skin, { at: [0, 0.13, 0.37], size: [1.4, 0.7, 0.7] });
    [-1, 1].forEach(s => {
      head.add(spike(0.14, 0.52), thorn, { at: [0.32 * s, 0.7, 0], turn: [0, 0.5, -0.4 * s] })
        .add(new THREE.BoxGeometry(0.14, 0.022, 0.02), 0x1b1528, { at: [0.07 * s, 0.08, 0.475], turn: [0, 0.2 * s, 0.35 * s] });
      [[0.42, -1.3], [0.22, -1.7], [0.05, -2.1]].forEach(([y, a]) => head.add(spike(0.09, 0.32), thorn, { at: [0.5 * s, y, -0.02], turn: [0, 0, a * s] }));
    });
    // rows of thorns over the top and back, easy to see from above
    [[0, 0.74, 0.12, 0, 0.44], [0, 0.74, -0.14, -0.5, 0.46], [0, 0.56, -0.4, -1.1, 0.42], [0, 0.3, -0.48, -1.6, 0.36],
      [0.2, 0.66, -0.24, -0.7, 0.34], [-0.2, 0.66, -0.24, -0.7, 0.34], [0.25, 0.42, -0.4, -1.3, 0.32], [-0.25, 0.42, -0.4, -1.3, 0.32]]
      .forEach(([x, y, z, a, tall]) => head.add(spike(0.11, tall), thorn, { at: [x, y, z], turn: [a, 0, -x * 1.6] }));
    j.head.add(head.mesh());
    this.eyes(j.head, { y: 0.26, z: 0.39, brow: 0x4b4060 });
    [['Left', 1], ['Right', -1]].forEach(([n, s]) => {
      const arm = this.arm(skin, s, 0.4, 0.085);
      arm.add(spike(0.05, 0.18), thorn, { at: [0.2 * s, -0.16, 0], turn: [0, 0, -1.5 * s] });
      j['arm' + n].add(arm.mesh());
      j['leg' + n].add(this.leg(skin, s, 0.4, 0.1).mesh());
    });
    return j.root;
  },

  // Cone Slinger: huge pinecone helmet and a slingshot
  slinger() {
    const skin = 0x56497a, cone = 0xa85f3c, { ball, spike, tube } = Models;
    const j = this.skeleton({ shoulder: [0.36, 0.84, 0.05] });
    const body = Models.part(31)
      .add(ball(0.38), skin, { at: [0, 0.1, 0], size: [1, 1.05, 0.9], rough: 0.05, vary: 0.12 })
      .add(new THREE.TorusGeometry(0.4, 0.03, 4, 14), 0xc79a63, { at: [0, 0.14, 0], turn: [1.45, 0.65, 0] })   // strap
      .add(ball(0.14, 1), 0xb98a56, { at: [0.34, -0.1, 0.16] })                                               // bag
      .add(ball(0.09, 1), cone, { at: [0.34, 0.03, 0.17], rough: 0.3 });
    this.chain(body, skin, [[0, -0.1, -0.28], [0, -0.16, -0.55], [0.02, -0.04, -0.8]], 0.12, 0.03);
    j.torso.add(body.mesh());

    const head = Models.part(33)
      .add(ball(0.43), skin, { at: [0, 0.24, 0], size: [1.06, 0.9, 0.95], rough: 0.05, vary: 0.12 })
      .add(ball(0.5), 0x7d4229, { at: [0, 0.48, -0.03], size: [1.05, 0.78, 1.02] })
      .add(new THREE.BoxGeometry(0.2, 0.022, 0.02), 0x1b1528, { at: [0, 0.05, 0.42] });
    // rings of pinecone scales
    [[0.34, 0.5, 11, 1.25], [0.5, 0.47, 10, 1], [0.66, 0.38, 8, 0.72], [0.79, 0.25, 6, 0.42], [0.88, 0.08, 3, 0.15]].forEach(([y, r, n, lean], row) => {
      for (let i = 0; i < n; i++) {
        const a = (i + row * 0.5) / n * Math.PI * 2;
        head.add(new THREE.OctahedronGeometry(0.12), (i + row) % 2 ? cone : 0xc47a4e,
          { at: [Math.sin(a) * r, y, Math.cos(a) * r - 0.03], turn: [Math.cos(a) * lean, 0, -Math.sin(a) * lean], size: [0.95, 1.5, 0.95], vary: 0.14 });
      }
    });
    j.head.add(head.mesh());
    this.eyes(j.head, { y: 0.2, z: 0.37, size: 0.115, brow: 0x3f3558 });
    const left = this.arm(skin, 1, 0.42, 0.095);          // holds the slingshot out in front
    this.chain(left, 0x9a6238, [[0.1, -0.44, -0.02], [0.1, -0.46, 0.34]], 0.05, 0.05);
    [-1, 1].forEach(s => this.chain(left, 0x9a6238, [[0.1, -0.46, 0.32], [0.1 + 0.15 * s, -0.48, 0.5], [0.1 + 0.15 * s, -0.48, 0.66]], 0.045, 0.04));
    j.armLeft.add(left.mesh());
    j.armRight.add(this.arm(skin, -1, 0.4, 0.095).add(ball(0.11, 1), cone, { at: [-0.1, -0.56, 0.2], rough: 0.3 }).mesh());
    [['Left', 1], ['Right', -1]].forEach(([n, s]) => j['leg' + n].add(this.leg(skin, s).mesh()));
    return j.root;
  },

  // Root Creeper: low body, crawling on claws and curling roots
  creeper() {
    const skin = 0x5f5180, root = 0x9a6b48, { ball, spike } = Models;
    const j = this.skeleton({ hip: 0.45, neck: 0.5, shoulder: [0.36, 0.5, 0.28], leg: [0.38, 0.42, -0.32] });
    j.head.position.z = 0.55;
    const body = Models.part(41)
      .add(ball(0.5), skin, { at: [0, 0.08, -0.08], size: [1, 0.82, 1.3], rough: 0.06, vary: 0.12 });
    this.chain(body, skin, [[0, 0.02, -0.6], [0, -0.1, -0.9], [0, 0.02, -1.12], [0, 0.2, -1.1], [0, 0.22, -0.98]], 0.15, 0.04);
    [[0.15, 0.48, 0.1], [-0.18, 0.47, -0.15], [0.1, 0.46, -0.4], [-0.08, 0.5, 0.25], [0.3, 0.36, -0.15]].forEach(([x, y, z], i) =>   // dead leaves
      body.add(new THREE.OctahedronGeometry(0.11), i % 2 ? 0x7d8a4a : 0x8a7a52, { at: [x, y, z], size: [1, 0.3, 1.5], turn: [0.3, i, 0.2] }));
    j.torso.add(body.mesh());

    const head = Models.part(43)
      .add(ball(0.38), skin, { at: [0, 0.12, 0], size: [1.12, 0.88, 0.95], rough: 0.05, vary: 0.12 })
      .add(new THREE.BoxGeometry(0.26, 0.022, 0.02), 0x1b1528, { at: [0, -0.05, 0.36] });
    [-1, 1].forEach(s => {
      this.chain(head, root, [[0.2 * s, 0.38, -0.02], [0.28 * s, 0.56, -0.04], [0.24 * s, 0.74, 0]], 0.06, 0.025);
      this.chain(head, root, [[0.27 * s, 0.53, -0.04], [0.42 * s, 0.62, -0.06]], 0.04, 0.02);
      this.chain(head, root, [[0.36 * s, 0.26, -0.05], [0.52 * s, 0.38, -0.06]], 0.045, 0.02);
    });
    j.head.add(head.mesh());
    this.eyes(j.head, { x: 0.17, y: 0.13, z: 0.32, size: 0.11, brow: 0x433959 });
    [['Left', 1], ['Right', -1]].forEach(([n, s]) => {
      const front = Models.part(45 + s), back = Models.part(48 + s);
      this.chain(front, skin, [[0, 0, 0], [0.22 * s, 0.02, 0.06], [0.28 * s, -0.42, 0.2]], 0.13, 0.08);
      this.chain(back, skin, [[0, 0, 0], [0.2 * s, 0.06, -0.06], [0.24 * s, -0.36, -0.14]], 0.13, 0.08);
      [-1, 0, 1].forEach(i => {
        front.add(spike(0.045, 0.2), skin, { at: [0.28 * s + i * 0.09, -0.44, 0.31], turn: [1.6, 0, -i * 0.5] });
        back.add(spike(0.045, 0.18), skin, { at: [0.24 * s + i * 0.09, -0.37, -0.03], turn: [1.6, 0, -i * 0.5] });
      });
      // big curling root on each side
      this.chain(back, root, [[0, 0.06, 0.25], [0.32 * s, 0.2, 0.24], [0.52 * s, 0, 0.26], [0.58 * s, -0.28, 0.28], [0.72 * s, -0.36, 0.3], [0.84 * s, -0.26, 0.3], [0.76 * s, -0.16, 0.3]], 0.11, 0.04, { vary: 0.14 });
      j['arm' + n].add(front.mesh());
      j['leg' + n].add(back.mesh());
    });
    return j.root;
  },

  // Stump Hulk: a walking tree stump with a mossy top and huge arms
  hulk() {
    const bark = 0x6f5868, wood = 0xd2b07c, moss = 0x86a84e, root = 0x8a6248, { ball, spike, tube } = Models;
    const j = this.skeleton({ hip: 0.5, neck: 0.5, shoulder: [0.66, 1.25, 0], leg: [0.34, 0.5, 0] });
    const body = Models.part(51)
      .add(new THREE.CylinderGeometry(0.62, 0.66, 1.05, 10, 2), bark, { at: [0, 0.68, 0], rough: 0.08, vary: 0.14 })
      .add(ball(0.6), bark, { at: [0, 0.2, 0], size: [1.05, 0.75, 1], rough: 0.06, vary: 0.14 })
      .add(tube(0.56, 0.56, 0.05, 10), wood, { at: [0, 1.2, 0] })
      .add(tube(0.38, 0.38, 0.06, 10), 0xb98f5c, { at: [0, 1.205, 0] })
      .add(tube(0.26, 0.26, 0.07, 10), wood, { at: [0, 1.21, 0] })
      .add(tube(0.1, 0.1, 0.08, 8), 0xb98f5c, { at: [0, 1.215, 0] });
    for (let i = 0; i < 10; i++) {                        // broken bark around the top
      const a = (i + 0.5) / 10 * Math.PI * 2;
      body.add(new THREE.BoxGeometry(0.34, 0.2 + (i * 7 % 4) * 0.05, 0.12), i % 2 ? bark : 0x7f6672, { at: [Math.sin(a) * 0.6, 1.24, Math.cos(a) * 0.6], turn: [0, a, 0] });
    }
    [[-0.34, 1.26, 0.2, 0.24], [-0.1, 1.24, 0.4, 0.17], [0.36, 1.26, -0.2, 0.22], [0.3, 1.24, 0.3, 0.14], [-0.2, 1.24, -0.4, 0.18]]
      .forEach(([x, y, z, r]) => body.add(ball(r, 1), moss, { at: [x, y, z], size: [1, 0.45, 1], rough: 0.2, vary: 0.14 }));
    [[0.5, 0.75, 0.35], [-0.52, 0.45, 0.32]].forEach(([x, y, z]) => body.add(ball(0.14, 1), moss, { at: [x, y, z], size: [1, 1.3, 0.6], rough: 0.2 }));
    body.add(tube(0.03, 0.04, 0.2, 5), 0xe8dcc0, { at: [0.3, 1.38, 0.05] })                       // mushroom
      .add(new THREE.ConeGeometry(0.13, 0.12, 7), 0xa8683f, { at: [0.3, 1.5, 0.05] })
      .add(tube(0.02, 0.03, 0.25, 4), moss, { at: [-0.28, 1.45, -0.05] })                         // sprout
      .add(new THREE.OctahedronGeometry(0.1), 0x9cc45a, { at: [-0.35, 1.6, -0.05], size: [1.4, 0.4, 0.8], turn: [0, 0, -0.5] })
      .add(new THREE.OctahedronGeometry(0.1), 0x9cc45a, { at: [-0.2, 1.57, -0.05], size: [1.4, 0.4, 0.8], turn: [0, 0, 0.5] })
      .add(ball(0.13, 1), bark, { at: [0, 0.6, 0.64], size: [1.2, 0.8, 0.8] })                    // nose
      .add(new THREE.BoxGeometry(0.56, 0.13, 0.08), 0x1d1524, { at: [0, 0.4, 0.62] })             // mouth
      .add(new THREE.BoxGeometry(0.09, 0.08, 0.05), 0x8d7684, { at: [-0.16, 0.37, 0.66] })
      .add(new THREE.BoxGeometry(0.09, 0.08, 0.05), 0x8d7684, { at: [0.16, 0.43, 0.66] });
    j.torso.add(body.mesh());
    this.eyes(j.torso, { x: 0.27, y: 0.76, z: 0.6, size: 0.135, brow: 0x54404f });
    [['Left', 1], ['Right', -1]].forEach(([n, s]) => {
      const arm = Models.part(55 + s);
      arm.add(ball(0.32, 1), bark, { rough: 0.15, vary: 0.14 })
        .add(ball(0.28, 1), moss, { at: [0.04 * s, 0.16, 0], size: [1, 0.55, 1], rough: 0.2, vary: 0.14 });
      this.chain(arm, bark, [[0, 0, 0], [0.26 * s, -0.42, 0.02], [0.3 * s, -0.8, 0.14]], 0.21, 0.27, { rough: 0.08, vary: 0.14 });
      this.chain(arm, root, [[0.16 * s, -0.1, 0.18], [0.36 * s, -0.42, 0.24], [0.34 * s, -0.78, 0.36]], 0.06, 0.04);
      this.chain(arm, root, [[0.3 * s, -0.3, 0], [0.56 * s, -0.2, -0.04], [0.62 * s, -0.02, -0.04]], 0.06, 0.02);
      arm.add(ball(0.32, 1), bark, { at: [0.3 * s, -0.92, 0.2], size: [1, 0.85, 1.05], rough: 0.12, vary: 0.14 });
      [-1, 0, 1].forEach(i => arm.add(ball(0.12, 1), 0x7f6672, { at: [0.3 * s + i * 0.17, -1.04, 0.42] }));
      const leg = Models.part(58 + s).add(tube(0.2, 0.3, 0.5, 7), bark, { at: [0, -0.24, 0], rough: 0.08, vary: 0.14 });
      [-0.7, 0, 0.7].forEach(a => leg.add(spike(0.12, 0.34), root, { at: [Math.sin(a) * 0.28, -0.44, Math.cos(a) * 0.28], turn: [1.5, 0, -a] }));
      j['arm' + n].add(arm.mesh());
      j['leg' + n].add(leg.mesh());
    });
    return j.root;
  },

  // Snag: hunched root creature in a ragged hood, with antlers and the crystal piece
  snag() {
    const root = 0x8a6248, dark = 0x6d4b3a, cloth = 0x564768, rag = 0x473a58, { ball, spike } = Models;
    const j = this.skeleton({ hip: 0.62, neck: 1.18, shoulder: [0.36, 1.14, 0.06], leg: [0.2, 0.62, 0] });
    j.head.position.z = 0.18;
    const body = Models.part(61);
    [-1, 0, 1].forEach(i => this.chain(body, i ? root : dark, [[i * 0.13, -0.05, 0], [-i * 0.1, 0.2, 0.06], [i * 0.2, 0.48, 0.02]], 0.13, 0.15, { vary: 0.14 }));   // twisted roots
    const back = new THREE.CylinderGeometry(0.4, 0.62, 0.95, 12, 1, true, 1, Math.PI * 2 - 2);      // cloak
    body.add(back, cloth, { at: [0, 0.12, -0.06], vary: 0.14 })
      .add(new THREE.TorusGeometry(0.33, 0.14, 5, 12), cloth, { at: [0, 0.56, 0.02], turn: [Math.PI / 2, 0, 0], vary: 0.14 });
    for (let i = 0; i < 9; i++) {                         // torn edges
      const a = 1.15 + i / 8 * (Math.PI * 2 - 2.3);
      body.add(new THREE.ConeGeometry(0.19, 0.34 + (i % 3) * 0.1, 3), i % 2 ? cloth : rag, { at: [Math.sin(a) * 0.6, -0.42, Math.cos(a) * 0.6 - 0.06], turn: [Math.PI, a, 0], size: [1, 1, 0.35] });
    }
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      body.add(new THREE.ConeGeometry(0.15, 0.3, 3), rag, { at: [Math.sin(a) * 0.43, 0.42, Math.cos(a) * 0.4], turn: [Math.PI - Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5] });
    }
    j.torso.add(body.mesh());

    const head = Models.part(63)
      .add(ball(0.36), root, { at: [0, 0.24, 0.12], size: [1, 0.95, 0.9], rough: 0.06, vary: 0.14 })
      .add(spike(0.12, 0.2), root, { at: [0, 0.02, 0.33], turn: [2.8, 0, 0] })                      // chin
      .add(new THREE.BoxGeometry(0.24, 0.022, 0.02), 0x1d1524, { at: [0, 0.1, 0.44] })
      .add(ball(0.48), cloth, { at: [0, 0.32, -0.1], size: [1.05, 0.98, 0.92], rough: 0.06, vary: 0.14 })  // hood
      .add(spike(0.2, 0.4), cloth, { at: [0, 0.5, -0.5], turn: [-1.9, 0, 0] });
    [-1, 1].forEach(s => head.add(new THREE.BoxGeometry(0.1, 0.5, 0.2), rag, { at: [0.36 * s, 0.26, 0.24], turn: [0, 0, 0.12 * s] })
      .add(new THREE.BoxGeometry(0.42, 0.1, 0.2), rag, { at: [0.17 * s, 0.56, 0.26], turn: [0, 0, -0.5 * s] }));
    [-1, 1].forEach(s => {                                // antlers
      const a = [[0.28 * s, 0.62, 0], [0.5 * s, 0.82, 0], [0.66 * s, 1.1, 0.02], [0.62 * s, 1.42, 0]];
      this.chain(head, root, a, 0.085, 0.03, { vary: 0.14 });
      this.chain(head, root, [a[1], [0.78 * s, 0.82, 0.04], [0.92 * s, 0.94, 0.04]], 0.05, 0.02);
      this.chain(head, root, [a[2], [0.86 * s, 1.18, 0], [0.92 * s, 1.36, 0]], 0.05, 0.02);
      this.chain(head, root, [a[1], [0.42 * s, 1.08, 0.04]], 0.045, 0.02);
    });
    j.head.add(head.mesh());
    this.eyes(j.head, { x: 0.15, y: 0.27, z: 0.41, size: 0.105, brow: dark });

    [['Left', 1], ['Right', -1]].forEach(([n, s]) => {
      const arm = Models.part(65 + s), leg = Models.part(68 + s);
      this.chain(arm, root, [[0, 0, 0], [0.22 * s, -0.3, -0.04], [0.2 * s, -0.62, 0.16]], 0.1, 0.075, { vary: 0.14 });
      arm.add(spike(0.05, 0.2), root, { at: [0.3 * s, -0.24, -0.08], turn: [0, 0, -1 * s] });
      [-1, 0, 1].forEach(i => arm.add(spike(0.04, 0.24), root, { at: [0.2 * s + i * 0.07, -0.72, 0.22], turn: [2.8, 0, i * 0.3] }));
      this.chain(leg, root, [[0, 0, 0], [0.16 * s, -0.28, 0.1], [0.1 * s, -0.58, -0.02]], 0.11, 0.08, { vary: 0.14 });
      [-1, 0, 1].forEach(i => leg.add(spike(0.05, 0.24), root, { at: [0.1 * s + i * 0.09, -0.58, 0.12], turn: [1.6, 0, -i * 0.5] }));
      j['arm' + n].add(arm.mesh());
      j['leg' + n].add(leg.mesh());
    });
    j.armLeft.add(Models.part(4).add(new THREE.OctahedronGeometry(0.17), 0x8fe4ff, { at: [0.2, -0.82, 0.3], size: [0.9, 1.6, 0.9], turn: [1.2, 0, 0], vary: 0.14 }).mesh(Models.bright));
    return j.root;
  },

  // Frost Skitter: ice spikes over the head and back, skating on blades of ice
  skitter() {
    const skin = 0x5a5272, { ball, spike } = Models, blue = [0x9adcf7, 0xc4eefc, 0x74c4ea];
    const j = this.skeleton({ hip: 0.62, neck: 1.1, shoulder: [0.34, 1, 0.05], leg: [0.2, 0.52, 0] });
    const ice = (part, tall, wide, at, turn, i = 0) => part.add(spike(wide, tall), blue[i % 3], { at, turn, vary: 0.1 });
    const body = Models.part(71).add(ball(0.34), skin, { at: [0, 0.14, 0], size: [1, 1.15, 0.88], rough: 0.06, vary: 0.12 });
    this.chain(body, skin, [[0, 0, -0.24], [0, 0.02, -0.52], [0, 0.16, -0.76]], 0.12, 0.05);
    const bodyIce = Models.part(72);
    ice(bodyIce, 0.42, 0.13, [0, 0.4, -0.36], [-1.7, 0, 0]);
    ice(bodyIce, 0.36, 0.11, [0, 0.16, -0.4], [-1.9, 0, 0], 1);
    ice(bodyIce, 0.34, 0.1, [0, 0.34, -0.84], [-0.5, 0, 0], 2);
    [-1, 1].forEach(s => ice(bodyIce, 0.24, 0.08, [0.07 * s, 0.24, -0.7], [-0.3, 0, -0.6 * s], 1));
    j.torso.add(body.mesh(), bodyIce.mesh(Models.bright));

    const head = Models.part(73)
      .add(ball(0.46), skin, { at: [0, 0.27, 0], size: [1.06, 0.9, 0.95], rough: 0.05, vary: 0.12 })
      .add(ball(0.15, 1), skin, { at: [0, 0.14, 0.37], size: [1.4, 0.7, 0.7] })
      .add(ball(0.045, 1), 0x241c33, { at: [0, 0.2, 0.47], size: [1.3, 0.8, 0.8] });
    [-1, 1].forEach(s => {
      head.add(spike(0.16, 0.46), skin, { at: [0.36 * s, 0.68, 0.02], turn: [0, 0.6, -0.4 * s], vary: 0.14 })
        .add(spike(0.09, 0.26), skin, { at: [0.5 * s, 0.16, 0], turn: [0, 0, -2 * s] })
        .add(new THREE.BoxGeometry(0.17, 0.022, 0.02), 0x1b1528, { at: [0.08 * s, 0.09, 0.475], turn: [0, 0.2 * s, 0.35 * s] });
    });
    const crest = Models.part(74);                        // tall crest, easy to see from above
    [[0, 0.86, 0.1, -0.15, 0.66, 0.17], [0, 0.74, -0.2, -0.8, 0.6, 0.16], [0, 0.48, -0.46, -1.4, 0.5, 0.14],
      [0.17, 0.78, 0.04, -0.2, 0.44, 0.12], [-0.17, 0.78, 0.04, -0.2, 0.44, 0.12], [0.22, 0.62, -0.28, -1, 0.42, 0.12], [-0.22, 0.62, -0.28, -1, 0.42, 0.12]]
      .forEach(([x, y, z, a, tall, wide], i) => ice(crest, tall, wide, [x, y, z], [a, 0, -x * 1.9], i));
    j.head.add(head.mesh(), crest.mesh(Models.bright));
    this.eyes(j.head, { y: 0.27, z: 0.39, brow: 0x40385a });
    [['Left', 1], ['Right', -1]].forEach(([n, s]) => {
      const blade = Models.part(76 + s)                   // ice skate
        .add(new THREE.BoxGeometry(0.07, 0.09, 0.66), blue[0], { at: [0, -0.47, 0.06] })
        .add(spike(0.06, 0.2), blue[1], { at: [0, -0.41, 0.42], turn: [0.5, 0, 0] })
        .add(new THREE.BoxGeometry(0.06, 0.1, 0.08), blue[2], { at: [0, -0.4, -0.06] })
        .add(new THREE.BoxGeometry(0.06, 0.1, 0.08), blue[2], { at: [0, -0.4, 0.2] });
      j['arm' + n].rotation.z = 0.75 * s;                 // arms out for balance
      j['arm' + n].add(this.arm(skin, s, 0.4, 0.09).mesh());
      j['leg' + n].add(this.leg(skin, s, 0.36, 0.12).mesh(), blade.mesh(Models.bright));
    });
    return j.root;
  },

  // Snowspitter: wide head with puffy cheeks, a mouth full of snow and an icy fur collar
  spitter() {
    const skin = 0x5a5272, blush = 0x75587a, { ball, spike } = Models, blue = [0xa9def5, 0xd3f1fc, 0x86cdec];
    const j = this.skeleton({ hip: 0.5, neck: 0.98, shoulder: [0.4, 0.84, 0.04], leg: [0.24, 0.38, 0] });
    const body = Models.part(81)
      .add(ball(0.44), skin, { at: [0, 0.06, 0], size: [1.04, 0.98, 0.92], rough: 0.05, vary: 0.12 });
    this.chain(body, skin, [[0, -0.12, -0.3], [0, -0.14, -0.58], [0.03, 0.02, -0.78]], 0.13, 0.08);
    const ice = Models.part(82);
    ice.add(spike(0.13, 0.42), blue[0], { at: [0.03, 0.22, -0.88], turn: [-0.35, 0, 0], vary: 0.1 });
    [-1, 1].forEach(s => ice.add(spike(0.09, 0.28), blue[1], { at: [0.03 + 0.09 * s, 0.12, -0.82], turn: [-0.4, 0, -0.5 * s], vary: 0.1 }));
    [[0.56, 0.44, 14, 0.46, 1.75], [0.5, 0.3, 11, 0.4, 2.2]].forEach(([r, y, n, tall, lean], row) => {       // two rows of icy fur
      for (let i = 0; i < n; i++) {
        const a = (i + row * 0.5) / n * Math.PI * 2;
        ice.add(new THREE.ConeGeometry(0.16, tall + (i % 3) * 0.05, 4), blue[(i + row) % 3],
          { at: [Math.sin(a) * r, y, Math.cos(a) * r], turn: [Math.cos(a) * lean, 0, -Math.sin(a) * lean], vary: 0.1 });
      }
    });
    j.torso.add(body.mesh(), ice.mesh(Models.bright));

    const head = Models.part(83)
      .add(ball(0.48), skin, { at: [0, 0.28, 0], size: [1.14, 0.92, 0.95], rough: 0.05, vary: 0.12 })
      .add(ball(0.24, 1), 0x1b1528, { at: [0, 0.05, 0.35], size: [1.05, 0.9, 0.6], vary: 0.02 })          // open mouth
      .add(ball(0.05, 1), 0x241c33, { at: [0, 0.3, 0.47], size: [1.4, 0.8, 0.8] });
    [-1, 1].forEach(s => head
      .add(spike(0.19, 0.5), skin, { at: [0.38 * s, 0.74, -0.02], turn: [0, 0.6, -0.35 * s], vary: 0.14 })
      .add(spike(0.1, 0.32), 0x77558a, { at: [0.38 * s, 0.7, 0.08], turn: [0, 0.6, -0.35 * s] }));
    j.head.add(head.mesh());
    this.eyes(j.head, { x: 0.22, y: 0.39, z: 0.39, size: 0.12, brow: 0x40385a });
    const extra = (name, at, mesh) => {                   // parts that grow while it gets ready to spit
      const g = new THREE.Group();
      g.name = name;
      g.position.set(...at);
      g.add(mesh);
      j.head.add(g);
    };
    [['Left', 1], ['Right', -1]].forEach(([n, s]) => {
      extra('cheek' + n, [0.36 * s, 0.07, 0.18], Models.part(85 + s).add(ball(0.26, 1), blush, { rough: 0.06, vary: 0.12 }).mesh());
      j['arm' + n].rotation.z = 0.55 * s;
      j['arm' + n].add(this.arm(skin, s, 0.4, 0.1).mesh());
      j['leg' + n].add(this.leg(skin, s, 0.38, 0.14).mesh());
    });
    extra('snowball', [0, 0.0, 0.5], Models.part(88).add(ball(0.25, 1), 0xe3f1fb, { rough: 0.08, vary: 0.07 }).mesh(Models.bright));
    return j.root;
  },

  // Mist Wisp: a floating ghost with curls of mist, hidden inside a cloud until Flash blows it away
  wisp() {
    const skin = 0x5a5272, mist = 0xc3e3f2, pale = 0xe4f4fb, blue = 0x93c5e0, { ball, spike } = Models;
    const j = this.skeleton({ hip: 0.62, neck: 0.98, shoulder: [0.34, 0.86, 0.08], leg: [0, 0, 0] });
    const body = Models.part(91)
      .add(ball(0.34), skin, { at: [0, 0.06, 0], size: [1.02, 1.1, 0.9], rough: 0.05, vary: 0.12 })
      .add(new THREE.ConeGeometry(0.3, 0.6, 7), skin, { at: [0, -0.3, -0.05], turn: [Math.PI - 0.2, 0, 0], rough: 0.05, vary: 0.12 });
    const curls = Models.part(92), curl = (part, points, thick, thin, color = mist) => this.chain(part, color, points, thick, thin, { vary: 0.12 });
    curl(curls, [[0, -0.42, -0.1], [0.02, -0.54, -0.3], [0.04, -0.5, -0.56], [0, -0.3, -0.74], [-0.06, -0.24, -0.94]], 0.17, 0.02, blue);       // tail
    [-1, 1].forEach(s => {
      curl(curls, [[0.1 * s, 0.24, 0.36], [0.36 * s, 0.24, 0.26], [0.56 * s, 0.34, 0.02], [0.66 * s, 0.56, -0.16], [0.58 * s, 0.76, -0.24]], 0.14, 0.03, s > 0 ? mist : pale);   // collar
      curl(curls, [[0.06 * s, -0.08, 0.34], [0.34 * s, -0.12, 0.2], [0.42 * s, -0.1, -0.1], [0.28 * s, -0.04, -0.36]], 0.09, 0.05, s > 0 ? pale : mist);      // waist
    });
    j.torso.add(body.mesh(), curls.mesh(Models.bright));

    const head = Models.part(93)
      .add(ball(0.47), skin, { at: [0, 0.3, 0], size: [1.06, 0.94, 0.96], rough: 0.05, vary: 0.12 })
      .add(ball(0.15, 1), skin, { at: [0, 0.16, 0.37], size: [1.4, 0.7, 0.7] });
    [-1, 1].forEach(s => head.add(new THREE.BoxGeometry(0.2, 0.022, 0.02), 0x1b1528, { at: [0.09 * s, 0.11, 0.47], turn: [0, 0.2 * s, 0.35 * s] }));
    const top = Models.part(94);
    curl(top, [[0.04, 0.62, 0.3], [-0.05, 0.74, 0.12], [0.06, 0.74, -0.14], [-0.08, 0.66, -0.4], [0.06, 0.68, -0.6], [0.2, 0.84, -0.68]], 0.17, 0.02, pale);
    [-1, 1].forEach(s => {
      curl(top, [[0.34 * s, 0.58, 0.02], [0.5 * s, 0.72, -0.04], [0.5 * s, 0.94, -0.08]], 0.11, 0.02);
      top.add(spike(0.08, 0.24), blue, { at: [0.5 * s, 0.44, -0.08], turn: [0, 0, -1.1 * s] });
    });
    j.head.add(head.mesh(), top.mesh(Models.bright));
    this.eyes(j.head, { y: 0.31, z: 0.4, size: 0.13, brow: 0x40385a });
    [['Left', 1], ['Right', -1]].forEach(([n, s]) => {
      j['arm' + n].rotation.z = 0.5 * s;
      j['arm' + n].add(this.arm(skin, s, 0.34, 0.085).mesh());
    });

    const cloud = new THREE.Group(), puffs = Models.part(95);
    cloud.name = 'cloud';
    for (let i = 0; i < 21; i++) {                        // puffs from the ground up over its head, thin enough for its eyes to glow through
      const a = i * 2.4, up = i / 20, r = 0.72 - up * up * 0.5, y = 0.3 + up * 1.42;
      puffs.add(ball(0.34 + (i % 4) * 0.05, 1), [pale, mist, 0xf4fafd][i % 3], { at: [Math.sin(a) * r, y, Math.cos(a) * r], size: [1, 0.8, 1], rough: 0.12, vary: 0.06 });
    }
    cloud.add(puffs.mesh(this.mistLook || (this.mistLook = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.56, depthWrite: false }))));
    j.root.add(cloud);
    return j.root;
  },

  // The cloud turns slowly, shrinks away after a Flash and grows back later
  drift(f, dt) {
    const cloud = f.limbs.cloud, size = f.misty ? 1 + Math.sin(f.time * 2.2) * 0.05 : f.clear < 0.5 ? 0.45 : 0.01;
    cloud.rotation.y += dt * (f.windup > 0 || f.dash > 0 ? 3 : 0.7);
    cloud.scale.setScalar(cloud.scale.x + (size - cloud.scale.x) * Math.min(1, dt * (size < 0.1 ? 14 : 5)));
    cloud.visible = cloud.scale.x > 0.05;
    f.model.position.y = 0.28 + Math.sin(f.time * 2) * 0.09;
    f.lane.position.y = 0.16 - f.model.position.y;
  },

  // Ice Lump: a dark rock creature inside thick ice. The pieces ice0 to ice8 break off one by one
  lump() {
    const skin = 0x5a5272, ice = 0x84c8e4, pale = 0xb9e4f4, deep = 0x62aecf, snow = 0xf2f7fc, { ball, spike, tube } = Models;
    const j = this.skeleton({ hip: 0.5, neck: 0.5, shoulder: [0.62, 1.22, 0], leg: [0.3, 0.5, 0] });
    const body = Models.part(101)
      .add(ball(0.5), skin, { at: [0, 0.5, -0.02], size: [1.05, 1.2, 0.9], rough: 0.08, vary: 0.13 })
      .add(ball(0.38), skin, { at: [0, 0.8, 0.28], size: [1.12, 0.95, 0.85], rough: 0.06, vary: 0.13 })            // face
      .add(ball(0.05, 1), 0x3f3654, { at: [0, 0.79, 0.6], size: [1.4, 0.8, 0.8] });
    [-1, 1].forEach(s => body.add(new THREE.BoxGeometry(0.2, 0.024, 0.02), 0x1b1528, { at: [0.09 * s, 0.64, 0.58], turn: [0, 0.25 * s, 0.3 * s] }));
    j.torso.add(body.mesh());
    this.eyes(j.torso, { x: 0.17, y: 0.86, z: 0.57, size: 0.105, brow: 0x40385a });

    // the last numbers break off first
    const shell = (number, parent, at, build) => {
      const g = new THREE.Group(), part = Models.part(110 + number);
      g.name = 'ice' + number;
      g.position.set(...at);
      build(part, (r, color, options) => part.add(ball(r, 1), color, { rough: 0.16, vary: 0.13, ...options }));
      g.add(part.mesh(Models.bright));
      parent.add(g);
    };
    shell(0, j.torso, [0, 1.16, -0.1], (p, lump) => {
      lump(0.5, ice, { size: [1.2, 0.62, 1.05] });
      lump(0.4, snow, { at: [-0.1, 0.2, -0.02], size: [1.15, 0.45, 1.05] });
      p.add(spike(0.1, 0.34), pale, { at: [0.32, 0.34, -0.02], turn: [0, 0, -0.3] }).add(spike(0.07, 0.22), pale, { at: [-0.3, 0.05, 0.42], turn: [0.7, 0, 0.2] }).add(spike(0.07, 0.2), pale, { at: [0.28, 0.04, 0.42], turn: [0.7, 0, -0.2] });
    });
    shell(3, j.torso, [0, 0.58, -0.36], (p, lump) => { lump(0.52, deep, { size: [1.2, 1.25, 0.72] }); lump(0.26, ice, { at: [0.2, 0.3, -0.24] }); lump(0.24, pale, { at: [-0.22, 0, -0.26] }); });
    shell(4, j.torso, [0, 0.24, 0.24], (p, lump) => { lump(0.46, ice, { size: [1.2, 0.78, 0.82] }); lump(0.2, pale, { at: [0.2, 0.06, 0.24] }); lump(0.2, deep, { at: [-0.2, -0.02, 0.25] }); });
    [[5, -1], [6, 1]].forEach(([n, s]) => shell(n, j.torso, [0.46 * s, 0.62, 0.06], (p, lump) => { lump(0.36, s > 0 ? ice : deep, { size: [0.7, 1.4, 1.05] }); lump(0.18, pale, { at: [0.1 * s, 0.1, 0.24] }); }));

    const ball3d = new THREE.Group();                     // the ice he lifts over his head
    ball3d.name = 'boulder';
    ball3d.position.set(0, 2.45, 0.1);
    ball3d.add(Effects.shapes.boulder.clone());
    j.root.add(ball3d);

    [['Left', 1], ['Right', -1]].forEach(([n, s]) => {
      const arm = Models.part(121 + s), leg = Models.part(124 + s);
      this.chain(arm, skin, [[0, 0, 0], [0.24 * s, -0.4, 0.04], [0.28 * s, -0.78, 0.16]], 0.2, 0.17, { rough: 0.08, vary: 0.13 });
      arm.add(ball(0.22, 1), skin, { at: [0.28 * s, -0.9, 0.2], rough: 0.12, vary: 0.13 });
      j['arm' + n].add(arm.mesh());
      shell(s > 0 ? 8 : 7, j['arm' + n], [0.06 * s, 0.04, 0], (p, lump) => { lump(0.33, ice); lump(0.28, snow, { at: [0.02 * s, 0.18, 0], size: [1.1, 0.55, 1.1] }); p.add(spike(0.07, 0.22), pale, { at: [0.12 * s, 0.38, 0] }); });
      shell(s > 0 ? 2 : 1, j['arm' + n], [0.28 * s, -0.78, 0.17], (p, lump) => {
        lump(0.34, ice, { at: [0, 0.12, 0], size: [0.95, 1.15, 0.95] });
        lump(0.28, pale, { at: [0, -0.16, 0.06] });
        [-1, 0, 1].forEach(i => lump(0.11, deep, { at: [i * 0.15, -0.26, 0.26] }));
      });
      leg.add(tube(0.19, 0.24, 0.42), skin, { at: [0, -0.2, 0], rough: 0.08, vary: 0.13 })
        .add(ball(0.25, 1), skin, { at: [0, -0.4, 0.08], size: [1.05, 0.5, 1.35], vary: 0.13 })
        .add(ball(0.11, 1), ice, { at: [0, -0.16, 0.21], rough: 0.15 });
      [-1, 0, 1].forEach(i => leg.add(ball(0.08, 1), 0x6a6284, { at: [i * 0.13, -0.43, 0.38] }));
      j['leg' + n].add(leg.mesh());
    });
    return j.root;
  },

  // Puff: round and proud, with a crown of ice, hair like a cloud, a long scarf and the crystal piece
  puff() {
    const skin = 0x5a5272, blush = 0x75587a, cloud = 0xdfeaf3, white = 0xf5f9fc, cloth = 0xc2ecfb, fold = 0x9ad2ea, blue = [0xa9def5, 0xd3f1fc, 0x86cdec], { ball, spike } = Models;
    const j = this.skeleton({ hip: 0.5, neck: 1.1, shoulder: [0.5, 0.98, 0.04], leg: [0.24, 0.36, 0] });
    const body = Models.part(131)
      .add(ball(0.56), skin, { at: [0, 0.08, 0], size: [1.04, 1, 0.95], rough: 0.05, vary: 0.12 })
      .add(ball(0.15, 1), cloud, { at: [0, -0.1, -0.56], rough: 0.2 });                                          // tail
    body.add(new THREE.TorusGeometry(0.36, 0.13, 5, 12), cloth, { at: [0, 0.54, 0.02], turn: [Math.PI / 2, 0, 0], vary: 0.14 })       // scarf
      .add(new THREE.TorusGeometry(0.4, 0.1, 5, 12), fold, { at: [0, 0.44, 0.03], turn: [Math.PI / 2 + 0.12, 0, 0], vary: 0.14 })
      .add(new THREE.BoxGeometry(0.2, 0.46, 0.06), cloth, { at: [-0.2, 0.22, 0.52], turn: [-0.15, 0, -0.08], vary: 0.14 });
    [-1, 0, 1].forEach(i => body.add(new THREE.ConeGeometry(0.05, 0.16, 3), fold, { at: [-0.18 + i * 0.065, -0.06, 0.55], turn: [Math.PI, 0, 0] }));
    j.torso.add(body.mesh());
    const tail = new THREE.Group();                       // end of the scarf, flies in the wind
    tail.name = 'scarf';
    tail.position.set(0.18, 0.5, -0.36);
    tail.add(Models.part(133).add(new THREE.BoxGeometry(0.24, 0.05, 0.6), cloth, { at: [0, 0, -0.28], vary: 0.14 })
      .add(new THREE.ConeGeometry(0.07, 0.22, 3), fold, { at: [-0.07, 0, -0.66], turn: [-Math.PI / 2, 0, 0] }).add(new THREE.ConeGeometry(0.07, 0.26, 3), cloth, { at: [0.07, 0, -0.68], turn: [-Math.PI / 2, 0, 0] }).mesh());
    j.torso.add(tail);

    const head = Models.part(135)
      .add(ball(0.5), skin, { at: [0, 0.28, 0.04], size: [1.1, 0.9, 0.95], rough: 0.05, vary: 0.12 })
      .add(ball(0.055, 1), 0x3f3654, { at: [0, 0.27, 0.53], size: [1.4, 0.8, 0.8] });
    const hair = Models.part(136);
    [[0, 0.56, -0.3, 0.34], [-0.34, 0.46, -0.24, 0.28], [0.34, 0.46, -0.24, 0.28], [0, 0.28, -0.46, 0.34], [-0.36, 0.18, -0.3, 0.26], [0.36, 0.18, -0.3, 0.26],
      [-0.5, 0.28, -0.02, 0.2], [0.5, 0.28, -0.02, 0.2], [-0.2, 0.7, -0.14, 0.22], [0.2, 0.7, -0.14, 0.22], [0, 0.06, -0.4, 0.24]]
      .forEach(([x, y, z, r], i) => hair.add(ball(r, 1), i % 3 ? cloud : white, { at: [x, y, z], rough: 0.12, vary: 0.07 }));
    const crown = Models.part(137);
    for (let i = 0; i < 9; i++) {                         // tallest spike in front
      const a = (i - 4) * 0.42, tall = [0.26, 0.34, 0.42, 0.5, 0.78, 0.5, 0.42, 0.34, 0.26][i];
      crown.add(spike(i === 4 ? 0.13 : 0.1, tall), blue[i % 3], { at: [Math.sin(a) * 0.43, 0.56 + tall / 2, Math.cos(a) * 0.36 + 0.02], turn: [Math.cos(a) * 0.16, 0, -Math.sin(a) * 0.3], vary: 0.12 })
        .add(spike(0.09, 0.2), blue[(i + 1) % 3], { at: [Math.sin(a) * 0.45, 0.52, Math.cos(a) * 0.4 + 0.02], turn: [Math.PI, 0, 0], vary: 0.12 });
    }
    j.head.add(head.mesh(), hair.mesh(Models.bright), crown.mesh(Models.bright));
    this.eyes(j.head, { x: 0.2, y: 0.36, z: 0.44, size: 0.12, brow: 0x40385a });
    const face = (name, at, mesh) => {
      const g = new THREE.Group();
      g.name = name;
      g.position.set(...at);
      g.add(mesh);
      j.head.add(g);
    };
    face('smile', [0, 0.13, 0.5], Models.part(138).add(new THREE.BoxGeometry(0.16, 0.024, 0.02), 0x1b1528, { at: [0.075, 0, 0], turn: [0, 0.2, 0.3] }).add(new THREE.BoxGeometry(0.16, 0.024, 0.02), 0x1b1528, { at: [-0.075, 0, 0], turn: [0, -0.2, -0.3] }).mesh());
    face('mouth', [0, 0.13, 0.5], Models.part(139).add(ball(0.13, 1), 0x1b1528, { size: [1, 1, 0.5], vary: 0.02 }).mesh());
    [['Left', 1], ['Right', -1]].forEach(([n, s]) => {
      face('cheek' + n, [0.34 * s, 0.13, 0.26], Models.part(141 + s).add(ball(0.24, 1), blush, { rough: 0.06, vary: 0.12 }).mesh());
      const puffs = Models.part(144 + s).add(ball(0.2, 1), cloud, { at: [0.06 * s, 0.02, 0], rough: 0.14 }).add(ball(0.14, 1), white, { at: [0.16 * s, -0.08, 0.06], rough: 0.14 }).add(ball(0.13, 1), cloud, { at: [0.18 * s, -0.3, 0.02], rough: 0.14 });
      j['arm' + n].rotation.z = 0.3 * s;
      j['arm' + n].add(this.arm(skin, s, 0.46, 0.125).mesh(), puffs.mesh(Models.bright));
      j['leg' + n].add(this.leg(skin, s, 0.36, 0.15).mesh());
    });
    j.armLeft.add(Models.part(4).add(new THREE.OctahedronGeometry(0.16), 0x8fe4ff, { at: [0.14, -0.6, 0.32], size: [0.9, 1.6, 0.9], turn: [0.9, 0, 0], vary: 0.14 }).mesh(Models.bright));
    return j.root;
  },

  // He breathes in, his cheeks swell, then he blows and his scarf flies
  bluster(f, dt) {
    const l = f.limbs, t = f.windup > 0 ? 1 - f.windup / f.full : 0, blowing = f.blow > 0;
    const grow = (part, size, fast = 12) => part.scale.setScalar(part.scale.x + (size - part.scale.x) * Math.min(1, dt * fast));
    [l.cheekLeft, l.cheekRight].forEach(c => grow(c, f.windup > 0 ? 1 + t * 0.32 : blowing ? 1.1 : 0.95));
    grow(l.mouth, f.windup > 0 ? 0.35 : blowing ? 1.25 : 0.01);
    l.smile.visible = !blowing && f.windup <= 0;
    l.torso.scale.x = l.torso.scale.z = 1 + t * 0.14;
    const fly = f.windup > 0 || blowing ? 0.35 + Math.sin(f.time * 22) * 0.14 : -0.75 + Math.sin(f.time * 2.2) * 0.07;
    l.scarf.rotation.x += (fly - l.scarf.rotation.x) * Math.min(1, dt * 8);
    l.scarf.rotation.y = Math.sin(f.time * 3) * 0.2;
  },

  // Mudhopper: a wide toad with huge back legs, mud on his back and reeds on his head
  hopper() {
    const skin = 0x665c80, light = 0x7a6f94, mud = 0x94683f, wet = 0x7d5533, reed = 0x86b04e, { ball, spike, tube } = Models;
    const j = this.skeleton({ hip: 0.42, neck: 0.56, shoulder: [0.36, 0.42, 0.34], leg: [0.5, 0.36, -0.2] });
    j.head.position.z = 0.34;
    const body = Models.part(171)
      .add(ball(0.56), skin, { at: [0, 0.06, -0.1], size: [1.12, 0.86, 1.15], rough: 0.05, vary: 0.12 })
      .add(ball(0.42, 1), light, { at: [0, -0.06, 0.22], size: [1.15, 0.8, 0.9], rough: 0.05 })
      .add(ball(0.44, 1), mud, { at: [0, 0.34, -0.26], size: [1.1, 0.55, 1.15], rough: 0.14, vary: 0.12 });                 // wet mud on his back
    [[0.42, 0.14, -0.2], [-0.44, 0.12, -0.34], [0.3, 0.1, -0.58], [-0.24, 0.12, -0.62], [-0.46, 0.16, 0.02]].forEach(([x, y, z], i) =>
      body.add(tube(0.07, 0.045, 0.34 + (i % 2) * 0.1, 5), i % 2 ? mud : wet, { at: [x, y, z], turn: [z * 0.5, 0, x * 0.7] }));
    [[0.3, 0.42, 0.02], [-0.3, 0.42, -0.02], [0.2, 0.4, -0.55], [-0.18, 0.42, -0.5], [0, 0.56, -0.2]].forEach(([x, y, z]) => body.add(ball(0.075, 0), light, { at: [x, y, z] }));
    j.torso.add(body.mesh());

    const head = Models.part(173)
      .add(ball(0.44), skin, { at: [0, 0.14, 0.06], size: [1.3, 0.8, 0.98], rough: 0.05, vary: 0.12 })
      .add(new THREE.BoxGeometry(0.34, 0.026, 0.02), 0x1b1528, { at: [0.17, 0.06, 0.45], turn: [0, 0.42, 0.14] })
      .add(new THREE.BoxGeometry(0.34, 0.026, 0.02), 0x1b1528, { at: [-0.17, 0.06, 0.45], turn: [0, -0.42, -0.14] });
    [-1, 1].forEach(s => {
      head.add(ball(0.19, 1), light, { at: [0.3 * s, 0.4, 0.12], rough: 0.05 })                                              // bulging eyes
        .add(ball(0.026, 0), 0x241c33, { at: [0.07 * s, 0.2, 0.48] });
      const x = 0.15 * s;
      head.add(tube(0.02, 0.028, 0.5, 4), reed, { at: [x * 1.25, 0.66, -0.06], turn: [-0.1, 0, -0.3 * s] })
        .add(tube(0.06, 0.06, 0.2, 5), 0xa07a48, { at: [x * 1.85, 0.96, -0.1], turn: [-0.1, 0, -0.3 * s] })
        .add(spike(0.045, 0.36), reed, { at: [x * 0.6, 0.58, -0.04], turn: [-0.2, 0, 0.35 * s] })
        .add(spike(0.045, 0.34), 0x9cc45a, { at: [x * 2, 0.56, -0.04], turn: [-0.1, 0, -0.75 * s] });
    });
    j.head.add(head.mesh());
    this.eyes(j.head, { x: 0.31, y: 0.41, z: 0.25, size: 0.115, brow: 0x4a4064 });
    [['Left', 1], ['Right', -1]].forEach(([n, s]) => {
      const arm = Models.part(175 + s), leg = Models.part(178 + s);
      this.chain(arm, skin, [[0, 0, 0], [0.1 * s, -0.2, 0.06], [0.08 * s, -0.38, 0.08]], 0.12, 0.09, { vary: 0.12 });
      arm.add(ball(0.11, 1), mud, { at: [0.08 * s, -0.32, 0.08], size: [1.05, 0.7, 1.05], rough: 0.15 });
      [-1, 0, 1].forEach(i => arm.add(ball(0.06, 0), skin, { at: [0.08 * s + i * 0.09, -0.4, 0.2], size: [0.8, 0.5, 1.5] }));
      leg.add(ball(0.3, 1), skin, { at: [0.06 * s, 0, 0], size: [0.85, 1.05, 1.15], rough: 0.06, vary: 0.12 })
        .add(ball(0.2, 1), mud, { at: [0.1 * s, 0.17, -0.02], size: [0.95, 0.6, 1.1], rough: 0.14 })
        .add(tube(0.1, 0.12, 0.3, 5), skin, { at: [0.1 * s, -0.2, -0.06] })
        .add(ball(0.17, 1), mud, { at: [0.14 * s, -0.31, 0.12], size: [1, 0.4, 1.7], rough: 0.1 });
      [-1, 0, 1].forEach(i => leg.add(ball(0.07, 0), mud, { at: [0.14 * s + i * 0.12, -0.33, 0.38], size: [0.8, 0.5, 1.5] }));
      j['arm' + n].add(arm.mesh());
      j['leg' + n].add(leg.mesh());
    });
    return j.root;
  },

  // Crouches low, stretches out in the air and is squashed flat for a moment when he lands
  leap(f) {
    const l = f.limbs, size = f.model.scale.x, crouch = f.windup > 0 ? 1 - f.windup / f.full : 0;
    f.model.position.y = f.high || 0;
    const tall = f.air > 0 ? 1.18 : f.flat > 0 ? 0.62 : 1 - crouch * 0.3 + Math.sin(f.time * 2.6) * 0.03;
    f.model.scale.y = size * (f.hitTime > 0 ? 0.8 : tall);
    l.legLeft.rotation.x = l.legRight.rotation.x = f.air > 0 ? 1.15 : 0;
    l.armLeft.rotation.x = l.armRight.rotation.x = f.air > 0 ? -1.2 : 0;
  },

  // Stands still as a mirror, but he can not stop himself from shivering now and then
  pretend(f) {
    const l = f.limbs, hidden = f.disguised;
    l.disguise.visible = hidden;
    l.torso.visible = l.legLeft.visible = l.legRight.visible = f.glow.visible = !hidden;
    if (!hidden) return;
    const beat = f.time % 3.6, shiver = beat < 0.55 ? Math.sin(beat * 46) * 0.07 * (1 - beat / 0.55) : 0;
    l.fake.rotation.set(0, f.tilt + shiver, shiver);
    if (shiver && Math.random() < 0.08) Effects.leaf(f.model.position);
  },

  // Sporeling: a chubby creature under a huge mushroom cap. The green spots light up before he lets spores out
  sporeling() {
    const skin = 0x665c80, cap = 0xa8544e, dark = 0x8a423f, gill = 0xe2d4b4, spot = 0x8dffa6, { ball, spike, tube } = Models;
    const j = this.skeleton({ hip: 0.42, neck: 0.84, shoulder: [0.38, 0.7, 0.04], leg: [0.2, 0.3, 0] });
    j.torso.add(Models.part(181)
      .add(ball(0.42), skin, { at: [0, 0.04, 0], size: [1.05, 0.98, 0.95], rough: 0.05, vary: 0.12 })
      .add(ball(0.03, 0), 0x3f3654, { at: [0, -0.04, 0.41] }).mesh());
    const head = Models.part(183)
      .add(ball(0.42), skin, { at: [0, 0.18, 0], size: [1.12, 0.84, 0.98], rough: 0.05, vary: 0.12 })
      .add(new THREE.BoxGeometry(0.14, 0.024, 0.02), 0x1b1528, { at: [0.065, 0.02, 0.415], turn: [0, 0.2, -0.25] })
      .add(new THREE.BoxGeometry(0.14, 0.024, 0.02), 0x1b1528, { at: [-0.065, 0.02, 0.415], turn: [0, -0.2, 0.25] });
    j.head.add(head.mesh());
    this.eyes(j.head, { x: 0.18, y: 0.2, z: 0.38, size: 0.115, brow: 0x40385a });
    const hat = new THREE.Group(), top = Models.part(185), spots = Models.part(186);
    hat.name = 'hat';
    hat.position.set(0, 0.56, -0.14);
    hat.rotation.x = -0.42;          // tipped back, so the camera above can see his face
    top.add(new THREE.SphereGeometry(0.95, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2), cap, { size: [1, 0.78, 1], rough: 0.05, vary: 0.12 })
      .add(new THREE.CylinderGeometry(0.97, 0.9, 0.12, 14, 1, true), dark, { at: [0, -0.03, 0], vary: 0.12 })
      .add(new THREE.CylinderGeometry(0.91, 0.3, 0.2, 14, 1, true), gill, { at: [0, -0.16, 0], vary: 0.12 });
    [[0, 0.1, 0.25], [0.5, 0.7, 0.2], [0.5, 2.1, 0.24], [0.52, 3.5, 0.2], [0.5, 4.9, 0.25], [0.86, 1.4, 0.15], [0.86, 2.9, 0.17], [0.86, 4.2, 0.14], [0.86, 5.6, 0.17]].forEach(([tilt, a, r]) => {
      const t = tilt * 1.35, x = Math.sin(t) * Math.sin(a), y = Math.cos(t), z = Math.sin(t) * Math.cos(a);
      spots.add(ball(r, 1), spot, { at: [x * 0.93, y * 0.73, z * 0.93], size: [1, 0.3, 1], turn: [Math.cos(a) * t, 0, -Math.sin(a) * t], vary: 0.06 });
    });
    const lights = new THREE.Group();
    lights.name = 'spots';
    lights.add(spots.mesh(Models.bright));
    hat.add(top.mesh(), lights);
    j.head.add(hat);
    [['Left', 1], ['Right', -1]].forEach(([n, s]) => {
      j['arm' + n].rotation.z = 0.5 * s;
      j['arm' + n].add(this.arm(skin, s, 0.3, 0.1).mesh());
      j['leg' + n].add(this.leg(skin, s, 0.3, 0.14).mesh());
    });
    return j.root;
  },

  // The cap swells and shines, then bounces as the spores fly out
  shine(f) {
    const t = f.windup > 0 ? 1 - f.windup / f.full : 0, l = f.limbs, bounce = f.strike > 0 ? -0.3 : t * 0.16;
    l.hat.scale.set(1 + t * 0.12, 1 + bounce, 1 + t * 0.12);
    l.spots.scale.setScalar(1 + t * 0.05 + (f.windup > 0 ? Math.sin(f.time * 24) * 0.02 * t : 0));
  },

  // Mimic Moss: a mossy creature with a mirror on his back. 'disguise' is the mirror he pretends to be
  mimic() {
    const skin = 0x665c80, moss = this.moss, { ball, spike } = Models;
    const j = this.skeleton({ hip: 0.5, neck: 0.98, shoulder: [0.42, 0.86, 0.06], leg: [0.24, 0.38, 0] });
    const body = Models.part(195).add(ball(0.44), skin, { at: [0, 0.1, 0], size: [1.02, 1, 0.86], rough: 0.05, vary: 0.12 });
    this.leaves(body, 11, [0, 0.36, 0], [0.42, 0.03, 0.38], 0.42, 1);
    this.leaves(body, 10, [0, 0.02, 0], [0.43, 0.03, 0.38], 0.4, 1);
    [-1, 1].forEach(s => body.add(Scenery.box(0.09, 0.44, 0.06), 0x7c5433, { at: [0.25 * s, 0.24, 0.37], turn: [-0.15, 0, 0.12 * s] }));      // straps
    j.torso.add(body.mesh());
    const back = new THREE.Group();
    back.name = 'mirror';
    back.add(Marsh.mirrorPanel());
    back.position.set(0, 0.5, -0.52);
    back.rotation.x = -0.12;
    back.scale.set(0.98, 1.1, 1);
    j.torso.add(back);

    const head = Models.part(197)
      .add(ball(0.42), skin, { at: [0, 0.22, 0.06], size: [1.1, 0.88, 0.95], rough: 0.05, vary: 0.12 })
      .add(ball(0.4, 1), moss[0], { at: [0, 0.38, -0.1], size: [1.16, 0.84, 1], rough: 0.2, vary: 0.14 })
      .add(new THREE.BoxGeometry(0.2, 0.028, 0.02), 0x1b1528, { at: [0, 0.07, 0.465] });
    this.leaves(head, 11, [0, 0.5, -0.1], [0.34, 0.04, 0.3], 0.34);
    [-1, 1].forEach(s => {
      head.add(new THREE.BoxGeometry(0.13, 0.028, 0.02), 0x1b1528, { at: [0.155 * s, 0.1, 0.44], turn: [0, 0.35 * s, 0.5 * s] });      // grin
      head.add(spike(0.13, 0.36), moss[1], { at: [0.42 * s, 0.14, 0.06], turn: [2.9, 0, 0.3 * s], vary: 0.14 });
    });
    [-0.24, -0.12, 0, 0.12, 0.24].forEach((x, i) => head.add(spike(0.1, 0.3), moss[i % 3], { at: [x, -0.1 + Math.abs(x) * 0.3, 0.34], turn: [Math.PI - 0.2, 0, 0], vary: 0.14 })       // beard
      .add(spike(0.1, 0.3), moss[(i + 1) % 3], { at: [x * 1.3, 0.62 - Math.abs(x) * 0.4, 0.28], turn: [0.9, 0, -x * 2], vary: 0.14 }));
    j.head.add(head.mesh());
    this.eyes(j.head, { x: 0.19, y: 0.23, z: 0.42, size: 0.115, brow: 0x6f9440 });
    [['Left', 1], ['Right', -1]].forEach(([n, s]) => {
      const arm = this.arm(skin, s, 0.46, 0.11), leg = this.leg(skin, s, 0.38, 0.14);
      arm.add(ball(0.2, 1), moss[1], { at: [0.03 * s, 0, 0], size: [1, 0.9, 1], rough: 0.25, vary: 0.14 });
      [0, 1, 2].forEach(i => arm.add(spike(0.08, 0.26), moss[i], { at: [0.19 * s, -0.24 - i * 0.07, 0.04 + i * 0.03], turn: [0, 0, -0.8 * s], vary: 0.14 }));
      this.leaves(leg, 5, [0, -0.06, 0], [0.13, 0, 0.13], 0.2, 1);
      j['arm' + n].add(arm.mesh());
      j['leg' + n].add(leg.mesh());
    });
    const disguise = new THREE.Group(), panel = Marsh.mirrorPanel();
    disguise.name = 'disguise';
    panel.name = 'fake';
    panel.position.y = 1.2;
    disguise.add(Marsh.mirrorPost().clone(), panel);
    j.root.add(disguise);
    return j.root;
  },

  // Bog Belly: a huge round belly, mossy shoulders with glowing mushrooms and muddy feet
  belly() {
    const skin = 0x6c5c7c, light = 0x85718f, mud = 0x8a6038, moss = this.moss, { ball, spike, tube } = Models;
    const j = this.skeleton({ hip: 0.5, neck: 1.36, shoulder: [0.66, 1.2, -0.02], leg: [0.34, 0.5, -0.02] });
    j.head.position.z = 0.2;
    const body = Models.part(201)
      .add(ball(0.58), skin, { at: [0, 0.56, -0.08], size: [1.16, 0.86, 0.9], rough: 0.05, vary: 0.12 })
      .add(ball(0.42, 1), moss[0], { at: [0, 0.86, -0.28], size: [1.5, 0.6, 0.9], rough: 0.2, vary: 0.14 });
    this.leaves(body, 9, [0, 0.8, -0.26], [0.6, 0.04, 0.34], 0.34, true);
    j.torso.add(body.mesh());
    const belly = new THREE.Group();                      // swells before he burps
    belly.name = 'belly';
    belly.position.set(0, 0.2, 0.08);
    belly.add(Models.part(203)
      .add(ball(0.66), light, { at: [0, 0, 0.06], size: [1.1, 0.98, 1], rough: 0.03, vary: 0.1 })
      .add(ball(0.6, 1), mud, { at: [0, -0.22, 0.05], size: [1.12, 0.8, 1.02], rough: 0.08, vary: 0.13 })
      .add(ball(0.05, 0), 0x40365a, { at: [0, -0.06, 0.73], size: [1.5, 0.8, 0.7] })
      .add(ball(0.1, 1), 0xb7a5c0, { at: [0.28, 0.34, 0.53], size: [1.3, 0.9, 0.5], turn: [-0.5, 0.4, 0] }).mesh());
    j.torso.add(belly);

    const head = Models.part(205)
      .add(ball(0.44), skin, { at: [0, 0.16, 0], size: [1.14, 0.92, 0.95], rough: 0.05, vary: 0.12 })
      .add(ball(0.33, 1), skin, { at: [0, -0.05, 0.12], size: [1.25, 0.74, 0.98], rough: 0.04, vary: 0.12 })
      .add(ball(0.38, 1), moss[1], { at: [0, 0.42, -0.14], size: [1.1, 0.5, 0.95], rough: 0.2, vary: 0.14 });
    this.leaves(head, 9, [0, 0.46, -0.14], [0.34, 0.03, 0.28], 0.26);
    [-1, 1].forEach(s => head.add(ball(0.028, 0), 0x2a2139, { at: [0.06 * s, 0.14, 0.43] }));
    j.head.add(head.mesh());
    this.eyes(j.head, { x: 0.2, y: 0.25, z: 0.37, size: 0.115, brow: 0x4b4060 });
    const smile = new THREE.Group(), mouth = new THREE.Group(), grin = Models.part(206), open = Models.part(207);
    smile.name = 'smile';
    mouth.name = 'mouth';
    [[0, 0], [0.13, 0.25], [-0.13, -0.25], [0.25, 0.6], [-0.25, -0.6]].forEach(([x, turn]) =>
      grin.add(new THREE.BoxGeometry(0.15, 0.03, 0.03), 0x1b1528, { at: [x, Math.abs(x) * 0.28, 0.455 - Math.abs(x) * 0.25], turn: [0, x * 1.6, turn] }));
    smile.add(grin.mesh());
    open.add(ball(0.27, 1), 0x2b1230, { size: [1.15, 1, 0.5], vary: 0.05 })
      .add(ball(0.17, 1), 0xd670c8, { at: [0, -0.1, 0.07], size: [1.1, 0.6, 0.5], vary: 0.06 });
    [-1, 1].forEach(s => open.add(spike(0.045, 0.12), 0xf2ead8, { at: [0.14 * s, -0.2, 0.12] }).add(spike(0.045, 0.12), 0xf2ead8, { at: [0.12 * s, 0.2, 0.12], turn: [Math.PI, 0, 0] }));
    mouth.position.set(0, 0.02, 0.4);
    mouth.add(open.mesh(Models.bright));
    j.head.add(smile, mouth);

    [['Left', 1], ['Right', -1]].forEach(([n, s]) => {
      const arm = Models.part(209 + s), leg = Models.part(212 + s), glow = Models.part(215 + s);
      this.chain(arm, skin, [[0, 0, 0], [0.24 * s, -0.42, 0.04], [0.26 * s, -0.84, 0.18]], 0.21, 0.19, { rough: 0.06, vary: 0.12 });
      arm.add(ball(0.24, 1), skin, { at: [0.26 * s, -0.92, 0.22], rough: 0.1, vary: 0.12 })
        .add(ball(0.33, 1), moss[1], { at: [0.06 * s, 0.1, 0], size: [1.15, 0.8, 1.1], rough: 0.22, vary: 0.14 });
      this.leaves(arm, 9, [0.06 * s, 0.02, 0], [0.34, 0.03, 0.32], 0.34, true);
      [0, 1, 2, 3].forEach(i => arm.add(spike(0.1, 0.32), moss[i % 3], { at: [0.44 * s, -0.5 - i * 0.09, 0.06 + i * 0.03], turn: [0, 0, -0.7 * s], vary: 0.14 }));
      [-1, 0, 1].forEach(i => arm.add(ball(0.085, 0), skin, { at: [0.26 * s + i * 0.12, -1.08, 0.34], size: [0.9, 0.8, 1.3] }));
      [[0.06, 0.42, 0.02, 0.17], [0.27, 0.3, 0.1, 0.12], [-0.12, 0.34, 0.16, 0.1]].forEach(([x, y, z, r]) => {         // glowing mushrooms
        glow.add(tube(r * 0.3, r * 0.4, r * 1.5, 5), 0x8dffb8, { at: [x * s, y, z] })
          .add(new THREE.ConeGeometry(r, r * 0.95, 7), 0xb98cf0, { at: [x * s, y + r * 1.1, z], vary: 0.12 });
      });
      leg.add(tube(0.24, 0.27, 0.42), skin, { at: [0, -0.18, 0], rough: 0.06, vary: 0.12 })
        .add(ball(0.3, 1), mud, { at: [0, -0.4, 0.1], size: [1.08, 0.5, 1.35], rough: 0.08, vary: 0.13 });
      [-1, 0, 1].forEach(i => leg.add(ball(0.095, 1), mud, { at: [i * 0.16, -0.44, 0.46] }));
      j['arm' + n].add(arm.mesh(), glow.mesh(Models.bright));
      j['leg' + n].add(leg.mesh());
    });
    return j.root;
  },

  // The belly fills with air, the mouth opens wide, and everything wobbles when a Spark bounces off
  gulp(f, dt) {
    const l = f.limbs, t = f.windup > 0 ? 1 - f.windup / f.full : 0, open = f.gape > 0;
    f.wobble = Math.max(0, (f.wobble || 0) - dt * 1.7);
    const shake = Math.sin(f.time * 34) * 0.09 * f.wobble, big = 1 + t * 0.3 - (open ? 0.1 : 0);
    l.belly.scale.set(big + shake, big - shake, big + shake);
    l.mouth.visible = open;
    l.smile.visible = !open;
    l.mouth.scale.setScalar(0.85 + Math.min(1, Math.max(0, f.gape) * 3) * 0.35 + Math.sin(f.time * 9) * 0.05);
    if (open) l.head.rotation.x = -0.12;
    else if (t) l.head.rotation.x = -0.3 * t;
  },

  // Mottle: a sly chameleon with a curled crest and tail, and a cloak of leaves.
  // His copies look the same, but the crystal in their hand does not shine
  mottle(copy) {
    const skin = 0x6a5f86, light = 0x84799c, teal = 0x35a08c, green = 0x62b455, cloak = [0x6f9440, 0x4f8a5c, 0x93924a, 0x5a7d38], claw = 0xa79672, { ball, spike, tube } = Models;
    const j = this.skeleton({ hip: 0.56, neck: 1.2, shoulder: [0.34, 1.08, 0.04], leg: [0.24, 0.52, 0] });
    j.head.position.z = 0.12;
    const body = Models.part(221)
      .add(ball(0.38), skin, { at: [0, 0.18, 0], size: [0.95, 1.2, 0.85], rough: 0.05, vary: 0.12 })
      .add(ball(0.3, 1), light, { at: [0, 0.12, 0.13], size: [0.9, 1.25, 0.8], rough: 0.04 });
    const curl = [[0, -0.12, -0.25], [0, -0.3, -0.55], [0.03, -0.3, -0.9], [0.05, -0.08, -1.18]];                  // tail
    for (let i = 0; i < 8; i++) { const a = -0.4 + i * 0.85, r = 0.36 - i * 0.04; curl.push([0.06, 0.22 + Math.sin(a) * r, -0.92 - Math.cos(a) * r]); }
    this.chain(body, skin, curl, 0.16, 0.05, { vary: 0.14 });
    curl.slice(1, 10).forEach(([x, y, z], i) => body.add(ball(0.075, 0), i % 2 ? green : teal, { at: [x + (i % 2 ? 0.07 : -0.07), y + 0.07, z], size: [1, 0.8, 1.1] }));
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {                                                   // cloak of leaves, open in front
      const a = 0.85 + i / 8 * (Math.PI * 2 - 1.7), r = 0.36 + row * 0.1;
      body.add(new THREE.ConeGeometry(0.17, 0.44 + (i % 3) * 0.05, 4), cloak[(i + row) % 4], { at: [Math.sin(a) * r, 0.5 - row * 0.25, Math.cos(a) * r * 0.95 - 0.02], turn: [Math.PI - Math.cos(a) * 0.45, 0, -Math.sin(a) * 0.45], size: [1, 1, 0.5], vary: 0.14 });
    }
    body.add(new THREE.TorusGeometry(0.28, 0.1, 5, 10), cloak[0], { at: [0, 0.6, 0], turn: [Math.PI / 2, 0, 0], vary: 0.14 })
      .add(ball(0.07, 0), 0x8a7a4a, { at: [0, 0.56, 0.37] });
    j.torso.add(body.mesh());

    const head = Models.part(223)
      .add(ball(0.37), skin, { at: [0, 0.24, 0], size: [1.12, 0.88, 1], rough: 0.05, vary: 0.12 })
      .add(ball(0.27, 1), skin, { at: [0, 0.15, 0.3], size: [1.18, 0.72, 1], rough: 0.04, vary: 0.12 })
      .add(new THREE.BoxGeometry(0.26, 0.026, 0.02), 0x1b1528, { at: [0, 0.07, 0.56] });
    this.chain(head, skin, [[0, 0.36, -0.06], [0, 0.66, -0.2], [0, 0.86, -0.42], [0, 0.88, -0.68], [0, 0.72, -0.8], [0, 0.62, -0.7]], 0.27, 0.05, { vary: 0.14 });
    [[0.56, 0.1], [0.74, -0.02], [0.92, -0.18], [1.01, -0.4], [1, -0.62]].forEach(([y, z], i) => head.add(spike(0.07, 0.2), i % 2 ? teal : green, { at: [0, y, z], turn: [-0.5 - i * 0.3, 0, 0] }));
    [-1, 1].forEach(s => {
      head.add(new THREE.BoxGeometry(0.16, 0.026, 0.02), 0x1b1528, { at: [0.19 * s, 0.1, 0.5], turn: [0, 0.9 * s, 0.35 * s] })
        .add(ball(0.18, 1), light, { at: [0.3 * s, 0.33, 0.13], rough: 0.05 })                                       // round eyes
        .add(ball(0.19, 1), green, { at: [0.3 * s, 0.4, 0.1], size: [1.02, 0.6, 1], rough: 0.06, vary: 0.13 })          // sleepy lids
        .add(ball(0.06, 0), teal, { at: [0.25 * s, 0.56, -0.12] }).add(ball(0.05, 0), green, { at: [0.36 * s, 0.16, 0.2] });
    });
    j.head.add(head.mesh());
    this.eyes(j.head, { x: 0.32, y: 0.3, z: 0.27, size: 0.095, brow: 0x3f8d5a });
    [['Left', 1], ['Right', -1]].forEach(([n, s]) => {
      const arm = Models.part(225 + s), leg = Models.part(228 + s);
      this.chain(arm, skin, [[0, 0, 0], [0.2 * s, -0.26, -0.02], [0.24 * s, -0.52, 0.16]], 0.1, 0.075, { vary: 0.12 });
      arm.add(ball(0.1, 1), skin, { at: [0.24 * s, -0.56, 0.2] }).add(ball(0.055, 0), teal, { at: [0.2 * s, -0.2, 0.08] }).add(ball(0.045, 0), green, { at: [0.28 * s, -0.36, 0.13] });
      [-1, 0, 1].forEach(i => arm.add(spike(0.035, 0.16), claw, { at: [0.24 * s + i * 0.07, -0.65, 0.26], turn: [2.5, 0, 0] }));
      this.chain(leg, skin, [[0, 0, 0], [0.12 * s, -0.22, 0.12], [0.1 * s, -0.46, 0]], 0.14, 0.09, { vary: 0.12 });
      leg.add(ball(0.13, 1), skin, { at: [0.1 * s, -0.46, 0.08], size: [1.1, 0.5, 1.5] }).add(ball(0.06, 0), green, { at: [0.15 * s, -0.12, 0.13] });
      [-1, 0, 1].forEach(i => leg.add(spike(0.045, 0.18), claw, { at: [0.1 * s + i * 0.09, -0.47, 0.28], turn: [1.6, 0, 0] }));
      j['arm' + n].add(arm.mesh());
      j['leg' + n].add(leg.mesh());
    });
    const gem = Models.part(4).add(new THREE.OctahedronGeometry(0.17), copy ? 0x59607a : 0x9beaff, { at: [0.25, -0.74, 0.3], size: [0.95, 1.7, 0.95], turn: [1.3, 0, 0], vary: 0.16 }).mesh(copy ? Models.solid : Models.bright);
    j.armLeft.add(gem);
    if (!copy) Effects.glow('blue', 1.5, j.armLeft).position.set(0.25, -0.74, 0.3);
    return j.root;
  },
  echo() { return this.mottle(true); },

  // Cheeks swell and the snowball grows, then the mouth is empty for a while
  puffUp(f, dt) {
    const l = f.limbs, t = f.windup > 0 ? 1 - f.windup / f.full : 0;
    const cheeks = f.windup > 0 ? 1 + t * 0.35 : f.strike > 0 ? 0.7 : 0.9;
    const snow = f.stun > 0 ? 0.01 : f.windup > 0 ? 0.5 + t * 0.55 : f.rest > 0.6 ? 0.01 : 0.5;
    const grow = (part, size, fast) => part.scale.setScalar(part.scale.x + (size - part.scale.x) * Math.min(1, dt * fast));
    grow(l.cheekLeft, cheeks, 14);
    grow(l.cheekRight, cheeks, 14);
    if (f.strike > 0 || f.stun > 0) l.snowball.scale.setScalar(0.01); else grow(l.snowball, snow, 10);
  },

  // ---------- movement ----------

  // Resting pose, pose while getting ready to attack, and pose as the attack lands.
  // [lean, left arm, right arm]   arms: -1.5 = straight ahead, -3 = above the head
  poses: {
    shadowfelon: { rest: [0.05, -0.3, -0.3], ready: [-0.3, -2.5, -2.5], strike: [0.5, -0.9, -0.9] },
    thornling:   { rest: [0.35, -0.5, -0.5], ready: [-0.25, -2.6, -2.6], strike: [0.65, -0.9, -0.9] },
    slinger:     { rest: [0, -1.1, -0.5], ready: [-0.12, -1.45, -1.35], strike: [0.2, -1.5, -0.5] },
    creeper:     { rest: [0, 0, 0], ready: [-0.45, -0.9, -0.9], strike: [0.2, -0.2, -0.2] },
    skitter:     { rest: [0.25, 0.5, 0.5], ready: [-0.3, 0.9, 0.9], strike: [0.75, 1.1, 1.1] },
    spitter:     { rest: [0.04, -0.7, -0.7], ready: [-0.28, -1.5, -1.5], strike: [0.5, 0.2, 0.2] },
    wisp:        { rest: [0.12, -0.9, -0.9], ready: [-0.35, -2.3, -2.3], strike: [0.7, -1.5, -1.5] },
    hopper:      { rest: [0, 0, 0], ready: [-0.12, 0, 0], strike: [0.1, 0, 0] },
    sporeling:   { rest: [0.03, -0.5, -0.5], ready: [-0.16, -1.7, -1.7], strike: [0.35, -0.3, -0.3] },
    mimic:       { rest: [0.18, -0.35, -0.35], ready: [0.12, 0.5, 0.5], strike: [0.35, -1.2, -1.2] },
    hulk:        { rest: [0.08, -0.15, -0.15], ready: [-0.2, -2.9, -2.9], strike: [0.45, -0.7, -0.7] },
    lump:        { rest: [0.06, -0.2, -0.2], ready: [-0.22, -2.9, -2.9], strike: [0.45, -0.7, -0.7] },
    puff:        { rest: [0.02, -0.5, -0.3], ready: [-0.3, -1.1, -1.1], strike: [0.3, -0.5, -0.5] },
    belly:       { rest: [0.04, -0.15, -0.15], ready: [-0.16, 0.35, 0.35], strike: [0.28, -0.6, -0.6] },
    mottle:      { rest: [0.14, -1.35, -0.25], ready: [-0.24, -1.7, -0.9], strike: [0.42, -0.7, 0.3] },
    echo:        { rest: [0.14, -1.35, -0.25], ready: [-0.24, -1.7, -0.9], strike: [0.42, -0.7, 0.3] },
    snag:        { rest: [0.2, -1.1, -0.3], ready: [-0.15, -2.5, -2.3], strike: [0.45, -1.5, -1.4] }
  },

  animate(f, dt) {
    const l = f.limbs, p = f.model.position, pose = this.poses[f.type];
    f.time += dt;
    if (f.stats.mimic) this.pretend(f);
    if (f.disguised) return;
    const moved = f.last ? Math.hypot(p.x - f.last.x, p.z - f.last.z) : 0;
    f.last = { x: p.x, z: p.z };
    const pace = dt ? moved / dt : 0;
    f.stride += ((pace > 0.4 ? 1 : 0) - f.stride) * Math.min(1, dt * 10);
    f.walk += Math.min(pace, 4) * dt * 3.6 / f.stats.size;

    // from "getting ready" to "strike" the moment the attack goes off
    if (f.wasReady && f.windup <= 0 && f.stun <= 0) f.strike = 0.28;
    f.wasReady = f.windup > 0;
    f.strike -= dt;
    f.hitTime -= dt;
    const goal = f.stun > 0 ? [0.3, 0.1, 0.1] : f.windup > 0 ? pose.ready : f.strike > 0 ? pose.strike : pose.rest;
    const fast = Math.min(1, dt * (f.strike > 0 ? 28 : 9));
    for (let i = 0; i < 3; i++) f.pose[i] += (goal[i] - f.pose[i]) * fast;

    if (l.snowball) this.puffUp(f, dt);
    const step = Math.sin(f.walk) * f.stride, breathe = Math.sin(f.time * 2.4);
    const swing = f.windup > 0 || f.strike > 0 ? 0 : step * (f.type === 'slinger' ? 0.15 : 0.5);
    l.torso.rotation.x = f.pose[0];
    l.torso.rotation.z = step * 0.07;
    l.torso.scale.y = 1 + breathe * 0.018;
    l.head.rotation.x = f.stun > 0 ? 0.3 : -f.pose[0] * 0.7;       // keeps looking at Pip
    l.armLeft.rotation.x = f.pose[1] - swing;
    l.armRight.rotation.x = f.pose[2] + swing;
    l.legLeft.rotation.x = step * 0.65;
    l.legRight.rotation.x = -step * 0.65;
    f.model.position.y = Math.abs(step) * 0.07;
    if (f.stats.ice) {
      for (let i = 0; i < f.stats.ice; i++) l['ice' + i].visible = i < f.ice;
      l.boulder.visible = f.windup > 0;
      l.boulder.scale.setScalar(Math.max(0.01, f.windup > 0 ? Math.min(1, (1 - f.windup / f.full) * 1.6) / f.stats.size : 0));
    }
    if (l.scarf) this.bluster(f, dt);
    if (f.limbs.cloud) this.drift(f, dt);
    f.model.scale.y = f.model.scale.x * (f.hitTime > 0 ? 0.82 : 1);  // squashes when hit
    if (f.stats.hopper) this.leap(f);
    if (f.stats.sporer) this.shine(f);
    if (f.stats.burper) this.gulp(f, dt);
  }
};