// The Misty Marsh: swamp ground, mud, wooden paths, trees and glowing mushrooms.
// Forest (forest.js) builds the level and asks this file for the swamp's parts
const Marsh = {
  look: {
    night: 0x1b3a3c, fog: [17, 38], sky: 0xbdd6e4, below: 0x3a3e50, light: 0.84,
    land: 0x6c9068, wall: 0x6a8a48, wallGlow: 0x1a2c14, mist: [176, 222, 205],
    path: { earth: 0xa08668, edge: 0x86a070, stones: [0xa09078, 0x857a68, 0xb4a88c, 0x8a9a6c, 0xa4a494] }
  },
  glows: [0x6ff0c8, 0xa9f06a, 0xc78bff],        // teal, green and purple mushrooms

  // Flat ground with its own shape and colours. inside(x, z): above 0 = draw it here
  surface(scene, [left, right], [north, south], inside, { deep, pale, rim, y = 0.05, cell = 0.9 }) {
    const random = (a, b) => { const h = Math.sin(a * 91.3 + b * 217.9) * 43758.5453; return h - Math.floor(h); };
    const points = [], colors = [], paint = new THREE.Color();
    const dark = new THREE.Color(deep), light = new THREE.Color(pale), edge = new THREE.Color(rim);
    const corner = (i, j) => [left + (i + random(i, j) * 0.7) * cell, north + (j + random(j, i + 40) * 0.7) * cell];
    const face = (a, b, c) => {
      const x = (a[0] + b[0] + c[0]) / 3, z = (a[1] + b[1] + c[1]) / 3, d = inside(x, z);
      if (d < 0) return;
      const big = random(Math.floor(x / 2.2 + z / 4), Math.floor(z / 2.2 - x / 5));
      paint.copy(dark).lerp(light, big * 0.55 + random(x, z) * 0.35).lerp(edge, Math.max(0, 1 - d / 0.7) * 0.8);
      [a, b, c].forEach(p => { points.push(p[0], y, p[1]); colors.push(paint.r, paint.g, paint.b); });
    };
    for (let j = 0; j * cell < south - north; j++) for (let i = 0; i * cell < right - left; i++) {
      const a = corner(i, j), b = corner(i + 1, j), c = corner(i, j + 1), d = corner(i + 1, j + 1);
      face(a, c, b);
      face(b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    scene.add(new THREE.Mesh(geo, Scenery.stuff));
  },

  mud: { deep: 0x5c4634, pale: 0x7a5d44, rim: 0x94805a, y: 0.055, cell: 0.65 },
  water: { deep: 0x2c6a66, pale: 0x4d978a, rim: 0x8fc0a0, y: 0.05 },

  // Mud left behind by a Mudhopper
  splat() {
    if (!this.splatShape) {
      const p = Models.part(167), edge = i => { const a = i / 14 * Math.PI * 2, r = 1 + Math.sin(i * 2.7) * 0.14; return [Math.sin(a) * r, Math.cos(a) * r]; };
      for (let i = 0; i < 14; i++) {
        const [x1, z1] = edge(i), [x2, z2] = edge((i + 1) % 14), geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, x1, 0, z1, x2, 0, z2], 3));
        p.add(geo, i % 2 ? 0x6b4f38 : 0x7d5d42, { vary: 0.1 });
      }
      this.splatShape = p.mesh(Scenery.stuff);
    }
    return this.splatShape.clone();
  },

  // Boards along a line of points, with posts beside them
  planks(line) {
    const p = Models.part(151), shades = [0x9a7148, 0x86603c, 0xab8458, 0x7a5636];
    let count = 0;
    for (let i = 1; i < line.length; i++) {
      const [x1, z1] = line[i - 1], [x2, z2] = line[i], long = Math.hypot(x2 - x1, z2 - z1), turn = Math.atan2(x2 - x1, z2 - z1);
      const side = [Math.cos(turn), -Math.sin(turn)];
      for (let s = 0; s < long; s += 0.42, count++) {
        const x = x1 + (x2 - x1) * s / long, z = z1 + (z2 - z1) * s / long, off = Math.sin(count * 5.3);
        p.add(Scenery.box(1.75 + off * 0.12, 0.09, 0.36), shades[count % 4], { at: [x + side[0] * off * 0.05, 0.13 + off * 0.012, z + side[1] * off * 0.05], turn: [0, turn + off * 0.05, 0], vary: 0.1 });
        if (count % 5 === 0) [-1, 1].forEach(k => p.add(Models.tube(0.07, 0.09, 0.62, 5), 0x6b4a2e, { at: [x + side[0] * 0.95 * k, 0.25, z + side[1] * 0.95 * k], turn: [off * 0.06, 0, 0.05 * k] }));
      }
    }
    return p.mesh(Scenery.stuff);
  },

  // Bare, twisted tree with clumps of hanging moss
  deadTree() {
    if (this.deadShape) return this.deadShape;
    const p = Models.part(153), bark = 0x6b5644, moss = 0x7f9c4e;
    Villains.chain(p, bark, [[0, 0, 0], [0.12, 0.9, 0.05], [-0.1, 1.7, 0], [0.1, 2.5, -0.05]], 0.27, 0.09, { vary: 0.12 });
    [[[0, 1.1, 0], [0.55, 1.6, 0.15], [0.95, 2.15, 0.1]], [[-0.05, 1.5, 0], [-0.55, 1.95, -0.1], [-0.85, 2.5, 0.05]], [[0, 1.9, 0], [0.1, 2.3, 0.5], [0.05, 2.7, 0.85]]]
      .forEach(points => Villains.chain(p, bark, points, 0.11, 0.03, { vary: 0.12 }));
    for (let i = 0; i < 4; i++) p.add(Models.spike(0.13, 0.75), bark, { at: [Math.sin(i * 1.6 + 0.4) * 0.34, 0.1, Math.cos(i * 1.6 + 0.4) * 0.34], turn: [Math.cos(i * 1.6 + 0.4) * 1.25, 0, -Math.sin(i * 1.6 + 0.4) * 1.25] });
    [[0.85, 2.05, 0.1, 0.34], [-0.75, 2.35, 0, 0.36], [0.05, 2.6, 0.7, 0.34], [0.05, 2.55, -0.1, 0.42], [0.45, 1.5, 0.1, 0.22]].forEach(([x, y, z, r], i) =>
      p.add(Models.ball(r, 0), i % 2 ? moss : 0x6b8a44, { at: [x, y, z], size: [1.15, 0.75, 1.15], turn: [i, i, 0], rough: 0.2, vary: 0.13 })
        .add(new THREE.ConeGeometry(r * 0.55, r * 1.7, 3, 1, true), 0x8aa658, { at: [x, y - r * 0.9, z], turn: [Math.PI, i, 0], vary: 0.12 }));
    return (this.deadShape = p.mesh(Scenery.stuff));
  },

  // Round leafy swamp tree standing on its roots
  rootTree() {
    if (this.rootShape) return this.rootShape;
    const p = Models.part(155), bark = 0x705a45;
    p.add(Models.tube(0.16, 0.24, 1.1, 5), bark, { at: [0, 1, 0] });
    for (let i = 0; i < 5; i++) { const a = i * 1.257; p.add(Models.tube(0.06, 0.09, 0.85, 4), bark, { at: [Math.sin(a) * 0.3, 0.36, Math.cos(a) * 0.3], turn: [-Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6] }); }
    [[0, 1.95, 0, 0.95, 0x55793f], [0.5, 1.7, 0.3, 0.62, 0x6a8f48], [-0.5, 1.75, -0.2, 0.66, 0x4a6c3a], [0, 2.45, 0, 0.6, 0x7ba055]].forEach(([x, y, z, r, c], i) =>
      p.add(Models.ball(r, i ? 0 : 1), c, { at: [x, y, z], size: [1.1, 0.72, 1.1], rough: 0.2, vary: 0.13 }));
    return (this.rootShape = p.mesh(Scenery.stuff));
  },

  bush() {
    return this.bushShape || (this.bushShape = Models.part(157)
      .add(Models.ball(0.6, 0), 0x5f8444, { at: [0, 0.3, 0], size: [1.2, 0.8, 1.1], rough: 0.25, vary: 0.13 })
      .add(Models.ball(0.45, 0), 0x779c4f, { at: [0.5, 0.22, 0.25], turn: [1, 0, 0], rough: 0.25, vary: 0.13 })
      .add(Models.ball(0.4, 0), 0x507439, { at: [-0.5, 0.2, 0.15], turn: [0, 1, 0], rough: 0.25, vary: 0.13 }).mesh(Scenery.stuff));
  },

  rock() {
    return this.rockShape || (this.rockShape = Models.part(159)
      .add(new THREE.DodecahedronGeometry(0.95, 0), 0x8a8f80, { at: [0, 0.4, 0], rough: 0.16, vary: 0.1 })
      .add(Models.ball(0.74, 1), 0x7fa04e, { at: [0, 0.96, 0], size: [1.05, 0.42, 1.05], rough: 0.2, vary: 0.13 }).mesh(Scenery.stuff));
  },

  stump() {
    const p = Models.part(161).add(Models.tube(0.5, 0.62, 0.7, 8), 0x6b5644, { at: [0, 0.35, 0], rough: 0.08, vary: 0.13 })
      .add(Models.tube(0.44, 0.44, 0.05, 8), 0xb59a6c, { at: [0, 0.71, 0] }).add(Models.tube(0.24, 0.24, 0.06, 8), 0x94794f, { at: [0, 0.715, 0] });
    for (let i = 0; i < 5; i++) { const a = i * 1.257; p.add(Models.spike(0.18, 0.7), 0x6b5644, { at: [Math.sin(a) * 0.68, 0.1, Math.cos(a) * 0.68], turn: [Math.cos(a) * 1.3, 0, -Math.sin(a) * 1.3] }); }
    return p.mesh(Scenery.stuff);
  },

  lily() {
    return this.lilyShape || (this.lilyShape = Models.part(163)
      .add(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 9, 1, false, 0.3, 5.7), 0x6fa552, { vary: 0.08 })
      .add(new THREE.OctahedronGeometry(0.11), 0xf3c9e6, { at: [-0.08, 0.09, 0.05], size: [1, 0.8, 1], vary: 0.1 }).mesh(Scenery.stuff));
  },

  // A big mushroom with a small one beside it. They glow by themselves
  mushroom(color, asleep) {
    const stem = asleep ? 0x8d8c86 : 0xe6e2cf, cap = new THREE.Color(color), dark = cap.clone().multiplyScalar(0.72).getHex(), p = Models.part(165);
    [[0, 0, 0.62, 0.36], [0.36, 0.2, 0.36, 0.22], [-0.24, 0.3, 0.26, 0.16]].forEach(([x, z, tall, r]) => {
      p.add(Models.tube(r * 0.24, r * 0.34, tall, 5), stem, { at: [x, tall / 2, z] })
        .add(new THREE.ConeGeometry(r, r * 0.95, 7, 1, true), color, { at: [x, tall + r * 0.3, z], vary: 0.12 })
        .add(new THREE.CylinderGeometry(r * 1.02, r * 0.8, r * 0.2, 7, 1, true), dark, { at: [x, tall - r * 0.18, z] });
      for (let i = 0; i < 3; i++) p.add(Models.ball(r * 0.17, 0), asleep ? 0x9aa39c : 0xffffff, { at: [x + Math.sin(i * 2.1) * r * 0.5, tall + r * 0.36, z + Math.cos(i * 2.1) * r * 0.5] });
    });
    return p.mesh(asleep ? Scenery.stuff : Models.bright);
  },

  // Mushrooms of all three colours, with soft light on the ground. spots: [[x, z, size], ...]
  mushrooms(scene, spots) {
    this.glows.forEach((color, k) => {
      const mine = spots.filter((s, i) => i % 3 === k);
      if (!mine.length) return;
      Scenery.copies(scene, this.mushroom(color), mine);
      const c = new THREE.Color(color), map = Scenery.picture(64, [c.r * 255, c.g * 255, c.b * 255], (x, y) => 0.8 * Math.max(0, 1 - Math.hypot(x, y)));
      const light = new THREE.InstancedMesh(new THREE.PlaneGeometry(4.8, 4.8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }), mine.length);
      const spot = new THREE.Object3D();
      mine.forEach(([x, z, size], i) => {
        spot.position.set(x, 0.075 + i * 0.0004, z);
        spot.scale.setScalar(size);
        spot.updateMatrix();
        light.setMatrixAt(i, spot.matrix);
      });
      light.frustumCulled = false;
      scene.add(light);
    });
  },

  // A big mushroom for the puzzle in the Glowing Grove: dark while it sleeps, bright when a Spark wakes it
  sleeper(index) {
    const group = new THREE.Group(), color = this.glows[index % 3], c = new THREE.Color(color);
    const dark = this.mushroom(0x5c6f74, true), bright = this.mushroom(color);
    const map = Scenery.picture(64, [c.r * 255, c.g * 255, c.b * 255], (x, y) => 0.85 * Math.max(0, 1 - Math.hypot(x, y)));
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    const light = new THREE.PointLight(color, 0, 11);
    pool.position.y = 0.09;
    light.position.y = 2.4;
    [dark, bright].forEach(m => m.scale.setScalar(2.1));
    group.add(dark, bright, pool, light);
    group.userData = { dark, bright, pool, light };
    return group;
  },

  // An old mirror in a wooden frame with vines. The real ones and the Mimic Moss use the same one
  glass: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x2c5a66 }),
  mirrorPanel() {
    if (!this.panelShape) {
      const frame = Models.part(191), face = Models.part(192), oval = [1.15, 1, 1], flat = [Math.PI / 2, 0, 0];
      for (let i = 0; i < 12; i++) {
        const a = (i + 0.5) / 12 * Math.PI * 2;
        frame.add(Scenery.box(0.44, 0.15, 0.2), i % 3 ? 0x94673f : 0x7c5433, { at: [Math.sin(a) * 0.74, Math.cos(a) * 0.64, 0], turn: [0, 0, -a], vary: 0.12 });
      }
      [[-0.62, 0.42, 0.7], [0.66, 0.36, -0.8], [0.6, -0.42, 0.8], [-0.7, -0.3, -0.5]].forEach(([x, y, turn]) =>
        frame.add(new THREE.TorusGeometry(0.14, 0.035, 4, 7), 0x6f9440, { at: [x, y, 0], turn: [0.3, turn, 0], vary: 0.12 }));
      face.add(new THREE.CylinderGeometry(0.64, 0.64, 0.07, 14), 0xbfe6ee, { turn: flat, size: oval, vary: 0.1 });
      this.panelShape = new THREE.Group();
      this.panelShape.add(frame.mesh(Scenery.stuff), face.mesh(this.glass));
    }
    return this.panelShape.clone();
  },
  mirrorPost() {
    return this.postShape || (this.postShape = Models.part(193).add(Models.tube(0.1, 0.15, 0.7, 5), 0x7c5433, { at: [0, 0.3, 0], vary: 0.12 })
      .add(Models.ball(0.24, 0), 0x6a8f48, { at: [0.1, 0.05, 0.08], size: [1.3, 0.6, 1.2], rough: 0.2, vary: 0.13 }).mesh(Scenery.stuff));
  },

  // Everything beside the path. area = Forest: knows where the road, its edges and the mud are
  grow(scene, area, from, to) {
    const dead = [], leafy = [], bushes = [], glow = [], pools = [], heaps = [], reeds = [], lilies = [];
    const pick = (a, b) => { const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); };
    for (let z = from - 4, i = 0; z > to; z -= 8.5, i++) [-1, 1].forEach(side => {
      if (pick(i, side) < 0.75) pools.push([area.center(z) + side * (area.width(z) + 4.4), z + side * 2, 2.5 + pick(side, i) * 1.1]);
    });
    const wet = (x, z) => Math.max(-9, ...pools.map(([a, b, r]) => r * (1 + Math.sin(Math.atan2(x - a, z - b) * 3 + a) * 0.12) - Math.hypot((x - a) * 0.85, z - b)));
    for (let z = from, i = 0; z > to; z -= 2.1, i++) [-1, 1].forEach(side => {
      const middle = area.center(z), edge = area.width(z), at = far => middle + side * (edge + far);
      const plant = (list, x, zz, size) => { if (wet(x, zz) < -0.5) list.push([x, zz, size]); };
      plant(i % 3 === 1 ? leafy : i % 3 ? dead : bushes, at(1.3 + (i % 2) * 0.5), z, i % 3 ? 1.05 + pick(i, 3) * 0.3 : 1.1);
      plant((i + side) % 2 ? leafy : dead, at(4.2 + pick(i, side) * 0.8), z - 0.9, 1.45 + pick(side, i) * 0.3);
      plant(i % 2 ? leafy : dead, at(7.2), z, 1.7);
      if (i % 4 === 2) plant(heaps, at(2.4), z + 0.6, 0.6);                          // the last bits of snow
      if (pick(i, side * 7) < 0.62) glow.push([at(0.35 + pick(i, 9) * 0.5), z + 0.7, 0.8 + pick(i, 5) * 0.6]);
      if (pick(i, side * 5) < 0.3) reeds.push([at(-0.2), z - 0.5, 1]);
    });
    pools.forEach(([x, z, r], i) => [0, 1, 2].forEach(k => lilies.push([x + Math.sin(k * 2.1 + i) * r * 0.5, z + Math.cos(k * 2.1 + i) * r * 0.5, 0.8 + k * 0.2])));
    const [left, right] = area.roadSides();
    this.surface(scene, [left - 9, right + 9], [to, from], wet, this.water);
    Scenery.copies(scene, this.deadTree(), dead);
    Scenery.copies(scene, this.rootTree(), leafy);
    Scenery.copies(scene, this.bush(), bushes);
    Scenery.copies(scene, Scenery.snowHeap(), heaps);
    Scenery.copies(scene, Scenery.reeds(), reeds);
    const pads = new THREE.Group();
    pads.position.y = 0.07;
    scene.add(pads);
    Scenery.copies(pads, this.lily(), lilies);
    this.mushrooms(scene, glow);
  },

  // Fireflies around Pip, and bubbles in the mud
  live(dt, area) {
    const p = Player.model.position;
    this.fly = (this.fly || 0) - dt;
    if (this.fly > 0) return;
    this.fly = 0.16;
    const x = p.x + (Math.random() - 0.5) * 14, z = p.z - 4 + (Math.random() - 0.5) * 20;
    Effects.bit(Effects.shards, { x, y: 0.7 + Math.random() * 1.2, z }, { color: Math.random() < 0.7 ? 0xdcff8a : 0x9dffd8, size: 0.045, life: 2.6, push: 0.5, rise: 0.18 });
    const mx = p.x + (Math.random() - 0.5) * 11, mz = p.z + (Math.random() - 0.5) * 12;
    if (area.inMud(mx, mz)) Effects.bit(Effects.shards, { x: mx, y: 0.08, z: mz }, { color: 0x8d6c48, size: 0.1, life: 0.7, rise: 0.12, grow: 0.8 });
  }
};