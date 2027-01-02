// Pip: movement and animation (his model is in models.js)
const Player = {
  speed: 5.5,
  radius: 0.5,
  sink: 0,            // 0 = firm ground, 1 = in deep mud, where he is slower
  lift: 0,            // how high he stands, for wooden paths and mud
  shove: 0,           // seconds left of being pushed back by a snowball
  slide: { x: 0, z: 0 },      // how fast he is moving right now
  castTime: 0,        // seconds left of raising the wand
  create(scene) {
    const { model, limbs } = Models.pip();
    model.scale.setScalar(Models.fuzzlekinSize);
    model.position.set(0, 0, 12.5);      // south gate
    model.rotation.y = Math.PI;          // facing the village
    scene.add(model);
    this.model = model;
    this.limbs = limbs;
    this.area = World;                   // village or forest
    this.walk = this.time = this.stride = 0;
  },
  giveWand() {
    const wand = Models.wand();
    wand.position.set(-0.17, -0.37, 0.16);
    wand.rotation.x = 0.35;
    this.limbs.armRight.add(wand);
    this.hasWand = true;
  },
  // Knocked back: a short hop on snow, a long slide on ice
  knock(x, z) {
    this.slide.x = x * 7;
    this.slide.z = z * 7;
    this.shove = 0.35;
  },
  update(dt, move) {
    const p = this.model.position;
    const amount = Math.hypot(move.x, move.z), v = this.slide;
    const onIce = this.area.onIce && this.area.onIce(p.x, p.z);
    const grip = onIce ? 1 - Math.exp(-dt * (amount > 0.05 ? 2.6 : 1.5)) : this.shove > 0 ? 1 - Math.exp(-dt * 7) : 1;      // on ice he speeds up and stops slowly
    this.shove -= dt;
    const mud = this.area.inMud && this.area.inMud(p.x, p.z), wood = !mud && this.area.planks && this.area.onPlank(p.x, p.z);
    this.sink += ((mud ? 1 : 0) - this.sink) * Math.min(1, dt * 9);
    this.lift += ((mud ? -0.17 : wood ? 0.15 : 0) - this.lift) * Math.min(1, dt * 12);
    const pace = this.speed * (1 - 0.45 * this.sink);
    v.x += (move.x * pace - v.x) * grip;
    v.z += (move.z * pace - v.z) * grip;
    if (mud && amount > 0.05 && (this.squelch = (this.squelch || 0) - dt) <= 0) {
      this.squelch = 0.34;
      Effects.burst({ x: p.x, y: 0.15, z: p.z }, 4, { color: [0x735539, 0x57402c, 0x8d6c48], size: 0.08, push: 1.3, lift: 1.8, life: 0.4, fall: 8 });
      Sound.play('squelch');
    }
    if (Math.hypot(v.x, v.z) < 0.15 && amount <= 0.05) v.x = v.z = 0;
    p.x += v.x * dt;
    p.z += v.z * dt;
    const fromX = p.x, fromZ = p.z;
    if (onIce && Math.hypot(v.x - move.x * this.speed, v.z - move.z * this.speed) > 2.5 && Math.random() < dt * 30) Effects.dust(p.x, p.z);
    if (this.area.push) this.area.push(p, move, dt);
    if (amount > 0.05) {
      this.model.rotation.y = Math.atan2(move.x, move.z);
      this.walk += dt * 14;
    }
    this.area.obstacles.forEach(o => {       // slide around solid things
      if (o.half) {                          // square ice block
        const dx = p.x - o.x, dz = p.z - o.z, min = o.half + this.radius * 0.8;
        if (Math.abs(dx) >= min || Math.abs(dz) >= min) return;
        if (Math.abs(dx) > Math.abs(dz)) p.x = o.x + Math.sign(dx) * min; else p.z = o.z + (Math.sign(dz) || 1) * min;
        return;
      }
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), min = o.r + this.radius;
      if (d < min && d > 0) { p.x = o.x + dx / d * min; p.z = o.z + dz / d * min; }
    });
    this.area.clamp(p, true);
    if (dt && Math.abs(p.x - fromX) > 0.001) v.x *= 0.5;      // bumping into things stops the slide
    if (dt && Math.abs(p.z - fromZ) > 0.001) v.z *= 0.5;
    this.animate(dt, amount > 0.05 ? 1 : 0);
  },
  animate(dt, walking) {
    const l = this.limbs, blend = Math.min(1, dt * 12);
    this.time += dt;
    this.castTime -= dt;
    this.stride += (walking - this.stride) * blend;       // ease in and out of walking
    const s = this.stride, swing = Math.sin(this.walk) * s, breathe = Math.sin(this.time * 2.2);

    this.model.position.y = this.lift + Math.abs(Math.sin(this.walk)) * 0.12 * s;
    l.footLeft.position.z = 0.04 + swing * 0.22;
    l.footRight.position.z = 0.04 - swing * 0.22;
    l.footLeft.rotation.x = -swing * 0.6;
    l.footRight.rotation.x = swing * 0.6;
    l.armLeft.rotation.x = -swing * 0.8;
    const raise = this.castTime > 0 ? -1.5 : this.hasWand ? -0.25 + swing * 0.25 : swing * 0.8;
    l.armRight.rotation.x += (raise - l.armRight.rotation.x) * Math.min(1, dt * 30);
    l.body.rotation.z = swing * 0.06;
    l.body.scale.y = 1 + breathe * 0.012 * (1 - s);
    l.head.position.y = 1.02 + breathe * 0.012 * (1 - s) + Math.abs(swing) * 0.02;
    l.head.rotation.z = -swing * 0.05;
    l.scarfBack.rotation.x = 0.12 + s * (0.5 + Math.sin(this.walk * 1.3) * 0.18);     // flies behind him
    l.scarfFront.rotation.x = -0.08 + Math.sin(this.walk) * 0.15 * s;
    l.eyes.scale.y = this.time % 3.6 < 0.12 ? 0.1 : 1;    // blink
  }
};