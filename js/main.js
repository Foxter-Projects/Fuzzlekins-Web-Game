// Starts the game and runs the camera
(() => {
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
    Player.update(dt, Controls.read());
    const see = Player.model.position.z > 8 ? 0.2 : 1;
    World.southTop.forEach(m => { m.material.transparent = true; m.material.opacity = see; });
    World.crystal.rotation.y += dt * 0.6;
    target.lerp(Player.model.position, 1 - Math.pow(0.002, dt));
    camera.position.copy(target).add(offset);
    camera.lookAt(target.x, 0.8, target.z - 1);
    renderer.render(scene, camera);
  });
})();
