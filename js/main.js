// Starts the game, moves between areas and runs the camera
(async () => {
  const el = id => document.getElementById(id);
  const canvas = el('game'), quest = el('quest'), talk = el('talk'), arrow = el('arrow'),
        skips = el('skips'), again = el('again'), fadeBox = el('fade');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

  const village = new THREE.Scene();
  village.background = new THREE.Color(0x1b2440);
  village.fog = new THREE.Fog(0x1b2440, 28, 55);
  village.add(new THREE.HemisphereLight(0xbfd4ff, 0x33304f, 0.62));
  const moon = new THREE.DirectionalLight(0xffffff, 0.25);
  moon.position.set(8, 15, 6);
  village.add(moon);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  const offset = new THREE.Vector3(0, 17, 11);

  World.build(village);
  Player.create(village);
  Controls.init(canvas);
  Dialogue.init();
  Combat.init();

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 1 ? 55 : 45;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  const setQuest = text => { quest.textContent = text; quest.hidden = false; };
  let story, levels;
  try {
    story = await (await fetch('data/story.json')).json();
    levels = await (await fetch('data/levels.json')).json();
  } catch (err) {
    setQuest('Data did not load. Check the data folder and refresh.');
    return;
  }

  let scene = village;
  let hasWand = false, busy = false, complete = false, current = 1;
  let checkpoint = 0;                 // level 4: 1 = Stump Hulk, 2 = Snag
  let carrying = false;               // Pip has a piece to bring to the Elder
  const target = Player.model.position.clone();

  function giveWand() {
    if (hasWand) return;
    hasWand = true;
    Player.giveWand();
    World.marker.visible = false;
  }

  function villageFight() {
    Combat.start({
      scene: village, area: World,
      spawns: [['shadowfelon', 0, -10]],
      onClear: () => {
        World.openNorthGate();
        setQuest('Leave through the north gate');
        Dialogue.start(story.victory);
      },
      onKnockout: () => { Player.model.position.set(0, 0, 6); villageFight(); }
    });
    Combat.foes.forEach(f => f.awake = true);     // he comes straight for Pip
  }

  function talkToElder() {
    talk.hidden = true;
    if (carrying) {
      Dialogue.start(story.return, () => {
        carrying = false;
        World.marker.visible = false;
        World.setPieces(1);
        setQuest('Chapter 1 complete! 1 of 5 pieces found');
        Dialogue.start(story.restored);
      });
      return;
    }
    Dialogue.start(hasWand ? story.again : story.elder, () => {
      if (hasWand) return;            // skipping still gives the wand
      giveWand();
      setQuest('Defeat the Shadowfelon');
      Dialogue.start(story.ambush, villageFight);
    });
  }

  // Level 4: Stump Hulk first, then Snag
  function startBoss(stage, intro) {
    checkpoint = stage;
    Forest.lockArena();
    const type = stage === 1 ? 'hulk' : 'snag';
    setQuest(stage === 1 ? 'Defeat Stump Hulk' : 'Defeat Snag');
    Combat.heal();
    const boss = Combat.spawn(type, Forest.center(Forest.arena.z), Forest.arena.z - 4);
    boss.rest = 1.5;
    if (intro) Dialogue.start(story[type]);
  }

  function bossDown(foe) {
    if (foe.stats.slammer) startBoss(2, true);
    else if (foe.stats.caster) {
      const at = foe.model.position;
      Combat.stop();
      Forest.dropPiece(at.x, at.z);
      setQuest('Pick up the crystal piece');
      Dialogue.start(story.snagDown);
    }
  }

  function startLevel(number) {
    const level = levels[number];
    current = number;
    const count = (lit, all) => setQuest(lit === all
      ? 'The path is open. Keep going!'
      : level.beam ? 'Spark the mirrors to guide the light'
      : `Spark the lanterns: ${lit} / ${all}`);
    Forest.build(level, count);
    scene = Forest.scene;
    scene.add(Player.model);
    Player.area = Forest;
    const stage = level.arena ? checkpoint : 0;      // restart at the boss Pip reached
    const startZ = stage ? level.arena.z + 7 : 2;
    Player.model.position.set(Forest.center(startZ), 0, startZ);
    Player.model.rotation.y = Math.PI;
    target.copy(Player.model.position);
    complete = false;
    again.hidden = true;
    el('hint').hidden = true;
    if (level.arena) setQuest('Follow the path to the clearing');
    else count(0, level.beam ? 1 : level.lanterns.length);
    Combat.start({
      scene, area: Forest,
      spawns: stage ? [] : level.enemies.map(([type, x, z]) => [type, x + Forest.center(z), z]),
      onDown: level.arena ? bossDown : null,
      onKnockout: () => startLevel(number)
    });
    if (stage) startBoss(stage, false);
  }

  // Fade to black, change area, fade back in
  function travel(title, change) {
    busy = true;
    skips.hidden = true;
    again.hidden = true;
    fadeBox.textContent = title;
    fadeBox.classList.add('show');
    setTimeout(() => {
      change();
      setTimeout(() => { fadeBox.classList.remove('show'); busy = false; }, 900);
    }, 700);
  }

  function goTo(number) {
    travel(levels[number].name, () => {
      Dialogue.done = null;           // drop any unfinished village chat
      Dialogue.close();
      giveWand();
      checkpoint = 0;
      startLevel(number);
    });
  }

  function goHome() {
    travel('Back to the village', () => {
      Combat.stop();
      scene = village;
      village.add(Player.model);
      Player.area = World;
      Player.model.position.set(0, 0, -10);
      Player.model.rotation.y = 0;
      target.copy(Player.model.position);
      World.closeNorthGate();
      World.putOutFires();
      World.setPieces(0);
      World.marker.visible = true;
      carrying = true;
      complete = false;
      skips.hidden = false;
      setQuest('Bring the piece to the Village Elder');
    });
  }

  talk.addEventListener('click', talkToElder);
  addEventListener('keydown', e => {
    if (e.key.toLowerCase() === 'e' && !talk.hidden && !Dialogue.open) talkToElder();
  });
  // test buttons: jump straight to a level (removed once saving arrives)
  Object.keys(levels).forEach(n => {
    const b = document.createElement('button');
    b.textContent = 'Level ' + n;
    b.addEventListener('click', () => goTo(Number(n)));
    skips.appendChild(b);
  });
  // after a level: play the next one, or replay the last one
  again.addEventListener('click', () => goTo(levels[current + 1] ? current + 1 : current));

  Dialogue.start(story.intro, () => setQuest('Find the Village Elder'));

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const me = Player.model.position, elder = World.elder.position;
    const inVillage = scene === village;
    const frozen = busy || complete || Dialogue.open;
    Player.update(dt, frozen || Combat.rooted > 0 ? { x: 0, z: 0 } : Controls.read());
    if (!busy) Combat.update(dt);

    talk.hidden = !inVillage || frozen || Combat.active || me.distanceTo(elder) > 2.4;
    if (inVillage) {
      World.marker.rotation.y += dt * 2;
      World.fires.forEach((f, i) => f.scale.setScalar(1 + Math.sin(clock.elapsedTime * 9 + i) * 0.15));
      const fade = (parts, near) => parts.forEach(m => {
        m.material.transparent = true;
        m.material.opacity = near ? 0.2 : 1;
      });
      fade(World.southTop, me.z > 8);
      fade(World.northTop, me.z < -12);
      if (!busy && World.northOpen && me.z < -16.5) goTo(1);
    } else if (Forest.arena) {
      if (!busy && !checkpoint && me.z < Forest.arena.z + Forest.arena.radius - 2) startBoss(1, true);
      const piece = Forest.piece;
      if (piece) {
        piece.rotation.y += dt * 2;
        piece.position.y = 1 + Math.sin(clock.elapsedTime * 3) * 0.15;
        if (!Dialogue.open && !busy && Math.hypot(me.x - piece.position.x, me.z - piece.position.z) < 1.4) {
          Forest.piece = null;
          Forest.scene.remove(piece);
          Dialogue.start(story.piece, goHome);
        }
      }
    } else if (!complete && !busy && me.z < Forest.goal - 2) {
      complete = true;
      Combat.stop();
      const more = levels[current + 1];
      setQuest(`Level ${current} complete!` + (more ? '' : ` Level ${current + 1} comes next.`));
      again.textContent = more ? `Play level ${current + 1}` : `Play level ${current} again`;
      again.hidden = false;
    }

    target.lerp(me, 1 - Math.pow(0.002, dt));
    camera.position.copy(target).add(offset);
    camera.lookAt(target.x, 0.8, target.z - 1);
    renderer.render(scene, camera);

    // Edge arrow when the Elder is off screen
    const v = elder.clone().setY(1.5).project(camera);
    const off = Math.abs(v.x) > 0.9 || Math.abs(v.y) > 0.8;
    arrow.hidden = !inVillage || busy || (hasWand && !carrying) || Dialogue.open || !off;
    if (!arrow.hidden) {
      const k = Math.min(0.85 / Math.abs(v.x), 0.65 / Math.abs(v.y));
      arrow.style.left = (v.x * k + 1) / 2 * innerWidth + 'px';
      arrow.style.top = (1 - v.y * k) / 2 * innerHeight + 'px';
      arrow.style.transform = `rotate(${Math.atan2(v.x * innerWidth, v.y * innerHeight)}rad)`;
    }
  });
})();