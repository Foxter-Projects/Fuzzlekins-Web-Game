// Starts the game and runs the camera
(async () => {
  const canvas = document.getElementById('game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b2440);
  scene.fog = new THREE.Fog(0x1b2440, 28, 55);
  scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x33304f, 0.62));
  const moon = new THREE.DirectionalLight(0xffffff, 0.25);
  moon.position.set(8, 15, 6);
  scene.add(moon);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  const offset = new THREE.Vector3(0, 17, 11);

  World.build(scene);
  Player.create(scene);
  Controls.init(canvas);
  Dialogue.init();

  const quest = document.getElementById('quest');
  const talk = document.getElementById('talk');
  const arrow = document.getElementById('arrow');
  let story;
  try {
    story = await (await fetch('data/story.json')).json();
  } catch (err) {
    quest.hidden = false;
    quest.textContent = 'Story did not load. Check data/story.json and refresh.';
    return;
  }

  let hasWand = false;
  const setQuest = text => { quest.textContent = text; quest.hidden = false; };
  Dialogue.start(story.intro, () => setQuest('Find the Village Elder'));

  function talkToElder() {
    talk.hidden = true;
    Dialogue.start(hasWand ? story.again : story.elder, () => {
      if (hasWand) return;            // skipping still gives the wand
      hasWand = true;
      Player.giveWand();
      World.marker.visible = false;
      setQuest('Defeat the Shadowfelon');
      Dialogue.start(story.ambush, () => Combat.start());
    });
  }

  Combat.init(scene, () => {
    World.openNorthGate();
    setQuest('Leave through the north gate');
    Dialogue.start(story.victory);
  });
  talk.addEventListener('click', talkToElder);
  addEventListener('keydown', e => {
    if (e.key.toLowerCase() === 'e' && !talk.hidden && !Dialogue.open) talkToElder();
  });

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 1 ? 55 : 45;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  const target = Player.model.position.clone();
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const me = Player.model.position, elder = World.elder.position;
    Player.update(dt, Dialogue.open ? { x: 0, z: 0 } : Controls.read());
    talk.hidden = Dialogue.open || Combat.active || me.distanceTo(elder) > 2.4;
    Combat.update(dt);
    if (hasWand && me.z < -16) setQuest('Pine Forest is coming in the next step!');
    World.marker.rotation.y += dt * 2;
    World.fires.forEach((f, i) => f.scale.setScalar(1 + Math.sin(clock.elapsedTime * 9 + i) * 0.15));
    const fade = (parts, near) => parts.forEach(m => {
      m.material.transparent = true;
      m.material.opacity = near ? 0.2 : 1;
    });
    fade(World.southTop, Player.model.position.z > 8);
    fade(World.northTop, Player.model.position.z < -12);
    target.lerp(Player.model.position, 1 - Math.pow(0.002, dt));
    camera.position.copy(target).add(offset);
    camera.lookAt(target.x, 0.8, target.z - 1);
    renderer.render(scene, camera);

    // Edge arrow when the Elder is off screen
    const v = elder.clone().setY(1.5).project(camera);
    const off = Math.abs(v.x) > 0.9 || Math.abs(v.y) > 0.8;
    arrow.hidden = hasWand || Dialogue.open || !off;
    if (!arrow.hidden) {
      const k = Math.min(0.85 / Math.abs(v.x), 0.65 / Math.abs(v.y));
      arrow.style.left = (v.x * k + 1) / 2 * innerWidth + 'px';
      arrow.style.top = (1 - v.y * k) / 2 * innerHeight + 'px';
      arrow.style.transform = `rotate(${Math.atan2(v.x * innerWidth, v.y * innerHeight)}rad)`;
    }
  });
})();