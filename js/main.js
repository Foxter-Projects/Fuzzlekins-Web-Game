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
    Dialogue.start(hasWand ? story.again : story.elder, () => {
      if (hasWand) return;            // skipping still gives the wand
      giveWand();
      setQuest('Defeat the Shadowfelon');
      Dialogue.start(story.ambush, villageFight);
    });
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
    Player.model.position.set(0, 0, 2);
    Player.model.rotation.y = Math.PI;
    target.copy(Player.model.position);
    complete = false;
    again.hidden = true;
    el('hint').hidden = true;
    count(0, level.beam ? 1 : level.lanterns.length);
    Combat.start({
      scene, area: Forest,
      spawns: level.enemies,
      onKnockout: () => startLevel(number)
    });
  }

  // Fade to black, change area, fade back in
  function goTo(number) {
    busy = true;
    skips.hidden = true;
    again.hidden = true;
    fadeBox.textContent = levels[number].name;
    fadeBox.classList.add('show');
    setTimeout(() => {
      Dialogue.done = null;           // drop any unfinished village chat
      Dialogue.close();
      giveWand();
      startLevel(number);
      setTimeout(() => { fadeBox.classList.remove('show'); busy = false; }, 900);
    }, 700);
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
    arrow.hidden = !inVillage || busy || hasWand || Dialogue.open || !off;
    if (!arrow.hidden) {
      const k = Math.min(0.85 / Math.abs(v.x), 0.65 / Math.abs(v.y));
      arrow.style.left = (v.x * k + 1) / 2 * innerWidth + 'px';
      arrow.style.top = (1 - v.y * k) / 2 * innerHeight + 'px';
      arrow.style.transform = `rotate(${Math.atan2(v.x * innerWidth, v.y * innerHeight)}rad)`;
    }
  });
})();