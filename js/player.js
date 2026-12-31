// Pip: a placeholder model in his colours
const Player = {
  speed: 5.5,
  radius: 0.5,
  create(scene) {
    const mat = color => new THREE.MeshLambertMaterial({ color, flatShading: true });
    const fur = mat(0xe2b36c), cream = mat(0xf7e3bf), scarf = mat(0xc4522f), dark = mat(0x24140f);
    const model = new THREE.Group();
    const ball = (r, m, x, y, z, detail = 1) => {
      const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), m);
      mesh.position.set(x, y, z);
      model.add(mesh);
      return mesh;
    };
    ball(0.5, fur, 0, 0.55, 0);
    ball(0.34, cream, 0, 0.5, 0.22);
    ball(0.45, fur, 0, 1.2, 0);
    ball(0.25, cream, 0, 1.08, 0.27);
    [-1, 1].forEach(side => {
      ball(0.15, fur, 0.3 * side, 1.62, 0);
      ball(0.09, dark, 0.17 * side, 1.25, 0.41);
      ball(0.16, fur, 0.24 * side, 0.1, 0.1);
    });
    ball(0.06, dark, 0, 1.13, 0.52);
    ball(0.17, cream, 0, 0.45, -0.52);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.13, 5, 10), scarf);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.88;
    model.add(ring);
    model.position.set(0, 0, 12.5);      // south gate
    model.rotation.y = Math.PI;          // facing the village
    scene.add(model);
    this.model = model;
    this.walk = 0;
  },
  giveWand() {
    const part = (geo, color, glow, y) => {
      const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, emissive: glow, flatShading: true }));
      mesh.position.set(0.58, y, 0.15);
      this.model.add(mesh);
    };
    part(new THREE.CylinderGeometry(0.05, 0.07, 0.9, 5), 0x8a5a3b, 0x000000, 0.75);
    part(new THREE.OctahedronGeometry(0.17), 0x8fe4ff, 0x2a9fd0, 1.32);
  },
  update(dt, move) {
    const p = this.model.position;
    const amount = Math.hypot(move.x, move.z);
    if (amount > 0.05) {
      p.x += move.x * this.speed * dt;
      p.z += move.z * this.speed * dt;
      this.model.rotation.y = Math.atan2(move.x, move.z);
      this.walk += dt * 12;
    }
    World.obstacles.forEach(o => {       // slide around solid things
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), min = o.r + this.radius;
      if (d < min && d > 0) { p.x = o.x + dx / d * min; p.z = o.z + dz / d * min; }
    });
    const d = Math.hypot(p.x, p.z);
    const onExit = World.northOpen && p.z < -12 && Math.abs(p.x) < 1.6;
    if (onExit) {                         // the road out through the north gate
      p.x = Math.max(-1, Math.min(1, p.x));
      p.z = Math.max(-19, p.z);
    } else if (d > World.limit) { p.x *= World.limit / d; p.z *= World.limit / d; }
    p.y = amount > 0.05 ? Math.abs(Math.sin(this.walk)) * 0.15 : 0;
  }
};