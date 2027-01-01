// Village layout, taken from your sketch. North is -z, south is +z.
const World = {
  limit: 13.3,          // Pip can't walk past this radius
  obstacles: [],        // {x, z, r}
  northOpen: false,
  fires: [],
  northTop: [],
  southTop: [],         // fades so it never hides Pip
  build(scene) {
    const mat = (color, glow) => new THREE.MeshLambertMaterial({
      color, flatShading: true, emissive: glow || 0x000000 });
    const snow = mat(0xcdd9ee), path = mat(0x8e95a8), wood = mat(0x8a5a3b),
          stone = mat(0x8d93a6), leaf = mat(0x2f6b55), rock = mat(0x6d7794),
          lamp = mat(0xffc766, 0xcc8833), crystal = mat(0x8fe4ff, 0x2a9fd0);
    const add = (geo, m, x, y, z, parent = scene) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const cyl = (a, b, h, s) => new THREE.CylinderGeometry(a, b, h, s);
    const cone = (r, h, s) => new THREE.ConeGeometry(r, h, s);
    const block = (x, z, r) => this.obstacles.push({ x, z, r });

    // Ground and roads
    add(cyl(27, 27, 1, 48), snow, 0, -0.5, 0);
    add(box(2.2, 0.04, 62), path, 0, 0.02, 0);          // main road
    add(cyl(5, 5, 0.06, 24), path, 0, 0.03, 0);         // plaza

    // A: crystal tower
    add(cyl(1.1, 1.5, 3.2, 8), stone, 0, 1.6, 0);
    add(cyl(1.4, 1.4, 0.35, 8), wood, 0, 3.35, 0);
    this.crystal = add(new THREE.OctahedronGeometry(1), crystal, 0, 4.9, 0);
    this.crystal.scale.set(0.8, 1.3, 0.8);
    this.crystal.visible = false;                       // stolen!
    const glow = new THREE.PointLight(0x66d4ff, 0, 12);
    glow.position.set(0, 5, 0);
    scene.add(glow);
    this.glow = glow;
    this.pieces = [];                                   // recovered pieces, hidden at first
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      const piece = add(new THREE.OctahedronGeometry(0.42), crystal, Math.sin(a) * 0.65, 4.2, Math.cos(a) * 0.65);
      piece.scale.y = 1.7;
      piece.visible = false;
      this.pieces.push(piece);
    }
    block(0, 0, 1.7);

    // H: six houses with their paths
    [[-8.5,-8],[8.5,-8],[-11.5,0],[11.5,0],[-8.5,8.5],[8.5,8]].forEach(([x, z]) => {
      const len = Math.hypot(x, z), angle = Math.atan2(x, z);
      add(box(1.2, 0.05, len), path, x / 2, 0.025, z / 2).rotation.y = angle;
      const house = new THREE.Group();
      house.position.set(x, 0, z);
      house.rotation.y = angle + Math.PI;               // door faces the tower
      scene.add(house);
      add(box(2.6, 1.8, 2.4), wood, 0, 0.9, 0, house);
      add(cone(2.25, 1.5, 4), snow, 0, 2.55, 0, house).rotation.y = Math.PI / 4;
      add(box(0.7, 1.1, 0.1), stone, 0, 0.55, 1.22, house);
      add(box(0.45, 0.45, 0.1), lamp, -0.8, 1.05, 1.22, house);
      add(box(0.45, 0.45, 0.1), lamp, 0.8, 1.05, 1.22, house);
      block(x, z, 1.7);

      if ((x === -11.5 && z === 0) || (x === 8.5 && z === 8)) {     // small fires
        const flame = add(cone(0.45, 1.1, 5), mat(0xffa13d, 0xdd4a10), 0.4, 3.1, 0.3, house);
        const light = new THREE.PointLight(0xff7a2a, 0.8, 7);
        light.position.set(0, 0.3, 0);
        flame.add(light);
        this.fires.push(flame);
      }
    });

    // Pine tree: used for T trees and the B forest ring
    const pine = (x, z, s) => {
      add(cyl(0.15 * s, 0.2 * s, 0.6 * s, 5), wood, x, 0.3 * s, z);
      add(cone(0.9 * s, 1.4 * s, 6), leaf, x, 1.2 * s, z);
      add(cone(0.65 * s, 1.1 * s, 6), leaf, x, 1.9 * s, z);
      add(cone(0.3 * s, 0.45 * s, 6), snow, x, 2.45 * s, z);
    };

    // T: eight small trees
    [[-4.2,-10.2],[4.2,-10],[-8.5,-3.7],[9,-4],[-8.6,3.5],[8.6,3.5],[-4,9.5],[4.2,9.5]]
      .forEach(([x, z]) => { pine(x, z, 1); block(x, z, 0.6); });

    // B: forest and mountains, leaving the road open
    for (let ring = 0; ring < 4; ring++) {
      const radius = 16.2 + ring * 2.4, count = 46 + ring * 6;
      for (let i = 0; i < count; i++) {
        const a = (i + ring * 0.5) / count * Math.PI * 2;
        const x = Math.sin(a) * radius, z = Math.cos(a) * radius;
        if (Math.abs(x) < 2.6) continue;
        if (ring === 3 && i % 3 === 0) {
          add(cone(2.8, 6, 5), rock, x, 3, z);
          add(cone(1.15, 2.45, 5), snow, x, 4.8, z);
        } else pine(x, z, 1.2 + (i % 3) * 0.25);
      }
    }

    // Village Elder, with a marker over his head
    const { model: elder, limbs } = Models.elder();
    elder.position.set(2.2, 0, 3);
    scene.add(elder);
    this.elderLimbs = limbs;
    this.marker = add(new THREE.OctahedronGeometry(0.28), lamp, 0, 2.6, 0, elder);
    this.elder = elder;
    block(2.2, 3, 0.7);

    // F: arch gates (north and south)
    [-15.3, 15.3].forEach(z => {
      add(box(0.6, 3.4, 0.7), wood, -1.7, 1.7, z);
      add(box(0.6, 3.4, 0.7), wood, 1.7, 1.7, z);
      const beam = add(box(4.6, 0.6, 0.9), wood.clone(), 0, 3.6, z);
      const cap = add(box(4.8, 0.2, 1.1), snow.clone(), 0, 4, z);
      if (z > 0) this.southTop = [beam, cap];
      else {                                            // north doors start closed
        this.northTop = [beam, cap];
        this.doors = new THREE.Group();
        scene.add(this.doors);
        add(box(2.8, 2.8, 0.25), wood, 0, 1.4, z, this.doors);
        add(box(2.9, 0.2, 0.35), stone, 0, 0.8, z, this.doors);
        add(box(2.9, 0.2, 0.35), stone, 0, 2.1, z, this.doors);
      }
      add(box(0.3, 0.4, 0.3), lamp, -1.7, 2.6, z + 0.5);
      add(box(0.3, 0.4, 0.3), lamp, 1.7, 2.6, z + 0.5);
    });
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
    this.glow.intensity = count * 0.25;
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