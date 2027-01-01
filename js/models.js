// Low-poly character builder. Every face gets a slightly different shade, like the artwork.
const Models = {
  // brighter and warmer than normal, so characters stand out in the blue night light
  solid: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, color: new THREE.Color(1.55, 1.42, 1.2) }),
  bright: new THREE.MeshBasicMaterial({ vertexColors: true }),       // not affected by light: eyes, crystals

  // Collects many small shapes and joins them into one mesh, so phones draw it in one go
  part(seed = 1) {
    const points = [], colors = [];
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const spot = new THREE.Object3D(), corner = new THREE.Vector3(), paint = new THREE.Color();
    return {
      // options: at, turn, size, rough (bumpiness), vary (shade difference), pattern(faceNumber)
      add(geometry, color, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, rough = 0, vary = 0.07, pattern } = {}) {
        const geo = geometry.index ? geometry.toNonIndexed() : geometry;
        const p = geo.attributes.position;
        spot.position.set(...at);
        spot.rotation.set(...turn);
        if (Array.isArray(size)) spot.scale.set(...size); else spot.scale.setScalar(size);
        spot.updateMatrix();
        for (let i = 0; i < p.count; i++) {
          corner.fromBufferAttribute(p, i);
          if (i % 3 === 0) {
            paint.set(pattern ? pattern(i / 3) : color);
            paint.multiplyScalar(1 + (random() * 2 - 1) * vary);
          }
          if (rough) {                    // the same corner always moves the same way, so there are no gaps
            const h = Math.sin(corner.x * 91.7 + corner.y * 47.3 + corner.z * 73.1) * 43758.5;
            corner.multiplyScalar(1 + (h - Math.floor(h) - 0.5) * rough);
          }
          corner.applyMatrix4(spot.matrix);
          points.push(corner.x, corner.y, corner.z);
          colors.push(paint.r, paint.g, paint.b);
        }
        return this;
      },
      mesh(material = Models.solid) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geo.computeVertexNormals();
        return new THREE.Mesh(geo, material);
      }
    };
  },

  ball: (r, detail = 2) => new THREE.IcosahedronGeometry(r, detail),
  spike: (r, h) => new THREE.ConeGeometry(r, h, 4),
  tube: (top, bottom, h, sides = 7) => new THREE.CylinderGeometry(top, bottom, h, sides),

  fuzzlekinSize: 0.8,       // how big Pip and the Elder are next to the houses

  // The body Pip and the Elder share. Returns the parts that move.
  fuzzlekin({ fur, light, sleepy = false, robed = false }) {
    const { ball, spike, tube } = this, ear = 0xe79a88, paw = 0xeebb9f;
    const model = new THREE.Group();
    const joint = (x, y, z, parent = model) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    };
    const body = joint(0, 0, 0), head = joint(0, 1.02, 0);

    const b = this.part(11)
      .add(ball(0.53), fur, { at: [0, 0.56, 0], size: [1, 0.96, 0.95], rough: 0.05 })
      .add(ball(0.43), light, { at: [0, 0.52, 0.16], size: [0.9, 0.95, 0.95], rough: 0.04 })
      .add(ball(0.17, 1), light, { at: [0, 0.4, -0.56], rough: 0.3 });             // tail puff
    if (!robed) [-1, 1].forEach(s => [0.42, 0.62].forEach((y, i) =>
      b.add(spike(0.09, 0.22), fur, { at: [0.5 * s, y, -0.08 - i * 0.1], turn: [0, 0, 2.5 * s] })));
    body.add(b.mesh());

    const h = this.part(23)
      .add(ball(0.52), fur, { at: [0, 0.3, 0], size: [1.06, 0.92, 0.97], rough: 0.05 })
      .add(ball(0.3), light, { at: [0, 0.16, 0.27], size: [1.25, 0.75, 0.95], rough: 0.04 })   // muzzle
      .add(ball(0.06, 1), 0x6a3630, { at: [0, 0.27, 0.55], size: [1.25, 0.85, 0.8] });
    [-1, 1].forEach(s => {
      h.add(ball(0.2, 1), fur, { at: [0.38 * s, 0.72, -0.04], size: [1, 1.1, 0.6], turn: [0, 0, -0.35 * s] })
        .add(ball(0.13, 1), ear, { at: [0.385 * s, 0.72, 0.055], size: [1, 1.15, 0.5], turn: [0, 0, -0.35 * s] })
        .add(ball(0.19, 1), light, { at: [0.25 * s, 0.33, 0.36], size: [0.95, 1, 0.6] })       // around the eyes
        .add(ball(0.07, 1), 0xf2b8a0, { at: [0.36 * s, 0.18, 0.37], size: [1, 0.7, 0.35] })         // cheeks
        .add(spike(0.1, 0.26), fur, { at: [0.55 * s, 0.24, 0.04], turn: [0, 0, 1.9 * -s] })
        .add(spike(0.09, 0.24), fur, { at: [0.52 * s, 0.08, 0.02], turn: [0, 0, 2.2 * -s] })
        .add(spike(0.09, 0.22), fur, { at: [0.53 * s, 0.4, -0.02], turn: [0, 0, 1.6 * -s] });
    });
    [[0, 0.83, 0.02, 0.1, 0.3], [0.1, 0.8, 0, 0.08, 0.2], [-0.1, 0.8, 0.02, 0.08, 0.2], [0, 0.76, -0.2, 0.08, 0.2]]
      .forEach(([x, y, z, r, tall]) => h.add(spike(r, tall), fur, { at: [x, y, z], turn: [-0.3, 0, -x * 4] }));
    [[-0.2, 0.46], [0.18, 0.38], [-0.02, 0.24]].forEach(([x, y]) => {                          // fur on the back
      const z = -0.5 * Math.sqrt(1 - (x / 0.55) ** 2 - ((y - 0.3) / 0.48) ** 2);
      h.add(spike(0.08, 0.2), fur, { at: [x, y, z], turn: [2.75, 0, 0] });
    });
    [-1, 1].forEach(s => h.add(new THREE.BoxGeometry(0.1, 0.018, 0.02), 0x6a3630,              // smile
      { at: [0.045 * s, 0.155, 0.56], turn: [0, 0.15 * s, 0.35 * s] }));
    head.add(h.mesh());

    // eyes: dark with a bright sparkle
    const eyes = joint(0, 0.34, 0, head), e = this.part(5);
    [-1, 1].forEach(s => {
      e.add(ball(0.115, 1), 0x3a2016, { at: [0.235 * s, 0, 0.44], size: [0.95, sleepy ? 0.6 : 1.1, 0.6], vary: 0.15 })
        .add(ball(0.07, 1), 0x120a08, { at: [0.235 * s, 0, 0.475], size: [1, sleepy ? 0.7 : 1.1, 0.6], vary: 0 })
        .add(ball(0.03, 1), 0xffffff, { at: [0.235 * s + 0.03, sleepy ? 0.015 : 0.035, 0.508], vary: 0 });
    });
    eyes.add(e.mesh(this.bright));

    const limbs = { body, head, eyes };
    [['Left', 1], ['Right', -1]].forEach(([name, s]) => {
      const arm = joint(0.45 * s, 0.82, 0.05), foot = joint(0.24 * s, 0.14, 0.04);
      arm.add(this.part(31 + s)
        .add(tube(0.12, 0.17, 0.4), fur, { at: [0.08 * s, -0.17, 0.05], turn: [-0.35, 0, 0.4 * s], rough: 0.05 })
        .add(ball(0.13, 1), paw, { at: [0.16 * s, -0.37, 0.14], rough: 0.08 }).mesh());
      foot.add(this.part(41 + s)
        .add(tube(0.15, 0.17, 0.2), fur, { at: [0, 0.06, -0.02] })
        .add(ball(0.17, 1), paw, { at: [0, -0.06, 0.08], size: [0.95, 0.5, 1.3] }).mesh());
      limbs['arm' + name] = arm;
      limbs['foot' + name] = foot;
    });
    return { model, limbs };
  },

  pip() {
    const pip = this.fuzzlekin({ fur: 0xe0a95c, light: 0xfbe6c2 });
    const red = 0xd4572c, wine = 0x983244, gold = 0xf0924a;
    // knitted scarf: bands of two reds with lighter stitches
    const knit = face => { const band = Math.floor(face / 12); return face % 12 > 7 && band % 2 ? gold : band % 6 < 3 ? red : wine; };
    const ring = new THREE.TorusGeometry(0.4, 0.145, 6, 18);
    pip.limbs.body.add(this.part(7)
      .add(ring, red, { at: [0, 1, 0], turn: [Math.PI / 2, 0, 0], size: [1.05, 1, 1], pattern: knit, vary: 0.05 }).mesh());
    // one end hangs in front and one behind, and both swing
    const end = (x, y, z, turn) => {
      const g = new THREE.Group(), p = this.part(9);
      g.position.set(x, y, z);
      g.rotation.y = turn;
      for (let i = 0; i < 4; i++) p.add(new THREE.BoxGeometry(0.24, 0.1, 0.07), i % 2 ? gold : i ? wine : red, { at: [0, -0.05 - i * 0.1, 0] });
      for (let i = -2; i < 3; i++) p.add(new THREE.BoxGeometry(0.03, 0.09, 0.05), red, { at: [i * 0.05, -0.48, 0] });
      g.add(p.mesh());
      pip.limbs.body.add(g);
      return g;
    };
    pip.limbs.scarfFront = end(0.2, 0.98, 0.53, 0.3);
    pip.limbs.scarfBack = end(-0.2, 1, -0.53, 0.35);
    return pip;
  },

  // Crystal wand, held in Pip's right hand
  wand() {
    const g = new THREE.Group();
    g.add(this.part(3)
      .add(this.tube(0.035, 0.05, 0.7, 5), 0x8a5a3b, { at: [0, 0.2, 0] })
      .add(this.tube(0.06, 0.06, 0.12, 6), 0xd4572c, { at: [0, 0.05, 0] })        // a strip of his scarf
      .add(this.spike(0.03, 0.22), 0x8a5a3b, { at: [0.09, 0.62, 0], turn: [0, 0, 0.25] })
      .add(this.spike(0.03, 0.22), 0x8a5a3b, { at: [-0.09, 0.62, 0], turn: [0, 0, -0.25] }).mesh());
    g.add(this.part(4).add(new THREE.OctahedronGeometry(0.13), 0x8fe4ff, { at: [0, 0.7, 0], size: [0.9, 1.5, 0.9], vary: 0.14 }).mesh(this.bright));
    return g;
  },

  elder() {
    const elder = this.fuzzlekin({ fur: 0xd8cbb6, light: 0xf3ead8, sleepy: true, robed: true });
    const { body, head, armLeft, armRight } = elder.limbs;
    const purple = 0x7b3f9c, dark = 0x5f2f80, gold = 0xe0a24a, white = 0xf6f4f2, { tube, spike, ball } = this;
    const gap = 0.55;                     // the robe is open at the front
    const cloth = (top, bottom, tall, widen = 0) =>
      new THREE.CylinderGeometry(top, bottom, tall, 16, 1, true, gap - widen, Math.PI * 2 - (gap - widen) * 2);
    const robe = this.part(17)
      .add(cloth(0.47, 0.67, 0.8), purple, { at: [0, 0.57, 0], vary: 0.12 })
      .add(cloth(0.668, 0.685, 0.06), gold, { at: [0, 0.23, 0] })
      .add(new THREE.TorusGeometry(0.42, 0.13, 6, 16), purple, { at: [0, 1, -0.03], turn: [Math.PI / 2, 0, 0], vary: 0.12 })
      .add(ball(0.33, 1), dark, { at: [0, 0.9, -0.42], size: [1.15, 0.75, 0.55] });               // hood
    [-1, 1].forEach(s => robe.add(new THREE.BoxGeometry(0.05, 0.78, 0.03), gold,
      { at: [0.305 * s, 0.57, 0.495], turn: [-0.215, 0.5 * s, 0.11 * s] }));
    body.add(robe.mesh());
    [[armLeft, 1], [armRight, -1]].forEach(([arm, s]) => arm.add(this.part(19)
      .add(tube(0.16, 0.25, 0.4, 8), purple, { at: [0.07 * s, -0.13, 0.04], turn: [-0.35, 0, 0.4 * s], vary: 0.12 })
      .add(tube(0.25, 0.255, 0.05, 8), gold, { at: [0.15 * s, -0.31, 0.105], turn: [-0.35, 0, 0.4 * s] }).mesh()));

    const hair = this.part(29).add(ball(0.24), white, { at: [0, -0.02, 0.38], size: [1.45, 1, 0.75], rough: 0.08 });
    [[0, -0.22, 0.5, 0.22, 0.62], [0.15, -0.17, 0.46, 0.19, 0.5], [-0.15, -0.17, 0.46, 0.19, 0.5], [0.28, -0.07, 0.39, 0.14, 0.38], [-0.28, -0.07, 0.39, 0.14, 0.38]]
      .forEach(([x, y, z, r, tall]) => hair.add(new THREE.ConeGeometry(r, tall, 5), white, { at: [x, y, z], turn: [Math.PI - 0.1, 0, -x * 0.9], vary: 0.06 }));
    [-1, 1].forEach(s => hair
      .add(ball(0.12, 1), white, { at: [0.12 * s, 0.16, 0.52], size: [1.3, 0.6, 0.6], turn: [0, 0, -0.35 * s] })          // moustache
      .add(ball(0.13, 1), white, { at: [0.25 * s, 0.5, 0.43], size: [1.25, 0.5, 0.6], turn: [0, 0, -0.3 * s] }));         // eyebrows
    head.add(hair.mesh());

    // staff with a small crystal in the curl
    const staff = new THREE.Group(), bark = 0x8a5f3c;
    staff.position.set(-0.78, 0, 0.28);
    staff.add(this.part(37)
      .add(tube(0.045, 0.05, 0.75, 6), bark, { at: [0.02, 0.37, 0], turn: [0, 0, 0.06] })
      .add(tube(0.045, 0.045, 0.65, 6), bark, { at: [-0.02, 1.02, 0], turn: [0, 0, 0.06] })
      .add(tube(0.035, 0.045, 0.34, 6), bark, { at: [-0.13, 1.48, 0], turn: [0, 0, 0.55] })
      .add(tube(0.035, 0.045, 0.34, 6), bark, { at: [0.07, 1.48, 0], turn: [0, 0, -0.55] })
      .add(tube(0.03, 0.035, 0.24, 6), bark, { at: [0.1, 1.72, 0], turn: [0, 0, 0.55] }).mesh());
    staff.add(this.part(4).add(new THREE.OctahedronGeometry(0.1), 0x8fe4ff, { at: [-0.03, 1.56, 0], size: [0.9, 1.4, 0.9], vary: 0.14 }).mesh(this.bright));
    const halo = new THREE.Mesh(ball(0.24, 2), new THREE.MeshBasicMaterial({ color: 0x8fe4ff, transparent: true, opacity: 0.22, depthWrite: false }));
    halo.position.set(-0.03, 1.56, 0);
    staff.add(halo);
    elder.model.add(staff);
    armRight.rotation.set(-0.45, 0, -0.25);
    return elder;
  }
};