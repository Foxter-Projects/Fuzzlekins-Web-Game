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
    this.arena = level.arena || null;       // round clearing: { z, radius }
    this.locked = false;
    this.piece = null;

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
        const edge = this.width(z);
        pine(side * (edge + 1 + (i % 2) * 0.6), z, 1.3 + (i % 3) * 0.2);
        pine(side * (edge + 3.4 - (i % 2) * 0.5), z - 0.9, 1.7);
      });
    }
    level.trees.forEach(([x, z]) => { pine(x, z, 1.2); this.obstacles.push({ x, z, r: 0.7 }); });

    level.lanterns.forEach(([x, z]) => {
      add(new THREE.CylinderGeometry(0.1, 0.14, 1.6, 5), wood, x, 0.8, z);
      const glass = add(new THREE.OctahedronGeometry(0.4), mat(0xd9c58f, 0x4a3a10), x, 1.9, z);
      this.lanterns.push({ position: new THREE.Vector3(x, 0, z), glass, lit: false });
      this.obstacles.push({ x, z, r: 0.4 });
    });

    this.mirrors = [];
    this.beam = new THREE.Group();
    scene.add(this.beam);
    this.light = level.beam || null;
    if (this.light) {
      const { source, goal, mirrors } = this.light;
      const post = ([x, z], color) => {
        add(new THREE.CylinderGeometry(0.35, 0.45, 0.7, 6), wood, x, 0.35, z);
        const gem = add(new THREE.OctahedronGeometry(0.4), new THREE.MeshBasicMaterial({ color }), x, 1.2, z);
        this.obstacles.push({ x, z, r: 0.5 });
        return gem;
      };
      post(source, 0x9beaff);                   // where the light starts
      this.receiver = post(goal, 0x55607a);     // where it must arrive
      const glass = mat(0xcfefff, 0x35708a);
      mirrors.forEach(([x, z, tilt]) => {
        add(new THREE.CylinderGeometry(0.1, 0.14, 0.7, 5), wood, x, 0.35, z);
        const panel = add(new THREE.BoxGeometry(1.4, 0.8, 0.15), glass, x, 1.1, z);
        const mirror = { position: new THREE.Vector3(x, 0, z), panel, tilt };
        panel.rotation.y = tilt === '/' ? Math.PI / 4 : -Math.PI / 4;
        this.mirrors.push(mirror);
        this.obstacles.push({ x, z, r: 0.5 });
      });
    }

    // thorn wall that blocks the exit
    const thornWall = z => {
      const wall = new THREE.Group();
      scene.add(wall);
      for (let x = -half; x <= half; x += 0.8) {
        add(new THREE.ConeGeometry(0.45, 2.2, 5), thorn, x, 1.1, z, wall)
          .rotation.z = x % 1.6 ? 0.25 : -0.25;
      }
      return wall;
    };
    this.wall = thornWall(this.goal);
    if (this.arena) {                       // rises behind Pip when a boss fight starts
      const { z, radius } = this.arena;
      add(new THREE.CylinderGeometry(radius - 1.5, radius - 1.5, 0.05, 32), path, 0, 0.025, z);
      this.backWall = thornWall(z + radius + 1);
      this.backWall.visible = false;
    }
    this.scene = scene;
    if (this.light) this.trace();
    return this;
  },

  targets() {
    const unlit = this.lanterns.filter(l => !l.lit);
    return this.light && !this.open ? unlit.concat(this.mirrors) : unlit;
  },

  hit(target) {
    if (target.tilt) this.turn(target);
    else this.ignite(target);
  },

  ignite(lantern) {
    lantern.lit = true;
    lantern.glass.material = new THREE.MeshBasicMaterial({ color: 0xffd27a });
    const glow = new THREE.PointLight(0xffb44a, 1, 9);
    glow.position.set(lantern.position.x, 2.2, lantern.position.z);
    this.scene.add(glow);
    const lit = this.lanterns.filter(l => l.lit).length;
    if (lit === this.lanterns.length) this.unlock();
    this.onProgress(lit, this.lanterns.length);
  },

  turn(mirror) {
    mirror.tilt = mirror.tilt === '/' ? '\\' : '/';
    mirror.panel.rotation.y = mirror.tilt === '/' ? Math.PI / 4 : -Math.PI / 4;
    this.trace();
  },

  // Follow the light from mirror to mirror. North is -z.
  trace() {
    this.beam.remove(...this.beam.children);
    const material = new THREE.MeshBasicMaterial({ color: 0x9beaff });
    let [x, z] = this.light.source, [dx, dz] = this.light.direction;
    const goal = { position: new THREE.Vector3(this.light.goal[0], 0, this.light.goal[1]) };
    for (let bounce = 0; bounce < 8; bounce++) {
      let next = null, best = 6;
      this.mirrors.concat(goal).forEach(m => {
        const along = (m.position.x - x) * dx + (m.position.z - z) * dz;
        const aside = Math.abs((m.position.x - x) * dz - (m.position.z - z) * dx);
        if (along > 0.1 && aside < 0.1 && along <= 14 && (!next || along < best)) { next = m; best = along; }
      });
      const line = new THREE.Mesh(new THREE.BoxGeometry(
        dx ? best : 0.14, 0.14, dz ? best : 0.14), material);
      line.position.set(x + dx * best / 2, 1.1, z + dz * best / 2);
      this.beam.add(line);
      if (!next) return;
      if (next === goal) {
        this.receiver.material.color.set(0xffd27a);
        this.unlock();
        this.onProgress(1, 1);
        return;
      }
      x = next.position.x; z = next.position.z;
      [dx, dz] = next.tilt === '/' ? [-dz, -dx] : [dz, dx];
    }
  },

  unlock() {
    this.open = true;
    this.wall.visible = false;
  },

  // How far Pip can walk from the middle at this point of the path
  width(z) {
    if (!this.arena) return 6;
    const d = z - this.arena.z, r = this.arena.radius;
    return Math.max(6, Math.sqrt(Math.max(0, r * r - d * d)));
  },

  lockArena() {
    this.locked = true;
    this.backWall.visible = true;
  },

  dropPiece(x, z) {
    this.piece = new THREE.Mesh(new THREE.OctahedronGeometry(0.4),
      new THREE.MeshBasicMaterial({ color: 0x8fe4ff }));
    this.piece.scale.y = 1.6;
    this.piece.position.set(x, 1, z);
    const glow = new THREE.PointLight(0x66d4ff, 1.2, 9);
    this.piece.add(glow);
    this.scene.add(this.piece);
  },

  clamp(p) {
    const south = this.locked ? this.arena.z + this.arena.radius : 4;
    p.z = Math.max(this.open ? this.goal - 5 : this.goal + 1, Math.min(south, p.z));
    const w = this.width(p.z);
    p.x = Math.max(-w, Math.min(w, p.x));
  }
};