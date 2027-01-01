// Wand attacks (Spark and Flash), hearts and the first Shadowfelon
const Combat = {
  active: false,
  maxHearts: 3,
  maxHp: 6,
  holdTime: 0.6,      // seconds to charge a Flash
  flashWait: 4,       // Flash recharge in seconds
  flashRadius: 4,

  init(scene, onWin) {
    this.scene = scene;
    this.onWin = onWin;
    this.button = document.getElementById('attack');
    this.hud = document.getElementById('hud');
    this.hearts = document.getElementById('hearts');
    this.foe = document.getElementById('foe');
    this.message = document.getElementById('message');
    this.bolts = [];
    this.makeEnemy();

    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1, 32),
      new THREE.MeshBasicMaterial({ color: 0x9beaff, transparent: true, side: THREE.DoubleSide }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    scene.add(this.ring);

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

  makeEnemy() {
    const g = new THREE.Group();
    this.skin = new THREE.MeshLambertMaterial({ color: 0x35294a, flatShading: true });
    const cloak = new THREE.MeshLambertMaterial({ color: 0x6b2f78, flatShading: true });
    const eye = new THREE.MeshBasicMaterial({ color: 0xd98cff });
    const add = (geo, mat, x, y, z) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    add(new THREE.IcosahedronGeometry(0.5, 1), this.skin, 0, 0.55, 0);
    add(new THREE.IcosahedronGeometry(0.48, 1), this.skin, 0, 1.25, 0);
    add(new THREE.ConeGeometry(0.55, 0.35, 7), cloak, 0, 0.9, 0);
    [-1, 1].forEach(s => {
      add(new THREE.ConeGeometry(0.17, 0.45, 4), this.skin, 0.3 * s, 1.75, 0).rotation.z = -0.3 * s;
      add(new THREE.IcosahedronGeometry(0.1, 0), eye, 0.18 * s, 1.3, 0.43);
    });
    g.visible = false;
    this.scene.add(g);
    this.enemy = g;
  },

  start() {
    this.active = true;
    this.hud.hidden = false;
    this.button.hidden = false;
    this.reset();
  },

  reset() {
    this.health = this.maxHearts;
    this.hp = this.maxHp;
    this.stun = 0; this.windup = 0; this.rest = 1;
    this.safe = 1; this.cooldown = 0; this.flashReady = 0; this.held = null;
    this.enemy.position.set(0, 0, -10);
    this.enemy.visible = true;
    this.clearBolts();
    this.drawHud();
  },

  drawHud() {
    this.hearts.textContent = '♥'.repeat(this.health) + '♡'.repeat(this.maxHearts - this.health);
    this.foe.textContent = 'Shadowfelon ' + '●'.repeat(Math.max(0, this.hp)) + '○'.repeat(this.maxHp - Math.max(0, this.hp));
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

  spark() {
    if (this.cooldown > 0) return;
    this.cooldown = 0.45;
    const pip = Player.model, e = this.enemy.position;
    const dir = new THREE.Vector3(Math.sin(pip.rotation.y), 0, Math.cos(pip.rotation.y));
    if (pip.position.distanceTo(e) < 10) {            // auto-aim
      dir.set(e.x - pip.position.x, 0, e.z - pip.position.z).normalize();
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
    this.ring.position.set(Player.model.position.x, 0.2, Player.model.position.z);
    this.ring.visible = true;
    const e = this.enemy.position, p = Player.model.position;
    const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
    if (d < this.flashRadius) {
      this.stun = 2; this.windup = 0;
      e.x += dx / d * 1.5; e.z += dz / d * 1.5;
      this.damage(1);
    }
  },

  damage(amount) {
    this.hp -= amount;
    this.drawHud();
    if (this.hp <= 0) this.win();
  },

  clearBolts() {
    this.bolts.forEach(b => this.scene.remove(b.mesh));
    this.bolts = [];
  },

  win() {
    this.active = false;
    this.enemy.visible = false;
    this.hud.hidden = true;
    this.button.hidden = true;
    this.ring.visible = false;
    this.message.hidden = true;
    Player.model.visible = true;
    this.clearBolts();
    this.onWin();
  },

  moveEnemy(dt) {
    const e = this.enemy.position, p = Player.model.position;
    const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz);
    this.enemy.rotation.y = Math.atan2(dx, dz);
    this.enemy.scale.setScalar(1);
    this.rest -= dt;
    if (this.stun > 0) {
      this.stun -= dt;
      this.enemy.rotation.z = Math.sin(this.stun * 18) * 0.2;
    } else {
      this.enemy.rotation.z = 0;
      if (this.windup > 0) {                  // grows before it strikes: move away!
        this.windup -= dt;
        this.enemy.scale.setScalar(1.3);
        if (this.windup <= 0) {
          this.rest = 1.2;
          if (d < 1.7 && this.safe <= 0) this.hurt();
        }
      } else if (d < 1.3 && this.rest <= 0) {
        this.windup = 0.55;
      } else if (d > 1.1) {
        e.x += dx / d * 2.4 * dt;
        e.z += dz / d * 2.4 * dt;
      }
    }
    World.obstacles.forEach(o => {
      const ox = e.x - o.x, oz = e.z - o.z, od = Math.hypot(ox, oz), min = o.r + 0.5;
      if (od < min && od > 0) { e.x = o.x + ox / od * min; e.z = o.z + oz / od * min; }
    });
    const far = Math.hypot(e.x, e.z);
    if (far > World.limit) { e.x *= World.limit / far; e.z *= World.limit / far; }
  },

  hurt() {
    this.health--;
    this.safe = 1.2;
    this.drawHud();
    if (this.health <= 0) {
      Player.model.position.set(0, 0, 6);
      this.reset();
      this.say('Pip was knocked out. Try again!');
    }
  },

  update(dt) {
    if (this.messageTime > 0 && (this.messageTime -= dt) <= 0) this.message.hidden = true;
    if (!this.active || Dialogue.open) return;

    this.cooldown -= dt; this.flashReady -= dt; this.safe -= dt;
    if (this.held !== null) this.held += dt;
    this.button.classList.toggle('charged', this.held >= this.holdTime && this.flashReady <= 0);
    this.button.textContent = this.held >= this.holdTime && this.flashReady <= 0 ? 'Flash!' : 'Spark';
    this.button.style.opacity = this.flashReady > 0 ? 0.75 : 1;

    this.moveEnemy(dt);

    for (let i = this.bolts.length - 1; i >= 0 && this.active; i--) {
      const b = this.bolts[i];
      b.mesh.position.addScaledVector(b.dir, 14 * dt);
      b.life -= dt;
      const hit = Math.hypot(b.mesh.position.x - this.enemy.position.x,
                             b.mesh.position.z - this.enemy.position.z) < 0.7;
      if (hit || b.life <= 0) {
        this.scene.remove(b.mesh);
        this.bolts.splice(i, 1);
        if (hit) this.damage(1);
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