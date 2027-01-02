// Wand attacks (Spark and Flash), hearts and enemy behaviour
const Combat = {
  active: false,
  maxHearts: 3,
  holdTime: 0.6,      // seconds to charge a Flash
  flashWait: 4,       // Flash recharge in seconds
  flashRadius: 4,
  clearTime: 4,       // seconds a Mist Wisp stays without its cloud
  foes: [],
  bolts: [],
  shots: [],          // pinecones fired by enemies
  traps: [],          // root traps on the ground
  spores: [],         // green spores that float after Pip
  bubbles: [],        // mud bubbles from Bog Belly
  balls: [],          // ice thrown by Ice Lump
  hotSpikes: new THREE.Color(0xff9a4d),
  coldSpikes: new THREE.Color(0x8fd4f2),
  hotGlow: new THREE.Color(0xb8480a),
  coldGlow: new THREE.Color(0x2a6484),
  ballReach: 1.5,     // how wide they shatter
  rooted: -9,         // seconds Pip is stuck for

  init() {
    this.button = document.getElementById('attack');
    this.hud = document.getElementById('hud');
    this.hearts = document.getElementById('hearts');
    this.foe = document.getElementById('foe');
    this.message = document.getElementById('message');
    this.bossBar = document.getElementById('boss');
    this.bossName = document.getElementById('boss-name');
    this.bossFill = document.getElementById('boss-fill');

    // small ring under whatever the next Spark will hit
    this.aimRing = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.85, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    this.aimRing.rotation.x = -Math.PI / 2;

    // fills up under Stump Hulk before he slams the ground
    this.slamRing = new THREE.Mesh(
      new THREE.CircleGeometry(1, 32),
      new THREE.MeshBasicMaterial({ color: 0xff9a4d, transparent: true, opacity: 0.45 }));
    this.slamRing.rotation.x = -Math.PI / 2;
    this.slamEdge = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1, 40),
      new THREE.MeshBasicMaterial({ color: 0xff9a4d }));
    this.slamEdge.rotation.x = -Math.PI / 2;

    // protects Snag while his helpers are alive
    this.shield = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.9, 1),
      new THREE.MeshBasicMaterial({ color: 0xc77dff, transparent: true, opacity: 0.35, wireframe: true }));

    this.button.addEventListener('pointerdown', e => {
      e.preventDefault();
      this.button.setPointerCapture(e.pointerId);
      this.button.classList.add('pressed');             // also works while the other thumb is on the joystick
      this.press();
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => this.button.addEventListener(type, () => this.button.classList.remove('pressed')));
    this.button.addEventListener('pointerup', () => this.release());
    this.button.addEventListener('pointercancel', () => { this.held = null; });
    this.button.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('keydown', e => { if (e.key.toLowerCase() === 'j' && !e.repeat) this.press(); });
    addEventListener('keyup', e => { if (e.key.toLowerCase() === 'j') this.release(); });
  },

  // spawns: [[type, x, z], ...]
  start({ scene, area, spawns, onClear, onDown, onKnockout }) {
    this.stop();
    Object.assign(this, { scene, area, spawns, onClear, onDown, onKnockout, active: true });
    scene.add(this.aimRing, this.slamRing, this.slamEdge, this.shield);
    this.slamRing.visible = this.slamEdge.visible = this.shield.visible = false;
    this.aimRing.visible = false;
    this.button.classList.remove('pressed', 'charging', 'charged', 'waiting');
    this.button.style.setProperty('--flash', 1);
    this.hud.hidden = false;
    this.button.hidden = false;
    this.health = this.maxHearts;
    this.mistHint = this.copyHint = this.bellyHint = this.mimicHint = this.windHint = this.windy = false;
    this.safe = 1; this.cooldown = 0; this.flashReady = 0; this.held = null;
    this.foes = spawns.map(([type, x, z]) => Enemies.create(type, x, z));
    this.foes.forEach(f => scene.add(f.model));
    this.drawHud();
  },

  // Adds an enemy in the middle of a fight
  spawn(type, x, z) {
    const f = Enemies.create(type, x, z);
    f.awake = true;
    this.foes.push(f);
    this.scene.add(f.model);
    this.drawHud();
    return f;
  },

  heal() {
    this.health = this.maxHearts;
    this.drawHud();
  },

  stop() {
    this.active = false;
    if (!this.scene) return;
    this.foes.forEach(f => this.scene.remove(f.model));
    this.bolts.forEach(b => this.scene.remove(b.mesh));
    this.shots.forEach(s => this.scene.remove(s.mesh));
    this.traps.forEach(t => this.scene.remove(t.mesh));
    this.balls.forEach(b => this.scene.remove(b.mesh, b.mark));
    this.foes.forEach(f => this.dropAims(f));
    this.spores.concat(this.bubbles).forEach(s => this.scene.remove(s.mesh));
    this.bubbles = [];
    this.spores = [];
    this.balls = [];
    this.traps = [];
    this.rooted = -9;
    this.foes = [];
    this.bolts = [];
    this.shots = [];
    this.aimRing.visible = false;
    this.slamRing.visible = this.slamEdge.visible = this.shield.visible = false;
    this.bossBar.hidden = true;
    this.hud.hidden = true;
    this.button.hidden = true;
    this.message.hidden = true;
    Player.model.visible = true;
  },

  drawHud() {
    this.hearts.textContent = '♥'.repeat(this.health) + '♡'.repeat(this.maxHearts - this.health);
    const boss = this.foes.find(f => f.stats.boss);
    this.bossBar.hidden = !boss;
    if (boss) {
      this.bossName.textContent = boss.stats.name;
      this.bossFill.style.width = (boss.ice ? boss.ice / boss.stats.ice : Math.max(0, boss.hp) / boss.stats.hp) * 100 + '%';
      this.bossBar.classList.toggle('icy', boss.ice > 0);          // blue bar = ice armour
    }
    const first = this.foes[0];
    if (!first) this.foe.textContent = 'All clear';
    else if (boss) this.foe.textContent = this.foes.length > 1 ? (this.foes.some(f => f.stats.copy) ? 'Copies: ' : 'Helpers: ') + (this.foes.length - 1) : '';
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
    if (!this.active || Dialogue.open || Menu.open) return;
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

  // Closest enemy first, then the closest lantern or mirror. Ice stops the light.
  aim() {
    const p = Player.model.position;
    const nearest = (list, range) => list
      .filter(v => p.distanceTo(v) < range && (!this.area.clear || this.area.clear(p, v)))
      .sort((a, b) => p.distanceTo(a) - p.distanceTo(b))[0];
    return nearest(this.foes.filter(f => !f.shielded && !f.misty && !f.disguised && !(f.air > 0)).map(f => f.model.position).concat(this.spores.map(s => s.at)), 9) ||
      nearest(this.targets().map(t => t.position), 8);
  },

  // things a Spark can switch: lanterns and mirrors. A Mimic Moss looks like a mirror, so he is here too
  targets() {
    const fakes = this.foes.filter(f => f.disguised).map(f => ({ position: f.model.position, fake: f }));
    return (this.area.targets ? this.area.targets() : []).concat(fakes);
  },

  // Nothing else to aim at: the Spark flies at a Mist Wisp, but only goes through its cloud
  nearMist() {
    const p = Player.model.position, f = this.foes.find(o => o.misty && p.distanceTo(o.model.position) < 7);
    return f && f.model.position;
  },

  hintMist() {                                          // once in every level
    if (this.mistHint) return;
    this.mistHint = true;
    this.say('Use Flash to blow the mist away!');
  },

  spark() {
    if (this.cooldown > 0) return;
    this.cooldown = 0.4;
    Sound.play('spark');
    Player.castTime = 0.18;
    const pip = Player.model, t = this.aim() || this.nearMist();
    if (this.nearMist()) this.hintMist();               // also when the Spark goes to a mirror
    const dir = new THREE.Vector3(Math.sin(pip.rotation.y), 0, Math.cos(pip.rotation.y));
    if (t) {
      dir.set(t.x - pip.position.x, 0, t.z - pip.position.z).normalize();
      pip.rotation.y = Math.atan2(dir.x, dir.z);
    }
    const bolt = Effects.projectile('crystal', dir.x, dir.z);
    bolt.position.set(pip.position.x, 1, pip.position.z);
    this.scene.add(bolt);
    this.bolts.push({ mesh: bolt, dir, life: 0.8 });
  },

  flash() {
    this.flashReady = this.flashWait;
    Sound.play('flash');
    Player.castTime = 0.4;
    const p = Player.model.position;
    Effects.flash(p.x, p.z, this.flashRadius);
    this.spores.filter(s => p.distanceTo(s.at) < this.flashRadius).forEach(s => this.popSpore(s));
    this.bubbles.filter(s => p.distanceTo(s.at) < this.flashRadius).forEach(s => this.burst(s));
    [...this.foes].forEach(f => {
      if (!this.active || f.shielded) return;
      const e = f.model.position;
      const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
      if (d < this.flashRadius) {
        if (f.disguised) this.unmask(f);
        if (f.stats.burper) f.gape = Math.max(f.gape, 1.4);      // the light makes him gasp
        const push = f.stats.boss ? 0.4 : 1.5;        // bosses shake it off sooner
        f.stun = f.stats.boss ? 1 : 2; f.windup = 0;
        if (f.stats.misty) {                          // the cloud is gone for a while
          if (f.misty) { Effects.blowMist(e); Sound.play('mistAway'); }
          f.misty = false; f.clear = this.clearTime;
        }
        e.x += dx / d * push; e.z += dz / d * push;
        if (!f.stats.copy) this.damage(f, 1, true);
      }
    });
    this.dropCopies();                                  // the light shows who is real, near or far
  },

  // flashed: Flash cracks ice armour three times as fast
  damage(f, amount, flashed) {
    if (f.shielded) { Sound.play('blocked'); return; }
    if (f.misty || this.closed(f)) return;
    if (f.ice > 0) {                                    // the armour has to go first
      f.ice = Math.max(0, f.ice - amount * (flashed ? 3 : 1));
      f.awake = true;
      f.hitTime = 0.1;
      Effects.breakIce(f, !f.ice);
      Sound.play(f.ice ? 'chip' : 'shatter');
      if (!f.ice) { f.stun = 1.5; f.windup = 0; this.say('His ice is broken!'); }
      this.drawHud();
      return;
    }
    f.hp -= amount;
    f.awake = true;
    if (f.stats.copy) {                                 // the wrong one!
      this.fade(f);
      this.say('That was only a copy!');
      return;
    }
    if (f.stats.licker && f.hp > 0 && this.foes.some(o => o.stats.copy)) { this.dropCopies(); this.say('You found the real Mottle!'); }
    if (f.stats.burper && f.hp <= 0) this.bubbles.slice().forEach(s => this.burst(s));
    f.hitTime = 0.1;
    if (f.stats.helpers) this.callHelpers(f);
    Sound.play(f.hp > 0 ? 'hit' : 'poof');
    if (f.hp <= 0) {
      Effects.vanish(f);
      this.dropAims(f);
      this.scene.remove(f.model);
      this.foes.splice(this.foes.indexOf(f), 1);
    }
    this.drawHud();
    if (f.hp <= 0 && this.onDown) this.onDown(f);
    if (!this.foes.length && this.onClear) {
      const done = this.onClear;
      this.stop();
      done();
    }
  },

  // Bog Belly can only be hurt while his mouth is open
  closed(f) { return f.stats.burper && f.gape <= 0; },

  // Snag and Puff hide behind a shield at 2/3 and 1/3 health until their helpers are beaten
  callHelpers(f) {
    f.calls = f.calls || 0;
    const limit = f.stats.hp * (2 - f.calls) / 3;
    if (f.calls > 1 || f.hp > limit) return;
    f.hp = limit;
    f.calls++;
    f.shielded = true;
    Sound.play('shield');
    f.windup = f.blow = 0;
    const p = f.model.position;
    [-2, 2].forEach(x => { this.spawn(f.stats.helpers, p.x + x, p.z + 1).helper = true; });
    this.say(`Beat the ${Enemies.types[f.stats.helpers].name}s to break his shield!`);
  },

  // Stump Hulk: walks up, then slams the ground
  slam(f, d, step, dt) {
    const reach = 3;
    if (f.windup > 0) {
      f.windup -= dt;
      const at = f.model.position, t = 1 - Math.max(0, f.windup) / 1.2;
      this.slamEdge.position.set(at.x, 0.11, at.z);
      this.slamRing.position.set(at.x, 0.1, at.z);
      this.slamEdge.scale.setScalar(reach);
      this.slamRing.scale.setScalar(Math.max(0.01, t * reach));
      this.slamRing.visible = this.slamEdge.visible = true;
      f.model.scale.setScalar(f.stats.size * (1 + t * 0.2));
      if (f.windup <= 0) {
        f.rest = 1.5;
        Sound.play('slam');
        Effects.slam(f.model.position.x, f.model.position.z, reach);
        if (d < reach && this.safe <= 0) this.hurt();
      }
    } else if (d < 2.6 && f.rest <= 0) { f.windup = 1.2; Sound.play('warn'); }
    else if (d > 1.9) step(1);
  },

  // Puff: breathes in while orange arrows show the way, then blows Pip across the ice. Ice blocks stop the wind
  bluster(f, d, dx, dz, step, dt) {
    const e = f.model.position, p = Player.model.position, calls = f.calls || 0, size = f.model.scale.x;
    f.lanes.forEach(l => { l.visible = false; });
    this.windy = f.windup > 0 || f.blow > 0;            // the spikes turn orange
    if (f.blow > 0) {
      f.blow -= dt;
      f.strike = 0.1;
      const way = Math.atan2(f.wayX, f.wayZ);
      f.model.rotation.y = way;
      Effects.wind(e.x, e.z, way);
      const turn = Math.atan2(dx, dz) - way, aside = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
      if (aside < 0.62 && this.area.clear(e, p)) {
        const x = dx / (d || 1), z = dz / (d || 1);
        Player.slide.x += x * 18 * dt;
        Player.slide.z += z * 18 * dt;
        const ax = p.x - this.area.center(this.area.arena.z), az = p.z - this.area.arena.z, far = Math.hypot(ax, az);
        if (far > this.area.arena.radius - 0.85 && ax * x + az * z > 0.3 * far && this.safe <= 0) {      // blown into the spikes
          f.blow = 0;
          Effects.chips(p.x, p.z);
          Player.knock(-ax / far, -az / far);
          this.hurt();
        }
      }
      if (f.blow <= 0) f.rest = (f.shielded ? 3.2 : 2.2) - calls * 0.45;
    } else if (f.windup > 0) {
      f.windup -= dt;
      if (f.windup > 0.5) { f.wayX = dx / (d || 1); f.wayZ = dz / (d || 1); }        // then the direction is fixed
      f.model.rotation.y = Math.atan2(f.wayX, f.wayZ);
      const t = Math.min(1, (1 - f.windup / f.full) * 1.7);
      f.lanes.forEach(l => { l.visible = true; l.scale.set(1.25 / size, 1, 10 / size * t); });
      if (f.windup <= 0) { f.blow = 1.2 + calls * 0.12; Sound.play('gust'); }
    } else if (f.rest <= 0 && d < 13) {
      f.windup = f.full = 1.7 - calls * 0.2;
      f.wayX = dx / (d || 1); f.wayZ = dz / (d || 1);
      Sound.play('inhale');
      if (!this.windHint) { this.windHint = true; this.say('Hide behind an ice block!'); }
    } else {                                            // wanders, but stays away from the spikes
      const way = d > 8 ? 1 : d < 5.5 ? -1 : 0, side = Math.sin(f.time * 0.6) > 0 ? 0.55 : -0.55, x = dx / (d || 1), z = dz / (d || 1);
      e.x += (x * way - z * side) * f.stats.speed * dt;
      e.z += (z * way + x * side) * f.stats.speed * dt;
      const ax = e.x - this.area.center(this.area.arena.z), az = e.z - this.area.arena.z, far = Math.hypot(ax, az);
      if (far > 6.5) { e.x -= ax / far * (far - 6.5) * Math.min(1, dt * 4); e.z -= az / far * (far - 6.5) * Math.min(1, dt * 4); }
    }
  },

  // Ice Lump: lifts a ball of ice over his head and throws it at the orange circle. Without his ice he throws three
  lob(f, d, dx, dz, step, dt) {
    const p = Player.model.position, three = !f.ice;
    if (f.windup > 0) {
      f.windup -= dt;
      if (f.windup > 0.4) {                             // the circles follow Pip, then stay
        const x = dx / (d || 1), z = dz / (d || 1);
        f.aims.forEach(a => a.mark.position.set(p.x - z * a.side, 0.12, p.z + x * a.side));
      }
      f.aims.forEach(a => Effects.fillMark(a.mark, (1 - Math.max(0, f.windup) / f.full) * 0.55));
      if (f.windup > 0) return;
      f.rest = three ? 1.5 : 1.3;
      const e = f.model.position;
      Sound.play('throw');
      f.aims.forEach(a => {
        const mesh = Effects.boulder();
        mesh.position.set(e.x, 2.4 * f.stats.size, e.z);
        this.scene.add(mesh);
        this.balls.push({ mesh, mark: a.mark, time: 0, from: mesh.position.clone() });
      });
      f.aims = [];
    } else if (f.rest <= 0 && d < 12) {
      this.dropAims(f);
      f.windup = f.full = three ? 1.2 : 1.1;
      f.aims = (three ? [0, -2.7, 2.7] : [0]).map(side => {
        const mark = Effects.mark(this.ballReach);
        mark.position.set(p.x, 0.12, p.z);
        this.scene.add(mark);
        return { mark, side };
      });
      Sound.play('warn');
    } else if (d > 6) step(1);
    else if (d < 3.5) step(-0.8);
  },
  dropAims(f) {                                         // stunned: nothing is thrown
    if (f.tongue) { this.scene.remove(f.tongue); f.tongue = null; f.lick = 0; }
    if (f.ray) { this.scene.remove(f.ray); f.ray = null; }
    (f.aims || []).forEach(a => this.scene.remove(a.mark));
    f.aims = [];
  },

  // Balls of ice fly in a high curve and shatter where they land
  moveBalls(dt) {
    const balls = this.balls, fly = 0.85;
    for (let i = balls.length - 1; i >= 0 && this.balls === balls; i--) {        // stops if the level restarts
      const b = balls[i], to = b.mark.position, p = Player.model.position;
      b.time += dt;
      const t = Math.min(1, b.time / fly);
      b.mesh.position.set(b.from.x + (to.x - b.from.x) * t, b.from.y * (1 - t) + 0.5 * t + Math.sin(t * Math.PI) * 2.2, b.from.z + (to.z - b.from.z) * t);
      b.mesh.rotation.x += dt * 7;
      Effects.fillMark(b.mark, 0.55 + t * 0.45);
      if (t < 1) continue;
      this.scene.remove(b.mesh);
      this.scene.remove(b.mark);
      balls.splice(i, 1);
      Effects.shatter(to.x, to.z, this.ballReach);
      Sound.play('crash');
      const x = p.x - to.x, z = p.z - to.z, d = Math.hypot(x, z);
      if (d < this.ballReach && this.safe <= 0) { Player.knock(x / (d || 1), z / (d || 1)); this.hurt(); }
    }
  },

  // Snag: keeps away, then takes turns throwing thorns and setting root traps
  cast(f, d, step, dt) {
    const angry = f.calls > 0;
    if (f.windup > 0) {
      f.windup -= dt;
      f.model.scale.setScalar(f.stats.size * 1.2);
      if (f.windup > 0) return;
      f.rest = angry ? 1.1 : 1.5;
      f.turn = (f.turn || 0) + 1;
      const p = Player.model.position, e = f.model.position;
      if (f.turn % 2) {
        const base = Math.atan2(p.x - e.x, p.z - e.z), side = angry ? 2 : 1;
        for (let i = -side; i <= side; i++) this.shoot(f, Math.sin(base + i * 0.35), Math.cos(base + i * 0.35));
      } else this.addTrap(p.x, p.z);
    } else if (f.rest <= 0) f.windup = 0.6;
    else if (d > 7) step(1);
    else if (d < 4.5) step(-1);
  },

  // Frost Skitter: lines up, shows orange arrows, then dashes straight ahead and slides past
  skate(f, d, dx, dz, dt) {
    const e = f.model.position, size = f.stats.size, long = 7.5;
    f.lane.visible = false;
    if (f.dash > 0) {
      f.dash -= dt;
      const fast = 13 * Math.min(1, f.dash / 0.3);         // slows down at the end
      f.model.rotation.y = Math.atan2(f.wayX, f.wayZ);
      e.x += f.wayX * fast * dt;
      e.z += f.wayZ * fast * dt;
      f.strike = 0.1;
      Effects.dust(e.x, e.z);
      if (d < 0.95 && fast > 4 && this.safe <= 0) this.hurt();
      if (f.dash <= 0) f.rest = 1.3;
    } else if (f.windup > 0) {
      f.windup -= dt;
      if (f.windup > 0.45) { f.wayX = dx / (d || 1); f.wayZ = dz / (d || 1); }       // then the direction is fixed
      f.model.rotation.y = Math.atan2(f.wayX, f.wayZ);
      f.lane.visible = true;
      f.lane.scale.set(1 / size, 1, long / size * Math.min(1, (0.9 - f.windup) / 0.35));
      if (f.windup <= 0) { f.dash = 0.75; Sound.play('skate'); f.lane.visible = false; }
    } else if (d < 7 && f.rest <= 0 && !this.foes.some(o => o !== f && o.stats.dasher && (o.windup > 0 || o.dash > 0)) && (!this.area.clear || this.area.clear(e, Player.model.position))) {
      f.windup = 0.9;
      f.wayX = dx / (d || 1); f.wayZ = dz / (d || 1);
      Sound.play('warn');
    } else {
      const way = d > 5.5 ? 1 : d < 2.5 ? -0.7 : 0;
      e.x += dx / (d || 1) * f.stats.speed * way * dt;
      e.z += dz / (d || 1) * f.stats.speed * way * dt;
    }
  },

  // Snowspitter: puffs up while orange dots follow Pip, holds the aim, then spits a snowball that lands at the circle
  spit(f, d, dx, dz, dt) {
    const e = f.model.position, size = f.stats.size;
    f.lane.visible = false;
    if (f.windup > 0) {
      f.windup -= dt;
      if (f.windup > 0.45) { f.wayX = dx / (d || 1); f.wayZ = dz / (d || 1); f.far = d; }       // then the aim is fixed
      f.model.rotation.y = Math.atan2(f.wayX, f.wayZ);
      if (f.windup <= 0) { f.rest = 2.4; this.shoot(f, f.wayX, f.wayZ, f.far / 7); return; }
      const free = this.reach(e, f.wayX, f.wayZ, f.far);
      Effects.drawLine(f.lane, size, free, free >= f.far, 1 - f.windup / f.full);
    } else if (d < 9 && f.rest <= 0 && !this.foes.some(o => o !== f && o.stats.spitter && o.windup > 0)) {      // one at a time
      f.windup = f.full = 1.2;
      f.wayX = dx / (d || 1); f.wayZ = dz / (d || 1); f.far = d;
      Sound.play('puff');
    } else {                               // keeps its distance
      const way = d > 7.5 ? 1 : d < 4 ? -1 : 0;
      e.x += dx / (d || 1) * f.stats.speed * way * dt;
      e.z += dz / (d || 1) * f.stats.speed * way * dt;
      const hx = e.x - f.home.x, hz = e.z - f.home.z, far = Math.hypot(hx, hz), most = 2.5;      // never leaves its own spot
      if (far > most) { const back = Math.min(far - most, f.stats.speed * 2 * dt); e.x -= hx / far * back; e.z -= hz / far * back; }
    }
  },

  // Mist Wisp: floats around Pip, glows orange, then swoops to the circle
  haunt(f, d, dx, dz, dt) {
    const e = f.model.position, size = f.stats.size;
    f.lane.visible = f.warn.visible = false;
    if (f.dash > 0) {
      f.dash -= dt;
      f.strike = 0.1;
      f.model.rotation.y = Math.atan2(f.wayX, f.wayZ);
      e.x += f.wayX * 9 * dt;
      e.z += f.wayZ * 9 * dt;
      if (d < 0.95 && this.safe <= 0) this.hurt();
      if (f.dash <= 0) f.rest = 2.2;
    } else if (f.windup > 0) {
      f.windup -= dt;
      if (f.windup > 0.45) { f.wayX = dx / (d || 1); f.wayZ = dz / (d || 1); f.far = d; }       // then the aim is fixed
      f.model.rotation.y = Math.atan2(f.wayX, f.wayZ);
      if (f.windup <= 0) { f.dash = f.far / 9; Sound.play('swoop'); return; }
      f.warn.visible = true;
      f.warn.scale.setScalar(2.6 + (1 - f.windup / f.full) * 1.6);
      const free = this.reach(e, f.wayX, f.wayZ, f.far);
      Effects.drawLine(f.lane, size, free, free >= f.far, 1 - f.windup / f.full);
    } else if (d < 6 && f.rest <= 0 && !this.foes.some(o => o !== f && o.stats.misty && (o.windup > 0 || o.dash > 0))) {
      f.windup = f.full = 1.1;
      f.wayX = dx / (d || 1); f.wayZ = dz / (d || 1); f.far = d;
      Sound.play('moan');
    } else {                               // floats in a slow circle around Pip
      const way = d > 5 ? 1 : d < 3.4 ? -1 : 0, x = dx / (d || 1), z = dz / (d || 1), side = Math.sin(f.time * 0.5) > 0 ? 0.6 : -0.6;
      e.x += (x * way - z * side) * f.stats.speed * dt;
      e.z += (z * way + x * side) * f.stats.speed * dt;
      const hx = e.x - f.home.x, hz = e.z - f.home.z, far = Math.hypot(hx, hz), most = 7;
      if (far > most) { const back = Math.min(far - most, f.stats.speed * 2 * dt); e.x -= hx / far * back; e.z -= hz / far * back; }
    }
  },

  // Mudhopper: croaks and crouches, then jumps onto the orange circle. Nothing can hit him in the air
  hop(f, d, dx, dz, dt) {
    const e = f.model.position, fly = 0.7, reach = 1.35, p = Player.model.position;
    f.flat = (f.flat || 0) - dt;
    if (f.air > 0) {
      f.air -= dt;
      const t = Math.min(1, 1 - f.air / fly), to = f.aims[0].mark.position;
      e.x = f.fromX + (to.x - f.fromX) * t;
      e.z = f.fromZ + (to.z - f.fromZ) * t;
      f.high = Math.sin(t * Math.PI) * 2.7;
      f.model.rotation.y = Math.atan2(to.x - f.fromX, to.z - f.fromZ);
      Effects.fillMark(f.aims[0].mark, 0.55 + t * 0.45);
      if (f.air > 0) return;
      f.high = f.air = 0;
      f.flat = 0.25;
      f.rest = 1.9;
      this.dropAims(f);
      Effects.splash(e.x, e.z, reach);
      Sound.play('splash');
      if (this.area.addSplat) this.area.addSplat(e.x, e.z, reach);
      if (Math.hypot(p.x - e.x, p.z - e.z) < reach && this.safe <= 0) this.hurt();
    } else if (f.windup > 0) {
      f.windup -= dt;
      const mark = f.aims[0].mark;
      if (f.windup > 0.3) {                             // the circle follows Pip, but never farther than he can jump
        const far = Math.min(d, 5.5) / (d || 1);
        mark.position.set(e.x + dx * far, 0.12, e.z + dz * far);
      }
      Effects.fillMark(mark, (1 - Math.max(0, f.windup) / f.full) * 0.55);
      if (f.windup > 0) return;
      f.air = fly;
      f.fromX = e.x; f.fromZ = e.z;
      Sound.play('hop');
    } else if (f.rest <= 0 && !this.foes.some(o => o !== f && o.stats.hopper && (o.windup > 0 || o.air > 0))) {
      f.windup = f.full = 0.85;
      this.dropAims(f);
      const mark = Effects.mark(reach);
      mark.position.set(e.x, 0.12, e.z);
      this.scene.add(mark);
      f.aims = [{ mark }];
      Sound.play('croak');
    }
  },

  // Sporeling: his cap lights up, then three slow spores float after Pip
  sporify(f, d, dx, dz, step, dt) {
    f.warn.visible = f.windup > 0;
    if (f.windup > 0) {
      f.windup -= dt;
      f.warn.scale.setScalar(2.2 + (1 - f.windup / f.full) * 2.4);
      if (f.windup > 0) return;
      f.rest = 3.6;
      Sound.play('spores');
      const e = f.model.position, base = Math.atan2(dx, dz);
      [-0.9, 0, 0.9].forEach(turn => {
        const mesh = Effects.spore(), a = base + turn;
        mesh.position.set(e.x, 1.5, e.z);
        this.scene.add(mesh);
        this.spores.push({ mesh, at: new THREE.Vector3(e.x, 0, e.z), vx: Math.sin(a) * 4.5, vz: Math.cos(a) * 4.5, life: 6.5, age: Math.random() * 6 });
      });
    } else if (f.rest <= 0 && d < 8.5 && this.spores.length < 4 && !this.foes.some(o => o !== f && o.stats.sporer && o.windup > 0)) {
      f.windup = f.full = 1.1;
      Sound.play('sporeUp');
    } else if (d > 7) step(1);
    else if (d < 4.5) step(-1);
  },

  moveSpores(dt) {
    const list = this.spores, p = Player.model.position;
    for (let i = list.length - 1; i >= 0 && this.spores === list; i--) {       // stops if the level restarts
      const s = list[i], dx = p.x - s.at.x, dz = p.z - s.at.z, d = Math.hypot(dx, dz) || 1, pace = 2.7;
      s.life -= dt;
      s.age += dt;
      const turn = Math.min(1, dt * 1.8);
      s.vx += (dx / d * pace - s.vx) * turn;
      s.vz += (dz / d * pace - s.vz) * turn;
      s.at.x += s.vx * dt;
      s.at.z += s.vz * dt;
      s.mesh.position.set(s.at.x, 1 + Math.sin(s.age * 2.6) * 0.16, s.at.z);
      s.mesh.rotation.y += dt * 2;
      s.mesh.scale.setScalar(Math.max(0.01, Math.min(1, s.life * 1.5)));
      const hit = d < 0.7;
      if (!hit && s.life > 0) continue;
      this.popSpore(s);
      if (hit && this.safe <= 0) this.hurt();
    }
  },
  popSpore(s) {
    this.scene.remove(s.mesh);
    this.spores.splice(this.spores.indexOf(s), 1);
    Effects.popSpore(s.mesh.position);
    Sound.play('popSpore');
  },

  // Mottle: shoots out his long tongue along the orange line. It sticks to Pip and pulls him closer.
  // His copies do the same, one after the other
  tongue(f, d, dx, dz, dt) {
    const e = f.model.position, p = Player.model.position, size = f.stats.size, most = 8.5, out = 0.17, full = 0.55;
    const boss = this.foes.find(o => o.stats.boss), weak = boss && boss.hp < boss.stats.hp / 3;
    f.lane.visible = false;
    if (f.lick > 0) {
      f.lick -= dt;
      const t = full - f.lick, far = f.far * (t < out ? t / out : Math.max(0, 1 - (t - out) / (full - out)));
      f.model.rotation.y = Math.atan2(f.wayX, f.wayZ);
      f.strike = 0.1;
      Effects.reachOut(f.tongue, far);
      const along = dx * f.wayX + dz * f.wayZ, aside = Math.abs(dx * f.wayZ - dz * f.wayX);
      if (!f.caught && t < out + 0.08 && along > 0 && along < far + 0.75 && aside < 0.6 && this.safe <= 0) {
        f.caught = true;
        if (d > 2.2) {                                  // pulled towards him
          Player.knock(-dx / d, -dz / d);
          Player.slide.x *= 2.2;
          Player.slide.z *= 2.2;
        }
        this.hurt();
        return;
      }
      if (f.lick <= 0) { this.dropAims(f); f.rest = weak ? 1.5 : 1.9; }
    } else if (f.windup > 0) {
      f.windup -= dt;
      if (f.windup > 0.5) { f.wayX = dx / (d || 1); f.wayZ = dz / (d || 1); f.far = Math.min(most, d + 1); }       // then the aim is fixed
      f.model.rotation.y = Math.atan2(f.wayX, f.wayZ);
      const free = this.reach(e, f.wayX, f.wayZ, f.far);
      if (f.windup > 0) { Effects.drawLine(f.lane, size, free, free >= f.far, 1 - f.windup / f.full); return; }
      f.far = Math.max(0.1, free - 0.5);
      f.lick = full;
      f.caught = false;
      f.tongue = Effects.tongue();
      f.tongue.position.set(e.x + f.wayX * 0.5, 1.15, e.z + f.wayZ * 0.5);
      f.tongue.rotation.y = f.model.rotation.y;
      Effects.reachOut(f.tongue, 0);
      this.scene.add(f.tongue);
      Sound.play('lick');
    } else if (f.stats.boss && f.hp <= f.stats.hp * 0.8 && (f.copyWait = (f.copyWait || 0) - dt) <= 0 && !this.foes.some(o => o.stats.copy)) {
      this.makeCopies(f);
    } else if (f.rest <= 0 && d < most && !this.foes.some(o => o !== f && o.stats.licker && (o.windup > 0 || o.lick > 0))) {
      f.windup = f.full = weak ? 1.05 : 1.2;
      f.wayX = dx / (d || 1); f.wayZ = dz / (d || 1); f.far = Math.min(most, d + 1);
      Sound.play('hiss');
    } else {                                            // sneaks around Pip
      const way = d > 6.5 ? 1 : d < 4 ? -1 : 0, side = Math.sin(f.time * 0.5) > 0 ? 0.6 : -0.6, x = dx / (d || 1), z = dz / (d || 1);
      e.x += (x * way - z * side) * f.stats.speed * dt;
      e.z += (z * way + x * side) * f.stats.speed * dt;
      const arena = this.area.arena, ax = e.x - this.area.center(arena.z), az = e.z - arena.z, far = Math.hypot(ax, az), edge = arena.radius - 2.2;
      if (far > edge) { const back = Math.min(far - edge, f.stats.speed * 2 * dt); e.x -= ax / far * back; e.z -= az / far * back; }      // stays in the clearing
    }
  },

  // Smoke! Now there are three or four Mottles in a ring. Only the real one holds a crystal that shines
  makeCopies(f) {
    const { z, radius } = this.area.arena, x = this.area.center(z), count = f.hp > f.stats.hp / 2 ? 3 : 4, start = Math.random() * 6.3, real = Math.floor(Math.random() * count);
    Effects.trick(f.model.position);
    for (let i = 0; i < count; i++) {
      const a = start + i / count * Math.PI * 2, at = [x + Math.sin(a) * (radius - 4), z + Math.cos(a) * (radius - 4)];
      const one = i === real ? f : this.spawn('echo', ...at);
      one.model.position.set(at[0], 0, at[1]);
      one.rest = 1.2 + ((i - real + count) % count) * 0.9;
      one.time = f.time;
      Effects.trick(one.model.position);
    }
    f.copyWait = 7;
    Sound.play('trick');
    if (!this.copyHint) { this.copyHint = true; this.say('Which one is real? Flash removes the copies!'); }
    this.drawHud();
  },
  fade(f) {
    Effects.trick(f.model.position);
    this.dropAims(f);
    this.scene.remove(f.model);
    this.foes.splice(this.foes.indexOf(f), 1);
    Sound.play('fake');
    this.drawHud();
  },
  dropCopies() { this.foes.filter(f => f.stats.copy).forEach(f => this.fade(f)); },

  // Bog Belly: fills his belly with air, then burps big mud bubbles along the orange arrows
  burp(f, d, dx, dz, step, dt) {
    const e = f.model.position, size = f.model.scale.x, part = f.hp / f.stats.hp;
    f.lanes.forEach(l => { l.visible = false; });
    if (f.windup > 0) {
      f.windup -= dt;
      if (f.windup > 0.55) { f.wayX = dx / (d || 1); f.wayZ = dz / (d || 1); }       // then the direction is fixed
      const way = Math.atan2(f.wayX, f.wayZ), t = Math.min(1, (1 - f.windup / f.full) * 1.8);
      f.model.rotation.y = way;
      f.turns.forEach((turn, i) => {
        const l = f.lanes[i];
        l.visible = true;
        l.rotation.y = turn;
        l.scale.set(1.6 / size, 1, 9 / size * t);
      });
      if (f.windup > 0) return;
      f.gape = 2.2;
      f.rest = 3.4;
      Sound.play('burp');
      f.turns.forEach(turn => {
        const mesh = Effects.bubble(), x = Math.sin(way + turn), z = Math.cos(way + turn);
        const s = { mesh, at: new THREE.Vector3(e.x + x * 1.3, 0, e.z + z * 1.3), x, z, time: 0, bounces: 0 };
        mesh.position.set(s.at.x, 0.8, s.at.z);
        this.scene.add(mesh);
        this.bubbles.push(s);
      });
    } else if (f.gape > 0) {                            // out of breath: now Sparks can hurt him
      if (f.wayX !== undefined) f.model.rotation.y = Math.atan2(dx, dz);
    } else if (f.rest <= 0 && d < 14) {
      f.windup = f.full = 1.35;
      f.side = -(f.side || 1);
      f.turns = part > 0.67 ? [0] : part > 0.34 ? [0, 0.55 * f.side] : [0, 0.55, -0.55];
      Sound.play('gulp');
    } else if (d > 4) step(1);
  },

  // Mud bubbles roll straight on, bounce off the edge once and then burst into a puddle
  moveBubbles(dt) {
    const list = this.bubbles, p = Player.model.position, arena = this.area.arena;
    for (let i = list.length - 1; i >= 0 && this.bubbles === list; i--) {        // stops if the level restarts
      const s = list[i], roll = s.mesh.children[0], step = 4.8 * dt;
      s.time += dt;
      s.at.x += s.x * step;
      s.at.z += s.z * step;
      const size = Math.min(1, 0.35 + s.time * 2.2);
      s.mesh.scale.setScalar(size);
      s.mesh.position.set(s.at.x, 0.78 * size + Math.abs(Math.sin(s.time * 5)) * 0.16, s.at.z);
      roll.rotateOnWorldAxis(this.rollAxis.set(s.z, 0, -s.x), step / 0.78);
      const x = s.at.x - this.area.center(arena.z), z = s.at.z - arena.z, far = Math.hypot(x, z), out = (s.x * x + s.z * z) / (far || 1);
      let done = s.time > 6 || this.stopped(s.at.x, s.at.z);
      if (far > arena.radius - 1.2 && out > 0) {
        if (s.bounces++) done = true;
        else { s.x -= 2 * out * x / far; s.z -= 2 * out * z / far; Sound.play('blub'); }
      }
      const hit = Math.hypot(p.x - s.at.x, p.z - s.at.z) < 0.72 * size + 0.35;
      if (!hit && !done) continue;
      this.burst(s);
      if (hit && this.safe <= 0) this.hurt();
    }
  },
  rollAxis: new THREE.Vector3(),
  burst(s) {
    this.scene.remove(s.mesh);
    this.bubbles.splice(this.bubbles.indexOf(s), 1);
    Effects.splash(s.at.x, s.at.z, 1.2);
    Sound.play('splash');
    this.area.addSplat(s.at.x, s.at.z, 1.15);
  },

  // Mimic Moss: the disguise is over. Flash finds him safely, because it also stuns him
  unmask(f) {
    f.disguised = false;
    f.awake = true;
    f.rest = 0.5;
    Effects.unmask(f.model.position);
    Sound.play('unmask');
    if (this.area.reveal) this.area.reveal(f.home);
    if (!this.mimicHint) { this.mimicHint = true; this.say('That mirror was a Mimic Moss!'); }
  },
  // He turns his back, catches the light in his mirror and sweeps it over the orange fan
  dazzle(f, d, dx, dz, dt) {
    const e = f.model.position, reach = 6.2, half = 0.6, time = 0.5, p = Player.model.position;
    const round = f.windup > 0 || f.sweep > 0 ? 1 : 0;
    f.turned += Math.max(-dt * 5, Math.min(dt * 5, round - f.turned));
    if (f.sweep > 0) {
      f.sweep -= dt;
      const way = Math.atan2(f.wayX, f.wayZ), turn = way - half + (1 - Math.max(0, f.sweep) / time) * half * 2;
      const far = this.reach(e, Math.sin(turn), Math.cos(turn), reach);
      f.ray.visible = true;
      f.ray.position.set(e.x, 1, e.z);
      f.ray.rotation.y = turn;
      f.ray.scale.z = far;
      f.strike = 0.1;
      const off = Math.atan2(dx, dz) - turn;
      if (d < far + 0.3 && Math.abs(Math.sin(off)) * d < 0.55 && Math.cos(off) > 0 && this.safe <= 0) this.hurt();
      if (f.sweep <= 0) { f.rest = 2.1; this.dropAims(f); }
    } else if (f.windup > 0) {
      f.windup -= dt;
      const mark = f.aims[0].mark;
      if (f.windup > 0.65) { f.wayX = dx / (d || 1); f.wayZ = dz / (d || 1); }       // then the fan stays
      mark.position.set(e.x, 0.12, e.z);
      mark.rotation.y = Math.atan2(f.wayX, f.wayZ);
      Effects.fillMark(mark, 1 - Math.max(0, f.windup) / f.full);
      if (f.windup <= 0) { f.sweep = time; Sound.play('ray'); }
    } else if (f.rest <= 0 && d < 5.5 && !this.foes.some(o => o !== f && o.stats.mimic && (o.windup > 0 || o.sweep > 0))) {
      f.windup = f.full = 1.35;
      f.wayX = dx / (d || 1); f.wayZ = dz / (d || 1);
      this.dropAims(f);
      const mark = Effects.fan(reach, half);
      f.ray = Effects.ray();
      f.ray.visible = false;
      this.scene.add(mark, f.ray);
      mark.position.set(e.x, 0.12, e.z);
      mark.rotation.y = Math.atan2(f.wayX, f.wayZ);
      f.aims = [{ mark }];
      Sound.play('shine');
    } else {
      const way = d > 4.5 ? 1 : d < 2.6 ? -0.7 : 0;
      e.x += dx / (d || 1) * f.stats.speed * way * dt;
      e.z += dz / (d || 1) * f.stats.speed * way * dt;
    }
    f.model.rotation.y = (round ? Math.atan2(f.wayX, f.wayZ) : Math.atan2(dx, dz)) + f.turned * Math.PI;
  },

  // Trees, rocks and ice stop everything enemies throw
  stopped(x, z) {
    return !!((this.area.inTrees && this.area.inTrees(x, z)) || (this.area.inIce && this.area.inIce(x, z)) ||
      this.area.obstacles.some(o => Math.hypot(x - o.x, z - o.z) < o.r));
  },
  // How far something can fly this way before it is stopped, up to a limit
  reach(from, x, z, limit) {
    for (let far = 0.6; far < limit; far += 0.2) if (this.stopped(from.x + x * far, from.z + z * far)) return far;
    return limit;
  },

  move(f, dt) {
    const e = f.model.position, p = Player.model.position;
    const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz);
    if (f.disguised) {                     // pretends to be a mirror until Pip comes close
      if (d < 1.9) this.unmask(f);
      return;
    }
    if (d < 11) f.awake = true;
    if (!f.awake) return;
    f.model.rotation.y = Math.atan2(dx, dz);
    f.model.scale.setScalar(f.stats.size);
    f.rest -= dt;
    f.gape -= dt;
    f.trapWait = (f.trapWait === undefined ? 2 : f.trapWait) - dt;
    if (f.stats.trapper && f.stun <= 0 && d < 8 && f.trapWait <= 0) {
      f.trapWait = 5;
      this.addTrap(p.x, p.z);
    }
    if (f.stats.misty && !f.misty && (f.clear -= dt) <= 0) { f.misty = true; Sound.play('mistBack'); }
    if (f.stun > 0) {
      f.stun -= dt;
      f.dash = 0;
      if (f.warn) f.warn.visible = false;
      if (f.tongue || (f.aims && f.aims.length)) this.dropAims(f);
      f.air = f.high = f.sweep = f.turned = 0;
      if (f.ray) f.ray.visible = false;
      if (f.lanes) { f.lanes.forEach(l => { l.visible = false; }); f.blow = 0; this.windy = false; }
      if (f.lane) f.lane.visible = false;
      f.model.rotation.z = Math.sin(f.stun * 18) * 0.2;
    } else if (f.stats.slammer || f.stats.caster || f.stats.lobber || f.stats.blower || f.stats.burper || f.stats.sporer) {
      f.model.rotation.z = 0;
      const step = way => {
        e.x += dx / (d || 1) * f.stats.speed * way * dt;
        e.z += dz / (d || 1) * f.stats.speed * way * dt;
      };
      if (f.stats.slammer) this.slam(f, d, step, dt);
      else if (f.stats.lobber) this.lob(f, d, dx, dz, step, dt);
      else if (f.stats.sporer) this.sporify(f, d, dx, dz, step, dt);
      else if (f.stats.blower) this.bluster(f, d, dx, dz, step, dt);
      else if (f.stats.burper) this.burp(f, d, dx, dz, step, dt);
      else this.cast(f, d, step, dt);
    } else if (f.stats.dasher) {
      f.model.rotation.z = 0;
      this.skate(f, d, dx, dz, dt);
    } else if (f.stats.licker) {
      f.model.rotation.z = 0;
      this.tongue(f, d, dx, dz, dt);
    } else if (f.stats.mimic) {
      f.model.rotation.z = 0;
      this.dazzle(f, d, dx, dz, dt);
    } else if (f.stats.hopper) {
      f.model.rotation.z = 0;
      this.hop(f, d, dx, dz, dt);
      if (f.air > 0) { this.area.clamp(e, false); return; }        // jumps over everything
    } else if (f.stats.misty) {
      f.model.rotation.z = 0;
      this.haunt(f, d, dx, dz, dt);
    } else if (f.stats.spitter) {
      f.model.rotation.z = 0;
      this.spit(f, d, dx, dz, dt);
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
      if (od < min && f.dash > 0 && f.wayX * ox + f.wayZ * oz < -0.5 * od) {       // crashed into something
        f.dash = 0; f.stun = 1; f.rest = 1;
        Effects.chips(e.x, e.z);
        Sound.play('thud');
      }
      if (od < min && od > 0) { e.x = o.x + ox / od * min; e.z = o.z + oz / od * min; }
    });
    this.area.clamp(e, false);
  },

  shoot(f, x, z, life = 1.8) {
    Sound.play(f.stats.spitter ? 'spit' : 'throw');
    const mesh = Effects.projectile(f.stats.caster ? 'thorn' : f.stats.spitter ? 'snow' : 'cone', x, z);
    mesh.position.set(f.model.position.x, 1, f.model.position.z);
    this.scene.add(mesh);
    this.shots.push({ mesh, x, z, life });
  },

  moveShots(dt) {
    const p = Player.model.position;
    const shots = this.shots;
    for (let i = shots.length - 1; i >= 0 && this.shots === shots; i--) {   // stops if the level restarts
      const s = shots[i], at = s.mesh.position;
      at.x += s.x * 7 * dt;
      at.z += s.z * 7 * dt;
      s.life -= dt;
      Effects.fly(s.mesh, dt);
      const blocked = this.stopped(at.x, at.z), snow = s.mesh.userData.kind === 'snow';
      if (snow) at.y = Math.min(1, 0.3 + Math.max(0, s.life) * 2.5);        // drops as it lands
      const hit = Math.hypot(at.x - p.x, at.z - p.z) < 0.6;
      if (blocked || hit || s.life <= 0) {
        this.scene.remove(s.mesh);
        if (blocked || hit || snow) Effects.land(s.mesh, true);
        shots.splice(i, 1);
        if (snow) Sound.play('splat');
        if (hit && !blocked && this.safe <= 0) {
          if (snow) Player.knock(s.x, s.z);
          this.hurt();
        }
      }
    }
  },

  addTrap(x, z) {
    Sound.play('warn');
    const mesh = Effects.trap(x, z);
    this.scene.add(mesh);
    this.traps.push({ mesh, time: 1.1 });    // warning time before the roots grab
  },

  moveTraps(dt) {
    const p = Player.model.position;
    this.rooted -= dt;
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const t = this.traps[i];
      t.time -= dt;
      Effects.growTrap(t.mesh, 1 - t.time / 1.1);
      if (t.time > 0) continue;
      if (Math.hypot(p.x - t.mesh.position.x, p.z - t.mesh.position.z) < 1.3 && this.rooted < -2) {
        this.rooted = 1.5;
        Sound.play('roots');
        this.say('Roots grabbed Pip!');
        Effects.sprout(p.x, p.z, 1.5);
      } else Effects.sprout(t.mesh.position.x, t.mesh.position.z, 0.7);
      this.scene.remove(t.mesh);
      this.traps.splice(i, 1);
    }
  },

  hurt() {
    this.health--;
    Sound.play(this.health > 0 ? 'hurt' : 'knockout');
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
    if (ready && !this.button.classList.contains('charged')) Sound.play('ready');
    this.button.classList.toggle('charged', ready);
    this.button.classList.toggle('charging', !ready && this.held > 0.12 && this.flashReady <= 0);
    this.button.classList.toggle('waiting', this.flashReady > 0);
    this.button.style.setProperty('--flash', (1 - Math.max(0, this.flashReady) / this.flashWait).toFixed(3));      // fills the ring

    this.slamRing.visible = this.slamEdge.visible = false;
    const list = this.foes;
    for (const f of list.slice()) {
      if (this.foes !== list) return;         // the level restarted
      if (!list.includes(f)) continue;        // a copy that is already gone
      this.move(f, dt);
      if (this.foes === list) Villains.animate(f, dt);
    }
    const boss = this.foes.find(f => f.shielded);
    if (boss && !this.foes.some(f => f.helper)) {
      boss.shielded = false;
      Sound.play('shatter');
      Effects.shieldBreak(boss.model.position);
    }
    this.shield.visible = !!(boss && boss.shielded);
    if (this.shield.visible) {
      this.shield.position.copy(boss.model.position).setY(1.5);
      this.shield.rotation.y += dt;
    }
    this.moveShots(dt);
    this.moveTraps(dt);
    this.moveBalls(dt);
    this.moveSpores(dt);
    this.moveBubbles(dt);
    if (this.area.ring) {
      const look = this.area.ring.material, fast = Math.min(1, dt * 5);
      look.color.lerp(this.windy ? this.hotSpikes : this.coldSpikes, fast);
      look.emissive.lerp(this.windy ? this.hotGlow : this.coldGlow, fast);
    }
    if (!this.active) return;
    const aimed = this.aim();
    this.aimRing.visible = !!aimed;
    if (aimed) this.aimRing.position.set(aimed.x, 0.12, aimed.z);
    this.aimRing.material.opacity = this.foes.some(f => this.closed(f) && f.model.position === aimed) ? 0.22 : 0.8;      // weak ring: Sparks will bounce off

    for (let i = this.bolts.length - 1; i >= 0 && this.active; i--) {
      const b = this.bolts[i], at = b.mesh.position;
      at.addScaledVector(b.dir, 14 * dt);
      Effects.fly(b.mesh, dt);
      b.life -= dt;
      const near = (v, size = 1) => Math.hypot(at.x - v.x, at.z - v.z) < 0.7 * Math.max(1, size);
      const foe = !b.spent && this.foes.find(f => !f.misty && !f.disguised && !(f.air > 0) && near(f.model.position, f.stats.size));
      if (foe && this.closed(foe) && !foe.shielded) {   // boing!
        const side = Math.random() < 0.5 ? 0.7 : -0.7, x = b.dir.x;
        b.spent = true;
        b.dir.x = -x + b.dir.z * side;
        b.dir.z = -b.dir.z - x * side;
        b.life = 0.35;
        foe.awake = true;
        foe.wobble = 1;
        Effects.pop('white', at, 1.6, 0.2);
        Sound.play('boing');
        if (!this.bellyHint) { this.bellyHint = true; this.say('Sparks bounce off! Wait until he opens his mouth.'); }
        continue;
      }
      const mist = !foe && !b.misted && this.foes.find(f => f.misty && near(f.model.position, f.stats.size));
      if (mist) {                                       // flies straight through the cloud
        b.misted = true;
        Effects.ruffle(at);
        Sound.play('mistPass');
        this.hintMist();
      }
      const spore = !foe && !b.spent && this.spores.find(s => near(s.at));
      if (spore) this.popSpore(spore);
      const target = !foe && !spore && !b.spent && this.targets().find(t => near(t.position));
      const ice = !foe && !target && this.area.inIce && this.area.inIce(at.x, at.z);
      if (foe || spore || target || ice || b.life <= 0) {
        this.scene.remove(b.mesh);
        Effects.land(b.mesh, !!(foe || spore || target || ice));
        this.bolts.splice(i, 1);
        if (foe) this.damage(foe, 1);
        else if (target && target.fake) this.unmask(target.fake);
        else if (target) this.area.hit(target);
      }
    }

    if (this.active) Player.model.visible = this.safe <= 0 || Math.floor(this.safe * 10) % 2 === 0;
  }
};