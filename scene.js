/* The camera, the light and everything that floats in the air. */
(function (root) {
  'use strict';
  const T = root.THREE;
  const P = root.WalkPath;
  const PETALS = 130;
  const DUST = 160;
  const MAX_DPR = 1.75;
  const EASE = 5.5; // how quickly the camera catches up with the scroll
  const LEAP = 4; // screens in one frame: a link was followed, so go straight there
  const PATIENT = 5; // this many screens ahead, a guest is clearly in a hurry
  const HASTE = 0.4; // extra walking pace for every screen beyond that
  const HASTE_MOST = 3;
  const HURRY = 4; // pace after pressing "Next" a second time

  /* Light through the day: [sky top, sky near the horizon, tint on the stone] */
  const HOURS = [
    ['#2f78cf', '#bfdcf3', '#ffffff'],
    ['#3a86dc', '#d3e8f6', '#fffaf0'],
    ['#3f8de0', '#dcecf4', '#ffffff'],
    ['#4b86cf', '#ffe1b8', '#fff1da'],
    ['#6a7fc4', '#ffc4a8', '#ffe6d6'],
  ];

  /* Light for the gold to reflect: a bright court, dark below the horizon, a few lamps. */
  function goldLight(renderer) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    [[0, '#fffaf0'], [0.32, '#f4e2c0'], [0.47, '#8a6a4a'], [0.55, '#3b2a3e'], [0.75, '#b99a6c'], [1, '#fbeed6']].forEach(([s, v]) => grad.addColorStop(s, v));
    g.fillStyle = grad; g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#fff';
    [[60, 40, 60, 22], [210, 60, 26, 60], [330, 30, 80, 18], [440, 90, 18, 70]].forEach((r) => g.fillRect(...r));
    const eq = new T.CanvasTexture(c);
    eq.mapping = T.EquirectangularReflectionMapping;
    const pm = new T.PMREMGenerator(renderer);
    const env = pm.fromEquirectangular(eq).texture;
    pm.dispose();
    return env;
  }

  /* ── Petals and dust, always in motion around the guest ── */
  function air(scene) {
    const petalMap = root.Materials.image('img/petal.webp', (t) => { t.repeat.set(0.5, 1); }).texture;
    const petals = new T.InstancedMesh(new T.PlaneGeometry(0.05, 0.05), new T.MeshBasicMaterial({ map: petalMap, alphaTest: 0.05, side: T.DoubleSide, alphaToCoverage: true }), PETALS);
    petals.frustumCulled = false;
    const cols = ['#f0920f', '#ffb735', '#fff0d2', '#f0920f', '#e9d3f5'].map((c) => new T.Color(c));
    const rand = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
    const bits = Array.from({ length: PETALS }, (_, i) => {
      petals.setColorAt(i, cols[i % cols.length]);
      return { x: rand(i, 1) * 4 - 2, y: rand(i, 2) * 3, z: rand(i, 3) * 5, v: 0.16 + rand(i, 4) * 0.2, a: rand(i, 5) * 6.28, w: 0.6 + rand(i, 6) * 1.6, vx: 0, vy: 0, vz: 0 };
    });
    scene.add(petals);
    const pos = new Float32Array(DUST * 3).map((_, i) => rand(i, 9) * 4 - 2);
    const geo = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(pos, 3));
    const dust = new T.Points(geo, new T.PointsMaterial({ map: root.Rooms.glowTexture(), size: 0.022, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending, color: '#fff0cf', fog: false }));
    dust.frustumCulled = false;
    scene.add(dust);
    const o = new T.Object3D();
    const wrap = (v, size) => ((v % size) + size) % size;
    return {
      /** Petals leap up from where the guest tapped. */
      toss(dx, dy) {
        bits.slice(0, 60).forEach((b, i) => {
          b.x = dx * 0.9 + (rand(i, 11) - 0.5) * 0.3; b.y = 1.2 + dy * 0.6; b.z = 1 + rand(i, 12) * 0.7;
          b.vx = (rand(i, 13) - 0.5) * 2.4; b.vy = 0.9 + rand(i, 14) * 1.7; b.vz = (rand(i, 15) - 0.5) * 1.2;
        });
      },
      update(cam, dt, time, amount) {
        bits.forEach((b, i) => {
          const drag = Math.exp(-dt * 1.6);
          b.vx *= drag; b.vz *= drag; b.vy = b.vy > 0 ? b.vy - dt * 2.2 : 0;
          b.x += (b.vx + Math.sin(time * b.w + b.a) * 0.12) * dt;
          b.y += (b.vy - b.v) * dt;
          b.z += b.vz * dt;
          const y = wrap(b.y, 3) - 1.4;
          const z = wrap(b.z + cam.z, 5);
          o.position.set(cam.x + wrap(b.x + 2, 4) - 2, cam.y + y, cam.z - 0.45 - z);
          o.rotation.set(time * b.w + b.a, time * b.w * 0.7 + b.a * 2, b.a);
          o.scale.setScalar(i / PETALS < amount ? 1 : 0);
          o.updateMatrix();
          petals.setMatrixAt(i, o.matrix);
        });
        petals.instanceMatrix.needsUpdate = true;
        for (let i = 0; i < DUST; i += 1) pos[i * 3 + 1] += Math.sin(time * 0.4 + i) * 0.0006;
        geo.attributes.position.needsUpdate = true;
        dust.position.set(cam.x, cam.y, cam.z - 2.3);
      },
    };
  }

  /* ── The ring you fly through behind the first door ────── */
  function ringScene(scene, z, y) {
    const gold = new T.MeshStandardMaterial({ color: '#ecc987', metalness: 1, roughness: 0.17, envMapIntensity: 1.35, fog: false });
    const profile = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return new T.Vector2(0.4 + Math.cos(a) * 0.032 * (Math.cos(a) > 0 ? 1 : 0.45), Math.sin(a) * 0.062); });
    const band = new T.Mesh(new T.LatheGeometry(profile, 120), gold);
    band.rotation.x = Math.PI / 2;
    const ring = new T.Group();
    ring.add(band);
    ring.position.set(0, y, z);
    ring.renderOrder = 8;
    scene.add(ring);
    return {
      gold,
      update(s, time) {
        ring.visible = s.place === 'door' && s.k === 0 && s.open > 0.25 && s.local < 2.1;
        const settle = P.smooth(P.span(s.local || 0, 0.9, 1.5));
        ring.rotation.y = (1 - settle) * 2.6 + Math.sin(time * 0.9) * 0.07 * (1 - settle * 0.6);
        ring.rotation.x = Math.sin(time * 0.7) * 0.05;
      },
    };
  }

  /* ── Two hands, printed on two lengths of silk, meeting overhead ── */
  function hands(scene, src, z, view) {
    const im = root.Materials.image(src);
    const parts = [0, 1].map((i) => {
      const m = new T.Mesh(new T.PlaneGeometry(1, 1, 24, 12), root.Materials.silk(im.texture, { phase: i * 2, from: [i * 0.5, 0], size: [0.5, 1] }));
      m.visible = false;
      scene.add(m);
      const top = root.Flowers.garlands([root.Rooms.swag(-0.5, 0.5, 0.375, 0.035, 0.02)], 0.055);
      top.visible = false;
      scene.add(top);
      return { m, top };
    });
    let ready = false;
    im.ready.then((ok) => { ready = ok; });
    return {
      update(s, time) {
        const show = ready && ((s.place === 'outside' && s.facade < 1) || (s.place === 'door' && s.k === 0));
        const w = Math.min(1.5, Math.max(0.78, view.aspect * 1.35));
        const together = P.smooth(P.span(s.place === 'door' ? s.local : 0, 0, 0.4));
        parts.forEach(({ m, top }, i) => {
          const side = i ? 1 : -1;
          m.visible = show;
          m.scale.set(w, w * 0.7316, 1);
          m.position.set(side * (w / 2 - 0.002 + (1 - together) * w * 0.62), 1.62, z);
          m.rotation.y = -side * (1 - together) * 0.5;
          top.visible = show;
          top.position.copy(m.position); top.rotation.copy(m.rotation); top.scale.setScalar(w);
          m.material.uniforms.time.value = time;
          m.material.uniforms.gust.value = 1.15 - together * 0.5;
        });
      },
    };
  }

  /** @returns null when the browser can't do WebGL, so the page falls back to plain pictures */
  function create(canvas, invite) {
    let renderer;
    try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(50, 1, 0.04, 90);
    scene.fog = new T.Fog('#fbe8cf', 7, 46);
    const view = { aspect: 1, fov: 50 };
    const R = root.Rooms;
    const count = (...texts) => texts.join(' ').split(/\s+/).filter(Boolean).length;
    const { opening, corridor } = invite;
    const plan = P.plan(invite.doors.map((d) => ({
      eye: R.doorBox(d.gate).eye, two: d.behind.length > 1,
      knock: count(d.knock, d.khushi, d.tease), inside: count(d.hindi, d.name, d.line, d.done || root.Details.when(d)),
    })), { beat: count(opening.line, opening.meaning), hallFirst: count(corridor.first.title, corridor.first.text), hallLast: count(corridor.last.title, corridor.last.text) });
    const shared = {
      tint: root.Flowers.tint.value,
      gold: new T.MeshStandardMaterial({ color: '#e8c685', metalness: 1, roughness: 0.3, envMapIntensity: 1.5, fog: false }),
      noise: root.Materials.image('img/noise.png', (t) => { t.wrapS = t.wrapT = T.RepeatWrapping; }).texture,
      smoke: root.Materials.image('img/smoke.png').texture, glow: R.glowTexture(),
      shadeDown: R.shadeTexture([[0, 'rgba(40,20,20,.55)'], [1, 'rgba(40,20,20,0)']], true),
      shadeSide: R.shadeTexture([[0, 'rgba(50,30,40,.6)'], [0.5, 'rgba(50,30,40,.34)'], [0.72, 'rgba(50,30,40,.28)'], [0.8, 'rgba(50,30,40,0)'], [1, 'rgba(50,30,40,0)']], false),
    };
    const skyMat = root.Materials.sky();
    const sky = new T.Mesh(new T.SphereGeometry(60, 24, 16), skyMat);
    sky.renderOrder = -1;
    scene.add(sky);

    const front = R.outside(view);
    const rooms = plan.legs.map((leg, k) => R.courtyard(leg, invite.doors[k], view, shared));
    const hall = R.corridor(plan.corridorZ, invite.corridor.banners, view);
    [front, ...rooms, hall].forEach((r) => scene.add(r.group));
    const ring = ringScene(scene, plan.legs[0].gate - 1.05, plan.legs[0].eye);
    const joined = hands(scene, invite.hands.src, plan.legs[0].gate + 2.5, view);
    const drift = air(scene);
    let names = null;
    const look = { x: 0, y: 0, tx: 0, ty: 0 };
    let shown = 0; // where the camera is in the story
    let page = null; // the same, in screens scrolled
    let asked = 0; // where the guest has scrolled to
    let furthest = 0; // words already read don't slow the walk again
    let pace = 1;
    let hurryTo = -1;
    let width = 0; let height = 0;

    /* The opening, played by prologue.js: the crest, then the names, in gold. */
    const act = { lift: 0, crest: 0, crestLeave: 1, crestShine: -1, names: 0 };
    const NIGHT_TOP = new T.Color('#120828'); const NIGHT_LOW = new T.Color('#5d3479');
    const CREST_AT = 5;
    const NAMES_AT = 14;
    let crest = null;
    let lettersReady = false;
    let shineFrom = 0;
    scene.add(camera);
    const grainsFor = () => Math.min(width, 1200) * 3 + 800;
    const halfView = () => Math.tan((view.fov * Math.PI) / 360);
    function gildCrest() {
      if (!lettersReady) return;
      const half = halfView();
      if (!crest) {
        crest = root.Gilt.make(root.Gilt.crestArt([invite.groom[0], invite.bride[0]], invite.crestRim), 1, { grains: grainsFor() });
        camera.add(crest.group);
      }
      crest.group.position.set(0, 0, -CREST_AT);
      crest.group.scale.setScalar(2 * half * CREST_AT * Math.min(0.62, view.aspect * 0.8));
      crest.sizeDust(renderer.domElement.height, view.fov);
    }
    function gildNames() {
      const tall = view.aspect < 0.85;
      const half = halfView();
      const wide = 2 * half * NAMES_AT * view.aspect;
      if (names) { scene.remove(names.group); names.dispose(); }
      names = root.Gilt.make(root.Gilt.wordsArt(tall ? [`${invite.groom} &`, invite.bride] : [`${invite.groom} & ${invite.bride}`]), Math.min(wide * (tall ? 0.92 : 0.74), 16), { bevel: 11, grains: grainsFor() * 1.3 });
      const up = P.START_PITCH + Math.atan((tall ? 0.56 : 0.56) * half);
      names.group.position.set(0, P.START_EYE + Math.sin(up) * NAMES_AT, P.OUTSIDE - Math.cos(up) * NAMES_AT);
      names.group.rotation.x = P.START_PITCH;
      scene.add(names.group);
      names.sizeDust(renderer.domElement.height, view.fov);
    }
    /* Everything the crest can do without. It runs in slices behind the finished crest, so
       guests see gold forming within moments of opening the link, not a frozen sky. */
    const breathe = () => new Promise((r) => { requestAnimationFrame(() => setTimeout(r, 0)); });
    function compile(thing) {
      const bench = new T.Scene();
      bench.fog = scene.fog;
      bench.children = [thing]; // looked at, not moved
      renderer.compile(bench, camera);
    }
    let prepared = null;
    async function prepareAll() {
      const steps = [
        () => { const env = goldLight(renderer); [shared.gold, ring.gold].forEach((m) => { m.envMap = env; m.needsUpdate = true; }); },
        () => { resize(); if (lettersReady && width) gildNames(); },
        ...[front, ...rooms, hall].map((r) => () => compile(r.group)),
        () => renderer.compile(scene, camera),
      ];
      await breathe(); await breathe(); // let the words under the crest appear first
      for (const step of steps) { step(); await breathe(); }
      warming = true;
    }
    /* Hands pictures to the graphics card one at a time while the opening plays, so no door stutters. */
    const WARM_EVERY = 3; const LOOK_AGAIN = 90;
    const warmed = new Set();
    let queue = [];
    let beats = 0;
    let warming = false;
    function warm() {
      if (!warming) return;
      beats += 1;
      if (beats % LOOK_AGAIN === 1) {
        const found = new Set();
        scene.traverse((o) => [].concat(o.material || []).forEach((m) => [m.map, ...Object.values(m.uniforms || {}).map((u) => u.value)].forEach((x) => { if (x && x.isTexture && !x.isVideoTexture && !warmed.has(x)) found.add(x); })));
        queue = [...found];
      }
      if (beats % WARM_EVERY) return;
      const i = queue.findIndex((x) => x.image && (x.image.data || x.image.getContext || (x.image.complete && x.image.naturalWidth)));
      if (i < 0) return;
      warmed.add(queue[i]);
      renderer.initTexture(queue[i]);
      queue = queue.filter((_, k) => k !== i);
    }
    function liveGold(s, time) {
      const outside = s.place === 'outside';
      const tilt = { tiltX: look.x * 0.7 + Math.sin(time * 0.35) * 0.35, tiltY: -look.y * 0.5 };
      if (!shineFrom && act.names === 1) shineFrom = time;
      const shine = shineFrom ? ((time - shineFrom) % 7) / 2.6 - 0.35 : -1;
      if (names) names.set({ gather: outside ? act.names : 0, leave: P.span(shown, 0.1, 0.75), shine, time, ...tilt });
      if (!crest) return;
      crest.set({ gather: outside ? act.crest : 0, leave: Math.max(act.crestLeave, P.span(shown, 0.05, 0.5)), shine: act.crestShine, time, ...tilt });
      crest.group.rotation.set(look.y * 0.12, look.x * 0.2 + (1 - act.crest) * -0.5, 0);
    }

    function resize() {
      const w = canvas.clientWidth; const h = canvas.clientHeight;
      if (!w || !h || (w === width && h === height)) return;
      width = w; height = h;
      view.aspect = w / h;
      view.fov = view.aspect < 0.85 ? 60 : 50;
      camera.aspect = view.aspect; camera.fov = view.fov;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, MAX_DPR));
      renderer.setSize(w, h, false);
      [front, ...rooms, hall].forEach((r) => r.layout());
      gildCrest();
      if (names) gildNames();
    }

    const c1 = new T.Color(); const c2 = new T.Color();
    function daylight(z) {
      const f = P.clamp((-z) / P.STEP, 0, HOURS.length - 1);
      const i = Math.min(HOURS.length - 2, Math.floor(f));
      const t = P.smooth(P.clamp((f - i - 0.6) / 0.4));
      const mix = (k, out) => out.copy(c1.set(HOURS[i][k])).lerp(c2.set(HOURS[i + 1][k]), t);
      mix(0, skyMat.uniforms.top.value); mix(1, skyMat.uniforms.low.value); mix(2, shared.tint);
      const night = shown < P.OPEN_LEN ? 1 - P.smooth(P.span(shown, 0.7, 1.45)) : 0;
      skyMat.uniforms.night.value = night;
      skyMat.uniforms.top.value.lerp(NIGHT_TOP, night); skyMat.uniforms.low.value.lerp(NIGHT_LOW, night);
      scene.fog.color.copy(skyMat.uniforms.low.value).lerp(c1.set('#ffe9cc'), 0.6);
      return night;
    }

    function show(s) {
      const inDoor = s.place === 'door' ? s.k : -1;
      const nextOpen = s.place === 'door' && s.dissolve > 0;
      front.group.visible = s.place === 'outside';
      rooms.forEach((r, k) => {
        r.group.visible = k === inDoor || (nextOpen && k === inDoor + 1) || (k === 0 && s.place === 'outside' && s.facade < 1);
        if (!r.group.visible) r.sleep();
      });
      hall.group.visible = s.place === 'corridor' || (nextOpen && inDoor === rooms.length - 1);
      sky.visible = s.place !== 'corridor';
    }

    /** Follow the scroll smoothly, but never faster than the words can be read. */
    function follow(scroll, dt) {
      const to = Math.min(scroll, plan.screens);
      if (page === null || Math.abs(to - asked) > LEAP) { page = to; furthest = 0; }
      asked = to;
      const behind = to - page;
      const step = behind * (1 - Math.exp(-dt * EASE));
      if (page >= hurryTo) hurryTo = -1;
      const haste = Math.min(HASTE_MOST, 1 + Math.max(0, scroll - page - PATIENT) * HASTE);
      const limit = P.pace(plan, page, haste) * (hurryTo > 0 ? HURRY : 1);
      pace += (limit - pace) * (1 - Math.exp(-dt * 8));
      page += step > 0 && page >= furthest - 0.01 ? Math.min(step, pace * dt) : step;
      furthest = Math.max(furthest, page);
      shown = P.toStory(plan, page);
    }

    /** @param {number} scroll in screen heights @returns the state being shown, for the words on top */
    function frame(scroll, dt, time) {
      resize();
      follow(scroll, dt);
      const s = P.state(plan, shown);
      look.x += (look.tx - look.x) * (1 - Math.exp(-dt * 3));
      look.y += (look.ty - look.y) * (1 - Math.exp(-dt * 3));
      const calm = s.place === 'door' ? 1 - P.span(s.local, 1.05, 1.5) * 0.8 : 1;
      const { y } = s;
      camera.position.set((s.x || 0) + look.x * 0.1 * calm, y + Math.sin(time * 0.9) * 0.006 - look.y * 0.05 * calm, s.z);
      camera.rotation.set((s.pitch || 0) + act.lift * 0.62 * (s.place === 'outside' ? 1 - P.span(shown, 0, 0.5) : 0) - look.y * 0.03 * calm, (s.yaw || 0) - look.x * 0.06 * calm, 0, 'YXZ');
      sky.position.copy(camera.position);
      const night = daylight(s.z);
      skyMat.uniforms.time.value = time;
      show(s);
      root.Flowers.clock.value = time;
      liveGold(s, time);
      if (front.group.visible) front.update(s, time, night);
      rooms.forEach((r) => { if (r.group.visible) r.update(s, time, s.z); });
      if (hall.group.visible) hall.update(s, time);
      ring.update(s, time);
      joined.update(s, time);
      drift.update(camera.position, dt, time, s.place === 'door' && s.local > 1.4 && s.dissolve === 0 ? 0.08 : (s.place === 'outside' ? P.span(shown, 0.9, 1.5) * 0.4 : 0.4));
      renderer.render(scene, camera);
      warm();
      return { ...s, story: shown, page };
    }

    return {
      plan, frame,
      ready: Promise.all([...front.jobs, ...rooms[0].jobs]).then((all) => all.every(Boolean)),
      jump() { page = null; },
      hurry(to) { hurryTo = to; },
      act,
      /** Call once the wedding lettering has loaded, before the opening plays. */
      relabel() { lettersReady = true; if (width) gildCrest(); },
      /** Everything beyond the crest. @returns a promise; safe to call again */
      prepare() { prepared = prepared || prepareAll(); return prepared; },
      lookAt(x, y) { look.tx = x; look.ty = y; },
      toss: drift.toss,
      sleep() { rooms.forEach((r) => r.sleep()); },
    };
  }

  root.HaveliScene = { create };
})(typeof self !== 'undefined' ? self : this);
