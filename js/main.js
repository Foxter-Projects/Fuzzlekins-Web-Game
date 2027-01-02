// Starts the game, moves between areas and runs the camera
(async () => {
  const el = id => document.getElementById(id);
  const canvas = el('game'), quest = el('quest'), talk = el('talk'), arrow = el('arrow'),
        again = el('again'), fadeBox = el('fade');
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
  Effects.init();

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 1 ? 55 : 45;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  Save.load();
  Sound.init();
  Sound.music('calm');
  Menu.show('title-screen');
  const testing = new URLSearchParams(location.search).has('test');

  const setQuest = text => { quest.textContent = text; quest.hidden = false; };
  let story, levels;
  try {
    story = await (await fetch('data/story.json')).json();
    levels = await (await fetch('data/levels.json')).json();
    // levels marked "draft" are not finished: only ?test shows them
    if (!testing) Object.keys(levels).forEach(n => { if (levels[n].draft) delete levels[n]; });
    Menu.lastLevel = Math.max(...Object.keys(levels));
    if (testing) Save.data.reached = Menu.lastLevel;           // ?test opens every level
  } catch (err) {
    el('menu-note').textContent = 'Data did not load. Check the data folder and refresh.';
    return;
  }

  let scene = village;
  let hasWand = false, busy = false, complete = false, current = 1;
  let leaving = 0;                    // seconds until the next level loads, while Pip walks on
  let checkpoint = 0;                 // boss levels: 1 = first boss, 2 = second boss
  let blockHint = false;              // told the player how to push
  let carrying = 0;                   // which crystal piece Pip is bringing to the Elder, 0 = none
  let gateHint = false;               // told the player that the next chapter is not ready yet
  const places = ['Pine Forest', 'Frozen Lake', 'Misty Marsh', 'Twilight Cliffs', "Hex's Fortress"];
  const tale = (name, piece) => story[name + (piece > 1 ? piece : '')];      // return, return2, return3...
  const target = Player.model.position.clone();

  function giveWand() {
    if (hasWand) return;
    hasWand = true;
    Player.giveWand();
    World.marker.visible = false;
  }

  function villageFight() {
    Sound.music('boss');
    Combat.start({
      scene: village, area: World,
      spawns: [['shadowfelon', 0, -10]],
      onClear: () => {
        World.openNorthGate();
        Sound.play('open');
        Sound.music('calm');
        Save.set({ at: 1, reached: Math.max(1, Save.data.reached) });
        setQuest('Leave through the north gate');
        Dialogue.start(story.victory);
      },
      onKnockout: () => { Player.model.position.set(0, 0, 6); villageFight(); }
    });
    Combat.foes.forEach(f => f.awake = true);     // he comes straight for Pip
  }

  function talkToElder() {
    talk.hidden = true;
    again.hidden = true;
    if (!carrying && World.pieces[0].visible) {
      Dialogue.start(tale('restored', Save.data.pieces), nextChapter);
      return;
    }
    if (carrying) {
      const piece = carrying;
      Dialogue.start(tale('return', piece), () => {
        carrying = 0;
        World.marker.visible = false;
        World.setPieces(piece);
        World.celebrate();
        Sound.play('win');
        Save.set({ pieces: piece, carrying: 0, reached: Math.max(piece * 4 + 1, Save.data.reached) });
        setQuest(`Chapter ${piece} complete! ${piece} of 5 pieces found`);
        Dialogue.start(tale('restored', piece), nextChapter);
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

  // Boss levels: the bosses in levels.json come one after the other
  function startBoss(stage, intro) {
    checkpoint = stage;
    Sound.music('boss');
    Forest.lockArena();
    const type = levels[current].bosses[stage - 1];
    setQuest('Defeat ' + Enemies.types[type].name);
    Combat.heal();
    if (Enemies.types[type].blower) Forest.raiseArena();
    const boss = Combat.spawn(type, Forest.center(Forest.arena.z), Forest.arena.z - 4);
    boss.rest = 1.5;
    if (intro && story[type]) Dialogue.start(story[type]);
  }

  function bossDown(foe) {
    if (!foe.stats.boss) return;
    const level = levels[current];
    if (level.bosses[checkpoint]) { startBoss(checkpoint + 1, true); return; }
    const at = foe.model.position;
    Combat.stop();
    Forest.calmArena();
    Sound.play('win');
    Sound.music(tune(level));
    if (level.soon) {                 // the rest of this level is not built yet
      complete = true;
      setQuest(level.soon);
      again.textContent = 'Play again';
      again.hidden = false;
      return;
    }
    Forest.dropPiece(at.x, at.z);
    setQuest('Pick up the crystal piece');
    Dialogue.start(story[foe.type + 'Down']);
  }

  const tune = level => level.place || (level.ice ? 'lake' : 'forest');      // the music of each place

  // After a piece is home, the north gate leads to the next area
  const nextLevel = () => levels[Save.data.pieces * 4 + 1] ? Save.data.pieces * 4 + 1 : 1;
  function nextChapter() {
    const done = Save.data.pieces;
    if (!levels[done * 4 + 1]) {      // not built yet: the gate stays shut
      setQuest(`Chapter ${done} complete! ${places[done]}: coming soon`);
      return;
    }
    if (!World.northOpen) { World.openNorthGate(); Sound.play('open'); }
    setQuest('Take the north gate to the ' + places[done]);
  }

  function startLevel(number) {
    const level = levels[number];
    current = number;
    el('title').textContent = level.name;
    if (!level.arena || !checkpoint) Sound.music(tune(level));
    const count = (lit, all) => {
      if ((level.spots || level.beams) && lit === all) el('reset').hidden = true;      // nothing left to put back
      setQuest(lit === all
      ? 'The path is open. Keep going!'
      : level.beam ? 'Spark the mirrors to guide the light'
      : level.beams ? `Guide the light to the crystals: ${lit} / ${all}`
      : level.mushrooms ? `Wake all the mushrooms: ${lit} / ${all}`
      : level.spots ? `Push the ice blocks onto the marks: ${lit} / ${all}`
      : `Spark the lanterns${level.thick ? ' to clear the fog' : ''}: ${lit} / ${all}`);
    };
    Forest.build(level, count);
    scene = Forest.scene;
    scene.add(Player.model);
    Player.area = Forest;
    const stage = level.arena ? checkpoint : 0;      // restart at the boss Pip reached
    const startZ = stage ? level.arena.z + 7 : 2;
    Player.model.position.set(Forest.center(startZ), 0, startZ);
    Player.model.rotation.y = Math.PI;
    target.copy(Player.model.position);
    complete = Forest.leaving = false;
    leaving = 0;
    again.hidden = true;
    el('hint').hidden = true;
    el('reset').hidden = !Forest.blocks.length;
    blockHint = false;
    if (level.arena) setQuest(level.ice ? 'Follow the path onto the ice' : 'Follow the path to the clearing');
    else count(0, level.beam ? 1 : (level.beams || level.spots || level.mushrooms || level.lanterns).length);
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
    arrow.hidden = talk.hidden = true;
    again.hidden = true;
    fadeBox.textContent = title;
    fadeBox.classList.add('show');
    setTimeout(() => {
      Menu.close();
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
      Save.set({ at: number, reached: Math.max(number, Save.data.reached) });
      startLevel(number);
      if (story['level' + number]) Dialogue.start(story['level' + number]);
    });
  }

  // The village after level 4, with or without a piece to hand over
  function goHome() {
    travel('Back to the village', () => {
      Combat.stop();
      giveWand();
      scene = village;
      village.add(Player.model);
      Player.area = World;
      Player.model.position.set(0, 0, -10);
      Player.model.rotation.y = 0;
      target.copy(Player.model.position);
      World.closeNorthGate();
      el('reset').hidden = true;
      Sound.music('calm');
      World.putOutFires();
      World.setPieces(Save.data.pieces);
      const held = Save.data.carrying;      // older saved games say true instead of a number
      carrying = held > 1 ? held : held || !Save.data.pieces ? Save.data.pieces + 1 : 0;
      World.marker.visible = !!carrying;
      gateHint = false;
      complete = false;
      el('title').textContent = 'The Village';
      el('hint').hidden = true;
      Save.set({ at: 'village', carrying });
      if (carrying) setQuest('Bring the piece to the Village Elder');
      else nextChapter();
    });
  }

  function startStory() {
    travel('A quiet night...', () => {
      el('title').textContent = 'The Village';
      Dialogue.start(story.intro, () => setQuest('Find the Village Elder'));
    });
  }

  // Reloading the page is the cleanest way to put the whole village back
  function reload(autoplay) {
    try { if (autoplay) sessionStorage.setItem('fuzzlekins-go', 'yes'); } catch (err) { /* private mode */ }
    location.reload();
  }

  talk.addEventListener('click', talkToElder);
  el('reset').addEventListener('click', () => {
    el('reset').blur();
    if (!busy && !complete && !Dialogue.open && !Menu.open) Forest.resetBlocks();
  });
  addEventListener('keydown', e => {
    if (e.key.toLowerCase() === 'e' && !talk.hidden && !Dialogue.open) talkToElder();
  });
  // after the newest level: play it again
  again.addEventListener('click', () => {
    again.blur();
    goTo(current);
  });

  Menu.init({
    play: () => {
      if (busy) return;
      const at = Save.data.at;
      if (at === 'village') goHome();
      else if (levels[at]) goTo(at);
      else if (Save.data.pieces) goHome();      // saved in a level that is not ready yet
      else startStory();
    },
    newGame: () => {
      Save.set({ at: 'start', reached: 0, pieces: 0, carrying: 0 });
      reload(true);
    },
    level: n => { if (!busy) goTo(n); },
    restart: () => {
      if (busy) return;
      if (scene !== village) goTo(current);
      else if (hasWand && !Combat.active) Menu.close();      // nothing to restart here
      else reload(true);
    },
    home: () => reload(false)
  });

  // New Game reloads the page, then starts by itself
  try {
    if (sessionStorage.getItem('fuzzlekins-go')) {
      sessionStorage.removeItem('fuzzlekins-go');
      el('play').click();
    }
  } catch (err) { /* private mode */ }

  // Pause when the player leaves the tab or presses Escape
  const canPause = () => !Menu.open && !busy && !Dialogue.open;
  document.addEventListener('visibilitychange', () => { if (document.hidden && canPause()) Menu.show('paused'); });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (canPause()) Menu.show('paused');
    else if (Menu.open && Menu.stack[0] !== 'title-screen') Menu.back();
    else if (Menu.stack.length > 1) Menu.back();
  });

  // A finished level: Pip walks on up the middle of the road by himself
  const walkOn = me => ({ x: Math.max(-0.5, Math.min(0.5, Forest.center(me.z) - me.x)), z: -0.75 });

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (Menu.open) return;            // the game stands still behind a menu
    const me = Player.model.position, elder = World.elder.position;
    const inVillage = scene === village;
    const frozen = busy || complete || Dialogue.open;
    if (frozen || Combat.rooted > 0) Player.slide.x = Player.slide.z = 0;
    Player.update(dt, Forest.leaving && !inVillage ? walkOn(me) : frozen || Combat.rooted > 0 ? { x: 0, z: 0 } : Controls.read());
    if (!busy) Combat.update(dt);

    talk.hidden = !inVillage || frozen || Combat.active || me.distanceTo(elder) > 2.4;
    if (inVillage) {
      World.marker.rotation.y += dt * 2;
      World.moveElder(dt, clock.elapsedTime, me);
      World.moveSmoke(clock.elapsedTime);
      World.fires.forEach((f, i) => f.scale.setScalar(1 + Math.sin(clock.elapsedTime * 9 + i) * 0.15));
      const fade = (parts, near) => parts.forEach(m => {
        m.material.transparent = true;
        m.material.opacity = near ? 0.2 : 1;
      });
      fade(World.southTop, me.z > 8);
      fade(World.northTop, me.z < -12);
      if (!busy && World.northOpen && me.z < -16.5) goTo(nextLevel());
      if (!frozen && !World.northOpen && !carrying && Save.data.pieces && me.z < -12) {
        if (!gateHint) Combat.say(`The road to the ${places[Save.data.pieces]} will open soon!`);
        gateHint = true;
      } else if (me.z > -9) gateHint = false;
    } else if (Forest.arena) {
      if (!busy && !complete && !checkpoint && me.z < Forest.arena.z + Forest.arena.radius - 2) startBoss(1, true);
      const piece = Forest.piece;
      if (piece) {
        piece.rotation.y += dt * 2;
        piece.position.y = 1 + Math.sin(clock.elapsedTime * 3) * 0.15;
        if (!Dialogue.open && !busy && Math.hypot(me.x - piece.position.x, me.z - piece.position.z) < 1.4) {
          Forest.piece = null;
          Forest.scene.remove(piece);
          Effects.pickUp(piece.position);
          Sound.play('crystal');
          const number = current / 4;
          Save.set({ at: 'village', carrying: number > Save.data.pieces ? number : 0 });
          Dialogue.start(tale('piece', number), goHome);
        }
      }
    } else if (!complete && !busy && me.z < Forest.goal - 2) {
      complete = true;
      el('reset').hidden = true;
      Combat.stop();
      Sound.play('win');
      const more = levels[current + 1];
      if (more) Save.set({ at: current + 1, reached: Math.max(current + 1, Save.data.reached) });
      setQuest(`Level ${current} complete!` + (more ? '' : ` Level ${current + 1} comes next.`));
      if (more) { leaving = 2; Forest.leaving = true; }
      else { again.textContent = 'Play again'; again.hidden = false; }
    }

    if (leaving > 0 && !busy && (leaving -= dt) <= 0) goTo(current + 1);

    if (!inVillage) Forest.animate(dt, clock.elapsedTime);
    Effects.update(dt, scene);

    if (!inVillage && !blockHint && !frozen && Combat.active && !Forest.arena && Forest.blocks.some(b => Math.hypot(b.x - me.x, b.z - me.z) < 4)) {
      blockHint = true;
      Combat.say(Forest.spots.length ? 'Push the ice block onto the glowing mark' : Forest.lights.length ? 'The ice block stops the light. Push it away!' : 'Walk into the ice block to push it');
    }

    const focus = me.clone();               // the camera stays behind when Pip leaves the level
    if (!inVillage && Forest.leaving) focus.z = Math.max(me.z, Forest.goal - 4);
    target.lerp(focus, 1 - Math.pow(0.002, dt));
    camera.position.copy(target).add(offset);
    camera.lookAt(target.x, 0.8, target.z - 1);
    Effects.moveCamera(camera);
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