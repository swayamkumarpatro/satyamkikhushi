/* Gilt: turns drawn lettering into raised, polished gold that reflects a moving light,
   and that gathers out of (and dissolves back into) gold dust. Used for the S&K crest,
   and for the names over the palace. Needs THREE; `flat` works without it. */
(function (root) {
  'use strict';
  const T = root.THREE;
  const SCRIPT = '"Imperial Script"';
  const TAU = Math.PI * 2;

  /* ── Drawings: plain shapes on an empty canvas ─────────── */
  function sheet(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = g.strokeStyle = '#fff';
    g.lineJoin = g.lineCap = 'round';
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    return { c, g };
  }
  function pen(g, text, x, y, size, weight) {
    g.font = `${size}px ${SCRIPT}`;
    g.lineWidth = size * weight;
    g.fillText(text, x, y);
    g.strokeText(text, x, y);
  }
  function monogram(g, k, weight, [first, second], and = true) {
    pen(g, first, 384 * k, 584 * k, 330 * k, weight);
    pen(g, second, 700 * k, 600 * k, 330 * k, weight);
    if (and) pen(g, '&', 560 * k, 690 * k, 128 * k, weight * 1.5);
  }
  function lotus(g, x, y, s) {
    g.save();
    g.translate(x, y);
    g.lineWidth = 5;
    [-1.15, -0.6, 0, 0.6, 1.15].forEach((turn) => {
      g.save();
      g.rotate(turn);
      const l = s * (1 - Math.abs(turn) * 0.16);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-l * 0.36, -l * 0.5, 0, -l); g.quadraticCurveTo(l * 0.36, -l * 0.5, 0, 0); g.stroke();
      g.restore();
    });
    g.restore();
  }
  function ringText(g, text, r, size) {
    g.font = `${size}px "Rozha One"`;
    const letters = [...text];
    const widths = letters.map((l) => g.measureText(l).width);
    const spare = (TAU * r - widths.reduce((s, w) => s + w, 0)) / letters.length;
    let a = 0;
    letters.forEach((l, i) => {
      a += (widths[i] + spare) / 2 / r;
      g.save();
      g.rotate(a);
      g.fillText(l, 0, -r);
      g.restore();
      a += (widths[i] + spare) / 2 / r;
    });
  }
  /** The seal: initials in script, a lotus, the names and date around the rim. */
  let crest = null;
  function crestArt(initials, rim) {
    crest = crest || drawCrest(initials, rim);
    return crest;
  }
  function drawCrest(initials, rim) {
    const { c, g } = sheet(1024, 1024);
    monogram(g, 1, 0.022, initials);
    lotus(g, 512, 806, 74);
    g.translate(512, 512);
    g.lineWidth = 7;
    const cusps = 32;
    for (let i = 0; i < cusps; i += 1) {
      g.save();
      g.rotate((i / cusps) * TAU);
      const half = Math.PI / cusps;
      g.beginPath(); g.moveTo(-Math.sin(half) * 474, -Math.cos(half) * 474); g.quadraticCurveTo(0, -520, Math.sin(half) * 474, -Math.cos(half) * 474); g.stroke();
      g.beginPath(); g.arc(0, -470, 4.5, 0, TAU); g.fill();
      g.restore();
    }
    [[446, 6], [366, 4]].forEach(([r, w]) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); });
    ringText(g, rim, 390, 45);
    return { c, order: (x, y) => {
      const dx = x - 512; const dy = y - 512;
      if (Math.hypot(dx, dy) < 356) return 0.05 + (x / 1024) * 0.6;
      return 0.3 + (((Math.atan2(dx, -dy) + TAU) % TAU) / TAU) * 0.68;
    } };
  }
  /** Lines of script, set as wide as the sheet allows. */
  function wordsArt(lines) {
    const W = 1500;
    const { g: ruler } = sheet(4, 4);
    ruler.font = `200px ${SCRIPT}`;
    const size = Math.min(420, ((W - 150) * 200) / Math.max(...lines.map((l) => ruler.measureText(l).width)));
    const step = size * 0.98;
    const H = Math.ceil(size * 1.35 + step * (lines.length - 1));
    const { c, g } = sheet(W, H);
    lines.forEach((l, i) => pen(g, l, W / 2, size * 0.92 + step * i, size, 0.013));
    return { c, order: (x, y) => (Math.floor(y / (H / lines.length)) + x / W) / lines.length };
  }

  /* ── Drawing → relief: how the surface leans at every point ── */
  const carved = new Map(); // the same drawing is never carved twice
  function relief(art, bevel) {
    if (!carved.has(art)) carved.set(art, carve(art, bevel));
    const { out, w, h, spots } = carved.get(art);
    const map = new T.DataTexture(out, w, h, T.RGBAFormat);
    map.magFilter = T.LinearFilter; map.minFilter = T.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
    map.needsUpdate = true;
    return { map, spots, ratio: h / w };
  }
  function carve({ c, order }, bevel) {
    const w = c.width; const h = c.height;
    const src = c.getContext('2d').getImageData(0, 0, w, h).data;
    const d = new Float32Array(w * h);
    const at = (x, y) => y * w + x;
    for (let y = 1; y < h - 1; y += 1) for (let x = 1; x < w - 1; x += 1) { const i = at(x, y); if (src[i * 4 + 3] > 127) d[i] = Math.min(d[i - 1] + 1, d[i - w] + 1, d[i - w - 1] + 1.41, d[i - w + 1] + 1.41); }
    for (let y = h - 2; y > 0; y -= 1) for (let x = w - 2; x > 0; x -= 1) { const i = at(x, y); if (d[i]) d[i] = Math.min(d[i], d[i + 1] + 1, d[i + w] + 1, d[i + w + 1] + 1.41, d[i + w - 1] + 1.41); }
    let z = d.map((v) => { const k = 1 - Math.min(1, v / bevel); return Math.sqrt(1 - k * k) * bevel; });
    for (let pass = 0; pass < 2; pass += 1) {
      const n = new Float32Array(w * h);
      for (let y = 1; y < h - 1; y += 1) for (let x = 1; x < w - 1; x += 1) { const i = at(x, y); n[i] = (z[i] * 4 + (z[i - 1] + z[i + 1] + z[i - w] + z[i + w]) * 2 + z[i - w - 1] + z[i - w + 1] + z[i + w - 1] + z[i + w + 1]) / 16; }
      z = n;
    }
    const out = new Uint8Array(w * h * 4);
    const spots = [];
    for (let y = 1; y < h - 1; y += 1) for (let x = 1; x < w - 1; x += 1) {
      const i = at(x, y); const o = ((h - 1 - y) * w + x) * 4;
      const nx = (z[i - 1] - z[i + 1]) * 0.6; const ny = (z[i + w] - z[i - w]) * 0.6; const l = Math.hypot(nx, ny, 1);
      out[o] = (nx / l) * 127 + 128; out[o + 1] = (ny / l) * 127 + 128; out[o + 2] = order(x, y) * 255; out[o + 3] = src[i * 4 + 3];
      if (src[i * 4 + 3] > 200 && (x * 7 + y * 13) % 11 === 0) spots.push([x / w - 0.5, 0.5 - y / h, order(x, y)]);
    }
    return { out, w, h, spots };
  }

  const metalFragment = `
    uniform sampler2D map; uniform float gather, leave, shine, time; uniform vec2 tilt; varying vec2 vUv; varying vec3 vView;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float soft(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
    vec3 ramp(float t){
      vec3 c = mix(vec3(.13, .05, .04), vec3(.50, .27, .10), smoothstep(0., .3, t));
      c = mix(c, vec3(.88, .64, .31), smoothstep(.25, .58, t)); c = mix(c, vec3(1., .87, .60), smoothstep(.52, .85, t));
      return mix(c, vec3(1., .98, .92), smoothstep(.85, 1.25, t));
    }
    void main(){
      vec4 s = texture2D(map, vUv); if (s.a < .02) discard;
      vec3 n = normalize(vec3((s.rg * 255. - 128.) / 127., .62));
      vec3 r = reflect(-normalize(vView + vec3(tilt * .5, 0.)), n);
      float room = .43 + r.y * .34 + r.x * .08;
      room += .62 * smoothstep(.62, .96, dot(r, normalize(vec3(-.45 + tilt.x, .75 + tilt.y * .5, .5))));
      room += .34 * smoothstep(.70, .97, dot(r, normalize(vec3(.8 + tilt.x * .6, .1, .55))));
      room -= .30 * smoothstep(.1, .8, -r.y);
      float along = vUv.x + (vUv.y - .5) * .28;
      room += exp(-pow((along - shine) * 9., 2.)) * .55;
      vec3 c = ramp(room);
      float front = gather * 1.16 - s.b; float a = s.a * smoothstep(0., .09, front);
      c += vec3(1., .86, .58) * smoothstep(.16, .03, front) * step(gather, .999);
      float worn = soft(vUv * vec2(26., 14.)) * .7 + soft(vUv * vec2(90., 50.)) * .3;
      float gone = leave * 1.3 - worn * .95; a *= 1. - smoothstep(0., .1, gone); c += vec3(1., .8, .5) * smoothstep(-.12, .02, gone) * step(.001, leave);
      if (a < .01) discard;
      gl_FragColor = vec4(c, a);
    }`;
  const dustVertex = `
    attribute vec4 seed; attribute float order; uniform float gather, leave, time, dot0; uniform vec2 span; varying float vA; varying float vHot;
    void main(){
      float t = clamp((gather - order * .62) / .38, 0., 1.); float e = 1. - pow(1. - t, 4.);
      vec3 p = position * vec3(span, 1.);
      float a = seed.x * 6.283 + (1. - e) * (2.2 + seed.y * 2.); float r = (1. - e) * (.35 + seed.y * .9) * span.x;
      p += vec3(cos(a) * r, sin(a) * r * .55 - (1. - e) * span.x * .1, (seed.z - .5) * span.x * .5 * (1. - e));
      float g = clamp((leave * 1.5 - seed.w * .5), 0., 1.);
      p += vec3((sin(seed.x * 31. + time) * .16 + .16) * span.x, (-.10 + seed.y * .42) * span.x, seed.z * .3 * span.x) * g * g;
      p.x += sin(p.y * 9. / span.x + time * 1.3 + seed.x * 6.) * .02 * span.x * g;
      float land = smoothstep(.0, .22, gather * 1.16 - order);
      vA = smoothstep(0., .25, t) * mix(.9, .0, land) + (g > 0. ? sin(3.1416 * g) : 0.) * .9;
      vHot = seed.w;
      vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
      gl_PointSize = dot0 * (.35 + seed.z * seed.z * 1.5) / -mv.z;
    }`;
  const dustFragment = `varying float vA, vHot; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - d), 2.2) * vA; if (a < .01) discard; gl_FragColor = vec4(mix(vec3(.95, .66, .28), vec3(1., .93, .74), vHot) * a, a); }`;

  /** @returns a group whose `set({gather, leave, shine, tilt})` plays the metal and its dust together */
  function make(art, width, { bevel = 9, grains = 2400 } = {}) {
    const { map, spots, ratio } = relief(art, bevel);
    const group = new T.Group();
    const shared = { gather: { value: 0 }, leave: { value: 0 }, time: { value: 0 } };
    const metal = new T.ShaderMaterial({
      transparent: true, depthWrite: false, fragmentShader: metalFragment,
      vertexShader: 'varying vec2 vUv; varying vec3 vView; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); vView = -mv.xyz; gl_Position = projectionMatrix * mv; }',
      uniforms: { ...shared, map: { value: map }, shine: { value: -1 }, tilt: { value: new T.Vector2() } },
    });
    const plate = new T.Mesh(new T.PlaneGeometry(width, width * ratio), metal);
    plate.renderOrder = 20;
    const n = Math.min(grains, spots.length);
    const pick = Array.from({ length: n }, () => spots[Math.floor(Math.random() * spots.length)]);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(pick.flatMap(([x, y]) => [x, y, 0.01])), 3));
    geo.setAttribute('order', new T.BufferAttribute(new Float32Array(pick.map((s) => s[2])), 1));
    geo.setAttribute('seed', new T.BufferAttribute(new Float32Array(n * 4).map(() => Math.random()), 4));
    const dust = new T.Points(geo, new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, vertexShader: dustVertex, fragmentShader: dustFragment,
      uniforms: { ...shared, dot0: { value: 1 }, span: { value: new T.Vector2(width, width * ratio) } },
    }));
    dust.renderOrder = 21;
    dust.frustumCulled = false;
    group.add(plate, dust);
    return {
      group, width, height: width * ratio,
      /** @param {number} pixels drawing-buffer height; @param {number} fov camera's, in degrees */
      sizeDust(pixels, fov) { dust.material.uniforms.dot0.value = (pixels / (2 * Math.tan((fov * Math.PI) / 360))) * width * 0.0075; },
      set(v) {
        shared.gather.value = v.gather; shared.leave.value = v.leave; shared.time.value = v.time;
        metal.uniforms.shine.value = v.shine; metal.uniforms.tilt.value.set(v.tiltX || 0, v.tiltY || 0);
        group.visible = v.gather > 0 && v.leave < 1;
        dust.visible = v.gather < 1 || v.leave > 0;
      },
      dispose() { map.dispose(); carved.delete(art); [plate, dust].forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); },
    };
  }

  /** The initials alone, for the top bar. */
  function mark(canvas, initials) {
    const { c, g } = sheet(canvas.width, canvas.height);
    const k = canvas.width / 680;
    g.translate(-172 * k, -210 * k);
    monogram(g, k, 0.035, initials, false);
    paint(canvas, c);
  }
  function paint(canvas, art) {
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(art, 0, 0, canvas.width, canvas.height);
    g.globalCompositeOperation = 'source-in';
    const gold = g.createLinearGradient(0, 0, canvas.width, canvas.height);
    [[0, '#b98a42'], [0.3, '#f6e3b4'], [0.55, '#c99a4b'], [0.8, '#fff1cf'], [1, '#b98a42']].forEach(([s, v]) => gold.addColorStop(s, v));
    g.fillStyle = gold;
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.globalCompositeOperation = 'source-over';
  }

  /* ── The crest on its own canvas, for the last page ────── */
  function seal(canvas, initials, rim, calm) {
    const art = crestArt(initials, rim);
    let renderer = null;
    if (T && !calm) { try { renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { renderer = null; } }
    if (!renderer) { paint(canvas, art.c); return; }
    const px = Math.min(root.devicePixelRatio || 1, 2);
    const side = canvas.clientWidth;
    renderer.setPixelRatio(px); renderer.setSize(side, side, false); renderer.setClearColor(0, 0);
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(30, 1, 0.1, 20);
    camera.position.z = 5.1;
    const relievo = make(art, 2);
    relievo.sizeDust(side * px, 30);
    scene.add(relievo.group);
    let near = false; let since = 0; let aimX = 0; let aimY = 0; let x = 0; let y = 0;
    root.addEventListener('pointermove', (e) => { const b = canvas.getBoundingClientRect(); aimX = Math.max(-1, Math.min(1, (e.clientX - b.left - b.width / 2) / root.innerWidth * 2)); aimY = Math.max(-1, Math.min(1, (e.clientY - b.top - b.height / 2) / root.innerHeight * 2)); }, { passive: true });
    function frame(now) {
      if (!near) return;
      since = since || now;
      const t = (now - since) / 1000;
      x += (aimX - x) * 0.05; y += (aimY - y) * 0.05;
      const k = Math.min(1, t / 3.2);
      relievo.group.rotation.set(y * 0.3 + Math.sin(t * 0.6) * 0.05, x * 0.45 + Math.sin(t * 0.45) * 0.16, 0);
      relievo.set({ gather: k * k * (3 - 2 * k), leave: 0, time: t, shine: ((t - 3) % 6) / 2.4 - 0.3, tiltX: x + Math.sin(t * 0.5) * 0.4, tiltY: -y });
      renderer.render(scene, camera);
      requestAnimationFrame(frame);
    }
    new IntersectionObserver(([e]) => { const was = near; near = e.isIntersecting; if (near && !was) { since = 0; requestAnimationFrame(frame); } }, { threshold: 0.2 }).observe(canvas);
  }

  root.Gilt = { crestArt, wordsArt, make, mark, seal };
})(typeof self !== 'undefined' ? self : this);
