// Pine Forest levels, built from data/levels.json
const Forest = {
  build(level, onProgress) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x121a30);
    scene.fog = new THREE.Fog(0x121a30, 22, 42);
    scene.add(new THREE.HemisphereLight(0xaec4ff, 0x3a3860, 0.85));

    const mat = (color, glow) => new THREE.MeshLambertMaterial({
      color, flatShading: true, emissive: glow || 0x000000 });
    const snow = mat(0xc4d2ea), path = mat(0x7d859c), wood = mat(0x7a4d33),
          leaf = mat(0x3d8a6e), thorn = mat(0x4a2d55);
    const add = (geo, m, x, y, z, parent = scene) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };

    const length = level.length, half = 6;
    this.obstacles = [];
    this.lanterns = [];
    this.open = false;
    this.goal = -length;
    this.onProgress = onProgress;

    add(new THREE.BoxGeometry(44, 1, length + 30), snow, 0, -0.5, -length / 2);
    add(new THREE.BoxGeometry(2.4, 0.04, length + 14), path, 0, 0.02, -length / 2);

    const trunk = new THREE.CylinderGeometry(0.15, 0.2, 0.6, 5),
          low = new THREE.ConeGeometry(0.9, 1.4, 6),
          high = new THREE.ConeGeometry(0.65, 1.1, 6);
    const pine = (x, z, s) => {
      const tree = new THREE.Group();
      tree.position.set(x, 0, z);
      tree.scale.setScalar(s);
      scene.add(tree);
      add(trunk, wood, 0, 0.3, 0, tree);
      add(low, leaf, 0, 1.2, 0, tree);
      add(high, leaf, 0, 1.9, 0, tree);
    };
    // walls of trees on both sides
    for (let z = 8, i = 0; z > -length - 10; z -= 1.8, i++) {
      [-1, 1].forEach(side => {
        pine(side * (half + 1 + (i % 2) * 0.6), z, 1.3 + (i % 3) * 0.2);
        pine(side * (half + 3.4 - (i % 2) * 0.5), z - 0.9, 1.7);
      });
    }
    level.trees.forEach(([x, z]) => { pine(x, z, 1.2); this.obstacles.push({ x, z, r: 0.7 }); });

    level.lanterns.forEach(([x, z]) => {
      add(new THREE.CylinderGeometry(0.1, 0.14, 1.6, 5), wood, x, 0.8, z);
      const glass = add(new THREE.OctahedronGeometry(0.4), mat(0xd9c58f, 0x4a3a10), x, 1.9, z);
      this.lanterns.push({ position: new THREE.Vector3(x, 0, z), glass, lit: false });
      this.obstacles.push({ x, z, r: 0.4 });
    });

    // thorn wall that blocks the exit
    this.wall = new THREE.Group();
    scene.add(this.wall);
    for (let x = -half; x <= half; x += 0.8) {
      add(new THREE.ConeGeometry(0.45, 2.2, 5), thorn, x, 1.1, this.goal, this.wall)
        .rotation.z = x % 1.6 ? 0.25 : -0.25;
    }
    this.scene = scene;
    return this;
  },

  light(lantern) {
    lantern.lit = true;
    lantern.glass.material = new THREE.MeshBasicMaterial({ color: 0xffd27a });
    const glow = new THREE.PointLight(0xffb44a, 1, 9);
    glow.position.set(lantern.position.x, 2.2, lantern.position.z);
    this.scene.add(glow);
    const lit = this.lanterns.filter(l => l.lit).length;
    if (lit === this.lanterns.length) {
      this.open = true;
      this.wall.visible = false;
    }
    this.onProgress(lit, this.lanterns.length);
  },

  clamp(p) {
    p.x = Math.max(-6, Math.min(6, p.x));
    p.z = Math.max(this.open ? this.goal - 5 : this.goal + 1, Math.min(4, p.z));
  }
};