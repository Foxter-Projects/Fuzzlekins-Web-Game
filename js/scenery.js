// Houses, trees, fences and other things in the world. Uses the builder in models.js
const Scenery = {
  stuff: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, color: new THREE.Color(1.36, 1.28, 1.2) }),
  // its own material, because three.js mixes up copies with and without their own colours
  pebbleStuff: new THREE.MeshLambertMaterial({ vertexColors: true, color: new THREE.Color(1.36, 1.28, 1.2) }),
  snow: 0xe2eaf7, wood: 0x96613d, darkWood: 0x6e452c, stone: 0x8f95a8, green: 0x35705c,

  box: (w, h, d, a = 1, b = 1, c = 1) => new THREE.BoxGeometry(w, h, d, a, b, c),

  // Soft round patch of warm light
  softLight() {
    const map = this.picture(64, [255, 172, 74], (x, z) => {
      const d = Math.hypot(x, z);
      return d < 0.5 ? 0.75 - d * 0.9 : 0.6 * (1 - d);
    });
    return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  },

  // Puff's throne: steps, a seat and a fan of ice behind it
  throne() {
    const blue = [0xa9def5, 0xd3f1fc, 0x86cdec], p = Models.part(61)
      .add(this.box(3.4, 0.3, 2.4), 0x9bb8d8, { at: [0, 0.15, 0], vary: 0.1 })
      .add(this.box(2.4, 0.35, 1.8), 0xb4cde6, { at: [0, 0.45, -0.2], vary: 0.1 })
      .add(this.box(1.5, 0.5, 1), 0x74c4ea, { at: [0, 0.85, -0.3], vary: 0.14 })
      .add(this.box(1.5, 1.5, 0.3), 0x8fd4f2, { at: [0, 1.7, -0.75], vary: 0.14 });
    for (let i = -4; i <= 4; i++) p.add(Models.spike(0.3, 2.9 - Math.abs(i) * 0.45), blue[(i + 6) % 3], { at: [i * 0.36, 2.2 - Math.abs(i) * 0.22, -0.95], turn: [-0.08, 0, -i * 0.13], vary: 0.14 });
    [-1, 1].forEach(s => p.add(this.box(0.3, 0.7, 1), 0x86cdec, { at: [0.85 * s, 1.05, -0.3], vary: 0.14 }).add(Models.ball(0.3, 1), this.snow, { at: [0.85 * s, 1.45, -0.1], size: [0.9, 0.5, 1.3] }));
    return p.mesh(Models.bright);
  },

  // Ice spikes all around the boss arena. They turn orange while the wind blows
  spikeRing(x, z, radius) {
    const look = new THREE.MeshLambertMaterial({ color: 0x8fd4f2, emissive: 0x2a6484 }), count = 64;
    const ring = new THREE.InstancedMesh(new THREE.ConeGeometry(0.36, 1.6, 4), look, count), spot = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2, r = radius + (i % 2) * 0.35;
      spot.position.set(x + Math.sin(a) * r, 0.6, z + Math.cos(a) * r);
      spot.rotation.set(-Math.cos(a) * 0.45, i, Math.sin(a) * 0.45);              // lean into the arena
      spot.scale.setScalar(0.85 + (i * 7 % 5) * 0.09);
      spot.updateMatrix();
      ring.setMatrixAt(i, spot.matrix);
    }
    ring.frustumCulled = false;
    return ring;
  },

  // Glowing square on the ground where an ice block belongs, with a crystal floating above it
  mark() {
    const group = new THREE.Group(), blue = new THREE.MeshBasicMaterial({ color: 0x8fe9ff });
    const bar = (long, x, z, turn, wide = 0.14) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(long, 0.04, wide), blue);
      mesh.position.set(x, 0.1, z);
      mesh.rotation.y = turn;
      group.add(mesh);
    };
    [-1, 1].forEach(s => {
      bar(2, 0, 0.93 * s, 0);
      bar(2, 0.93 * s, 0, Math.PI / 2);
      bar(1, 0, 0, Math.PI / 4 * s, 0.1);
    });
    const glow = (size, strength) => {
      const look = new THREE.MeshBasicMaterial({ map: this.picture(64, [90, 205, 255], (x, y) => strength * (1 - Math.hypot(x, y))), transparent: true, depthWrite: false });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), look);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.09;
      group.add(mesh);
      return mesh;
    };
    glow(3.4, 0.55);
    const lit = glow(5.5, 1);
    lit.visible = false;
    const gem = Models.part(6).add(new THREE.OctahedronGeometry(0.26), 0x8fe4ff, { size: [0.9, 1.5, 0.9], vary: 0.2 }).mesh(Models.bright);
    group.add(gem);
    group.userData = { gem, lit };
    return group;
  },

  // A soft see-through picture, made dot by dot. (A canvas gave coloured dots on iPhone.)
  // strength(x, y) tells how solid each dot is, 0 to 1. x and y go from -1 to 1
  picture(size, [r, g, b], strength) {
    const dots = new Uint8Array(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      const x = (i % size + 0.5) / size * 2 - 1, y = (Math.floor(i / size) + 0.5) / size * 2 - 1;
      dots.set([r, g, b, Math.round(Math.max(0, Math.min(1, strength(x, y))) * 255)], i * 4);
    }
    const map = new THREE.DataTexture(dots, size, size, THREE.RGBAFormat);
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    return map;
  },

  // Many copies of one shape, drawn in one go. spots: [[x, z, size], ...]
  copies(scene, shape, spots) {
    const group = new THREE.InstancedMesh(shape.geometry, shape.material, spots.length);
    const spot = new THREE.Object3D();
    spots.forEach(([x, z, size], i) => {
      spot.position.set(x, 0, z);
      spot.rotation.y = i * 2.4;
      spot.scale.setScalar(size);
      spot.updateMatrix();
      group.setMatrixAt(i, spot.matrix);
    });
    group.frustumCulled = false;
    scene.add(group);
  },

  // Snowy ground or road made of slightly different triangles
  ground(width, depth, color, grid, vary = 0.025) {
    const flat = new THREE.PlaneGeometry(width, depth, Math.round(width / grid), Math.round(depth / grid));
    const p = flat.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.setX(i, p.getX(i) + Math.sin(i * 12.9) * grid * 0.25);
      p.setY(i, p.getY(i) + Math.sin(i * 78.2) * grid * 0.25);
    }
    return Models.part(5).add(flat, color, { turn: [-Math.PI / 2, 0, 0], vary }).mesh(this.stuff);
  },

  // Snowy gravel road: small uneven stones pressed into frozen earth, with snow creeping in from the sides.
  // inside(x, z) tells how far a spot is from the road's edge: above 0 = on the road
  gravel(scene, [left, right], [north, south], inside, look = { earth: 0x94887d, edge: 0xc3cad8, stones: [0xb0a69c, 0x857b74, 0xc6beb5, 0x9c8a78, 0xb4b5be] }) {
    const random = (a, b) => { const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); };
    const smooth = (x, z) => {                     // soft random patches
      const a = Math.floor(x), b = Math.floor(z), s = x - a, t = z - b;
      const u = s * s * (3 - 2 * s), v = t * t * (3 - 2 * t);
      return (random(a, b) * (1 - u) + random(a + 1, b) * u) * (1 - v) + (random(a, b + 1) * (1 - u) + random(a + 1, b + 1) * u) * v;
    };
    const cell = 0.42, points = [], colors = [], stones = [];
    const earth = new THREE.Color(look.earth), frost = new THREE.Color(look.edge), paint = new THREE.Color();
    const corner = (i, j) => [left + (i + random(i, j) * 0.6) * cell, north + (j + random(j, i + 50) * 0.6) * cell];
    // ragged edge
    const depth = (x, z) => inside(x, z) + (smooth(x * 1.3, z * 1.3) - 0.5) * 0.7;
    const face = (a, b, c) => {
      const x = (a[0] + b[0] + c[0]) / 3, z = (a[1] + b[1] + c[1]) / 3, d = depth(x, z);
      if (d < 0) return;
      const edge = Math.max(0, 1 - d / 0.6) * 0.8, drift = Math.max(0, smooth(x * 0.7 + 90, z * 0.7) - 0.66) * 2;
      paint.copy(earth).multiplyScalar(0.94 + random(x, z) * 0.12).lerp(frost, Math.min(0.85, edge + drift));
      [a, b, c].forEach(p => { points.push(p[0], 0.045, p[1]); colors.push(paint.r, paint.g, paint.b); });
    };
    for (let j = 0; j * cell < south - north; j++) for (let i = 0; i * cell < right - left; i++) {
      const a = corner(i, j), b = corner(i + 1, j), c = corner(i, j + 1), d = corner(i + 1, j + 1);
      if (inside(a[0], a[1]) < -1.2) continue;
      face(a, c, b);
      face(b, c, d);
      const on = depth(a[0], a[1]), chance = random(i + 7, j + 3);
      if (on > -0.1 && chance < (on < 0.3 ? 0.7 : 0.85)) stones.push([a[0], a[1], on < 0.3, random(i, j + 9)]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    scene.add(new THREE.Mesh(geo, this.stuff));

    // the stones are drawn in one go, and low enough to walk over
    const shape = Models.part(5).add(new THREE.ConeGeometry(1, 1, 6, 1, true), 0xffffff, { at: [0, 0.5, 0], rough: 0.3, vary: 0.06 }).mesh(this.stuff);
    const pebbles = new THREE.InstancedMesh(shape.geometry, this.pebbleStuff, stones.length), spot = new THREE.Object3D();
    const shades = look.stones;
    stones.forEach(([x, z, big, r], i) => {
      const size = (big ? 0.13 : 0.09) + r * 0.09;
      spot.position.set(x, 0.04, z);
      spot.rotation.y = r * 20;
      spot.scale.set(size * 1.25, 0.045 + r * 0.02, size);
      spot.updateMatrix();
      pebbles.setMatrixAt(i, spot.matrix);
      pebbles.setColorAt(i, paint.set(shades[i % 5]));
    });
    pebbles.frustumCulled = false;
    scene.add(pebbles);
  },

  // Frozen lake made of large shiny pieces. inside(x, z): above 0 = on the ice
  ice(scene, [left, right], [north, south], inside) {
    const random = (a, b) => { const h = Math.sin(a * 91.3 + b * 217.9) * 43758.5453; return h - Math.floor(h); };
    const cell = 0.95, points = [], colors = [], paint = new THREE.Color();
    const deep = new THREE.Color(0x4f97b4), pale = new THREE.Color(0x8ccbe0), frost = new THREE.Color(0xd6e4f5);
    const tri = (p, color) => { p.forEach(([x, z, y = 0.05]) => { points.push(x, y, z); colors.push(color.r, color.g, color.b); }); };
    const corner = (i, j) => [left + (i + random(i, j) * 0.7) * cell, north + (j + random(j, i + 40) * 0.7) * cell];
    const face = (a, b, c) => {
      const x = (a[0] + b[0] + c[0]) / 3, z = (a[1] + b[1] + c[1]) / 3, d = inside(x, z);
      if (d < 0) return;
      const big = random(Math.floor(x / 2.6 + z / 4), Math.floor(z / 2.6 - x / 5));      // neighbours share a shade
      paint.copy(deep).lerp(pale, big * 0.6 + random(x, z) * 0.3).lerp(frost, Math.max(0, 1 - d / 0.9) * 0.75);
      tri([a, b, c], paint);
    };
    for (let j = 0; j * cell < south - north; j++) for (let i = 0; i * cell < right - left; i++) {
      const a = corner(i, j), b = corner(i + 1, j), c = corner(i, j + 1), d = corner(i + 1, j + 1);
      face(a, c, b);
      face(b, c, d);
      if (random(i + 5, j + 9) > 0.045 || inside(a[0], a[1]) < 1) continue;               // thin white cracks
      let [x, z] = a, turn = random(j, i) * 6.3;
      for (let k = 0; k < 4; k++) {
        turn += (random(i + k, j) - 0.5) * 1.5;
        const x2 = x + Math.sin(turn) * 0.7, z2 = z + Math.cos(turn) * 0.7, w = 0.035 * (1 - k / 5);
        if (inside(x2, z2) < 0.3) break;
        tri([[x - w, z - w, 0.06], [x + w, z + w, 0.06], [x2, z2, 0.06]], frost);
        x = x2; z = z2;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    scene.add(new THREE.Mesh(geo, this.stuff));
  },

  // Jagged ice that never moves
  iceRock() {
    if (this.iceShape) return this.iceShape;
    const p = Models.part(33);
    [[0, 0, 0.62, 1.9, 0], [0.42, 0.18, 0.42, 1.3, 0.3], [-0.42, 0.1, 0.44, 1.45, -0.28], [0.1, 0.45, 0.4, 0.95, 0.1], [-0.12, -0.42, 0.42, 1.2, -0.1]]
      .forEach(([x, z, r, tall, lean], i) => p.add(new THREE.CylinderGeometry(r * 0.35, r, tall, 5), i % 2 ? 0x5fa9cc : 0x4a8fb8, { at: [x, tall / 2 - 0.05, z], turn: [0, i, -lean], rough: 0.1, vary: 0.16 }));
    p.add(Models.ball(0.34, 1), this.snow, { at: [0, 1.85, 0], size: [1, 0.45, 1], rough: 0.15 })
      .add(Models.ball(0.75, 1), this.snow, { at: [0, 0, 0.1], size: [1.25, 0.28, 1.2], rough: 0.15 });
    return (this.iceShape = p.mesh(this.stuff));
  },

  // Low heap of snow along the edge of the lake
  snowHeap() {
    return this.heapShape || (this.heapShape = Models.part(35)
      .add(Models.ball(0.9, 1), this.snow, { at: [0, 0.05, 0], size: [1.15, 0.6, 1], rough: 0.14, vary: 0.05 })
      .add(Models.ball(0.5, 1), this.snow, { at: [0.6, 0.02, 0.4], size: [1, 0.6, 1], rough: 0.14, vary: 0.05 }).mesh(this.stuff));
  },

  // Square block that Pip can push
  iceBlock() {
    return Models.part(37)
      .add(this.box(1.5, 1.25, 1.5, 2, 2, 2), 0x86d3f0, { at: [0, 0.63, 0], rough: 0.03, vary: 0.12 })
      .add(this.box(0.9, 0.7, 1.56), 0xc2edfb, { at: [0, 0.62, 0], vary: 0.08 })
      .add(this.box(1.56, 0.7, 0.9), 0xc2edfb, { at: [0, 0.62, 0], vary: 0.08 })
      .add(this.box(1.58, 0.1, 1.58), 0x5fb9e2, { at: [0, 1.25, 0] })                       // blue rim and pale middle, seen from above
      .add(this.box(1.2, 0.1, 1.2, 2, 1, 2), 0xbdeafa, { at: [0, 1.29, 0], rough: 0.03, vary: 0.1 })
      .add(Models.ball(0.32, 1), this.snow, { at: [-0.45, 1.34, -0.4], size: [1, 0.35, 1], rough: 0.15 }).mesh(this.stuff);
  },

  // Dry reeds by the water
  reeds() {
    if (this.reedShape) return this.reedShape;
    const p = Models.part(39);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, r = 0.1 + i * 0.05, x = Math.sin(a) * r, z = Math.cos(a) * r, tall = 0.9 + (i % 3) * 0.25;
      p.add(Models.tube(0.015, 0.03, tall, 4), 0xa08a5c, { at: [x, tall / 2, z], turn: [z * 0.5, 0, -x * 0.5] });
      if (i % 2) p.add(Models.tube(0.055, 0.055, 0.26, 5), 0x7a4a2c, { at: [x * 1.2, tall, z * 1.2] });
    }
    return (this.reedShape = p.mesh(this.stuff));
  },

  // Pine tree with snow on every layer
  pine() {
    if (this.pineShape) return this.pineShape;
    const p = Models.part(3).add(Models.tube(0.14, 0.2, 0.7, 6), this.darkWood, { at: [0, 0.3, 0] });
    [[0.72, 0.95, 0.85], [1.2, 0.78, 0.8], [1.66, 0.6, 0.72], [2.08, 0.4, 0.66]].forEach(([y, r, tall], i) => {
      p.add(new THREE.ConeGeometry(r, tall, 8, 1, true), this.green, { at: [0, y + 0.1, 0], turn: [0, i * 0.4, 0], rough: 0.14, vary: 0.12 })
        .add(new THREE.ConeGeometry(r * 0.93, tall * 0.88, 8, 1, true), this.snow, { at: [0, y + 0.2, 0], turn: [0, i * 0.4 + 0.3, 0], rough: 0.2, vary: 0.05 });
    });
    return (this.pineShape = p.mesh(this.stuff));
  },

  rock() {
    return this.rockShape || (this.rockShape = Models.part(8)
      .add(new THREE.DodecahedronGeometry(0.95, 0), this.stone, { at: [0, 0.4, 0], rough: 0.16, vary: 0.1 })
      .add(Models.ball(0.74), this.snow, { at: [0, 0.96, 0], size: [1.05, 0.5, 1.05], rough: 0.12, vary: 0.04 }).mesh(this.stuff));
  },

  mountain() {
    return this.mountainShape || (this.mountainShape = Models.part(9)
      .add(new THREE.ConeGeometry(3, 6.4, 7, 3), 0x707a98, { at: [0, 3, 0], rough: 0.14, vary: 0.12 })
      .add(new THREE.ConeGeometry(1.5, 3, 7, 1, true), this.snow, { at: [0, 4.95, 0], rough: 0.14, vary: 0.05 }).mesh(this.stuff));
  },

  // Wooden house: the door faces +z. Returns the group and where the smoke comes out
  house(number, glass) {
    const { box, wood, darkWood, stone, snow } = this, house = new THREE.Group();
    const side = number % 2 ? 1 : -1, wall = number % 3 === 1 ? 0xa57149 : wood;
    const W = 1.3, D = 1.2, top = 1.65, rise = 1.15;
    const p = Models.part(20 + number)
      .add(box(W * 2 + 0.16, 0.3, D * 2 + 0.16, 4, 1, 4), stone, { at: [0, 0.15, 0], vary: 0.12 })
      .add(box(W * 2, top - 0.2, D * 2), wall, { at: [0, top / 2 + 0.1, 0] });
    const gable = new THREE.CylinderGeometry(1, 1, D * 2, 3, 1);           // three sides = the triangle under the roof
    p.add(gable, wall, { at: [0, top + rise / 3, 0], turn: [-Math.PI / 2, 0, 0], size: [W / 0.866, 1, rise / 1.5] });
    [0.55, 0.95, 1.35].forEach(y => p                                       // lines between the planks
      .add(box(W * 2 + 0.03, 0.035, D * 2 + 0.03), darkWood, { at: [0, y, 0] }));
    [-1, 1].forEach(a => [-1, 1].forEach(b => p.add(box(0.17, top, 0.17), darkWood, { at: [a * W, top / 2 + 0.1, b * D] })));
    p.add(box(W * 2 + 0.1, 0.13, D * 2 + 0.08), darkWood, { at: [0, top, 0] });

    // roof: dark boards with a thick layer of snow
    const slope = Math.atan2(rise, W), long = Math.hypot(rise, W) + 0.38;
    [-1, 1].forEach(s => {
      const x = s * (W / 2 + 0.1), y = top + rise / 2 - 0.04, turn = [0, 0, -s * slope];
      p.add(box(long, 0.1, D * 2 + 0.5), darkWood, { at: [x, y, 0], turn })
        .add(box(long + 0.04, 0.24, D * 2 + 0.6, 3, 1, 4), snow, { at: [x + s * 0.09, y + 0.14, 0], turn, rough: 0.07, vary: 0.05 });
    });
    p.add(box(0.5, 0.2, D * 2 + 0.56, 1, 1, 4), snow, { at: [0, top + rise + 0.12, 0], rough: 0.06, vary: 0.05 });

    // chimney
    const cx = side * 0.7, cz = -0.45;
    p.add(box(0.46, 1.2, 0.46, 1, 4, 1), stone, { at: [cx, top + 1, cz], vary: 0.16 })
      .add(box(0.58, 0.14, 0.58), 0x747a8e, { at: [cx, top + 1.6, cz] })
      .add(box(0.3, 0.03, 0.3), 0x22222c, { at: [cx, top + 1.68, cz] });

    // door with steps
    p.add(box(0.84, 1.2, 0.1), darkWood, { at: [0, 0.75, D + 0.03] })
      .add(box(0.66, 1.08, 0.1), 0x84502f, { at: [0, 0.72, D + 0.07] })
      .add(Models.ball(0.045, 1), 0xe0b050, { at: [0.22, 0.72, D + 0.15] })
      .add(box(1, 0.16, 0.45), stone, { at: [0, 0.08, D + 0.3] });

    // windows all around, so their light can be seen from every side
    const panes = Models.part(1);
    const window_ = (x, y, z, turn, size = 1) => {
      const out = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn)), across = new THREE.Vector3(out.z, 0, -out.x);
      const at = (o, a, up = 0) => [x + out.x * o + across.x * a, y + up, z + out.z * o + across.z * a];
      const t = [0, turn, 0], s = 0.5 * size;
      p.add(box(s + 0.14, s + 0.14, 0.08), darkWood, { at: at(0.02, 0), turn: t })
        .add(box(0.045, s, 0.05), darkWood, { at: at(0.1, 0), turn: t })
        .add(box(s, 0.045, 0.05), darkWood, { at: at(0.1, 0), turn: t })
        .add(box(s + 0.2, 0.09, 0.16), snow, { at: at(0.1, 0, -s / 2 - 0.05), turn: t });
      panes.add(box(s, s, 0.04), 0xffffff, { at: at(0.07, 0), turn: t, vary: 0 });
    };
    [-0.85, 0.85].forEach(x => { window_(x, 1, D, 0); window_(x * 0.75, 1, -D, Math.PI); });
    [-0.5, 0.5].forEach(z => { window_(W, 1, z, Math.PI / 2); window_(-W, 1, z, -Math.PI / 2); });
    window_(0, 2.12, D, 0, 0.75);
    window_(0, 2.12, -D, Math.PI, 0.75);

    // log pile
    if (number % 3 !== 2) [[0, 0], [0.24, 0], [0.12, 0.2]].forEach(([z, y]) =>
      p.add(Models.tube(0.12, 0.12, 0.9, 7), 0xa5734a, { at: [-side * (W + 0.2 + z), 0.14 + y, -0.3], turn: [Math.PI / 2, 0, 0], vary: 0.14 }));

    house.add(p.mesh(this.stuff), panes.mesh(glass));
    return { house, smoke: new THREE.Vector3(cx, top + 1.8, cz) };
  },

  // A fence through a list of [x, z] points
  fence(scene, points) {
    const p = Models.part(14);
    points.forEach(([x, z], i) => {
      p.add(this.box(0.17, 0.95, 0.17), this.wood, { at: [x, 0.47, z], turn: [0, i, 0], vary: 0.14 })
        .add(this.box(0.22, 0.09, 0.22), this.snow, { at: [x, 0.98, z], turn: [0, i, 0] });
      if (!i) return;
      const [a, b] = points[i - 1], long = Math.hypot(x - a, z - b), turn = [0, -Math.atan2(z - b, x - a), 0];
      [0.38, 0.72].forEach(y => p.add(this.box(long, 0.1, 0.07), this.wood, { at: [(x + a) / 2, y, (z + b) / 2], turn, vary: 0.14 }));
    });
    scene.add(p.mesh(this.stuff));
  },

  // Post with a hanging lantern. Returns the glass so it can be switched on
  lampPost(x, z, glass, toward = 1) {
    const post = new THREE.Group(), { box, wood, darkWood, snow } = this;
    post.position.set(x, 0, z);
    post.add(Models.part(16)
      .add(Models.tube(0.07, 0.1, 2.1, 6), wood, { at: [0, 1.05, 0], vary: 0.12 })
      .add(box(0.66, 0.09, 0.09), wood, { at: [0.24 * toward, 2.02, 0] })
      .add(box(0.5, 0.06, 0.06), darkWood, { at: [0.15 * toward, 1.82, 0], turn: [0, 0, 0.8 * toward] })
      .add(box(0.34, 0.07, 0.34), darkWood, { at: [0.46 * toward, 1.88, 0] })
      .add(box(0.3, 0.05, 0.3), darkWood, { at: [0.46 * toward, 1.45, 0] })
      .add(box(0.72, 0.08, 0.16), snow, { at: [0.22 * toward, 2.1, 0] })
      .add(Models.ball(0.24, 1), snow, { size: [1.2, 0.5, 1.2], rough: 0.1 }).mesh(this.stuff));
    const light = new THREE.Mesh(box(0.24, 0.36, 0.24), glass);
    light.position.set(0.46 * toward, 1.66, 0);
    post.add(light);
    return post;
  },

  well() {
    const { box, wood, darkWood, stone, snow } = this, p = Models.part(18);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
      const a = (i + row * 0.5) / 9 * Math.PI * 2;
      p.add(box(0.4, 0.22, 0.2), stone, { at: [Math.sin(a) * 0.55, 0.11 + row * 0.22, Math.cos(a) * 0.55], turn: [0, a, 0], vary: 0.16 });
    }
    p.add(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 10), 0x1c2a44, { at: [0, 0.5, 0] });
    [-1, 1].forEach(s => p.add(box(0.11, 1.5, 0.11), wood, { at: [0.58 * s, 0.95, 0] })
      .add(box(1.5, 0.07, 0.55), darkWood, { at: [0, 1.72, 0.2 * s], turn: [0.6 * s, 0, 0] })
      .add(box(1.56, 0.14, 0.6, 4, 1, 2), snow, { at: [0, 1.81, 0.22 * s], turn: [0.6 * s, 0, 0], rough: 0.05 }));
    p.add(Models.tube(0.06, 0.06, 1.2, 6), darkWood, { at: [0, 1.25, 0], turn: [0, 0, Math.PI / 2] })
      .add(box(0.03, 0.4, 0.03), 0xd8c49a, { at: [0, 1.05, 0] })
      .add(Models.tube(0.14, 0.11, 0.2, 7), wood, { at: [0, 0.8, 0] });
    return p.mesh(this.stuff);
  },

  // Crystal tower: stone rings, and a golden holder for the five pieces
  tower(runes) {
    const { box, wood, darkWood, stone, snow } = this, group = new THREE.Group();
    const p = Models.part(24)
      .add(new THREE.CylinderGeometry(1.75, 1.85, 0.22, 10, 1), 0x7e859a, { at: [0, 0.11, 0], vary: 0.1 })
      .add(new THREE.CylinderGeometry(1.5, 1.58, 0.22, 10, 1), stone, { at: [0, 0.33, 0], vary: 0.1 });
    [[0.4, 1.28], [0.85, 1.2], [1.3, 1.13], [1.75, 1.06], [2.2, 1], [2.65, 0.97]].forEach(([y, r], row) => {
      for (let i = 0; i < 9; i++) {                        // rows of stone blocks
        const a = (i + row * 0.5) / 9 * Math.PI * 2;
        p.add(box(r * 0.72, 0.43, 0.34), stone, { at: [Math.sin(a) * (r - 0.16), y + 0.25, Math.cos(a) * (r - 0.16)], turn: [0, a, 0], vary: 0.14 });
      }
    });
    p.add(new THREE.CylinderGeometry(1.45, 1.02, 0.36, 10), wood, { at: [0, 3.2, 0], vary: 0.12 })
      .add(new THREE.CylinderGeometry(1.5, 1.5, 0.14, 10), darkWood, { at: [0, 3.44, 0] })
      .add(new THREE.CylinderGeometry(1.3, 1.36, 0.1, 10), snow, { at: [0, 3.55, 0], vary: 0.05 })
      .add(new THREE.CylinderGeometry(0.72, 0.85, 0.3, 10), 0x7e859a, { at: [0, 3.7, 0], vary: 0.1 })
      .add(new THREE.TorusGeometry(0.72, 0.08, 5, 15), 0xe0a84a, { at: [0, 3.86, 0], turn: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 5; i++) {                          // claws that hold the crystal
      const a = (i + 0.5) / 5 * Math.PI * 2;
      p.add(new THREE.ConeGeometry(0.1, 0.75, 4), 0xe0a84a, { at: [Math.sin(a) * 0.86, 4.15, Math.cos(a) * 0.86], turn: [Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25] });
    }
    const gems = Models.part(2);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      gems.add(new THREE.OctahedronGeometry(0.15), 0xffffff, { at: [Math.sin(a) * 1.13, 1.9, Math.cos(a) * 1.13], size: [0.9, 1.8, 0.9], vary: 0.1 });
    }
    group.add(p.mesh(this.stuff), gems.mesh(runes));
    return group;
  },

  // Arch gate. The top part is separate, so it can fade when Pip walks under it
  gate(glass) {
    const { box, wood, darkWood, stone, snow } = this, gate = new THREE.Group();
    const p = Models.part(26), top = Models.part(27), lights = Models.part(1);
    [-1, 1].forEach(s => {
      p.add(box(0.95, 0.5, 0.95, 2, 1, 2), stone, { at: [1.8 * s, 0.25, 0], rough: 0.06, vary: 0.14 })
        .add(Models.tube(0.27, 0.31, 3.5, 8), wood, { at: [1.8 * s, 2, 0], vary: 0.12 })
        .add(Models.tube(0.34, 0.34, 0.13, 8), darkWood, { at: [1.8 * s, 1.2, 0] })
        .add(Models.tube(0.34, 0.34, 0.13, 8), darkWood, { at: [1.8 * s, 2.9, 0] })
        .add(box(0.34, 0.06, 0.34), darkWood, { at: [1.8 * s, 2.52, 0.5] })
        .add(box(0.08, 0.08, 0.5), darkWood, { at: [1.8 * s, 2.6, 0.35] });
      lights.add(box(0.26, 0.38, 0.26), 0xffffff, { at: [1.8 * s, 2.3, 0.5], vary: 0 });
      top.add(box(0.16, 1, 0.16), darkWood, { at: [1.35 * s, 3.25, 0], turn: [0, 0, 0.8 * s] });
    });
    top.add(box(5, 0.34, 0.5, 5, 1, 1), wood, { at: [0, 3.8, 0], rough: 0.02, vary: 0.12 })
      .add(box(4.3, 0.2, 0.34), darkWood, { at: [0, 3.35, 0] })
      .add(box(5.1, 0.2, 0.66, 7, 1, 2), snow, { at: [0, 4.05, 0], rough: 0.04, vary: 0.05 })
      .add(new THREE.OctahedronGeometry(0.26), 0x8fe4ff, { at: [0, 3.6, 0.3], size: [0.8, 1.3, 0.6], vary: 0.12 });
    const beam = top.mesh(this.stuff.clone());
    gate.add(p.mesh(this.stuff), beam, lights.mesh(glass));
    return { gate, beam };
  },

  gateDoors() {
    const p = Models.part(28);
    for (let i = 0; i < 8; i++) p.add(this.box(0.35, 2.7 + (i % 2) * 0.16, 0.16), this.wood, { at: [-1.26 + i * 0.36, 1.4, 0], vary: 0.14 });
    [0.8, 2.1].forEach(y => p.add(this.box(2.9, 0.18, 0.26), 0x5d6478, { at: [0, y, 0] }));
    return p.add(new THREE.TorusGeometry(0.16, 0.04, 4, 9), 0xe0b050, { at: [0.25, 1.45, 0.16] })
      .add(new THREE.TorusGeometry(0.16, 0.04, 4, 9), 0xe0b050, { at: [-0.25, 1.45, 0.16] }).mesh(this.stuff);
  }
};