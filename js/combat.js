// Wand attacks (Spark and Flash), hearts and enemy behaviour
const Combat = {
  active: false,
  maxHearts: 3,
  holdTime: 0.6,      // seconds to charge a Flash
  flashWait: 4,       // Flash recharge in seconds
  flashRadius: 4,
  foes: [],
  bolts: [],
  shots: [],          // pinecones fired by enemies
  traps: [],          // root traps on the ground
  rooted: -9,         // seconds Pip is stuck for

  init() {
    this.button = document.getElementById('attack');
    this.hud = document.getElementById('hud');
    this.hearts = document.getElementById('hearts');
    this.foe = document.getElementById('foe');
    this.message = document.getElementById('message');

    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1, 32),
      new THREE.MeshBasicMaterial({ color: 0x9beaff, transparent: true, side: THREE.DoubleSide }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;

    // small ring under whatever the next Spark will hit
    this.aimRing = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.85, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    this.aimRing.rotation.x = -Math.PI / 2;

    // roots that hold Pip
    this.roots = new THREE.Group();
    const rootMat = new THREE.MeshLambertMaterial({ color: 0x9a6a45, flatShading: true });
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      const r = new THREE.Mesh(new THREE.ConeGeometry(0.13, 1.1, 5), rootMat);
      r.position.set(Math.sin(a) * 0.65, 0.5, Math.cos(a) * 0.65);
      r.rotation.set(-Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4);
      this.roots.add(r);
    }

    this.button.addEventListener('pointerdown', e => {
      e.preventDefault();
      this.button.setPointerCapture(e.pointerId);
      this.press();
    });
    this.button.addEventListener('pointerup', () => this.release());
    this.button.addEventListener('pointercancel', () => { this.held = null; });
    this.button.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('keydown', e => { if (e.key.toLowerCase() === 'j' && !e.repeat) this.press(); });
    addEventListener('keyup', e => { if (e.key.toLowerCase() === 'j') this.release(); });
  },

  // spawns: [[type, x, z], ...]
  start({ scene, area, spawns, onClear, onKnockout }) {
    this.stop();
    Object.assign(this, { scene, area, spawns, onClear, onKnockout, active: true });
    scene.add(this.ring, this.aimRing, this.roots);
    this.roots.visible = this.aimRing.visible = false;
    this.hud.hidden = false;
    this.button.hidden = false;
    this.health = this.maxHearts;
    this.safe = 1; this.cooldown = 0; this.flashReady = 0; this.held = null;
    this.foes = spawns.map(([type, x, z]) => Enemies.create(type, x, z));
    this.foes.forEach(f => scene.add(f.model));
    this.drawHud();
  },

  stop() {
    this.active = false;
    if (!this.scene) return;
    this.foes.forEach(f => this.scene.remove(f.model));
    this.bolts.forEach(b => this.scene.remove(b.mesh));
    this.shots.forEach(s => this.scene.remove(s.mesh));
    this.traps.forEach(t => this.scene.remove(t.mesh));
    this.traps = [];
    this.rooted = -9;
    this.foes = [];
    this.bolts = [];
    this.shots = [];
    this.ring.visible = this.aimRing.visible = this.roots.visible = false;
    this.hud.hidden = true;
    this.button.hidden = true;
    this.message.hidden = true;
    Player.model.visible = true;
  },

  drawHud() {
    this.hearts.textContent = '♥'.repeat(this.health) + '♡'.repeat(this.maxHearts - this.health);
    const first = this.foes[0];
    if (!first) this.foe.textContent = 'All clear';
    else if (this.foes.length === 1) {
      const hp = Math.max(0, first.hp);
      this.foe.textContent = first.stats.name + ' ' + '●'.repeat(hp) + '○'.repeat(first.stats.hp - hp);
    } else this.foe.textContent = 'Enemies left: ' + this.foes.length;
  },

  say(text) {
    this.message.textContent = text;
    this.message.hidden = false;
    this.messageTime = 2;
  },

  press() {
    if (!this.active || Dialogue.open) return;
    this.held = 0;
  },

  release() {
    if (this.held === null || this.held === undefined) return;
    const charged = this.held >= this.holdTime;
    this.held = null;
    if (!this.active || Dialogue.open) return;
    if (charged && this.flashReady <= 0) this.flash();
    else this.spark();
  },

  // Closest enemy first, then the closest lantern or mirror
  aim() {
    const p = Player.model.position;
    const nearest = (list, range) => list
      .filter(v => p.distanceTo(v) < range)
      .sort((a, b) => p.distanceTo(a) - p.distanceTo(b))[0];
    return nearest(this.foes.map(f => f.model.position), 9) ||
      nearest(this.targets().map(t => t.position), 8);
  },

  // things a Spark can switch: lanterns and mirrors
  targets() {
    return this.area.targets ? this.area.targets() : [];
  },

  spark() {
    if (this.cooldown > 0) return;
    this.cooldown = 0.4;
    const pip = Player.model, t = this.aim();
    const dir = new THREE.Vector3(Math.sin(pip.rotation.y), 0, Math.cos(pip.rotation.y));
    if (t) {
      dir.set(t.x - pip.position.x, 0, t.z - pip.position.z).normalize();
      pip.rotation.y = Math.atan2(dir.x, dir.z);
    }
    const bolt = new THREE.Mesh(new THREE.OctahedronGeometry(0.22),
      new THREE.MeshBasicMaterial({ color: 0xbff4ff }));
    bolt.position.set(pip.position.x, 1, pip.position.z);
    this.scene.add(bolt);
    this.bolts.push({ mesh: bolt, dir, life: 0.8 });
  },

  flash() {
    this.flashReady = this.flashWait;
    this.ringTime = 0.35;
    const p = Player.model.position;
    this.ring.position.set(p.x, 0.2, p.z);
    this.ring.visible = true;
    [...this.foes].forEach(f => {
      const e = f.model.position;
      const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
      if (d < this.flashRadius) {
        f.stun = 2; f.windup = 0;
        e.x += dx / d * 1.5; e.z += dz / d * 1.5;
        this.damage(f, 1);
      }
    });
  },

  damage(f, amount) {
    f.hp -= amount;
    f.awake = true;
    if (f.hp <= 0) {
      this.scene.remove(f.model);
      this.foes.splice(this.foes.indexOf(f), 1);
    }
    this.drawHud();
    if (!this.foes.length && this.onClear) {
      const done = this.onClear;
      this.stop();
      done();
    }
  },

  move(f, dt) {
    const e = f.model.position, p = Player.model.position;
    const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz);
    if (d < 11) f.awake = true;
    if (!f.awake) return;
    f.model.rotation.y = Math.atan2(dx, dz);
    f.model.scale.setScalar(f.stats.size);
    f.rest -= dt;
    f.trapWait = (f.trapWait === undefined ? 2 : f.trapWait) - dt;
    if (f.stats.trapper && f.stun <= 0 && d < 8 && f.trapWait <= 0) {
      f.trapWait = 5;
      this.addTrap(p.x, p.z);
    }
    if (f.stun > 0) {
      f.stun -= dt;
      f.model.rotation.z = Math.sin(f.stun * 18) * 0.2;
    } else if (f.stats.shooter) {
      f.model.rotation.z = 0;
      if (f.windup > 0) {                  // grows before it shoots
        f.windup -= dt;
        f.model.scale.setScalar(f.stats.size * 1.3);
        if (f.windup <= 0) { f.rest = 2.2; this.shoot(f, dx / d, dz / d); }
      } else if (d < 10 && f.rest <= 0) {
        f.windup = 0.7;
      } else {                             // keeps its distance
        const way = d > 8 ? 1 : d < 5 ? -1 : 0;
        e.x += dx / d * f.stats.speed * way * dt;
        e.z += dz / d * f.stats.speed * way * dt;
      }
    } else {
      f.model.rotation.z = 0;
      if (f.windup > 0) {                  // grows before it strikes: move away!
        f.windup -= dt;
        f.model.scale.setScalar(f.stats.size * 1.3);
        if (f.windup <= 0) {
          f.rest = 1.2;
          if (d < 1.7 && this.safe <= 0) this.hurt();
        }
      } else if (d < 1.3 && f.rest <= 0) {
        f.windup = 0.55;
      } else if (d > 1.1) {
        e.x += dx / d * f.stats.speed * dt;
        e.z += dz / d * f.stats.speed * dt;
      }
    }
    this.foes.forEach(o => {                // don't stack on each other
      if (o === f) return;
      const ox = e.x - o.model.position.x, oz = e.z - o.model.position.z, od = Math.hypot(ox, oz);
      if (od < 0.9 && od > 0) { e.x += ox / od * dt * 2; e.z += oz / od * dt * 2; }
    });
    this.area.obstacles.forEach(o => {
      const ox = e.x - o.x, oz = e.z - o.z, od = Math.hypot(ox, oz), min = o.r + 0.4;
      if (od < min && od > 0) { e.x = o.x + ox / od * min; e.z = o.z + oz / od * min; }
    });
    this.area.clamp(e, false);
  },

  shoot(f, x, z) {
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.5, 6),
      new THREE.MeshBasicMaterial({ color: 0xffa45c }));
    mesh.position.set(f.model.position.x, 1, f.model.position.z);
    this.scene.add(mesh);
    this.shots.push({ mesh, x, z, life: 1.8 });
  },

  moveShots(dt) {
    const p = Player.model.position;
    for (let i = this.shots.length - 1; i >= 0 && this.active; i--) {
      const s = this.shots[i], at = s.mesh.position;
      at.x += s.x * 7 * dt;
      at.z += s.z * 7 * dt;
      s.life -= dt;
      s.mesh.rotation.x += dt * 10;
      const blocked = this.area.obstacles.some(o => Math.hypot(at.x - o.x, at.z - o.z) < o.r);
      const hit = Math.hypot(at.x - p.x, at.z - p.z) < 0.6;
      if (blocked || hit || s.life <= 0) {
        this.scene.remove(s.mesh);
        this.shots.splice(i, 1);
        if (hit && !blocked && this.safe <= 0) this.hurt();
      }
    }
  },

  addTrap(x, z) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.3, 16),
      new THREE.MeshBasicMaterial({ color: 0xff9a4d, side: THREE.DoubleSide }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.1, z);
    this.scene.add(mesh);
    this.traps.push({ mesh, time: 1.1 });    // warning time before the roots grab
  },

  moveTraps(dt) {
    const p = Player.model.position;
    this.rooted -= dt;
    this.roots.visible = this.rooted > 0;
    this.roots.position.set(p.x, 0, p.z);
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const t = this.traps[i];
      t.time -= dt;
      t.mesh.rotation.z += dt * 4;
      if (t.time > 0) continue;
      if (Math.hypot(p.x - t.mesh.position.x, p.z - t.mesh.position.z) < 1.3 && this.rooted < -2) {
        this.rooted = 1.5;
        this.say('Roots grabbed Pip!');
      }
      this.scene.remove(t.mesh);
      this.traps.splice(i, 1);
    }
  },

  hurt() {
    this.health--;
    this.safe = 1.2;
    this.drawHud();
    if (this.health <= 0) {
      this.onKnockout();
      this.say('Pip was knocked out. Try again!');
    }
  },

  update(dt) {
    if (this.messageTime > 0 && (this.messageTime -= dt) <= 0) this.message.hidden = true;
    if (!this.active || Dialogue.open) return;

    this.cooldown -= dt; this.flashReady -= dt; this.safe -= dt;
    if (this.held !== null) this.held += dt;
    const ready = this.held >= this.holdTime && this.flashReady <= 0;
    this.button.classList.toggle('charged', ready);
    this.button.textContent = ready ? 'Flash!' : 'Spark';
    this.button.style.opacity = this.flashReady > 0 ? 0.75 : 1;

    this.foes.forEach(f => this.move(f, dt));
    this.moveShots(dt);
    this.moveTraps(dt);
    if (!this.active) return;
    const aimed = this.aim();
    this.aimRing.visible = !!aimed;
    if (aimed) this.aimRing.position.set(aimed.x, 0.12, aimed.z);

    for (let i = this.bolts.length - 1; i >= 0 && this.active; i--) {
      const b = this.bolts[i], at = b.mesh.position;
      at.addScaledVector(b.dir, 14 * dt);
      b.life -= dt;
      const near = v => Math.hypot(at.x - v.x, at.z - v.z) < 0.7;
      const foe = this.foes.find(f => near(f.model.position));
      const target = this.targets().find(t => near(t.position));
      if (foe || target || b.life <= 0) {
        this.scene.remove(b.mesh);
        this.bolts.splice(i, 1);
        if (foe) this.damage(foe, 1);
        else if (target) this.area.hit(target);
      }
    }

    if (this.ring.visible) {
      this.ringTime -= dt;
      const t = 1 - Math.max(0, this.ringTime) / 0.35;
      this.ring.scale.setScalar(t * this.flashRadius);
      this.ring.material.opacity = 1 - t;
      if (this.ringTime <= 0) this.ring.visible = false;
    }
    if (this.active) Player.model.visible = this.safe <= 0 || Math.floor(this.safe * 10) % 2 === 0;
  }
};