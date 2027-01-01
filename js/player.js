// Pip: movement and animation (his model is in models.js)
const Player = {
  speed: 5.5,
  radius: 0.5,
  castTime: 0,        // seconds left of raising the wand
  create(scene) {
    const { model, limbs } = Models.pip();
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
  update(dt, move) {
    const p = this.model.position;
    const amount = Math.hypot(move.x, move.z);
    if (amount > 0.05) {
      p.x += move.x * this.speed * dt;
      p.z += move.z * this.speed * dt;
      this.model.rotation.y = Math.atan2(move.x, move.z);
      this.walk += dt * 12;
    }
    this.area.obstacles.forEach(o => {       // slide around solid things
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), min = o.r + this.radius;
      if (d < min && d > 0) { p.x = o.x + dx / d * min; p.z = o.z + dz / d * min; }
    });
    this.area.clamp(p, true);
    this.animate(dt, amount > 0.05 ? 1 : 0);
  },
  animate(dt, walking) {
    const l = this.limbs, blend = Math.min(1, dt * 12);
    this.time += dt;
    this.castTime -= dt;
    this.stride += (walking - this.stride) * blend;       // ease in and out of walking
    const s = this.stride, swing = Math.sin(this.walk) * s, breathe = Math.sin(this.time * 2.2);

    this.model.position.y = Math.abs(Math.sin(this.walk)) * 0.12 * s;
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