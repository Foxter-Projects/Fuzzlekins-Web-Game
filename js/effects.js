// Projectiles, sparkles, smoke and shockwaves. Blue = Pip, purple = enemies, orange = danger.
// Nothing here changes damage or timing: combat.js and forest.js decide what happens.
const Effects = {
  limit: 160,         // most pieces of each kind at once, so phones stay fast
  live: [],           // things that animate for a moment: shockwaves, roots, fading eyes
  shake: 0,
  calm: matchMedia('(prefers-reduced-motion: reduce)').matches,      // no screen shake for players who turned motion off

  init() {
    const color = new THREE.Color(1, 1, 1);
    const pool = (shape, look) => {                    // many small pieces, drawn in one go
      const mesh = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial(look), this.limit);
      mesh.frustumCulled = false;
      mesh.setColorAt(0, color);
      mesh.count = 0;
      return { mesh, bits: [] };
    };
    this.shards = pool(new THREE.OctahedronGeometry(1), {});
    this.smoke = pool(new THREE.IcosahedronGeometry(1, 0), { transparent: true, opacity: 0.72, depthWrite: false });
    this.spot = new THREE.Object3D();
    this.paint = color;

    // soft round glow and star-shaped rays
    const fade = (d, strong) => strong * (d < 0.45 ? 1 - d / 0.45 * 0.55 : Math.max(0, (1 - d) / 0.55 * 0.45));
    const white = [255, 255, 255];
    const round = Scenery.picture(128, white, (x, y) => fade(Math.hypot(x, y), 0.95));
    const rays = Scenery.picture(128, white, (x, y) => {      // ten thin beams, long and short
      let inside = 0;
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5, long = i % 2 ? 0.97 : 0.69;
        const along = x * Math.sin(a) + y * Math.cos(a), aside = Math.abs(x * Math.cos(a) - y * Math.sin(a));
        if (along > 0 && along < long) inside = Math.max(inside, Math.min(1, (along / long * 0.14 - aside) * 64 + 0.5));
      }
      return inside * fade(Math.hypot(x, y), 0.9);
    });
    const glow = (map, tint) => new THREE.SpriteMaterial({ map, color: tint, transparent: true, depthWrite: false, fog: false });
    this.glows = { blue: glow(round, 0x35b8ff), purple: glow(round, 0xa63dff), orange: glow(round, 0xff8a2a), green: glow(round, 0x5dff8a), warm: glow(round, 0xffb03a), white: glow(round, 0xffffff) };
    this.rays = glow(rays, 0x9fe6ff);
    this.disc = new THREE.MeshBasicMaterial({ map: round, color: 0x58c8ff, transparent: true, depthWrite: false, fog: false });
    this.band = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.ringShape = new THREE.RingGeometry(0.82, 1, 40);
    this.discShape = new THREE.PlaneGeometry(2, 2);
    this.build();
  },

  // ---------- shapes ----------

  build() {
    const { spike } = Models;
    const crystal = Models.part(3)
      .add(new THREE.OctahedronGeometry(0.2), 0x7fdcff, { size: [0.8, 0.8, 1.9], vary: 0.25 })
      .add(new THREE.OctahedronGeometry(0.11), 0xffffff, { size: [0.9, 0.9, 2.2], vary: 0 }).mesh(Models.bright);

    const cone = Models.part(5).add(Models.ball(0.2, 1), 0x6b3a22, { size: [1, 1.35, 1] });
    [[-0.2, 0.14], [-0.08, 0.21], [0.05, 0.2], [0.17, 0.14], [0.27, 0.05]].forEach(([y, r], row) => {
      for (let i = 0; i < 6; i++) {                     // rows of pinecone scales
        const a = (i + row * 0.5) / 6 * Math.PI * 2;
        cone.add(new THREE.OctahedronGeometry(0.085), (i + row) % 2 ? 0xc4713f : 0xe0935a,
          { at: [Math.sin(a) * r, y, Math.cos(a) * r], turn: [Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9], size: [1, 1.5, 0.8], vary: 0.14 });
      }
    });

    const thorn = Models.part(7)
      .add(spike(0.13, 0.85), 0x3a2150, { at: [0, 0, 0.12], turn: [Math.PI / 2, 0, 0], vary: 0.3 })
      .add(spike(0.06, 0.3), 0x5d3480, { at: [0.1, 0, -0.1], turn: [Math.PI / 2, 0.7, 0] })
      .add(spike(0.06, 0.3), 0x5d3480, { at: [-0.1, 0, -0.1], turn: [Math.PI / 2, -0.7, 0] });
    const snow = Models.part(8).add(Models.ball(0.3, 1), 0xe3f1fb, { rough: 0.1, vary: 0.08 });
    const boulder = Models.part(14).add(Models.ball(0.62, 1), 0x84c8e4, { rough: 0.18, vary: 0.16 });
    [[0.3, 0.3, 0.3], [-0.35, 0.1, 0.3], [0.1, -0.35, 0.3], [0, 0.4, -0.3], [-0.2, -0.2, -0.4]].forEach(([x, y, z], i) =>
      boulder.add(Models.ball(0.26, 1), i % 2 ? 0xb9e4f4 : 0xe8f6fc, { at: [x, y, z], rough: 0.2, vary: 0.12 }));
    this.shapes = { boulder: boulder.mesh(Models.bright), crystal, cone: cone.mesh(Models.bright), thorn: thorn.mesh(Models.bright), snow: snow.mesh(Models.bright) };

    // curling roots that burst out of the ground
    const roots = Models.part(9);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2, at = (r, y, turn = 0) => [Math.sin(a + turn) * r, y, Math.cos(a + turn) * r];
      Villains.chain(roots, i % 2 ? 0x8a6248 : 0xa0704c, [at(0.95, -0.1), at(0.9, 0.4, 0.1), at(0.7, 0.85 + i % 3 * 0.12, 0.25), at(0.42, 1 + i % 3 * 0.12, 0.45), at(0.4, 0.8, 0.75)], 0.13, 0.03, { vary: 0.14 });
    }
    this.shapes.roots = roots.mesh();

    // jagged cracks in the ground
    const points = [];
    for (let i = 0; i < 7; i++) {
      let a = i / 7 * Math.PI * 2, r = 0.08, wide = 0.09;
      for (let step = 0; step < 4; step++) {
        const b = a + (step % 2 ? -0.28 : 0.28) * (i % 2 ? 1 : -1), far = r + 0.24, thin = step === 3 ? 0 : wide * 0.7;
        const at = (angle, radius, side) => [Math.sin(angle) * radius + Math.cos(angle) * side, 0, Math.cos(angle) * radius - Math.sin(angle) * side];
        points.push(...at(a, r, -wide), ...at(a, r, wide), ...at(b, far, thin), ...at(a, r, -wide), ...at(b, far, thin), ...at(b, far, -thin));
        a = b; r = far; wide = thin;
      }
    }
    const cracks = new THREE.BufferGeometry();
    cracks.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    this.shapes.cracks = new THREE.Mesh(cracks, new THREE.MeshBasicMaterial({ color: 0x2a1a20, side: THREE.DoubleSide }));
    this.shapes.ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.3, 32), new THREE.MeshBasicMaterial({ color: 0xff8a3d, side: THREE.DoubleSide }));
    this.shapes.ring.rotation.x = -Math.PI / 2;
  },

  glow(name, size, parent, y = 0) {
    const g = new THREE.Sprite(this.glows[name] || name);
    g.scale.set(size, size, 1);
    g.position.y = y;
    if (parent) parent.add(g);
    return g;
  },

  // A flying spark, pinecone, thorn or snowball, pointing along x, z
  projectile(kind, x, z) {
    const group = new THREE.Group(), body = this.shapes[kind].clone();
    group.rotation.y = Math.atan2(x, z);
    if (kind === 'cone') body.scale.setScalar(1.35);
    group.add(body);
    this.glow({ crystal: 'blue', cone: 'orange', thorn: 'purple', snow: 'orange' }[kind], { crystal: 1.25, cone: 1.5, thorn: 1.3, snow: 1.7 }[kind], group);
    group.userData = { kind, body, wait: 0 };
    return group;
  },

  // Spin it and leave a trail
  fly(mesh, dt) {
    const d = mesh.userData, p = mesh.position;
    if (d.kind === 'cone' || d.kind === 'snow') d.body.rotation.x += dt * 11;
    else d.body.rotation.z += dt * 14;
    if ((d.wait -= dt) > 0) return;
    d.wait = 0.03;
    if (d.kind === 'crystal') this.bit(this.shards, p, { color: Math.random() < 0.3 ? 0xffffff : 0x4cc8ff, size: 0.085, life: 0.28, spread: 0.1, push: 0.3 });
    else if (d.kind === 'thorn') this.bit(this.smoke, p, { color: 0x6b3f94, size: 0.1, life: 0.4, spread: 0.06, push: 0.2, rise: 0.4, grow: 0.5 });
    else if (d.kind === 'snow') this.bit(this.shards, p, { color: Math.random() < 0.5 ? 0xffffff : 0xbfeaff, size: 0.07, life: 0.4, spread: 0.18, push: 0.4, fall: 3 });
  },

  // A projectile ends: burst if it hit something, or fizzle out
  land(mesh, hit) {
    const p = mesh.position, kind = mesh.userData.kind;
    if (kind === 'crystal') {
      this.burst(p, hit ? 10 : 3, { color: [0x4cc8ff, 0x9beaff, 0xffffff], size: 0.11, push: hit ? 4 : 1.5, life: 0.35, fall: 6 });
      if (hit) this.pop('blue', p, 1.8, 0.18);
    } else if (kind === 'snow') {
      this.burst(p, 12, { color: [0xffffff, 0xd3f1fc, 0xa9def5], size: 0.13, push: 3.2, lift: 2, life: 0.5, fall: 9 });
      this.burst(p, 4, { from: this.smoke, color: [0xf2f6ff], size: 0.24, push: 1, life: 0.35, grow: 0.6 });
    } else if (kind === 'cone') this.burst(p, 9, { color: [0xc4713f, 0xe0935a, 0x7a452a], size: 0.12, push: 3, lift: 2, life: 0.5, fall: 10 });
    else {
      this.burst(p, 4, { color: [0x3a2150, 0x7d4aa8], size: 0.1, push: 2.5, life: 0.35, fall: 6 });
      this.burst(p, 4, { from: this.smoke, color: [0x6b3f94], size: 0.18, push: 1, life: 0.4 });
    }
  },

  // ---------- small pieces ----------

  bit(pool, at, { color, size, life, spread = 0, push = 0, lift = 0, rise = 0, fall = 0, grow = 0, way }) {
    if (pool.bits.length >= this.limit) pool.bits.shift();
    const r = () => Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, fast = push * (0.5 + Math.random() * 0.5);
    pool.bits.push({
      x: at.x + r() * spread, y: at.y + r() * spread, z: at.z + r() * spread,
      vx: way ? way[0] * push : Math.sin(a) * fast, vz: way ? way[1] * push : Math.cos(a) * fast,
      vy: rise || lift * (0.5 + Math.random() * 0.5) + r() * push * 0.3,
      color, size: size * (1 + Math.random() * 0.8), life, max: life, fall, grow, turn: Math.random() * 6
    });
  },

  burst(at, count, { from = this.shards, color, ...rest }) {
    for (let i = 0; i < count; i++) this.bit(from, at, { ...rest, color: color[i % color.length] });
  },

  moveBits({ mesh, bits }, dt) {
    for (let i = bits.length - 1; i >= 0; i--) if ((bits[i].life -= dt) <= 0) bits.splice(i, 1);
    bits.forEach((b, i) => {
      b.vy -= b.fall * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.y < 0.1 && b.fall) { b.y = 0.1; b.vy *= -0.35; b.vx *= 0.6; b.vz *= 0.6; }      // small bounce
      const t = b.life / b.max, size = b.size * (b.grow ? (1 + (1 - t) * b.grow) * Math.min(1, t * 2.5) : Math.min(1, t * 1.8));
      this.spot.position.set(b.x, b.y, b.z);
      this.spot.rotation.set(b.turn + b.life * 7, b.turn, 0);
      this.spot.scale.setScalar(size);
      this.spot.updateMatrix();
      mesh.setMatrixAt(i, this.spot.matrix);
      mesh.setColorAt(i, this.paint.set(b.color));
    });
    mesh.count = bits.length;
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  },

  // ---------- bigger moments ----------

  // move(progress from 0 to 1) runs every frame until the time is over
  add(object, time, move) {
    this.scene.add(object);
    this.live.push({ object, time, max: time, move });
    move(0);
  },

  pop(name, at, size, time) {
    const g = this.glow(name, size);
    g.position.copy(at);
    this.add(g, time, t => g.scale.setScalar(size * (0.5 + t * 0.5) * (1 - t * t) + 0.001));
  },

  // A ring that spreads over the ground up to this radius
  wave(x, z, radius, color, time) {
    const look = this.band.clone(), ring = new THREE.Mesh(this.ringShape, look);
    look.color.set(color);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.16, z);
    this.add(ring, time, t => {
      ring.scale.setScalar(Math.max(0.01, radius * (1 - (1 - t) * (1 - t))));
      look.opacity = 0.95 * (1 - t * t);
    });
  },

  flash(x, z, radius) {
    const look = this.disc.clone(), light = new THREE.Mesh(this.discShape, look);
    light.rotation.x = -Math.PI / 2;
    light.position.set(x, 0.14, z);
    this.add(light, 0.5, t => {
      light.scale.setScalar(Math.max(0.01, radius * 1.15 * Math.min(1, t * 2.4)));
      look.opacity = 1 - t;
    });
    this.wave(x, z, radius, 0xffffff, 0.35);
    this.wave(x, z, radius * 0.8, 0x35b8ff, 0.45);
    this.pop('white', { x, y: 1, z }, 3, 0.25);
    for (let i = 0; i < 26; i++) {                      // crystal sparkles float up
      const a = i * 2.4, r = Math.sqrt((i + 1) / 26) * radius * 0.95;
      this.bit(this.shards, { x: x + Math.sin(a) * r, y: 0.3, z: z + Math.cos(a) * r },
        { color: i % 3 ? 0x4cc8ff : 0xffffff, size: 0.09, life: 0.6 + Math.random() * 0.5, rise: 1.2 + Math.random() * 1.4, spread: 0.1 });
    }
  },

  slam(x, z, radius) {
    this.wave(x, z, radius, 0xffffff, 0.35);
    for (let i = 0; i < 18; i++) {                      // snow and gravel fly outwards
      const a = i / 18 * Math.PI * 2, way = [Math.sin(a), Math.cos(a)], at = { x: x + way[0], y: 0.25, z: z + way[1] };
      this.bit(this.smoke, at, { color: i % 3 ? 0xf2f6ff : 0xb9b0a8, size: 0.26, life: 0.55, way, push: 3.6, rise: 0.7, grow: 0.8 });
      this.bit(this.shards, at, { color: i % 2 ? 0x857b74 : 0xc6beb5, size: 0.12, life: 0.6, way, push: 3 + Math.random() * 2, rise: 3 + Math.random() * 2, fall: 13 });
    }
    this.shake = 0.3;
  },

  // Orange arrows that show where a Frost Skitter will dash
  lane(model) {
    if (!this.arrows) {
      const points = [];
      for (let i = 0; i < 5; i++) {                     // five arrow heads, 1 long in total
        const z = i * 0.2 + 0.02, tip = z + 0.17, a = 0.42, t = 0.09;
        points.push(-a, 0, z, 0, 0, tip - t, 0, 0, tip, -a, 0, z, 0, 0, tip, -a, 0, z + t);
        points.push(a, 0, z, 0, 0, tip, 0, 0, tip - t, a, 0, z, a, 0, z + t, 0, 0, tip);
      }
      this.arrows = new THREE.BufferGeometry();
      this.arrows.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
      this.arrowLook = new THREE.MeshBasicMaterial({ color: 0xff7a1f, side: THREE.DoubleSide });
    }
    const lane = new THREE.Mesh(this.arrows, this.arrowLook);
    lane.position.y = 0.16;
    lane.visible = false;
    model.add(lane);
    return lane;
  },

  // Soft orange dots that lead to a circle where the snowball will land. They light up one by one
  aimLine(model) {
    if (!this.dotShape) {
      const look = opacity => new THREE.MeshBasicMaterial({ color: 0xff9a4d, transparent: true, opacity, depthWrite: false });
      this.dotShape = new THREE.CircleGeometry(0.13, 12).rotateX(-Math.PI / 2);
      this.spotShape = new THREE.CircleGeometry(0.6, 24).rotateX(-Math.PI / 2);
      this.edgeShape = new THREE.RingGeometry(0.53, 0.62, 28).rotateX(-Math.PI / 2);
      this.dotLooks = { pale: look(0.3), lit: look(0.75), spot: look(0.4), edge: look(0.8) };
    }
    const line = new THREE.Group(), add = (shape, look) => {
      const mesh = new THREE.Mesh(shape, look);
      line.add(mesh);
      return mesh;
    };
    line.userData = { spot: add(this.spotShape, this.dotLooks.spot), edge: add(this.edgeShape, this.dotLooks.edge), dots: [] };
    for (let i = 0; i < 18; i++) line.userData.dots.push(add(this.dotShape, this.dotLooks.pale));
    line.position.y = 0.16;
    line.visible = false;
    model.add(line);
    return line;
  },
  // long: how far the snowball flies, lands: false if ice, a rock or a tree stops it, t: from 0 to 1
  drawLine(line, size, long, lands, t) {
    const { spot, edge, dots } = line.userData, end = lands ? long - 0.75 : long - 0.1;
    line.visible = true;
    line.scale.setScalar(1 / size);
    dots.forEach((dot, i) => {
      dot.position.z = 0.8 + i * 0.55;
      dot.visible = dot.position.z < end;
      dot.material = dot.position.z < long * t ? this.dotLooks.lit : this.dotLooks.pale;
    });
    spot.visible = edge.visible = lands;
    spot.position.z = edge.position.z = long;
    spot.scale.setScalar(Math.max(0.01, t));
  },

  // Mist blown outwards by Flash, and a small puff when a Spark flies through it
  blowMist(at) {
    for (let i = 0; i < 20; i++) {
      const a = i / 20 * Math.PI * 2, way = [Math.sin(a), Math.cos(a)];
      this.bit(this.smoke, { x: at.x + way[0] * 0.6, y: 0.5 + (i % 4) * 0.3, z: at.z + way[1] * 0.6 },
        { color: [0xf4fafd, 0xd6ecf7, 0xb9dcee][i % 3], size: 0.3, life: 0.5 + Math.random() * 0.3, way, push: 3.4, rise: 0.5, grow: 0.9 });
    }
  },
  ruffle(at) {
    this.burst({ x: at.x, y: 0.9, z: at.z }, 5, { from: this.smoke, color: [0xf4fafd, 0xd6ecf7], size: 0.16, push: 1.2, rise: 0.4, life: 0.4, grow: 0.6 });
  },

  boulder() {
    const group = new THREE.Group();
    group.add(this.shapes.boulder.clone());
    return group;
  },

  // Orange circle that fills up until something lands in it
  mark(radius) {
    if (!this.markLooks) {
      const look = opacity => new THREE.MeshBasicMaterial({ color: 0xff9a4d, transparent: true, opacity, depthWrite: false });
      this.markLooks = [look(0.42), look(0.95)];
      this.markShapes = [new THREE.CircleGeometry(1, 32), new THREE.RingGeometry(0.93, 1, 40)].map(s => s.rotateX(-Math.PI / 2));
    }
    const group = new THREE.Group();
    this.markShapes.forEach((shape, i) => group.add(new THREE.Mesh(shape, this.markLooks[i])));
    group.scale.set(radius, 1, radius);
    this.fillMark(group, 0);
    return group;
  },
  fillMark(mark, t) { mark.children[0].scale.setScalar(Math.max(0.01, t)); },

  // Orange fan on the ground: the light of a Mimic Moss will sweep over it
  fan(radius, half) {
    const mark = this.mark(1), group = new THREE.Group(), shape = (inner, outer) => new THREE.RingGeometry(inner, outer, 24, 1, -half - Math.PI / 2, half * 2).rotateX(-Math.PI / 2);
    group.add(new THREE.Mesh(shape(0.01, 1), mark.children[0].material), new THREE.Mesh(shape(0.01, 1), mark.children[0].material), new THREE.Mesh(shape(0.97, 1), mark.children[1].material));
    [-1, 1].forEach(s => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.01, 1).translate(0, 0, 0.5), mark.children[1].material);
      side.rotation.y = half * s;
      group.add(side);
    });
    group.scale.set(radius, 1, radius);
    this.fillMark(group, 0);
    return group;
  },
  // The bright orange light itself, one step long. Stretch it to where it stops
  ray() {
    const group = new THREE.Group();
    [[0.12, 0xfff2d8, 1], [0.34, 0xff9a3a, 0.5], [0.62, 0xff7a1a, 0.28]].forEach(([thick, color, opacity]) =>
      group.add(new THREE.Mesh(new THREE.BoxGeometry(thick, thick, 1).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1 }))));
    return group;
  },
  leaf(at) { this.burst({ x: at.x, y: 1.3, z: at.z }, 1, { color: [0x86ac4e, 0x6f9440], size: 0.09, push: 0.7, life: 0.9, fall: 2, spread: 0.3 }); },
  // The disguise is gone: moss flies everywhere
  unmask(at) {
    this.burst({ x: at.x, y: 1.1, z: at.z }, 18, { color: [0x86ac4e, 0x6f9440, 0xa4c860, 0xbfe6ee], size: 0.14, push: 3.6, lift: 3, life: 0.7, fall: 8, spread: 0.4 });
    this.pop('purple', { x: at.x, y: 1.1, z: at.z }, 3.2, 0.3);
    this.wave(at.x, at.z, 2, 0xa4c860, 0.4);
  },

  // A ball of ice breaks on the ground: big pieces, small pieces and snow
  shatter(x, z, radius) {
    const at = { x, y: 0.4, z };
    this.burst(at, 16, { color: [0x84c8e4, 0xb9e4f4, 0x62aecf, 0xffffff], size: 0.2, push: 5, lift: 4, life: 0.75, fall: 12, spread: 0.3 });
    this.burst(at, 14, { color: [0xffffff, 0xcdefff], size: 0.09, push: 6.5, lift: 3, life: 0.55, fall: 9, spread: 0.3 });
    this.burst(at, 6, { from: this.smoke, color: [0xf2f6ff], size: 0.3, push: 2, life: 0.45, grow: 0.8 });
    this.wave(x, z, radius * 1.1, 0xe6f7ff, 0.35);
    this.shake = 0.18;
  },

  // Puff's wind: snow and streaks that race away from him in a wide fan
  wind(x, z, way) {
    for (let i = 0; i < 7; i++) {
      const a = way + (Math.random() - 0.5) * 1.1, dir = [Math.sin(a), Math.cos(a)], far = 0.8 + Math.random() * 5;
      this.bit(i % 2 ? this.shards : this.smoke, { x: x + dir[0] * far, y: 0.5 + Math.random() * 1.1, z: z + dir[1] * far },
        { color: i % 3 ? 0xffffff : 0xcdeaf8, size: i % 2 ? 0.08 : 0.2, life: 0.55, way: dir, push: 15, spread: 0.3 });
    }
  },

  // Mud flies in all directions when a Mudhopper lands
  splash(x, z, radius) {
    const at = { x, y: 0.25, z }, mud = [0x94683f, 0x7d5533, 0xa87c50];
    this.burst(at, 18, { color: mud, size: 0.14, push: 4.2, lift: 4.2, life: 0.65, fall: 12, spread: 0.3 });
    this.burst(at, 5, { from: this.smoke, color: [0x8d6c48, 0x735539], size: 0.24, push: 2, life: 0.4, grow: 0.7 });
    this.wave(x, z, radius * 1.1, 0xb98d5e, 0.35);
  },

  // A big mud bubble with an orange glow. It rolls over the ground
  bubble() {
    if (!this.bubbleShape) {
      const p = Models.part(17).add(Models.ball(0.78, 1), 0xa0713f, { rough: 0.1, vary: 0.16 });
      for (let i = 0; i < 7; i++) p.add(Models.ball(0.2, 0), i % 2 ? 0x7d5533 : 0xc08f58, { at: [Math.sin(i * 2.4) * 0.66, Math.cos(i * 1.7) * 0.6, Math.cos(i * 2.4) * 0.6], vary: 0.1 });
      this.bubbleShape = p.mesh(Models.solid);
    }
    const group = new THREE.Group();
    group.add(this.bubbleShape.clone());
    this.glow('orange', 3.4, group);
    return group;
  },

  // Mottle's sticky tongue, one step long with a round tip. Stretch it with reachOut
  tongue() {
    const group = new THREE.Group(), pink = new THREE.MeshBasicMaterial({ color: 0xe2678f }), pale = new THREE.MeshBasicMaterial({ color: 0xff9db8 });
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 1).translate(0, 0, 0.5), pink), tip = new THREE.Group();
    tip.add(new THREE.Mesh(Models.ball(0.27, 1), pale));
    this.glow('orange', 1.6, tip);
    group.add(band, tip);
    return group;
  },
  reachOut(tongue, far) {
    tongue.children[0].scale.z = Math.max(0.01, far);
    tongue.children[1].position.z = far;
  },
  // Mottle or a copy appears or is gone: green and purple smoke
  trick(at) {
    this.burst({ x: at.x, y: 1, z: at.z }, 12, { from: this.smoke, color: [0x62b455, 0x35a08c, 0xa06be0], size: 0.34, push: 1.9, life: 0.55, grow: 0.7, spread: 0.5 });
    this.burst({ x: at.x, y: 1.2, z: at.z }, 8, { color: [0x86ac4e, 0x35a08c, 0xc77dff], size: 0.11, push: 3.2, lift: 2.4, life: 0.6, fall: 6, spread: 0.4 });
  },

  // A green spore in an orange light that says: danger
  spore() {
    if (!this.sporeShape) this.sporeShape = Models.part(16).add(Models.ball(0.2, 1), 0x7dff9a, { rough: 0.16, vary: 0.14 }).add(Models.ball(0.09, 0), 0xe4ffe0, { at: [-0.07, 0.12, 0.07] }).mesh(Models.bright);
    const group = new THREE.Group();
    group.add(this.sporeShape.clone());
    this.glow('orange', 1.5, group);
    return group;
  },
  popSpore(at) {
    this.burst(at, 9, { color: [0x7dff9a, 0xc8ffd0, 0x4fd67a], size: 0.085, push: 2.6, lift: 1, life: 0.45, fall: 3 });
    this.pop('green', at, 1.7, 0.22);
  },

  // Pieces of ice armour fly off. all: the last piece breaks
  breakIce(f, all) {
    const p = f.model.position, size = f.stats.size;
    this.burst({ x: p.x, y: 0.9 * size, z: p.z }, all ? 30 : 9, { color: [0xffffff, 0xb9e4f4, 0x84c8e4, 0x62aecf], size: all ? 0.2 : 0.15, push: all ? 5 : 3.4, lift: all ? 4 : 2.6, life: all ? 0.9 : 0.6, fall: 10, spread: 0.4 });
    if (all) { this.wave(p.x, p.z, 3.2, 0xb9e4f4, 0.5); this.pop('white', { x: p.x, y: 1.2, z: p.z }, 4, 0.3); this.shake = 0.3; }
  },

  // Ice dust behind skates, sliding feet and sliding blocks
  dust(x, z, size = 0.07) {
    this.bit(this.shards, { x, y: 0.12, z }, { color: Math.random() < 0.5 ? 0xffffff : 0xbfeaff, size, life: 0.35, spread: 0.15, push: 0.8, rise: 0.9, fall: 4 });
  },
  chips(x, z) {
    this.burst({ x, y: 0.5, z }, 14, { color: [0xffffff, 0x9adcf7, 0x74c4ea], size: 0.12, push: 3, lift: 2.5, life: 0.5, fall: 10 });
  },

  // Orange warning ring with cracks that spread until the roots come out
  trap(x, z) {
    const group = new THREE.Group(), ring = this.shapes.ring.clone(), cracks = this.shapes.cracks.clone();
    group.position.set(x, 0.1, z);
    cracks.position.y = 0.02;
    cracks.rotation.y = x + z;
    group.add(ring, cracks);
    group.userData = { ring, cracks };
    return group;
  },
  growTrap(mesh, t) {
    const { ring, cracks } = mesh.userData;
    ring.scale.setScalar(1 + Math.sin(t * 22) * 0.03);
    cracks.scale.setScalar(Math.max(0.01, 1.15 * Math.min(1, t * 1.15)));
  },

  // Roots burst out, stay for this long, then sink back
  sprout(x, z, time) {
    const roots = this.shapes.roots.clone();
    roots.position.set(x, 0, z);
    this.add(roots, time, t => {
      const s = t * time, up = Math.min(1, s / 0.14), down = Math.min(1, (time - s) / 0.25);
      roots.scale.set(0.85 + up * 0.15, Math.max(0.01, up * down * (1 + Math.sin(s * 16) * 0.05)), 0.85 + up * 0.15);
      roots.rotation.y = s * 0.25;
    });
    this.burst({ x, y: 0.2, z }, 10, { color: [0x6f5544, 0xa0907f, 0xdfe7f5], size: 0.11, push: 2.2, lift: 4, life: 0.55, fall: 12 });
  },

  // A beaten enemy turns into purple smoke. The eyes fade last.
  vanish(f) {
    const p = f.model.position, size = f.stats.size, way = f.model.rotation.y, low = f.type === 'hulk' || f.type === 'lump';
    const eyes = new THREE.Vector3();
    f.limbs[low ? 'torso' : 'head'].getWorldPosition(eyes);
    const big = f.stats.boss ? 2 : 1;
    for (let i = 0; i < 12 * big; i++) {
      this.bit(this.smoke, { x: p.x, y: 0.7 * size, z: p.z }, { color: [0x7a4cb0, 0xa06be0, 0x5b3a80][i % 3], size: 0.27 * size,
        life: 0.45 + Math.random() * 0.35, spread: 0.4 * size, push: 1.5, rise: 0.5 + Math.random(), grow: 0.6 });
    }
    this.burst({ x: p.x, y: 0.8 * size, z: p.z }, 6 * big, { color: [0xc77dff, 0xe9c8ff], size: 0.09, push: 3, lift: 2, life: 0.5, fall: 5 });
    const pair = new THREE.Group(), y = low ? 0.76 : 0.28, out = low ? 0.7 : 0.5;
    [-1, 1].forEach(s => {
      const eye = new THREE.Mesh(this.eyeShape || (this.eyeShape = Models.ball(0.13, 1)), this.eyeLook || (this.eyeLook = new THREE.MeshBasicMaterial({ color: 0xd488ff })));
      eye.position.set(0.19 * s, 0, 0);
      eye.scale.set(1.3, 0.8, 0.6);
      eye.add(this.glow('purple', 0.6));
      pair.add(eye);
    });
    pair.position.set(eyes.x + Math.sin(way) * out * size, eyes.y + y * size, eyes.z + Math.cos(way) * out * size);
    pair.rotation.y = way;
    this.add(pair, 1.05, t => {
      pair.position.y += 0.004;
      pair.scale.set(size, size * Math.max(0.01, t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4), size);       // they close slowly
    });
  },

  shieldBreak(at) {
    this.burst({ x: at.x, y: 1.5, z: at.z }, 24, { color: [0xc77dff, 0xe9c8ff, 0x8f4fd0], size: 0.14, push: 5, lift: 3, life: 0.6, fall: 8 });
  },

  // ---------- world ----------

  // Flame inside a lantern
  flame(x, y, z) {
    const flame = new THREE.Group();
    flame.add(Models.part(4).add(new THREE.ConeGeometry(0.17, 0.5, 5), 0xff8a2a, { at: [0, 0.08, 0], vary: 0.12 })
      .add(new THREE.ConeGeometry(0.1, 0.32, 5), 0xffe79a, { at: [0, 0.02, 0.08], vary: 0.04 }).mesh(Models.bright));
    this.glow('warm', 2, flame);
    flame.position.set(x, y, z);
    flame.userData = { time: 0, wait: 0 };
    return flame;
  },
  burn(flame, dt) {
    const d = flame.userData;
    d.time += dt;
    const jump = d.time < 0.35 ? Math.sin(d.time / 0.35 * Math.PI) * 0.9 : 0;             // leaps up when lit
    flame.scale.set(1 + jump * 0.3, Math.min(1, d.time / 0.12) + jump + Math.sin(d.time * 13) * 0.08, 1 + jump * 0.3);
    if ((d.wait -= dt) > 0) return;
    d.wait = d.time < 0.5 ? 0.05 : 0.45;
    this.bit(this.shards, flame.position, { color: Math.random() < 0.5 ? 0xff9a3a : 0xffd27a, size: 0.055, life: 1.1, spread: 0.18, push: 0.35, rise: 1.1 });
  },

  // Rays behind the crystal piece
  shine(piece) {
    const rays = new THREE.Sprite(this.rays);
    rays.scale.set(3.6, 3.6 / 1.6, 1);                   // the piece itself is stretched
    piece.add(rays);
    this.glow('blue', 1.9, piece);
  },
  pickUp(at) {
    this.wave(at.x, at.z, 2.6, 0x35b8ff, 0.7);
    this.pop('white', at, 4, 0.4);
    for (let i = 0; i < 32; i++) {                       // circle of sparkles
      const a = i / 16 * Math.PI, way = [Math.sin(a), Math.cos(a)];
      this.bit(this.shards, { x: at.x + way[0] * 0.6, y: 0.5, z: at.z + way[1] * 0.6 },
        { color: [0x4cc8ff, 0x9beaff, 0xffffff][i % 3], size: 0.12, life: 1 + Math.random() * 0.6, way, push: i < 16 ? 1.3 : 0.5, rise: i < 16 ? 0.7 : 1.8 });
    }
  },

  // ---------- every frame ----------

  update(dt, scene) {
    if (scene !== this.scene) {                          // new area: start clean
      this.live.forEach(l => l.object.parent && l.object.parent.remove(l.object));
      this.live = [];
      this.shards.bits = [];
      this.smoke.bits = [];
      this.shake = 0;
      this.scene = scene;
      scene.add(this.shards.mesh, this.smoke.mesh);
    }
    this.moveBits(this.shards, dt);
    this.moveBits(this.smoke, dt);
    this.rays.rotation += dt * 0.5;
    this.shake = Math.max(0, this.shake - dt);
    this.live = this.live.filter(l => {
      l.time -= dt;
      if (l.time > 0) { l.move(1 - l.time / l.max); return true; }
      scene.remove(l.object);
      return false;
    });
  },

  // Small screen shake after a slam
  moveCamera(camera) {
    if (!this.shake || this.calm) return;
    const much = this.shake / 0.3 * 0.16;
    camera.position.x += Math.sin(this.shake * 90) * much;
    camera.position.y += Math.cos(this.shake * 75) * much;
  }
};