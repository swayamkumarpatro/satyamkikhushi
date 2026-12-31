/* Textures, clips and shaders for the haveli. Needs THREE (r128). */
(function (root) {
  'use strict';
  const T = root.THREE;
  if (!T) return;
  const LOAD_AT_ONCE = 4;

  /* ── Images: load in the order asked, a few at a time ── */
  const queue = [];
  let running = 0;
  function pump() {
    while (running < LOAD_AT_ONCE && queue.length) {
      const job = queue.shift();
      running += 1;
      const img = new Image();
      const finish = (ok) => { running -= 1; job.done(ok ? img : null); pump(); };
      img.onload = () => finish(true);
      img.onerror = () => finish(false);
      img.src = job.src;
    }
  }
  const cache = new Map();
  /** @returns {{texture: THREE.Texture, ready: Promise<boolean>}} a missing file resolves false, never throws */
  function image(src, setup) {
    const key = src + (setup ? setup.toString() : '');
    if (cache.has(key)) return cache.get(key);
    const texture = new T.Texture();
    texture.anisotropy = 4;
    if (setup) setup(texture);
    const ready = new Promise((resolve) => {
      queue.push({ src, done(img) { if (img) { texture.image = img; texture.needsUpdate = true; } resolve(!!img); } });
      pump();
    });
    const entry = { texture, ready };
    cache.set(key, entry);
    return entry;
  }

  /* ── Clips: a still first, the moving picture once it really plays ── */
  const isClip = (src) => /\.(mp4|webm)$/i.test(src);
  function moving(src) {
    const v = document.createElement('video');
    Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none' });
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.src = src;
    const texture = new T.VideoTexture(v);
    texture.minFilter = T.LinearFilter;
    let live = false;
    v.addEventListener('timeupdate', () => { if (v.currentTime > 0) live = true; });
    return {
      texture,
      get live() { return live; },
      get aspect() { return v.videoWidth ? v.videoWidth / v.videoHeight : 16 / 9; },
      play() { if (v.paused) v.play().catch(() => { /* autoplay refused: the still stays up */ }); },
      pause() { if (!v.paused) v.pause(); },
      warm() { if (v.preload === 'none') { v.preload = 'auto'; v.load(); } },
    };
  }

  /* ── The picture behind a door. It fills the screen, can turn into a second
        picture, and finally breaks up like colour powder blown off a plate.
        A tall picture on a wide screen would lose its faces, so `least` says how much of its
        height must stay in view. The room left at the sides is the same picture, mirrored,
        darker, and more blurred the further out it goes. ── */
  const pictureShader = {
    vertex: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragment: `
      uniform sampler2D mapA, mapB, noiseMap;
      uniform float aspectA, aspectB, leastA, planeAspect, mixAmt, dissolve, zoom, time, lit;
      uniform vec2 focusA, focusB; uniform vec3 powder; varying vec2 vUv;
      vec2 cover(vec2 uv, float a, vec2 f, float z){
        vec2 s = planeAspect > a ? vec2(1., a / planeAspect) : vec2(planeAspect / a, 1.);
        s /= z; vec2 o = clamp(vec2(f.x, 1. - f.y) - s * .5, vec2(0.), 1. - s);
        return o + uv * s;
      }
      vec3 whole(vec2 uv, vec2 drift){
        float tall = max(aspectA / planeAspect, leastA);
        vec2 s = vec2(tall * planeAspect / aspectA, tall) / zoom;
        vec2 p = vec2(.5 + (uv.x - .5) * s.x, clamp(1. - focusA.y - s.y * .5, 0., 1. - s.y) + uv.y * s.y) + drift;
        float out_ = max(-p.x, p.x - 1.);
        vec2 q = vec2(1. - abs(1. - abs(p.x)), p.y);
        float soft = smoothstep(-.10, .10, out_);
        if (soft < .004) return texture2D(mapA, q).rgb;
        vec3 sum = vec3(0.);
        for (int i = 0; i < 20; i++) {
          float k = (float(i) + .5) / 20.; float a = float(i) * 2.39996;
          sum += texture2D(mapA, q + vec2(cos(a), sin(a) * aspectA) * sqrt(k) * .085 * soft, soft * 4.6).rgb;
        }
        return sum / 20. * mix(1., .62, smoothstep(-.02, .22, out_));
      }
      void main(){
        vec2 drift = vec2(sin(time * .21), cos(time * .17)) * .004;
        vec3 a = leastA * planeAspect > aspectA ? whole(vUv, drift) : texture2D(mapA, cover(vUv, aspectA, focusA, zoom) + drift).rgb;
        float n = texture2D(noiseMap, vUv * vec2(planeAspect, 1.) * .62 + vec2(0., -time * .012)).r;
        float grain = texture2D(noiseMap, vUv * 5.3).r;
        n = n * .82 + grain * .18;
        if (mixAmt > .001) {
          vec3 b = texture2D(mapB, cover(vUv, aspectB, focusB, zoom)).rgb;
          float m = mixAmt * 1.3 - .15;
          float edge = smoothstep(.12, 0., abs(n - m)) * step(.002, mixAmt) * step(mixAmt, .998);
          a = mix(a, b, smoothstep(n - .03, n + .03, m)) + powder * edge * .7;
        }
        float d = dissolve * 1.36 - .18;
        float keep = smoothstep(d - .015, d + .035, n);
        if (dissolve > .001) {
          float rim = smoothstep(.17, 0., n - d);
          a = mix(a, powder * (.72 + grain * .55), rim);
        } else keep = 1.;
        if (keep < .01) discard;
        gl_FragColor = vec4(a * lit, keep);
      }`,
  };
  function picture(noise, powder) {
    return new T.ShaderMaterial({
      transparent: true, vertexShader: pictureShader.vertex, fragmentShader: pictureShader.fragment,
      uniforms: {
        mapA: { value: null }, mapB: { value: null }, noiseMap: { value: noise },
        aspectA: { value: 1 }, aspectB: { value: 1 }, leastA: { value: 0 }, planeAspect: { value: 1 },
        mixAmt: { value: 0 }, dissolve: { value: 0 }, zoom: { value: 1.03 }, time: { value: 0 }, lit: { value: 1 },
        focusA: { value: new T.Vector2(0.5, 0.5) }, focusB: { value: new T.Vector2(0.5, 0.5) },
        powder: { value: new T.Color(powder) },
      },
    });
  }

  /* ── Printed silk: hangs from its top edge and moves in the breeze ── */
  function silk(texture, opts = {}) {
    return new T.ShaderMaterial({
      side: T.DoubleSide, transparent: true,
      uniforms: {
        map: { value: texture }, time: { value: 0 }, phase: { value: opts.phase || 0 },
        from: { value: new T.Vector2(...(opts.from || [0, 0])) }, size: { value: new T.Vector2(...(opts.size || [1, 1])) },
        gust: { value: 1 }, gone: { value: 0 },
      },
      vertexShader: `
        uniform float time, phase, gust; varying vec2 vUv; varying float vShade;
        void main(){
          vUv = uv; vec3 p = position; float hang = (1. - uv.y);
          float w = hang * (.35 + .65 * hang) * gust;
          float a = uv.x * 7. + time * 1.5 + phase, b = uv.x * 3.1 - uv.y * 4. + time * 1.05 + phase * 1.7;
          p.z += (sin(a) * .032 + sin(b) * .055) * w;
          p.x += sin(time * .7 + phase + uv.y * 2.) * .018 * hang;
          vShade = 1. + (cos(a) * .10 + cos(b) * .085) * w;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `
        uniform sampler2D map; uniform vec2 from, size; uniform float gone; varying vec2 vUv; varying float vShade;
        void main(){
          vec2 uv = gl_FrontFacing ? vUv : vec2(1. - vUv.x, vUv.y);
          vec4 c = texture2D(map, from + uv * size);
          float weave = .985 + .015 * sin(vUv.x * 900.) * sin(vUv.y * 900.);
          float cusp = .05 * (1. - abs(sin(vUv.x * 3.14159 * 6.)));
          if (vUv.y < cusp) discard;
          float hem = smoothstep(.0, .012, min(vUv.x, 1. - vUv.x)) * smoothstep(.022, .03, vUv.y - cusp);
          gl_FragColor = vec4(mix(vec3(.93,.68,.24) * (.8 + .3 * sin(vUv.x * 60. + vUv.y * 40.)), c.rgb, hem) * vShade * weave, 1. - gone);
        }`,
    });
  }

  /* ── Sky: a clear gradient with a soft sun, tinted through the day ── */
  function sky() {
    return new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false,
      uniforms: { night: { value: 0 }, time: { value: 0 }, top: { value: new T.Color('#3f86d6') }, low: { value: new T.Color('#cfe6f7') }, sun: { value: new T.Color('#fff3d6') }, sunDir: { value: new T.Vector3(0.45, 0.42, -0.8).normalize() } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `
        uniform vec3 top, low, sun, sunDir; uniform float night, time; varying vec3 vDir;
        float rnd(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        void main(){
          vec3 d = normalize(vDir); float h = clamp(d.y * 1.5 + .04, 0., 1.);
          vec3 c = mix(low, top, pow(h, .62));
          float s = max(dot(d, sunDir), 0.); c += sun * (pow(s, 9.) * .30 + pow(s, 120.) * .5) * (1. - night);
          if (night > .01) {
            vec3 q = d * 62., cell = floor(q), at = fract(q) - .5; float k = rnd(cell);
            float star = step(.955, k) * smoothstep(.16, .0, length(at)) * (.55 + .45 * sin(time * (.6 + k * 40. - 38.) + k * 900.));
            c += vec3(1., .93, .8) * star * night * smoothstep(.05, .5, h) * .9;
          }
          float g = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          gl_FragColor = vec4(c + (g - .5) * .012, 1.);
        }`,
    });
  }

  /* ── A photo thrown onto simple walls from where it was taken, so the
        flat picture of the corridor becomes a place you can walk into. ── */
  function projected(texture, eye, opts) {
    return new T.ShaderMaterial({
      transparent: !!opts.hole, side: T.DoubleSide,
      uniforms: {
        map: { value: texture }, eye: { value: eye }, centre: { value: new T.Vector2(opts.cx, 1 - opts.cy) },
        focal: { value: opts.focal }, aspect: { value: opts.aspect }, warm: { value: 0 },
        hole: { value: opts.hole || null }, cut: { value: opts.hole ? 1 : 0 },
      },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `
        uniform sampler2D map, hole; uniform vec3 eye; uniform vec2 centre; uniform float focal, aspect, warm, cut; varying vec3 vW;
        void main(){
          vec3 d = vW - eye; float z = max(-d.z, .001);
          vec2 uv = centre + focal * vec2(d.x / z, d.y / z * aspect);
          vec2 m = abs(mod(uv + 1., 2.) - 1.);
          float a = 1.;
          if (cut > .5) { a = 1. - texture2D(hole, clamp(uv, 0., 1.)).r; if (a < .02) discard; }
          vec3 c = texture2D(map, m).rgb;
          float far = smoothstep(6., 17., z);
          c = mix(c, vec3(1., .95, .82), clamp(far * .35 + warm * (.25 + far), 0., 1.));
          gl_FragColor = vec4(c, a);
        }`,
    });
  }

  /* ── The palace front: lit from within at dusk, plain daylight by the time you reach it ── */
  function palace(texture) {
    return new T.ShaderMaterial({
      transparent: true, uniforms: { map: { value: texture }, opacity: { value: 1 }, night: { value: 1 }, time: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `
        uniform sampler2D map; uniform float opacity, night, time; varying vec2 vUv;
        void main(){
          vec4 t = texture2D(map, vUv); if (t.a * opacity < .01) discard;
          vec3 c = t.rgb; float l = dot(c, vec3(.3, .59, .11));
          float open = max(smoothstep(.05, -.01, c.r - c.b) * smoothstep(.42, .62, l), smoothstep(-.01, .05, c.g - c.r)) * smoothstep(.385, .35, vUv.y) * smoothstep(.13, .17, vUv.y);
          float floods = .72 + .28 * cos((vUv.x - .5) * 44.);
          float up = exp(-max(0., vUv.y - .16) * 2.7) * floods * 1.15 + smoothstep(.45, .95, vUv.y) * .5 + .2;
          vec3 stone = mix(vec3(l), c, .62);
          vec3 dusk = stone * vec3(.26, .17, .46) + stone * (.42 + l) * vec3(1.95, 1.34, .74) * up;
          float side = smoothstep(.385, .43, abs(vUv.x - .5)) * smoothstep(.5, .4, vUv.y);
          float wall = smoothstep(.03, .10, c.r - c.g) * smoothstep(.02, .09, c.r - c.b);
          t.a *= 1. - side * (1. - wall) * smoothstep(0., .4, night);
          vec3 lamp = mix(vec3(.98, .55, .20), vec3(1., .83, .52), smoothstep(.2, .5, vUv.y)) * (.92 + .05 * sin(time * 2.1 + vUv.x * 30.));
          dusk = mix(dusk, lamp, open);
          gl_FragColor = vec4(mix(c, dusk, night), t.a * opacity);
        }`,
    });
  }

  root.Materials = { image, moving, isClip, picture, silk, sky, projected, palace };
})(typeof self !== 'undefined' ? self : this);
