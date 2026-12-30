/*
 * Exiozz — fond animé : des vagues de lumière grises, douces et aléatoires (différentes à chaque visite).
 * Dessiné en petit par la carte graphique puis agrandi : très léger. En pause quand l'onglet est caché.
 * Force de la lumière : --beam-a dans theme.css. Vitesse : SPEED ci-dessous.
 */
(() => {
  const SPEED = .055, FPS = 30, SCALE = .25;
  const cv = document.createElement("canvas");
  cv.className = "waves"; cv.setAttribute("aria-hidden", "true");
  const gl = cv.getContext("webgl", { alpha: true, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return; // le fond fixe de theme.css reste affiché
  const FRAG = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform vec2 size; uniform float t; uniform vec2 seed;
    vec2 h(vec2 p) { p = mod(p, 289.); vec3 a = fract(p.xyx * vec3(.1031, .1030, .0973)); a += dot(a, a.yzx + 33.33); return fract((a.xx + a.yz) * a.zy) * 2. - 1.; }
    float n(vec2 p) {
      vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.);
      return mix(mix(dot(h(i), f), dot(h(i + vec2(1, 0)), f - vec2(1, 0)), u.x), mix(dot(h(i + vec2(0, 1)), f - vec2(0, 1)), dot(h(i + 1.), f - 1.), u.x), u.y);
    }
    void main() {
      vec2 p = gl_FragCoord.xy / max(size.x, size.y) * 2.1 + seed;
      vec2 q = vec2(n(p * .9 + vec2(t, -t * .6)), n(p * .9 + vec2(7.3 - t * .7, 3.1 + t)));
      vec2 r = p + q * 1.3;
      float wave = .5 + .5 * sin((n(r * .8 + vec2(-t * .5, t * .4)) * 2.2 + r.y * .55 + r.x * .3) * 5.5 + t * 2.);
      float zone = smoothstep(-.22, .42, n(p * .75 + q * .6 + vec2(t * .8, 11. - t * .5)));
      float a = pow(wave, 2.2) * zone;
      gl_FragColor = vec4(a);
    }`;
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, "attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }"));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const U = k => gl.getUniformLocation(prog, k), uSize = U("size"), uT = U("t");
  gl.uniform2f(U("seed"), Math.random() * 100, Math.random() * 100);

  let time = Math.random() * 20, last = 0, raf = 0;
  const draw = () => { gl.uniform1f(uT, time); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const resize = () => {
    const w = Math.max(1, Math.round(innerWidth * SCALE)), h = Math.max(1, Math.round(innerHeight * SCALE));
    if (cv.width === w && cv.height === h) return;
    cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); gl.uniform2f(uSize, w, h); draw();
  };
  const tick = now => {
    raf = requestAnimationFrame(tick);
    if (now - last < 1000 / FPS - 2) return;
    time += Math.min(100, now - last) / 1000 * SPEED; last = now; draw();
  };
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const run = () => { cancelAnimationFrame(raf); if (!document.hidden && !still.matches) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  cv.addEventListener("webglcontextlost", () => { cancelAnimationFrame(raf); cv.remove(); document.documentElement.classList.remove("has-waves"); });
  document.body.prepend(cv);
  document.documentElement.classList.add("has-waves");
  resize(); addEventListener("resize", resize);
  document.addEventListener("visibilitychange", run); still.addEventListener("change", run); run();
})();
