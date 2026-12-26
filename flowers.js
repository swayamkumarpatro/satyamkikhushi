/* Real flowers by the hundred: garlands that swing, and
   lamp glows. Everything moves on the graphics card, so phones keep up. Needs THREE. */
(function (root) {
  'use strict';
  const T = root.THREE;
  if (!T) return;
  const CELLS = 6; // marigold ×2, rose ×2, white sevanti, cream
  const clock = { value: 0 };
  const tint = { value: new T.Color('#fff') };
  const rand = (i, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const GARLAND = [0, 1, 0, 1, 0, 1, 4];
  const JASMINE = [4, 4, 5, 4, 4];

  const vertexShader = `
    attribute vec3 iPos; attribute vec4 iLook, iMove; // size, turn, cell, shade / -, swing, seed, -
    uniform float time;
    varying vec2 vUv; varying float vShade, vCell;
    void main(){
      vec3 c = iPos;
      float g = sin(time * 1.15 + iPos.x * .9 + iPos.z * .7) + .5 * sin(time * 2.1 + iPos.x * 2.3 + iMove.z * 2.);
      c.x += g * .028 * iMove.y; c.z += cos(time * .95 + iPos.x * 1.4) * .035 * iMove.y;
      float r = iLook.y + g * .05; vec2 q = position.xy * iLook.x;
      vec4 mv = modelViewMatrix * vec4(c, 1.);
      mv.xy += vec2(q.x * cos(r) - q.y * sin(r), q.x * sin(r) + q.y * cos(r));
      gl_Position = projectionMatrix * mv;
      vUv = uv; vCell = iLook.z; vShade = iLook.w;
    }`;
  const fragmentShader = `
    uniform sampler2D map; uniform vec3 tint; varying vec2 vUv; varying float vShade, vCell;
    void main(){
      vec4 c = texture2D(map, vec2((vCell + clamp(vUv.x, .01, .99)) / ${CELLS}.0, vUv.y));
      float a = clamp((c.a - .5) / max(fwidth(c.a), .001) + .5, 0., 1.);
      if (a < .06) discard;
      gl_FragColor = vec4(c.rgb * vShade * tint, a);
    }`;

  /** @param {{p:THREE.Vector3, size:number, cell:number, swing?:number, shade?:number}[]} list */
  function cloud(list) {
    const quad = new T.PlaneGeometry(1, 1);
    const geo = new T.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute('position', quad.attributes.position);
    geo.setAttribute('uv', quad.attributes.uv);
    const pack = (n, fn) => new T.InstancedBufferAttribute(new Float32Array(list.flatMap(fn)), n);
    geo.setAttribute('iPos', pack(3, (f) => f.p.toArray()));
    geo.setAttribute('iLook', pack(4, (f, i) => [f.size * (0.9 + rand(i, 2) * 0.22), rand(i, 3) * 6.28, f.cell, f.shade || 0.86 + rand(i, 4) * 0.24]));
    geo.setAttribute('iMove', pack(4, (f, i) => [0, f.swing === undefined ? 1 : f.swing, rand(i, 5), 0]));
    geo.instanceCount = list.length;
    const mat = new T.ShaderMaterial({
      vertexShader, fragmentShader, side: T.DoubleSide, extensions: { derivatives: true },
      uniforms: {
        map: { value: root.Materials.image('img/flowers.webp').texture }, time: clock, tint,
      },
    });
    mat.alphaToCoverage = true;
    const m = new T.Mesh(geo, mat);
    m.frustumCulled = false;
    return m;
  }

  /** Flowers threaded along lines; the lower a flower hangs, the more it swings. */
  function garlands(lines, size, pattern = GARLAND) {
    const list = [];
    lines.forEach((pts, l) => {
      const top = Math.max(...pts.map((p) => p.y));
      let n = l;
      for (let i = 1; i < pts.length; i += 1) {
        const steps = Math.max(1, Math.round(pts[i].distanceTo(pts[i - 1]) / (size * 0.6)));
        for (let k = 0; k < steps; k += 1) {
          const p = pts[i - 1].clone().lerp(pts[i], k / steps);
          p.z += (rand(n, l) - 0.5) * size * 0.3;
          list.push({ p, size: size * 1.12, cell: pattern[n % pattern.length], swing: (top - p.y) * 1.3 });
          n += 1;
        }
      }
      const end = pts[pts.length - 1];
      if (pts.length === 2) { // a hanging string finishes in a rose and a white tuft
        list.push({ p: end.clone().add(new T.Vector3(0, -size * 0.3, 0.01)), size: size * 1.5, cell: 5, swing: (top - end.y) * 1.3 });
        [-0.4, 0.4, 0].forEach((x) => list.push({ p: end.clone().add(new T.Vector3(x * size, -size * 1.2, 0.02)), size: size * 1.05, cell: 4, swing: (top - end.y) * 1.35 }));
      }
    });
    return cloud(list);
  }

  /** Warm halos round the lamps, each flickering on its own. */
  function glows(points, size, colour = '#ffb347') {
    const list = points.map((p) => ({ p, size, cell: 0 }));
    const m = cloud(list);
    m.material.dispose();
    m.material = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { time: clock, colour: { value: new T.Color(colour) } },
      vertexShader: `attribute vec3 iPos; attribute vec4 iLook, iMove; uniform float time; varying vec2 vUv; varying float vF;
        void main(){ float s = iMove.z * 40.; vF = .72 + .16 * sin(time * 7.3 + s) + .12 * sin(time * 12.7 + s * 1.7);
          vec4 mv = modelViewMatrix * vec4(iPos, 1.); mv.xy += position.xy * iLook.x * (.9 + vF * .15); vUv = uv; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 colour; varying vec2 vUv; varying float vF;
        void main(){ float d = length(vUv - .5) * 2.; float a = pow(max(0., 1. - d), 2.6) + pow(max(0., 1. - d * 3.2), 2.) * .8; gl_FragColor = vec4(colour * a * vF, 1.); }`,
    });
    m.renderOrder = 4;
    return m;
  }

  root.Flowers = { garlands, glows, clock, tint, JASMINE };
})(typeof self !== 'undefined' ? self : this);
