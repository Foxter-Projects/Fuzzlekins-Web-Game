// Village layout, taken from your sketch. North is -z, south is +z.
const World = {
  limit: 13.3,          // Pip can't walk past this radius
  obstacles: [],        // {x, z, r}
  northOpen: false,
  fires: [],
  northTop: [],
  southTop: [],         // fades so it never hides Pip
  // Lights that are dark after the theft and glow again when a crystal piece returns
  glass: new THREE.MeshBasicMaterial({ color: 0x2b3650 }),
  runes: new THREE.MeshBasicMaterial({ color: 0x3a4560, vertexColors: true }),
  pools: Scenery.softLight(),

  build(scene) {
    const { ball } = Models, snow = 0xc9d6ec;
    const block = (x, z, r) => this.obstacles.push({ x, z, r });
    const place = (mesh, x, y, z, parent = scene) => {
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };
    const pool = (x, z, size) => {                      // warm light on the snow
      const p = place(new THREE.Mesh(new THREE.PlaneGeometry(size * 3.2, size * 3.2), this.pools), x, 0.075, z);
      p.rotation.x = -Math.PI / 2;
    };

    // Ground and roads
    scene.add(Scenery.ground(96, 100, snow, 2.5));
    const paths = [];                                   // from the tower to each house

    // A: crystal tower
    scene.add(Scenery.tower(this.runes));
    const glow = new THREE.PointLight(0x66d4ff, 0, 12);
    glow.position.set(0, 5, 0);
    scene.add(glow);
    this.glow = glow;
    this.pieces = [];                                   // recovered pieces, hidden at first
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      const piece = Models.part(30 + i).add(new THREE.OctahedronGeometry(0.4), 0x8fe4ff, { size: [0.9, 1.7, 0.9], vary: 0.14 }).mesh(Models.bright);
      place(piece, Math.sin(a) * 0.5, 4.35, Math.cos(a) * 0.5);
      piece.visible = false;
      this.pieces.push(piece);
    }
    block(0, 0, 1.8);

    // H: six houses with their paths
    const chimneys = [];
    [[-8.5,-8],[8.5,-8],[-11.5,0],[11.5,0],[-8.5,8.5],[8.5,8]].forEach(([x, z], number) => {
      const len = Math.hypot(x, z), angle = Math.atan2(x, z);
      paths.push([x / len, z / len, len]);
      const { house, smoke } = Scenery.house(number, this.glass);
      house.position.set(x, 0, z);
      house.rotation.y = angle + Math.PI;               // door faces the tower
      scene.add(house);
      house.updateMatrixWorld();
      chimneys.push(house.localToWorld(smoke));
      pool(x * (1 - 2 / len), z * (1 - 2 / len), 1.5);
      block(x, z, 1.8);

      if (number === 2 || number === 5) {               // small fires on the roof
        const fire = new THREE.Group();
        fire.add(Models.part(4)
          .add(new THREE.ConeGeometry(0.34, 1, 5), 0xff7a2a, { at: [0, 0.4, 0], vary: 0.1 })
          .add(new THREE.ConeGeometry(0.2, 0.7, 5), 0xffd060, { at: [0.05, 0.3, 0.17], vary: 0.05 })
          .add(new THREE.ConeGeometry(0.2, 0.6, 5), 0xff9a3a, { at: [-0.25, 0.2, 0.1], turn: [0, 0, 0.3], vary: 0.1 }).mesh(Models.bright));
        fire.add(Models.part(4).add(ball(0.55, 1), 0x3a3035, { size: [1.2, 0.3, 1.1], rough: 0.2 }).mesh(Scenery.stuff));
        const light = new THREE.PointLight(0xff7a2a, 0.9, 7);
        light.position.y = 0.6;
        fire.add(light);
        place(fire, number === 2 ? -0.6 : 0.6, 2.5, 0.45, house);
        this.fires.push(fire);
      }
    });
    Scenery.gravel(scene, [-12, 12], [-45, 45], (x, z) => Math.max(
      1.2 - Math.abs(x),                                // main road
      5 - Math.hypot(x, z),                             // plaza
      ...paths.map(([a, b, len]) => {
        const along = x * a + z * b;
        return along > 0 && along < len ? 0.75 - Math.abs(x * b - z * a) : -9;
      })));

    // One little lamp still burns after the theft: a sign of hope
    scene.add(Scenery.lampPost(-9, 1.5, new THREE.MeshBasicMaterial({ color: 0xffcf6b })));
    block(-9, 1.5, 0.25);
    [[-1.75, 7.2, 1], [1.75, -7.2, -1], [4.9, 2.1, -1], [-4.9, -2.1, 1]].forEach(([x, z, toward]) => {
      scene.add(Scenery.lampPost(x, z, this.glass, toward));
      pool(x + 0.46 * toward, z, 1.4);
      block(x, z, 0.25);
    });
    place(Scenery.well(), -3.5, 0, 2.1).rotation.y = 0.5;
    block(-3.5, 2.1, 0.85);

    // smoke from the chimneys: three puffs for each house
    this.chimneys = chimneys;
    this.smoke = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.2, 0),
      new THREE.MeshBasicMaterial({ color: 0xaab4cc, transparent: true, opacity: 0.55 }), chimneys.length * 3);
    this.smoke.frustumCulled = false;
    scene.add(this.smoke);
    this.puff = new THREE.Object3D();

    // T: eight small trees, and B: forest and mountains, leaving the road open
    const trees = [], peaks = [];
    [[-4.2,-10.2],[4.2,-10],[-8.5,-3.7],[9,-4],[-8.6,3.9],[8.6,3.5],[-4,9.5],[4.2,9.5]]
      .forEach(([x, z]) => { trees.push([x, z, 1]); block(x, z, 0.6); });
    for (let ring = 0; ring < 4; ring++) {
      const radius = 16.2 + ring * 2.4, count = 46 + ring * 6;
      for (let i = 0; i < count; i++) {
        const a = (i + ring * 0.5) / count * Math.PI * 2;
        const x = Math.sin(a) * radius, z = Math.cos(a) * radius;
        if (Math.abs(x) < 2.9) continue;
        if (ring === 3 && i % 3 === 0) peaks.push([x, z, 1 + (i % 2) * 0.2]);
        else trees.push([x, z, 1.2 + (i % 3) * 0.25]);
      }
    }
    Scenery.copies(scene, Scenery.pine(), trees);
    Scenery.copies(scene, Scenery.mountain(), peaks);

    // wooden fence all around the village, joined to the gates
    [1, -1].forEach(side => {
      const posts = [[1.95 * side, 15.3]];
      for (let i = 0; i <= 26; i++) {
        const a = 0.15 + i / 26 * (Math.PI - 0.3);
        posts.push([Math.sin(a) * 14.1 * side, Math.cos(a) * 14.1]);
      }
      posts.push([1.95 * side, -15.3]);
      Scenery.fence(scene, posts);
    });

    // Village Elder, with a marker over his head
    const { model: elder, limbs } = Models.elder();
    elder.scale.setScalar(Models.fuzzlekinSize);
    elder.position.set(2.2, 0, 3);
    scene.add(elder);
    this.elderLimbs = limbs;
    this.marker = place(new THREE.Mesh(new THREE.OctahedronGeometry(0.28), new THREE.MeshBasicMaterial({ color: 0xffd560 })), 0, 2.6, 0, elder);
    this.elder = elder;
    block(2.2, 3, 0.7);

    // F: arch gates (north and south)
    [-15.3, 15.3].forEach(z => {
      const { gate, beam } = Scenery.gate(this.glass);
      gate.position.z = z;
      scene.add(gate);
      if (z > 0) this.southTop = [beam];
      else {
        this.northTop = [beam];
        this.doors = place(Scenery.gateDoors(), 0, 0, z);       // closed at first
      }
    });
    this.setPieces(0);
    this.moveSmoke(0);
  },

  moveSmoke(time) {
    this.chimneys.forEach((c, h) => {
      for (let i = 0; i < 3; i++) {
        const t = (time * 0.22 + i / 3 + h * 0.17) % 1;
        this.puff.position.set(c.x + Math.sin(t * 5 + h) * 0.15 + t * 0.4, c.y + t * 1.7, c.z);
        this.puff.rotation.set(t * 2, h, 0);
        this.puff.scale.setScalar((0.5 + t * 1.1) * Math.min(1, (1 - t) * 3));
        this.puff.updateMatrix();
        this.smoke.setMatrixAt(h * 3 + i, this.puff.matrix);
      }
    });
    this.smoke.instanceMatrix.needsUpdate = true;
  },

  clamp(p, isPip) {
    const onExit = isPip && this.northOpen && p.z < -12 && Math.abs(p.x) < 1.6;
    const d = Math.hypot(p.x, p.z);
    if (onExit) {                         // the road out through the north gate
      p.x = Math.max(-1, Math.min(1, p.x));
      p.z = Math.max(-19, p.z);
    } else if (d > this.limit) { p.x *= this.limit / d; p.z *= this.limit / d; }
  },
  // The Elder breathes, blinks and turns to face Pip when he comes close
  moveElder(dt, time, pip) {
    const e = this.elder, l = this.elderLimbs, breathe = Math.sin(time * 1.6);
    const dx = pip.x - e.position.x, dz = pip.z - e.position.z;
    const face = Math.hypot(dx, dz) < 7 ? Math.atan2(dx, dz) : 0;
    const turn = Math.atan2(Math.sin(face - e.rotation.y), Math.cos(face - e.rotation.y));
    e.rotation.y += turn * Math.min(1, dt * 4);
    l.body.scale.y = 1 + breathe * 0.014;
    l.head.position.y = 1.02 + breathe * 0.016;
    l.head.rotation.x = Dialogue.open ? Math.sin(time * 5) * 0.05 : 0;     // nods while talking
    l.eyes.scale.y = time % 4.3 < 0.16 ? 0.1 : 1;
  },

  // The tower glows brighter with every piece
  setPieces(count) {
    this.pieces.forEach((p, i) => { p.visible = i < count; });
    this.glow.intensity = count * 0.35;
    if (!this.halo && Effects.glows) {      // light around the crystal, bigger with every piece
      this.halo = Effects.glow(Effects.glows.blue.clone(), 1, this.pieces[0].parent, 4.7);
      const fade = Scenery.picture(64, [190, 240, 255], (x, y) => 0.85 * Math.pow((1 - y) / 2, 1.3));      // strong at the bottom, gone at the top
      const look = new THREE.MeshBasicMaterial({ map: fade, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
      this.beam = new THREE.Group();        // light that rises from the tower, taller with every piece
      [1, 0.5].forEach(wide => {
        const light = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * wide, 0.3 * wide, 1, 10, 1, true).translate(0, 0.5, 0), look);
        this.beam.add(light);
      });
      this.beam.position.y = 4.3;
      this.pieces[0].parent.add(this.beam);
    }
    if (this.halo) {
      this.halo.visible = this.beam.visible = count > 0;
      this.beam.scale.set(0.7 + count * 0.3, count * 1.7, 0.7 + count * 0.3);
      this.halo.scale.setScalar(2.2 + count * 1.3);
      this.halo.material.opacity = Math.min(1, 0.4 + count * 0.13);
    }
    const lit = count > 0;                // windows, lamps and tower stones wake up too
    this.glass.color.set(lit ? 0xffcf6b : 0x2b3650);
    this.runes.color.set(lit ? 0x7fdcff : 0x3a4560);
    this.pools.visible = lit;
  },
  // A new piece flies up to the tower
  celebrate() {
    Effects.pickUp(new THREE.Vector3(0, 4.7, 0));
    Effects.wave(0, 0, 9, 0x6fdcff, 1.1);
    Effects.wave(0, 0, 6, 0xffffff, 0.8);
  },
  putOutFires() {
    this.fires.forEach(f => { f.visible = false; });
  },
  closeNorthGate() {
    this.northOpen = false;
    this.doors.visible = true;
  },
  openNorthGate() {
    this.northOpen = true;
    this.doors.visible = false;
  }
};