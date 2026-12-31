/* Builds the places you walk through: the haveli front, five courtyards with
   real gates on hinges, and the painted corridor. Needs THREE, WalkPath, Materials. */
(function (root) {
  'use strict';
  const T = root.THREE;
  const P = root.WalkPath;
  const M = root.Materials;
  if (!T) return;
  const WALL_X = 3;
  const WALL_H = 3;
  const OPEN_ANGLE = 1.72;

  /* Measured from the photos: width/height, and the door's box (left, top, right, bottom). */
  const GATES = {
    rose: { aspect: 0.6667, door: [0.3081, 0.5192, 0.7075, 0.9346], stone: '#d99c86' },
    lotus: { aspect: 0.6667, door: [0.3506, 0.5312, 0.6556, 0.9025], stone: '#dcb39c' },
    peacock: { aspect: 0.7501, door: [0.2594, 0.3647, 0.7525, 0.9466], stone: '#d8c7ad' },
    green: { aspect: 0.8008, door: [0.3569, 0.5095, 0.6444, 0.9069], stone: '#b9b48c' },
    cream: { aspect: 0.6667, door: [0.2619, 0.2812, 0.7438, 0.8654], stone: '#e8cf9d' },
  };

  function doorBox(name) {
    const g = GATES[name];
    const w = WALL_H * g.aspect;
    const [l, t, r, b] = g.door;
    const box = { x0: (l - 0.5) * w, x1: (r - 0.5) * w, y0: (1 - b) * WALL_H, y1: (1 - t) * WALL_H };
    return { ...box, eye: (box.y0 + box.y1) / 2, gateWidth: w };
  }

  const basic = (o) => new T.MeshBasicMaterial(o);
  function mesh(geo, mat, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    return m;
  }
  const mirrored = (rx, ry) => (t) => { t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.repeat.set(rx, ry); };
  function imageMesh(jobs, src, w, h, opts = {}) {
    const im = M.image(src);
    jobs.push(im.ready);
    return new T.Mesh(new T.PlaneGeometry(w, h), basic({ map: im.texture, ...opts }));
  }

  function shadeTexture(stops, vertical) {
    const c = document.createElement('canvas');
    c.width = vertical ? 4 : 128;
    c.height = vertical ? 128 : 4;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, vertical ? 0 : 128, vertical ? 128 : 0);
    stops.forEach(([at, col]) => grad.addColorStop(at, col));
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }
  function glowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }

  const garlands = root.Flowers.garlands;
  const { JASMINE } = root.Flowers;
  function swag(x0, x1, y, dip, z, z1 = z) {
    return Array.from({ length: 25 }, (_, i) => {
      const t = i / 24;
      return new T.Vector3(x0 + (x1 - x0) * t, y - dip * 4 * t * (1 - t), z + (z1 - z) * t);
    });
  }
  const drop = (x, y, len, z) => [new T.Vector3(x, y, z), new T.Vector3(x, y - len, z)];

  /* ── The haveli from the street ────────────────────────── */
  function outside(view) {
    const group = new T.Group();
    const jobs = [];
    const W = 14;
    const H = W / 1.594;
    const im = M.image('img/facade.webp');
    jobs.push(im.ready);
    const skin = M.palace(im.texture);
    const front = new T.Mesh(new T.PlaneGeometry(W, H), skin);
    front.position.set(-0.14, 0.42 * H, 0);
    front.renderOrder = 3;
    group.add(front);
    // The forecourt, and two quiet rows of lamps leading in
    const ground = 0.42 * H - H / 2 + 0.02;
    const stone = basic({ map: M.image('img/floor.webp', mirrored(7, 6)).texture, transparent: true, fog: false });
    const court = mesh(new T.PlaneGeometry(26, 14), stone, 0, ground, 7);
    court.rotation.x = -Math.PI / 2;
    group.add(court);
    const spots = [1.2, 2.9, 4.6, 6.3, 8].flatMap((z) => [-1, 1].map((s) => new T.Vector3(s * 2.1, ground + 0.12, z)));
    const lamps = lampRow(jobs, spots, 0.5);
    const glow = root.Flowers.glows(spots.map((p) => new T.Vector3(p.x + 0.06, p.y + 0.08, p.z + 0.03)), 1.5);
    group.add(lamps, glow);
    const dusk = new T.Color('#2f2150'); const dawn = new T.Color('#f2dfc8');
    return {
      group, jobs, layout() { void view; },
      update(s, time, night) {
        skin.uniforms.opacity.value = s.facade; skin.uniforms.night.value = night; skin.uniforms.time.value = time;
        stone.color.copy(dawn).lerp(dusk, night); stone.opacity = s.facade;
        glow.visible = lamps.visible = s.facade > 0.5;
      },
    };
  }

  /* ── One leaf of a door, hung from its outer edge ──────── */
  function leaf(jobs, name, box, left) {
    const w = (box.x1 - box.x0) / 2;
    const h = box.y1 - box.y0;
    const im = M.image(`img/door-${name}.webp`);
    jobs.push(im.ready);
    const geo = new T.PlaneGeometry(w, h);
    geo.translate(left ? w / 2 : -w / 2, 0, 0);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * 0.5 + (left ? 0 : 0.5));
    const mat = basic({ map: im.texture, alphaTest: 0.04, side: T.DoubleSide });
    mat.alphaToCoverage = true;
    const hinge = new T.Group();
    hinge.position.set(left ? box.x0 : box.x1, (box.y0 + box.y1) / 2, -0.012);
    hinge.add(new T.Mesh(geo, mat));
    const edge = mesh(new T.BoxGeometry(0.012, h * 0.95, 0.05), basic({ color: '#4d3418' }), (left ? 1 : -1) * (w - 0.006), -h * 0.02, -0.027);
    hinge.add(edge);
    return { hinge, mat, edge, side: left ? 1 : -1 };
  }

  /* ── A photo in a carved gold arch, hung on strings of jasmine ── */
  const RIM = 0.05;
  const toShape = (pts, dy = 0) => new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y + dy)));
  function framedPrint(jobs, photo, shared) {
    const im = M.image(photo.src);
    const swing = new T.Group();
    jobs.push(im.ready.then((ok) => {
      if (!ok) { swing.visible = false; return ok; }
      const a = im.texture.image.width / im.texture.image.height;
      const wide = a > 1.1;
      const w = wide ? 0.94 : Math.min(0.84, 1.12 * a);
      const h = w / a;
      const cut = wide ? { cap: 0.15, lobes: 3, foot: true } : { cap: 0.27, lobes: 4 };
      swing.userData.tall = h;
      const picture = new T.ShapeGeometry(toShape(root.Shapes.outline(w, h, cut)));
      const { position, uv } = picture.attributes;
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, position.getX(i) / w + 0.5, position.getY(i) / h + 1);
      swing.add(mesh(picture, basic({ map: im.texture })));
      const ring = toShape(root.Shapes.outline(w + RIM * 2, h + RIM * 2, cut), RIM);
      ring.holes.push(new T.Path(root.Shapes.outline(w - 0.006, h - 0.006, cut).reverse().map(([x, y]) => new T.Vector2(x, y - 0.003))));
      swing.add(mesh(new T.ExtrudeGeometry(ring, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 3 }), shared.gold, 0, 0, -0.004));
      const shade = mesh(new T.PlaneGeometry(w * 1.5, h * 1.35), basic({ map: shared.glow, color: '#2a0a12', transparent: true, opacity: 0.35, depthWrite: false }), 0.05, -h * 0.56, -0.07);
      swing.add(shade);
      const reach = w * 0.36;
      swing.add(garlands([[-1, 1].map((s) => [new T.Vector3(s * reach, 1.5, -0.01), new T.Vector3(s * reach, -w * cut.cap * 0.3, -0.01)])].flat(), 0.045, JASMINE));
      swing.add(garlands([swag(-w / 2 - 0.03, w / 2 + 0.03, wide ? -0.02 : -w * 0.1, wide ? 0.05 : -w * 0.12, 0.03)], 0.07));
      return ok;
    }));
    return swing;
  }

  /** Lit clay lamps, standing where `spots` say. */
  function lampRow(jobs, spots, width) {
    const im = M.image('img/diya.webp');
    jobs.push(im.ready);
    const row = new T.InstancedMesh(new T.PlaneGeometry(width, width * 0.452), basic({ map: im.texture, transparent: true, alphaTest: 0.05, fog: false }), spots.length);
    const at = new T.Matrix4();
    spots.forEach((p, i) => row.setMatrixAt(i, at.makeTranslation(p.x, p.y, p.z)));
    row.frustumCulled = false;
    row.renderOrder = 3;
    return row;
  }

  /* ── A flower rangoli and two rows of lit lamps on the marble ── */
  function festoonFloor(group, jobs) {
    const art = M.image('img/rangoli.webp');
    jobs.push(art.ready);
    const flower = mesh(new T.PlaneGeometry(2.5, 2.5), basic({ map: art.texture, transparent: true, depthWrite: false }), 0, 0.01, 2.1);
    flower.rotation.x = -Math.PI / 2;
    group.add(flower);
    const spots = [0.75, 1.45, 2.15, 4.55, 5.25, 5.95].flatMap((z) => [-1, 1].map((s) => new T.Vector3(s * (z > 1.9 && z < 4.6 ? 1.5 : 1.12), 0.055, z)));
    group.add(lampRow(jobs, spots, 0.25));
    group.add(root.Flowers.glows(spots.map((p) => new T.Vector3(p.x + 0.03, p.y + 0.03, p.z + 0.02)), 0.62));
    return flower;
  }

  /* ── A courtyard, its gate, and what waits behind it ───── */
  function courtyard(leg, door, view, shared) {
    const g = GATES[door.gate];
    const box = doorBox(door.gate);
    const group = new T.Group();
    const jobs = [];
    const depth = P.COURT;
    const tint = shared.tint;
    const tinted = [];
    const paint = (mat, r, gr, b) => { tinted.push([mat, new T.Color(r, gr, b)]); return mat; };
    group.position.z = leg.gate;

    // Gate wall: the photo with its doorway cut out, mirrored wings either side
    const gateIm = M.image(`img/gate-${door.gate}.webp`);
    const wingIm = M.image(`img/wall-${door.gate}.webp`, mirrored(1, 1));
    jobs.push(gateIm.ready, wingIm.ready);
    group.add(mesh(new T.PlaneGeometry(box.gateWidth, WALL_H), paint(basic({ map: gateIm.texture, transparent: true, alphaTest: 0.02 }), 1, 1, 1), 0, WALL_H / 2, 0));
    const wing = WALL_X - box.gateWidth / 2;
    [-1, 1].forEach((s) => {
      const geo = new T.PlaneGeometry(wing, WALL_H);
      const uv = geo.attributes.uv;
      const n = wing / box.gateWidth;
      for (let i = 0; i < uv.count; i += 1) uv.setX(i, s > 0 ? 1 + uv.getX(i) * n : -n + uv.getX(i) * n);
      group.add(mesh(geo, paint(basic({ map: wingIm.texture }), 0.97, 0.97, 0.97), s * (box.gateWidth / 2 + wing / 2), WALL_H / 2, -0.001));
    });

    // Side walls carry on the same painted arcade; the left one is in shade
    [[-1, 0.8], [1, 0.98]].forEach(([s, light]) => {
      const geo = new T.PlaneGeometry(depth, WALL_H);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i += 1) uv.setX(i, (uv.getX(i) * depth) / box.gateWidth + 0.5);
      const m = mesh(geo, paint(basic({ map: wingIm.texture }), light, light, light), s * WALL_X, WALL_H / 2, depth / 2);
      m.rotation.y = -s * Math.PI / 2;
      group.add(m);
    });

    // Stone ledge and parapet above
    const stone = new T.Color(g.stone);
    const plaster = M.image('img/plaster.webp', mirrored(3, 1)).texture;
    const slab = (w, h, d, x, y, z, k) => group.add(mesh(new T.BoxGeometry(w, h, d), paint(basic({ map: plaster }), stone.r * k, stone.g * k, stone.b * k), x, y, z));
    slab(WALL_X * 2 + 0.6, 0.07, 0.42, 0, WALL_H + 0.03, 0.05, 1);
    slab(WALL_X * 2 + 0.6, 0.34, 0.12, 0, WALL_H + 0.22, -0.1, 0.9);
    [-1, 1].forEach((s) => {
      slab(0.42, 0.07, depth, s * (WALL_X + 0.04), WALL_H + 0.03, depth / 2, s < 0 ? 0.82 : 1);
      slab(0.12, 0.34, depth, s * (WALL_X + 0.12), WALL_H + 0.22, depth / 2, s < 0 ? 0.74 : 0.92);
    });
    const underLedge = mesh(new T.PlaneGeometry(WALL_X * 2, 0.5), basic({ map: shared.shadeDown, transparent: true, depthWrite: false }), 0, WALL_H - 0.25, 0.006);
    group.add(underLedge);

    // Marble floor, with the soft dark line where stone meets stone and a slab of shadow
    const floorIm = M.image('img/floor.webp', mirrored(4, 6));
    jobs.push(floorIm.ready);
    const floor = mesh(new T.PlaneGeometry(WALL_X * 2, depth), paint(basic({ map: floorIm.texture }), 0.95, 0.92, 0.88), 0, 0, depth / 2);
    floor.rotation.x = -Math.PI / 2;
    group.add(floor);
    const lay = (w, d, map, x, z, rot, opacity) => {
      const m = mesh(new T.PlaneGeometry(w, d), basic({ map, transparent: true, depthWrite: false, opacity }), x, 0.006, z);
      m.rotation.set(-Math.PI / 2, 0, rot);
      group.add(m);
      return m;
    };
    lay(1.1, WALL_X * 2, shared.shadeSide, 0, 0.55, Math.PI / 2, 0.7);
    lay(1.9, depth, shared.shadeSide, -WALL_X + 0.95, depth / 2, 0, 0.9);

    const rangoli = festoonFloor(group, jobs);
    tinted.push([rangoli.material, new T.Color(1, 1, 1)]);

    // Passage: slants out from the doorway so only the picture shows through it
    const pic = M.picture(shared.noise, door.powder);
    const picMesh = new T.Mesh(new T.PlaneGeometry(1, 1), pic);
    picMesh.position.set(0, box.eye, -P.BEHIND);
    picMesh.renderOrder = 5;
    group.add(picMesh);
    const passage = new T.Mesh(new T.BufferGeometry(), basic({ map: M.image('img/plaster.webp', mirrored(3, 1)).texture, vertexColors: true, side: T.DoubleSide }));
    group.add(passage);

    const leaves = [leaf(jobs, door.gate, box, true), leaf(jobs, door.gate, box, false)];
    leaves.forEach((l) => group.add(l.hinge));

    // Light that spills out when the doors open
    const glowMat = basic({ map: shared.glow, transparent: true, blending: T.AdditiveBlending, depthWrite: false, color: '#ffdca0', opacity: 0, fog: false });
    const glow = mesh(new T.PlaneGeometry(2.6, 3.2), glowMat, 0, box.eye, 0.05);
    glow.renderOrder = 6;
    group.add(glow);
    const spill = lay(1.7, 3.4, shared.glow, 0, 1.2, 0, 0);
    spill.material.blending = T.AdditiveBlending;
    spill.material.color.set('#ffcf8a');

    // Colour powder
    const puffs = Array.from({ length: 16 }, (_, i) => {
      const m = mesh(new T.PlaneGeometry(1, 1), basic({ color: door.powder, alphaMap: shared.smoke, transparent: true, depthWrite: false, opacity: 0, fog: false }));
      const a = i * 2.4;
      m.userData = { a, r: 0.35 + ((i * 29) % 60) / 60, out: 0.4 + ((i * 17) % 40) / 22, late: ((i * 7) % 10) / 30, spin: (i % 2 ? 1 : -1) * (0.2 + (i % 5) * 0.08) };
      m.renderOrder = 7;
      group.add(m);
      return m;
    });

    // Marigolds: across the courtyard and beside the gate
    const flowers = new T.Group();
    const edge = box.gateWidth / 2;
    flowers.add(garlands([
      swag(-WALL_X, WALL_X, 3, 0.5, 1.1), swag(-WALL_X, WALL_X, 3.05, 0.6, 3), swag(-WALL_X, WALL_X, 3.05, 0.55, 5),
      ...[-1, 1].flatMap((s) => [drop(s * edge, 2.92, 1.6, 0.09), drop(s * (edge + 0.5), 2.92, 1.05, 0.09), drop(s * (edge + 1), 2.92, 1.6, 0.09)]),
      ...[1.1, 3, 5].flatMap((z) => [-1.4, 1.4].map((x) => drop(x, z === 1.1 ? 2.61 : 2.58, 0.42, z))),
    ], 0.11));
    flowers.add(garlands([swag(-WALL_X, WALL_X, 3.02, 0.26, 1.12), swag(-WALL_X, WALL_X, 3.07, 0.32, 3.02), ...[-1, 1].flatMap((s) => [swag(s * edge, s * (edge + 0.5), 2.92, 0.2, 0.1), swag(s * (edge + 0.5), s * (edge + 1), 2.92, 0.2, 0.1)])], 0.085, JASMINE));
    group.add(flowers);

    const prints = (door.prints || []).slice(0, 2).map((p, i) => {
      const f = framedPrint(jobs, p, shared);
      const s = i ? 1 : -1;
      f.position.set(0, 0, P.HANG.z[i]);
      f.rotation.y = -s * 0.28;
      f.userData = { ...f.userData, side: s, phase: i * 2.1 };
      group.add(f);
      return f;
    });

    // What is behind the door
    const clips = [];
    (door.behind || []).slice(0, 2).forEach((b, i) => {
      const u = i ? { map: 'mapB', a: 'aspectB', f: 'focusB' } : { map: 'mapA', a: 'aspectA', f: 'focusA' };
      pic.uniforms[u.f].value.set(...(b.focus || [0.5, 0.5]));
      if (!i) pic.uniforms.leastA.value = b.show || 0;
      const still = M.image(b.poster || b.src);
      jobs.push(still.ready.then((ok) => {
        if (ok) { pic.uniforms[u.map].value = still.texture; pic.uniforms[u.a].value = still.texture.image.width / still.texture.image.height; }
        return ok;
      }));
      if (M.isClip(b.src)) clips.push({ clip: M.moving(b.src), u, i });
    });

    let picSize = [1, 1];
    function layout() {
      const h = 2 * P.BEHIND * Math.tan((view.fov * Math.PI) / 360) * 1.04;
      const w = Math.max(h * view.aspect, 0.9);
      picSize = [w, h];
      pic.uniforms.planeAspect.value = w / h;
      const near = [[box.x0, box.y0], [box.x1, box.y0], [box.x1, box.y1], [box.x0, box.y1]].map(([x, y]) => new T.Vector3(x, y, -0.004));
      const far = [[-w / 2, box.eye - h / 2], [w / 2, box.eye - h / 2], [w / 2, box.eye + h / 2], [-w / 2, box.eye + h / 2]].map(([x, y]) => new T.Vector3(x, y, -P.BEHIND + 0.001));
      const pts = [];
      for (let i = 0; i < 4; i += 1) { const j = (i + 1) % 4; pts.push(near[i], near[j], far[j], near[i], far[j], far[i]); }
      passage.geometry.dispose();
      passage.geometry = new T.BufferGeometry().setFromPoints(pts);
      passage.geometry.setAttribute('uv', new T.Float32BufferAttribute(pts.flatMap((v, i) => [[0, 1, 1, 0, 1, 0][i % 6] * 0.6, v.z < -0.1 ? 1 : 0]), 2));
      // Bright by the doorway, falling into shadow further in; floor lighter than ceiling
      const lit = new T.Color('#c08a5a');
      const cols = pts.flatMap((v, i) => { const k = (v.z < -0.1 ? 0.3 : 0.85) * [1, 0.8, 0.62, 0.7][Math.floor(i / 6)]; return [lit.r * k, lit.g * k, lit.b * k]; });
      passage.geometry.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    }

    function update(s, time, camZ) {
      const here = s.place === 'door' && s.k === leg.k;
      const past = camZ < leg.gate - 0.03;
      const open = here ? s.open : (past ? 1 : 0);
      leaves.forEach((l) => {
        l.hinge.rotation.y = l.side * OPEN_ANGLE * open;
        l.hinge.visible = !past;
        const shade = 1 - 0.5 * Math.sin(Math.min(1, open) * Math.PI / 2);
        l.mat.color.copy(tint).multiplyScalar(shade);
        l.edge.visible = open > 0.02;
      });
      tinted.forEach(([mat, c]) => mat.color.copy(c).multiply(tint));
      passage.visible = !past;
      const breath = 0.94 + Math.sin(time * 2.1) * 0.06;
      glowMat.opacity = Math.sin(Math.min(1, open * 1.15) * Math.PI) * 0.24 * breath + (open > 0 && !past ? 0.12 : 0);
      spill.material.opacity = past ? 0 : open * 0.42 * breath;
      const pw = here ? s.powder : 0;
      puffs.forEach((m) => {
        const d = m.userData;
        const t = P.clamp((pw - d.late) / (1 - d.late));
        m.visible = t > 0 && t < 1;
        if (!m.visible) return;
        const e = 1 - (1 - t) ** 2.2;
        m.position.set(Math.cos(d.a) * d.r * e * 1.1, leg.eye + Math.sin(d.a) * d.r * e * 0.8 + t * 0.25 + Math.sin(time + d.a) * 0.02, 0.1 + d.out * e);
        m.scale.setScalar(0.35 + e * 1.35);
        m.rotation.z = d.a + d.spin * (t * 2 + time * 0.12);
        m.material.opacity = Math.min(1, t * 6) * (1 - t) ** 1.2 * 0.62;
      });
      flowers.position.y = Math.sin(time * 0.9 + leg.k) * 0.01;
      flowers.rotation.z = Math.sin(time * 0.6 + leg.k) * 0.003;
      prints.forEach((f, i) => {
        const { side, phase, tall } = f.userData;
        const at = P.hang(i, camZ - leg.gate - P.HANG.z[i], view.aspect);
        f.visible = Boolean(tall) && at.shown;
        f.position.x = side * at.x;
        f.position.y = leg.eye + P.HANG.drop + (tall || 0) / 2;
        f.rotation.z = Math.sin(time * 0.8 + phase) * 0.012;
      });
      const u = pic.uniforms;
      u.time.value = time;
      u.mixAmt.value = here ? s.mix : 0;
      u.dissolve.value = here ? s.dissolve : 0;
      u.zoom.value = 1.02 + (here ? P.span(s.local, 1.2, 3.2) * 0.1 : 0);
      // Walking in must not magnify the picture: it keeps filling the view exactly, until it breaks up.
      const nearness = past ? P.clamp((camZ - leg.gate + P.BEHIND) / P.BEHIND, 0.35, 1) : 1;
      picMesh.scale.set(picSize[0] * nearness, picSize[1] * nearness, 1);
      picMesh.visible = here && s.dissolve < 1;
      clips.forEach(({ clip, u: names, i }) => {
        const near = here && s.local > 0.3;
        if (near) clip.warm();
        const wanted = here && s.open > 0.05 && s.dissolve < 1 && (clips.length < 2 || (i ? s.mix > 0 || s.local > 1.4 : s.mix < 1));
        if (wanted) clip.play(); else clip.pause();
        if (clip.live && u[names.map].value !== clip.texture) { u[names.map].value = clip.texture; u[names.a].value = clip.aspect; }
      });
    }
    return { group, jobs, layout, update, sleep() { clips.forEach(({ clip }) => clip.pause()); } };
  }

  /* ── The painted corridor, hung with silk ──────────────── */
  /* How near the guest comes before a silk melts away, so no one is left without a head. A phone sees less, so sooner. */
  const SILK_FADES = [1.95, 1.35];
  const SILK_FADES_PHONE = [2.6, 2.05];
  function corridor(z, banners, view) {
    const group = new T.Group();
    const jobs = [];
    const im = M.image('img/corridor.webp');
    jobs.push(im.ready);
    const eye = new T.Vector3(0, P.CORRIDOR_EYE, z);
    const c = document.createElement('canvas');
    c.width = 256; c.height = 455;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 256, 455);
    ctx.fillStyle = '#fff'; ctx.beginPath();
    [[97, 853], [97, 250], [83, 235], [83, 160], [95, 110], [120, 65], [160, 40], [205, 22], [235, 8], [270, 25], [315, 40], [350, 65], [375, 110], [390, 160], [390, 235], [383, 250], [383, 853]]
      .forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x / 480 * 256, y / 853 * 455));
    ctx.fill();
    const hole = new T.CanvasTexture(c);
    const opts = { cx: 0.515, cy: 0.64, focal: 0.75, aspect: 0.5624 };
    const wallMat = M.projected(im.texture, eye, opts);
    const frontMat = M.projected(im.texture, eye, { ...opts, hole });
    const front = 2.98;
    const w = 1.26;
    const top = P.CORRIDOR_EYE + 4.6;
    const far = 16;
    const mid = z - (front + far) / 2;
    const len = far - front;
    const flat = (gw, gh, x, y, zz, rx, ry, mat) => { const m = mesh(new T.PlaneGeometry(gw, gh), mat, x, y, zz); m.rotation.set(rx, ry, 0); group.add(m); };
    flat(14, 12, 0, 6, z - front, 0, 0, frontMat);
    flat(14, front + 1, 0, 0, z - (front - 1) / 2, -Math.PI / 2, 0, wallMat);
    flat(w * 2, len, 0, 0, mid, -Math.PI / 2, 0, wallMat);
    flat(w * 2, len, 0, top, mid, Math.PI / 2, 0, wallMat);
    flat(len, top, -w, top / 2, mid, 0, Math.PI / 2, wallMat);
    flat(len, top, w, top / 2, mid, 0, -Math.PI / 2, wallMat);
    flat(w * 2, top, 0, top / 2, z - far, 0, 0, wallMat);
    const silkOut = () => P.clamp(view.aspect * 0.9, 0.44, 0.74); // closer in on a phone, where the view is narrow
    const cloths = banners.slice(0, 4).map((src, i) => {
      const pic = M.image(src);
      const mat = M.silk(pic.texture, { phase: i * 1.9 });
      const m = new T.Mesh(new T.PlaneGeometry(1, 1, 18, 26), mat);
      m.visible = false;
      m.renderOrder = 4;
      const s = i % 2 ? 1 : -1;
      jobs.push(pic.ready.then((ok) => {
        if (!ok) return ok;
        const a = pic.texture.image.width / pic.texture.image.height;
        const h = Math.min(1.35, 0.98 / a);
        m.scale.set(h * a, h, 1);
        m.userData.side = s;
        m.position.set(s * silkOut(), P.CORRIDOR_EYE + 0.02, z - 4.1 - i * 2);
        m.rotation.y = -s * 0.32;
        m.userData.ready = true;
        return ok;
      }));
      group.add(m);
      return m;
    });
    return {
      group, jobs,
      layout() { cloths.forEach((m) => { if (m.userData.ready) m.position.x = m.userData.side * silkOut(); }); },
      update(s, time, camZ) {
        const light = s.place === 'corridor' ? s.light : 0;
        wallMat.uniforms.warm.value = light * 0.6;
        const [far, near] = view.aspect < 1 ? SILK_FADES_PHONE : SILK_FADES;
        cloths.forEach((m) => {
          const gone = P.smooth(P.span(-(camZ - m.position.z), -far, -near));
          m.visible = Boolean(m.userData.ready) && gone < 1;
          m.material.uniforms.time.value = time;
          m.material.uniforms.gone.value = gone;
        });
      },
    };
  }

  root.Rooms = { outside, courtyard, corridor, doorBox, shadeTexture, glowTexture, swag, GATES };
})(typeof self !== 'undefined' ? self : this);
