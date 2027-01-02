// Builds every level outside the village from data/levels.json: Pine Forest, Frozen Lake and Misty Marsh
const Forest = {
  build(level, onProgress) {
    const scene = new THREE.Scene();
    const marsh = level.place === 'marsh' ? Marsh.look : null;
    const lake = !!level.ice, night = marsh ? marsh.night : level.misty ? 0x30496b : lake ? 0x162a47 : 0x121a30;
    scene.background = this.sky = new THREE.Color(night);
    scene.fog = marsh ? new THREE.Fog(night, ...marsh.fog) : new THREE.Fog(night, level.misty ? 18 : 22, 42);
    scene.add(this.sun = marsh ? new THREE.HemisphereLight(marsh.sky, marsh.below, level.dark ? 0.42 : marsh.light) : new THREE.HemisphereLight(0xaec4ff, 0x3a3860, 0.85));

    const mat = (color, glow) => new THREE.MeshLambertMaterial({
      color, flatShading: true, emissive: glow || 0x000000 });
    const wood = mat(0x7a4d33), thorn = marsh ? mat(marsh.wall, marsh.wallGlow) : lake ? mat(0x86cdea, 0x1f4a66) : mat(0x4a2d55);
    const add = (geo, m, x, y, z, parent = scene) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };

    const length = level.length;
    this.obstacles = [];
    this.lanterns = [];
    this.open = false;
    this.goal = -length;
    this.onProgress = onProgress;
    this.arena = level.arena || null;       // boss clearing: { z, radius }
    this.room = level.arena || level.clearing || null;
    this.road = level.road;                 // bends: [[z, x], ...] from south to north
    this.locked = false;
    this.piece = null;
    this.ice = level.ice || null;           // frozen parts: [[south, north], ...]
    this.islands = (level.snow || []).map(([x, z, r]) => [x + this.center(z), z, r]);
    Player.slide.x = Player.slide.z = Player.shove = 0;
    this.marsh = !!marsh;
    this.knots = null;
    this.sleepers = [];
    this.splats = [];
    this.haze = level.thick ? { fog: scene.fog, clear: [...marsh.fog, new THREE.Color(night)], now: 0, goal: 0 } : null;      // thick fog that the lanterns clear
    if (this.haze) this.liftFog(0);
    this.mud = level.mud || null;           // muddy parts: [[south, north], ...]
    this.puddles = (level.puddles || []).map(([x, z, r]) => [x + this.center(z), z, r]);
    this.planks = (level.planks || []).map(line => line.map(([x, z]) => [x + this.center(z), z]));      // wooden paths over the mud

    // the road, snow and trees go on past where Pip can walk, so the player never sees them end
    const from = 18, to = -length - 34;
    const land = Scenery.ground(90, from - to + 16, marsh ? marsh.land : 0xc3d1ea, 2.5, marsh ? 0.07 : 0.025);
    land.position.z = (from + to) / 2;
    scene.add(land);
    if (this.ice) {
      const middle = this.center(-length / 2);
      Scenery.ice(scene, [middle - 26, middle + 26], [-length - 12, 8], (x, z) => this.iceDepth(x, z));
    }
    if (this.mud) {
      const [left, right] = this.roadSides();
      Marsh.surface(scene, [left - 4, right + 4], [-length - 6, 6], (x, z) => this.mudDepth(x, z), Marsh.mud);
      this.planks.forEach(line => scene.add(Marsh.planks(line)));
    }
    const sides = this.roadSides();
    if (this.planks.length) { sides[0] -= 3; sides[1] += 3; }
    Scenery.gravel(scene, sides, [to, from], (x, z) => {
      if (this.mud && this.mudDepth(x, z) > -0.15) return -9;
      if (this.ice && (this.iceDepth(x, z) > -0.3 || this.islands.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 1))) return -9;
      const trail = this.trail(z), lean = (this.trail(z + 0.1) - this.trail(z - 0.1)) / 0.2;
      const road = 1.3 - Math.abs(x - trail) / Math.hypot(1, lean);
      return this.room ? Math.max(road, this.room.radius - 1.5 - Math.hypot(x - this.center(this.room.z), z - this.room.z)) : road;
    }, marsh ? marsh.path : undefined);

    // walls of trees on both sides, drawn together so phones stay fast
    const wallTrees = [], heaps = [], dry = (x, z) => !this.ice || this.iceDepth(x, z) < -0.6;
    const plant = (x, z, size) => { if (dry(x, z)) wallTrees.push([x, z, size]); };
    if (marsh) Marsh.grow(scene, this, from, to);
    else for (let z = from, i = 0; z > to; z -= 1.6, i++) {
      const middle = this.center(z), edge = this.width(z);
      [-1, 1].forEach(side => {
        if (!dry(middle + side * (edge + 1.1), z)) heaps.push([middle + side * (edge + 0.9), z, 0.9 + (i % 3) * 0.15]);      // open lake
        plant(middle + side * (edge + 1.1 + (i % 2) * 0.6), z, 1.3 + (i % 3) * 0.2);
        plant(middle + side * (edge + 3.5 - (i % 2) * 0.5), z - 0.8, 1.7);
        plant(middle + side * (edge + 5.8 + (i % 2) * 0.5), z, 1.9);
      });
    }
    // In levels.json, x is counted from the middle of the road, so things follow the bends
    const onRoad = list => (list || []).map(([x, z]) => [x + this.center(z), z]);
    const rocks = onRoad(level.rocks);
    onRoad(level.trees).forEach(([x, z]) => { wallTrees.push([x, z, 1.2]); this.obstacles.push({ x, z, r: 0.7 }); });
    rocks.forEach(([x, z]) => this.obstacles.push({ x, z, r: 0.95 }));
    if (wallTrees.length) Scenery.copies(scene, marsh ? Marsh.deadTree() : Scenery.pine(), wallTrees);
    if (rocks.length) Scenery.copies(scene, marsh ? Marsh.rock() : Scenery.rock(), rocks.map(([x, z]) => [x, z, 1]));

    if (heaps.length) Scenery.copies(scene, Scenery.snowHeap(), heaps);
    if (level.reeds) Scenery.copies(scene, Scenery.reeds(), onRoad(level.reeds).map(([x, z]) => [x, z, 1]));
    this.iceRocks = onRoad(level.iceRocks).map(([x, z]) => ({ x, z, r: 0.8 }));
    this.obstacles.push(...this.iceRocks);
    if (this.iceRocks.length) Scenery.copies(scene, Scenery.iceRock(), this.iceRocks.map(o => [o.x, o.z, 1]));
    this.blocks = onRoad(level.blocks).map(([x, z]) => {
      const mesh = Scenery.iceBlock(), block = { x, z, r: 0.85, half: 0.75, home: [x, z], vx: 0, vz: 0, pushed: 0, mesh };
      mesh.position.set(x, 0, z);
      scene.add(mesh);
      this.obstacles.push(block);
      return block;
    });

    this.ring = null;                       // spikes around the arena, only for Puff
    this.cover = onRoad(level.cover);       // where his ice blocks rise
    if (level.throne) {
      const [x, z] = onRoad([level.throne])[0], throne = Scenery.throne();
      throne.position.set(x, 0, z);
      scene.add(throne);
      this.obstacles.push({ x, z, r: 1.6 });
    }
    onRoad(level.mushrooms).forEach(([x, z], i) => {       // sleeping mushrooms: all must glow at the same time
      const model = Marsh.sleeper(i);
      model.position.set(x, 0, z);
      scene.add(model);
      this.sleepers.push({ position: new THREE.Vector3(x, 0, z), model, time: 0, shown: 0 });
      this.obstacles.push({ x, z, r: 0.65 });
    });
    this.spots = onRoad(level.spots).map(([x, z]) => {        // marks where blocks belong
      const mark = Scenery.mark();
      mark.position.set(x, 0, z);
      scene.add(mark);
      return { x, z, mark, done: false };
    });

    this.mist = [];                         // pale mist that drifts low over the lake
    if (level.misty) {
      const look = new THREE.MeshBasicMaterial({ map: Scenery.picture(64, marsh ? marsh.mist : [214, 232, 246], (x, y) => 0.5 * Math.max(0, 1 - Math.hypot(x, y)) ** 1.2), transparent: true, depthWrite: false });
      for (let z = -8, i = 0; z > -length; z -= 5.5, i++) {
        const cloud = new THREE.Mesh(new THREE.PlaneGeometry(13, 7), look);
        cloud.rotation.x = -Math.PI / 2;
        cloud.userData.x = this.center(z) + (i % 2 ? 3.5 : -3.5);
        cloud.position.set(cloud.userData.x, 0.5, z);
        scene.add(cloud);
        this.mist.push(cloud);
      }
    }

    onRoad(level.lanterns).forEach(([x, z]) => {
      scene.add(Models.part(12)
        .add(Models.tube(0.09, 0.14, 1.5, 6), Scenery.wood, { at: [x, 0.75, z], vary: 0.12 })
        .add(Scenery.box(0.56, 0.1, 0.56), Scenery.darkWood, { at: [x, 1.5, z] })
        .add(new THREE.ConeGeometry(0.5, 0.34, 4), Scenery.darkWood, { at: [x, 2.3, z], turn: [0, Math.PI / 4, 0] })
        .add(new THREE.ConeGeometry(0.38, 0.24, 4), marsh ? 0x7fa04e : Scenery.snow, { at: [x, 2.44, z], turn: [0, Math.PI / 4, 0] }).mesh(Scenery.stuff));
      const glass = add(new THREE.BoxGeometry(0.42, 0.6, 0.42), mat(0xd9c58f, 0x4a3a10), x, 1.85, z);
      this.lanterns.push({ position: new THREE.Vector3(x, 0, z), glass, lit: false });
      this.obstacles.push({ x, z, r: 0.4 });
    });

    // Each light: where it starts, the mirrors on its way and where it must arrive
    this.mirrors = [];
    this.fakes = (level.enemies || []).filter(([type]) => type === 'mimic').map(([, x, z]) => ({ x: x + this.center(z), z, half: 0.3 }));      // Mimic Moss: they stop the light
    this.lights = (level.beams || (level.beam ? [level.beam] : [])).map(beam => {
      const shift = this.center(beam.source[1]);        // the road is straight here
      const move = ([x, z, tilt]) => [x + shift, z, tilt];
      const light = { direction: beam.direction, source: move(beam.source), goal: move(beam.goal),
        beam: new THREE.Group(), segments: [], done: false };
      scene.add(light.beam);
      const post = ([x, z], color) => {
        add(new THREE.CylinderGeometry(0.35, 0.45, 0.7, 6), wood, x, 0.35, z);
        const gem = add(new THREE.OctahedronGeometry(0.4), new THREE.MeshBasicMaterial({ color }), x, 1.2, z);
        this.obstacles.push({ x, z, r: 0.5 });
        return gem;
      };
      post(light.source, 0x9beaff);                     // where the light starts
      light.receiver = post(light.goal, 0x55607a);      // where it must arrive
      const glass = mat(0xcfefff, 0x35708a);
      light.mirrors = beam.mirrors.map(move).map(([x, z, tilt]) => {
        const old = marsh && Marsh.mirrorPost().clone(), panel = marsh ? Marsh.mirrorPanel() : add(new THREE.BoxGeometry(1.4, 0.8, 0.15), glass, x, 1.1, z);
        if (old) {
          old.position.set(x, 0, z);
          panel.position.set(x, 1.2, z);
          scene.add(old, panel);
        } else add(new THREE.CylinderGeometry(0.1, 0.14, 0.7, 5), wood, x, 0.35, z);
        panel.rotation.y = tilt === '/' ? Math.PI / 4 : -Math.PI / 4;
        this.obstacles.push({ x, z, r: 0.5 });
        return { position: new THREE.Vector3(x, 0, z), panel, tilt, light };
      });
      this.mirrors.push(...light.mirrors);
      return light;
    });

    // thorn wall that blocks the exit
    const thornWall = z => {
      const wall = new THREE.Group();
      scene.add(wall);
      const middle = this.center(z), edge = Math.ceil(this.width(z) / 0.8);
      for (let i = -edge; i <= edge; i++) {
        add(new THREE.ConeGeometry(0.45, 2.2, 5), thorn, middle + i * 0.8, 1.1, z, wall)
          .rotation.z = i % 2 ? 0.25 : -0.25;
      }
      return wall;
    };
    this.wall = thornWall(this.goal);
    if (this.arena) {                       // rises behind Pip when a boss fight starts
      const { z, radius } = this.arena;
      this.backWall = thornWall(z + radius + 1);
      this.backWall.visible = false;
    }
    this.scene = scene;
    this.lights.forEach(l => this.trace(l));
    return this;
  },

  targets() {
    const unlit = this.lanterns.filter(l => !l.lit);
    if (this.sleepers.length) return this.open ? [] : this.sleepers.filter(m => m.time < this.awake * 0.7);      // bright ones do not need a Spark yet
    return this.open ? unlit : unlit.concat(this.mirrors.filter(m => !m.light.done));
  },

  hit(target) {
    if (target.shown !== undefined) this.wake(target);
    else if (target.tilt) this.turn(target);
    else this.ignite(target);
  },

  awake: 13,          // seconds a mushroom glows
  wake(m) {
    const fresh = m.time <= 0;
    m.time = this.awake;
    m.jump = 0.4;
    Sound.play('wake');
    Effects.pop('white', { x: m.position.x, y: 1.5, z: m.position.z }, 3, 0.25);
    Effects.burst({ x: m.position.x, y: 1.6, z: m.position.z }, 10, { color: [0xffffff, 0xd8ffe8], size: 0.07, push: 1.6, rise: 0.9, life: 0.9 });
    if (!fresh) return;
    const lit = this.sleepers.filter(s => s.time > 0).length;
    if (lit === this.sleepers.length) this.unlock();
    this.onProgress(lit, this.sleepers.length);
  },
  // Mushrooms slowly get sleepy, blink for the last 3 seconds and go dark. When all glow together they stay awake
  doze(dt) {
    this.sleepers.forEach(m => {
      const before = m.time, { dark, bright, pool, light } = m.model.userData;
      if (!this.open && m.time > 0) {
        m.time = Math.max(0, m.time - dt);
        if (m.time > 0 && m.time < 3 && Math.ceil(m.time) !== Math.ceil(before)) Sound.play('sleepy');
        if (!m.time) {
          Sound.play('asleep');
          this.onProgress(this.sleepers.filter(s => s.time > 0).length, this.sleepers.length);
        }
      }
      const blink = !this.open && m.time > 0 && m.time < 3 && Math.sin(m.time * 14) < 0;
      const goal = m.time > 0 ? (this.open ? 1 : 0.55 + 0.45 * m.time / this.awake) * (blink ? 0.45 : 1) : 0;
      m.shown += (goal - m.shown) * Math.min(1, dt * 9);
      m.jump = Math.max(0, (m.jump || 0) - dt);
      const on = m.shown > 0.3, size = 2.1 * (1 + Math.sin(m.jump / 0.4 * Math.PI) * 0.22);
      bright.visible = on;
      dark.visible = !on;
      bright.scale.setScalar(size);
      pool.visible = m.shown > 0.02;
      pool.scale.setScalar(Math.max(0.01, m.shown));
      light.intensity = m.shown * 0.9;
    });
    if (this.sleepers.length && this.open) this.sun.intensity += (Marsh.look.light - this.sun.intensity) * Math.min(1, dt * 1.5);
  },

  ignite(lantern) {
    lantern.lit = true;
    Sound.play('lantern');
    lantern.glass.material = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.35, depthWrite: false });
    lantern.flame = Effects.flame(lantern.position.x, 1.8, lantern.position.z);
    this.scene.add(lantern.flame);
    const glow = new THREE.PointLight(0xff9a3c, 0.55, 9);
    glow.position.set(lantern.position.x, 2.2, lantern.position.z);
    this.scene.add(glow);
    const lit = this.lanterns.filter(l => l.lit).length;
    if (this.haze) this.haze.goal = lit / this.lanterns.length;
    if (lit === this.lanterns.length) this.unlock();
    this.onProgress(lit, this.lanterns.length);
  },

  // A Mimic Moss jumped out: the light can pass now
  reveal(at) {
    this.fakes = this.fakes.filter(o => Math.hypot(o.x - at.x, o.z - at.z) > 0.5);
    this.moved = true;
  },

  turn(mirror) {
    Sound.play('mirror');
    mirror.tilt = mirror.tilt === '/' ? '\\' : '/';
    mirror.panel.rotation.y = mirror.tilt === '/' ? Math.PI / 4 : -Math.PI / 4;
    this.trace(mirror.light);
  },

  beamShape: new THREE.BoxGeometry(1, 1, 1),
  beamCore: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  beamGlow: new THREE.MeshBasicMaterial({ color: 0x45bfff, transparent: true, opacity: 0.38, depthWrite: false }),

  // ---------- ice ----------

  // How far a spot is from the edge of the ice: above 0 = on the ice
  iceDepth(x, z) {
    const wave = Math.sin(x * 0.55 + z * 0.2) * 0.5 + Math.sin(x * 1.3) * 0.25;
    let depth = Math.max(...this.ice.map(([south, north]) => Math.min(south - z, z - north) + wave));
    this.islands.forEach(([ix, iz, r]) => {
      const a = Math.atan2(x - ix, z - iz);
      depth = Math.min(depth, Math.hypot(x - ix, z - iz) - r * (1 + Math.sin(a * 3 + iz) * 0.1));
    });
    return depth;
  },
  // How far a spot is from the edge of the mud: above 0 = in the mud
  mudDepth(x, z) {
    const wave = Math.sin(x * 0.7 + z * 0.3) * 0.4 + Math.sin(x * 1.6) * 0.2;
    const band = Math.max(-9, ...this.mud.map(([south, north]) => Math.min(south - z, z - north) + wave));
    let depth = Math.min(band, this.width(z) + 0.9 - Math.abs(x - this.center(z)) + wave * 0.5);
    this.puddles.forEach(([a, b, r]) => { depth = Math.max(depth, r * (1 + Math.sin(Math.atan2(x - a, z - b) * 3 + b) * 0.13) - Math.hypot(x - a, z - b)); });
    return depth;
  },
  onPlank(x, z) {
    return this.planks.some(line => line.some(([x2, z2], i) => {
      if (!i) return false;
      const [x1, z1] = line[i - 1], dx = x2 - x1, dz = z2 - z1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - x1 - dx * t, z - z1 - dz * t) < 0.95;
    }));
  },
  inMud(x, z) {
    if (!this.mud || this.onPlank(x, z)) return false;
    return this.mudDepth(x, z) > 0.1 || this.splats.some(s => Math.hypot(x - s.x, z - s.z) < s.r);
  },
  // A puddle that dries up after a while
  addSplat(x, z, r) {
    if (!this.mud) return;
    const mesh = Marsh.splat();
    mesh.position.set(x, 0.075 + this.splats.length * 0.002, z);
    mesh.scale.set(0.01, 1, 0.01);
    this.scene.add(mesh);
    this.splats.push({ x, z, r, mesh, time: 7 });
    if (this.splats.length > 8) this.scene.remove(this.splats.shift().mesh);
  },
  drySplats(dt) {
    this.splats = this.splats.filter(s => {
      s.time -= dt;
      const size = s.r * 1.08 * Math.max(0.01, Math.min(1, (7 - s.time) * 8, s.time));
      s.mesh.scale.set(size, 1, size);
      if (s.time > 0) return true;
      this.scene.remove(s.mesh);
      return false;
    });
  },

  onIce(x, z) { return !!this.ice && this.iceDepth(x, z) > 0; },

  // Ice rocks and blocks stop Pip's light
  inIce(x, z) {
    return this.iceRocks.some(o => Math.hypot(x - o.x, z - o.z) < 0.7) ||
      this.blocks.some(b => Math.abs(x - b.x) < b.half && Math.abs(z - b.z) < b.half);
  },
  clear(a, b) {
    if (!this.iceRocks.length && !this.blocks.length) return true;
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.3);
    for (let i = 1; i < steps; i++) if (this.inIce(a.x + (b.x - a.x) * i / steps, a.z + (b.z - a.z) * i / steps)) return false;
    return true;
  },

  // Pip walks into a block: it creeps over snow, and shoots away on ice
  push(p, move, dt) {
    this.blocks.forEach(b => {
      if (b.done || b.gone !== undefined) return;
      const dx = b.x - p.x, dz = b.z - p.z, side = Math.abs(dx) > Math.abs(dz);
      const way = side ? [Math.sign(dx), 0] : [0, Math.sign(dz)];
      const near = Math.max(Math.abs(dx), Math.abs(dz)) < b.half + 0.55 && Math.min(Math.abs(dx), Math.abs(dz)) < 0.7;
      if (!near || b.vx || b.vz || move.x * way[0] + move.z * way[1] < 0.55) { b.pushed = 0; return; }
      b.pushed += dt;
      if (b.pushed < 0.15) return;
      if (this.onIce(b.x, b.z)) {
        if (!this.fits(b, b.x + way[0] * 0.15, b.z + way[1] * 0.15)) return;
        b.vx = way[0] * 6; b.vz = way[1] * 6;
        Sound.play('skate');
        return;
      }
      this.moveBlock(b, way[0] * 2 * dt, way[1] * 2 * dt);
      b.noise = (b.noise || 0) - dt;
      if (b.noise <= 0) { b.noise = 0.3; Sound.play('push'); }
    });
  },

  fits(b, x, z) {
    if (Math.abs(x - this.center(z)) > this.width(z) - 0.6 || z < this.goal + 1.5 || z > 3) return false;
    return !this.obstacles.some(o => {
      if (o === b) return false;
      if (o.half) return Math.abs(x - o.x) < b.half + o.half && Math.abs(z - o.z) < b.half + o.half;
      const nx = Math.max(-b.half, Math.min(b.half, o.x - x)), nz = Math.max(-b.half, Math.min(b.half, o.z - z));
      return Math.hypot(o.x - x - nx, o.z - z - nz) < o.r;
    });
  },

  moveBlock(b, dx, dz) {
    if (!this.fits(b, b.x + dx, b.z + dz)) return false;
    b.x += dx; b.z += dz;
    b.mesh.position.set(b.x, 0, b.z);
    this.moved = true;
    this.settle(b, dx, dz);
    return true;
  },

  // A block that reaches a mark locks into place
  settle(b, dx, dz) {
    const spot = this.spots.find(s => !s.done && Math.hypot(b.x - s.x, b.z - s.z) < 0.9 &&
      (dx ? Math.abs(b.x - s.x) : Math.abs(b.z - s.z)) < 0.06);
    if (!spot) return;
    spot.done = b.done = true;
    b.x = spot.x; b.z = spot.z;
    b.vx = b.vz = b.pushed = 0;
    b.mesh.position.set(b.x, 0, b.z);
    spot.mark.userData.gem.visible = false;
    spot.mark.userData.lit.visible = true;
    Effects.wave(b.x, b.z, 2.4, 0x35b8ff, 0.6);
    Effects.pop('blue', { x: b.x, y: 1.2, z: b.z }, 3.4, 0.45);
    Effects.chips(b.x, b.z);
    Sound.play('lock');
    const done = this.spots.filter(s => s.done).length;
    if (done === this.spots.length) this.unlock();
    this.onProgress(done, this.spots.length);
  },

  slideBlocks(dt) {
    this.blocks.forEach(b => {
      if (b.gone !== undefined) { this.regrow(b, dt); return; }
      if (!b.vx && !b.vz) return;
      Effects.dust(b.x - Math.sign(b.vx) * 0.7, b.z - Math.sign(b.vz) * 0.7, 0.09);
      [...Combat.foes].forEach(f => {                    // enemies in the way get knocked
        const e = f.model.position;
        if (f.stats.boss) {                              // a bullseye! The block breaks on him
          if (!b.brittle || Math.abs(e.x - b.x) > 1.6 || Math.abs(e.z - b.z) > 1.6) return;
          this.breakBlock(b);
          if (!f.shielded) f.stun = 1.2;
          Combat.damage(f, 3);
          return;
        }
        if (!f.misty && f.hitTime <= 0 && Math.abs(e.x - b.x) < 1.25 && Math.abs(e.z - b.z) < 1.25) { f.stun = 1; Combat.damage(f, 1); }
      });
      if (b.gone !== undefined) return;
      const steps = Math.ceil(Math.hypot(b.vx, b.vz) * dt / 0.05), vx = b.vx * dt / steps, vz = b.vz * dt / steps;
      let went = true;
      for (let i = 0; i < steps && went && !b.done; i++) went = this.moveBlock(b, vx, vz);       // small steps, so it stops right against things
      if (b.done) return;
      if (!went) { Effects.chips(b.x + Math.sign(b.vx) * 0.75, b.z + Math.sign(b.vz) * 0.75); Sound.play('thud'); }
      if (b.brittle && (!went || !this.onIce(b.x, b.z))) { this.breakBlock(b); return; }
      if (!went || !this.onIce(b.x, b.z)) b.vx = b.vz = b.pushed = 0;       // snow stops it
    });
  },

  // Puff's arena: spikes come out all around, and ice blocks rise to hide behind
  raiseArena() {
    if (this.ring) return;
    const z = this.arena.z, x = this.center(z);
    this.ring = Scenery.spikeRing(x, z, this.arena.radius);
    this.scene.add(this.ring);
    this.cover.forEach(([bx, bz], i) => {
      const mesh = Scenery.iceBlock(), b = { x: 999, z: 0, r: 0.85, half: 0.75, home: [bx, bz], vx: 0, vz: 0, pushed: 0, mesh, brittle: true, gone: 0.5 + i * 0.25 };
      mesh.visible = false;
      this.scene.add(mesh);
      this.blocks.push(b);
      this.obstacles.push(b);
    });
  },

  // The boss is beaten: the spikes go away
  calmArena() {
    if (!this.ring) return;
    this.scene.remove(this.ring);
    this.ring = null;
  },

  // These blocks break when they hit something, and a new one rises in the same place a little later
  breakBlock(b) {
    Effects.shatter(b.x, b.z, 1);
    Sound.play('crash');
    b.x = 999;
    b.vx = b.vz = b.pushed = 0;
    b.mesh.visible = false;
    b.gone = 4;
  },
  regrow(b, dt) {
    const [x, z] = b.home, near = p => Math.hypot(p.x - x, p.z - z) < 1.7;
    if (b.gone > 0) {
      b.gone -= dt;
      if (b.gone <= 0 && (near(Player.model.position) || Combat.foes.some(f => near(f.model.position)))) b.gone = 0.3;      // wait until the place is free
      if (b.gone > 0) return;
      b.x = x; b.z = z;
      b.mesh.position.set(x, 0, z);
      b.mesh.visible = true;
      Effects.chips(x, z);
      Sound.play('push');
    }
    b.gone -= dt;                                       // below 0: growing
    b.mesh.scale.set(1, Math.min(1, -b.gone / 0.35), 1);
    if (b.gone < -0.35) { b.mesh.scale.set(1, 1, 1); b.gone = undefined; }
  },

  // Blocks that are already on a mark stay there
  resetBlocks() {
    const pip = Player.model.position;
    this.blocks.forEach(b => {
      if (b.done) return;
      if (Math.abs(pip.x - b.home[0]) < 1.3 && Math.abs(pip.z - b.home[1]) < 1.3) pip.z = b.home[1] + 1.5;      // never on top of Pip
      Effects.chips(b.x, b.z);
      [b.x, b.z] = b.home;
      b.vx = b.vz = b.pushed = 0;
      b.mesh.position.set(b.x, 0, b.z);
    });
    this.moved = true;
    Sound.play('thud');
  },

  // Flames, and sparkles that drift along the beam
  animate(dt, time) {
    if (!Dialogue.open) this.slideBlocks(dt);
    if (this.marsh) { Marsh.live(dt, this); this.drySplats(dt); if (!Dialogue.open) this.doze(dt); }
    if (this.haze && this.haze.now < this.haze.goal) this.liftFog(Math.min(this.haze.goal, this.haze.now + dt * 0.3));
    this.lanterns.forEach(l => { if (l.flame) Effects.burn(l.flame, dt); });
    this.spots.forEach((s, i) => {
      const gem = s.mark.userData.gem;
      gem.position.y = 1.5 + Math.sin(time * 2.5 + i) * 0.18;
      gem.rotation.y = time * 1.6;
    });
    this.mist.forEach((m, i) => { m.position.x = m.userData.x + Math.sin(time * 0.16 + i * 1.7) * 2.2; });
    if (!this.lights.length) return;
    if (this.moved) {                       // a block slid: the light may be free now
      this.moved = false;
      this.lights.forEach(l => { if (!l.done) this.trace(l); });
    }
    this.beamGlow.opacity = 0.36 + Math.sin(time * 3) * 0.07;
    this.sparkle = (this.sparkle || 0) - dt;
    if (this.sparkle > 0) return;
    this.sparkle = 0.09;
    const { segments } = this.lights[Math.floor(Math.random() * this.lights.length)];
    const s = segments[Math.floor(Math.random() * segments.length)], t = Math.random() * s.long;
    Effects.bit(Effects.shards, { x: s.x + s.dx * t, y: 1.1, z: s.z + s.dz * t },
      { color: Math.random() < 0.5 ? 0xffffff : 0x45bfff, size: 0.075, life: 0.9, spread: 0.16, way: [s.dx, s.dz], push: 0.8, rise: 0.25 });
  },

  // Follow a light from mirror to mirror. North is -z. Ice blocks and ice rocks stop it.
  trace(light) {
    light.beam.remove(...light.beam.children);
    light.segments = [];                    // straight pieces of light, for the sparkles
    let [x, z] = light.source, [dx, dz] = light.direction;
    const goal = { position: new THREE.Vector3(light.goal[0], 0, light.goal[1]) };
    for (let bounce = 0; bounce < 8; bounce++) {
      let next = null, best = 6;
      const ahead = (ox, oz) => [(ox - x) * dx + (oz - z) * dz, Math.abs((ox - x) * dz - (oz - z) * dx)];      // how far, how much to the side
      light.mirrors.concat(goal).forEach(m => {
        const [along, aside] = ahead(m.position.x, m.position.z);
        if (along > 0.1 && aside < 0.1 && along <= 14 && (!next || along < best)) { next = m; best = along; }
      });
      this.blocks.concat(this.iceRocks, this.fakes).forEach(o => {
        const [along, aside] = ahead(o.x, o.z), edge = o.half || 0.6;
        if (along > 0.1 && aside < edge + 0.05 && along - edge < best) { next = null; best = Math.max(0.1, along - edge); }
      });
      [[0.09, this.beamCore], [0.24, this.beamGlow], [0.44, this.beamGlow]].forEach(([thick, look]) => {
        const line = new THREE.Mesh(this.beamShape, look);
        line.scale.set(dx ? best : thick, thick, dz ? best : thick);
        line.position.set(x + dx * best / 2, 1.1, z + dz * best / 2);
        light.beam.add(line);
      });
      light.segments.push({ x, z, dx, dz, long: best });
      const glint = (at, name) => {                     // where the light lands
        const g = Effects.glow(name, 1.3, light.beam, 1.2);
        g.position.x = at.x; g.position.z = at.z;
      };
      if (!next) {
        if (best !== 6) glint({ x: x + dx * best, z: z + dz * best }, 'white');
        return;
      }
      glint(next.position, next === goal ? 'warm' : 'white');
      if (next === goal) { this.arrive(light); return; }
      x = next.position.x; z = next.position.z;
      [dx, dz] = next.tilt === '/' ? [-dz, -dx] : [dz, dx];
    }
  },

  // The light reached its crystal. It stays lit from now on
  arrive(light) {
    light.done = true;
    light.receiver.material.color.set(0xffd27a);
    const done = this.lights.filter(l => l.done).length;
    if (done === this.lights.length) this.unlock();
    else {
      const at = light.receiver.position;
      Effects.pop('warm', at, 3.5, 0.5);
      Effects.wave(at.x, at.z, 2.4, 0xffd27a, 0.6);
      Sound.play('crystal');
    }
    this.onProgress(done, this.lights.length);
  },

  unlock() {
    Sound.play('open');
    this.open = true;
    this.wall.visible = false;
  },

  // Middle of the road at this point (a smooth line through the bends)
  center(z) {
    const r = this.road;
    if (z >= r[0][0]) return r[0][1];
    for (let i = 1; i < r.length; i++) {
      const [z1, x1] = r[i - 1], [z2, x2] = r[i];
      if (z >= z2) {
        const t = (z1 - z) / (z1 - z2);
        return x1 + (x2 - x1) * t * t * (3 - 2 * t);
      }
    }
    return r[r.length - 1][1];
  },

  // 0 = Pip sees only a few steps, 1 = normal
  liftFog(t) {
    const { fog, clear: [near, far, night] } = this.haze;
    this.haze.now = t;
    fog.near = 18.5 + (near - 18.5) * t;
    fog.far = 25 + (far - 25) * t * t;
    fog.color.set(0x6d9a90).lerp(night, t);
    this.sky.copy(fog.color);
  },

  // Middle of the gravel. Usually the middle of the road, but it curves to the ends of the wooden bridges
  trail(z) {
    if (!this.knots) {
      // bridges inside a clearing do not bend the road
      const lines = this.planks.filter(line => !this.room || line.every(([x, at]) => Math.hypot(x - this.center(this.room.z), at - this.room.z) > this.room.radius));
      if (!lines.length) return this.center(z);
      const ends = [], aside = ([x, at]) => [at, x - this.center(at)];
      lines.forEach(line => ends.push(aside(line[0]), aside(line[line.length - 1])));
      this.knots = [[ends[0][0] + 7, 0], ...ends, [ends[ends.length - 1][0] - 7, 0]];
    }
    const k = this.knots;
    if (z >= k[0][0] || z <= k[k.length - 1][0]) return this.center(z);
    const i = k.findIndex(([at]) => z > at), [z1, a] = k[i - 1], [z2, b] = k[i], t = (z1 - z) / (z1 - z2);
    return this.center(z) + a + (b - a) * t * t * (3 - 2 * t);
  },

  slope(z) { return (this.center(z + 0.1) - this.center(z - 0.1)) / 0.2; },

  // How far Pip can walk from the middle at this point of the road
  width(z) {
    const normal = 6 * Math.hypot(1, this.slope(z));
    if (!this.room) return normal;
    const d = z - this.room.z, r = this.room.radius;
    return Math.max(normal, Math.sqrt(Math.max(0, r * r - d * d)));
  },

  // Is this spot inside the trees?
  inTrees(x, z) { return Math.abs(x - this.center(z)) > this.width(z) + 1; },

  // How far the gravel reaches to the left and right
  roadSides() {
    const xs = this.road.map(p => p[1]), extra = this.room ? this.room.radius : 4;
    return [Math.min(...xs) - extra, Math.max(...xs) + extra];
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
    Effects.shine(this.piece);
    this.scene.add(this.piece);
  },

  clamp(p) {
    const south = this.locked ? this.arena.z + this.arena.radius : 4;
    p.z = Math.max(this.leaving ? this.goal - 20 : this.open ? this.goal - 5 : this.goal + 1, Math.min(south, p.z));
    const w = this.width(p.z), middle = this.center(p.z);
    p.x = Math.max(middle - w, Math.min(middle + w, p.x));
    if (!this.ring) return;                 // stay inside the spikes
    const x = p.x - this.center(this.arena.z), z = p.z - this.arena.z, d = Math.hypot(x, z), most = this.arena.radius - 0.7;
    if (d > most) { p.x += x / d * (most - d); p.z += z / d * (most - d); }
  }
};