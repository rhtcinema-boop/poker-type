/* カードを開ける場面の立体の舞台（WebGL）。発光のにじみ・光の柱・衝撃波・粒子・カメラの揺れ。
   読み込めなかった端末では window.Stage3D が無いので、ページ側は平面の演出に戻る。 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// 仕上げ：色ずれ・放射のぼかし・周辺減光・粒状感・白飛ばし
const FINAL = { uniforms: { tDiffuse: { value: null }, ca: { value: 0 }, blur: { value: 0 }, vig: { value: .9 }, flash: { value: 0 }, time: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float ca; uniform float blur; uniform float vig; uniform float flash; uniform float time; varying vec2 vUv;
  float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main(){ vec2 d = vUv - .5; float r = length(d); vec3 c = vec3(0.);
    for (int i = 0; i < 6; i++){ float t = float(i) / 5.; vec2 u = vUv - d * blur * .16 * t; vec2 o = d * ca * (1. + r * 2.);
      c += vec3(texture2D(tDiffuse, u + o).r, texture2D(tDiffuse, u).g, texture2D(tDiffuse, u - o).b); }
    c /= 6.; c *= 1. - vig * smoothstep(.35, .95, r) * .75; c += (rnd(vUv * 900. + time) - .5) * .035; c = mix(c, vec3(1.), flash);
    gl_FragColor = vec4(c, 1.); }` };

const TIER = [0xffffff, 0x3aa0ff, 0x31d67b, 0xff3b5c, 0xffc21a, 0xffffff];
const E = {
  out: t => 1 - Math.pow(1 - t, 3), in: t => t * t * t,
  io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  back: t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};
const PW = 1.86, PH = 2.86, TOP = 0.13;       // パックの幅・高さ・破る部分の割合
const CW = 1.32, CH = CW * 1056 / 756;       // カード

function dotTexture(){
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t;
}
function packTexture(art){
  const W = 600, H = 924, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const F = '"Noto Sans JP","Hiragino Sans",sans-serif';
  // 地：深い赤〜黒の箔に、斜めの金の筋
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#a3122a'); gr.addColorStop(.55, '#5a0716'); gr.addColorStop(1, '#22040c'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.save(); g.globalAlpha = .16; g.strokeStyle = '#ffd86b'; g.lineWidth = 14; for (let x = -H; x < W; x += 54){ g.beginPath(); g.moveTo(x, 0); g.lineTo(x + H, H); g.stroke(); } g.restore();
  // 上下の圧着の帯（金）
  const band = (y, h) => { const b = g.createLinearGradient(0, y, 0, y + h); b.addColorStop(0, '#fff3b0'); b.addColorStop(.5, '#e0a521'); b.addColorStop(1, '#8a5a00'); g.fillStyle = b; g.fillRect(0, y, W, h); g.fillStyle = 'rgba(60,30,0,.35)'; for (let x = 4; x < W; x += 12) g.fillRect(x, y + 3, 4, h - 6); };
  band(0, H * TOP - 4); band(H * .935, H * .065);
  g.strokeStyle = 'rgba(255,240,180,.85)'; g.lineWidth = 3; g.setLineDash([12, 9]); g.beginPath(); g.moveTo(0, H * TOP); g.lineTo(W, H * TOP); g.stroke(); g.setLineDash([]);
  // 絵の窓
  const ax = 34, ay = 150, aw = W - 68, ah = 500;
  g.save(); g.beginPath(); g.roundRect(ax, ay, aw, ah, 22); g.clip();
  if (art){ const sc = Math.max(aw / art.width, ah / art.height), w = art.width * sc, h = art.height * sc; g.drawImage(art, ax + (aw - w) / 2, ay + (ah - h) * .46, w, h); }
  else { g.fillStyle = '#16122b'; g.fillRect(ax, ay, aw, ah); }
  const sh = g.createLinearGradient(0, ay + ah - 160, 0, ay + ah); sh.addColorStop(0, 'rgba(20,4,10,0)'); sh.addColorStop(1, 'rgba(20,4,10,.85)'); g.fillStyle = sh; g.fillRect(ax, ay + ah - 160, aw, 160);
  g.restore();
  const gold = g.createLinearGradient(0, 0, W, 0); gold.addColorStop(0, '#fff3b0'); gold.addColorStop(.5, '#ffc21a'); gold.addColorStop(1, '#b57600');
  g.strokeStyle = gold; g.lineWidth = 9; g.beginPath(); g.roundRect(ax, ay, aw, ah, 22); g.stroke();
  // 題字（面取りの金文字）
  g.textAlign = 'center'; g.lineJoin = 'round';
  const title = (txt, y, size) => { g.font = '900 ' + size + 'px ' + F; for (let k = 7; k >= 1; k--){ g.lineWidth = 12; g.strokeStyle = '#1a0603'; g.strokeText(txt, W / 2 + k * .5, y + k); g.fillStyle = '#7a4300'; g.fillText(txt, W / 2 + k * .5, y + k); }
    g.lineWidth = 12; g.strokeStyle = '#1a0603'; g.strokeText(txt, W / 2, y); const t = g.createLinearGradient(0, y - size * .86, 0, y + size * .1); t.addColorStop(0, '#fffbd6'); t.addColorStop(.4, '#ffe066'); t.addColorStop(.55, '#ffb300'); t.addColorStop(1, '#ffe98a'); g.fillStyle = t; g.fillText(txt, W / 2, y); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.9)'; g.strokeText(txt, W / 2, y - .5); };
  title('10秒', 640, 96); title('ポーカー診断', 738, 72);
  g.font = '900 24px ' + F; g.fillStyle = '#ffe9a8'; g.fillText('P O K E R   T Y P E   C A R D', W / 2, 790);
  g.fillStyle = '#16122b'; g.beginPath(); g.roundRect(W / 2 - 140, 808, 280, 46, 23); g.fill(); g.strokeStyle = gold; g.lineWidth = 3; g.stroke(); g.fillStyle = '#fff'; g.font = '900 24px ' + F; g.fillText('1パック 1枚入り', W / 2, 840);
  g.strokeStyle = gold; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const FOIL_V = `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const FOIL_F = `uniform sampler2D map; uniform float time; uniform vec3 glow; uniform float glowAmt; uniform float alpha; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){ vec3 base = texture2D(map, vUv).rgb; float fr = 1. - abs(dot(normalize(vN), normalize(vV)));
  float ph = vUv.x * 1.6 + vUv.y * 2.4 + fr * 3. + time * .35; vec3 rb = .5 + .5 * cos(6.2831 * (ph + vec3(0., .33, .67)));
  float st = pow(.5 + .5 * sin((vUv.x + vUv.y) * 5. - time * 2.4), 6.);
  vec3 col = base * (.82 + .3 * st) + rb * (.05 + .22 * fr) + glow * glowAmt * (.3 + fr);
  gl_FragColor = vec4(col, alpha); }`;
const HOLO_F = `uniform float time; uniform float amt; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){ float fr = 1. - abs(dot(normalize(vN), normalize(vV))); float ph = vUv.x * 1.2 + vUv.y * 1.8 + fr * 4. + time * .5;
  vec3 rb = .5 + .5 * cos(6.2831 * (ph + vec3(0., .33, .67))); float band = pow(.5 + .5 * sin((vUv.x * 1.3 + vUv.y) * 4. - time * 2.), 8.);
  gl_FragColor = vec4(rb * (.35 + fr) * amt + vec3(band) * amt * .9, 1.); }`;
const BG_V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const BG_F = `uniform float time; uniform vec3 col; uniform float power; uniform float rb; uniform float base; uniform float gain; varying vec2 vUv;
void main(){ vec2 p = vUv - .5; float r = length(p) * 2.; float a = atan(p.y, p.x);
  float rays = pow(abs(sin(a * 9. + time * .5)), 5.) * smoothstep(1.3, 0.05, r);
  float rays2 = pow(abs(sin(a * 23. - time * .9)), 9.) * smoothstep(1.0, 0.1, r) * .6;
  float glow = exp(-r * 2.4);
  vec3 c = col; if (rb > .5) c = (.5 + .4 * cos(6.2831 * (a / 6.2831 + time * .25 + vec3(0., .33, .67)))) * .8;
  vec3 o = vec3(.03, .012, .1) * (1.3 - r * .6) * base + c * gain * ((rays + rays2) * power * .32 + glow * (.05 + power * .22));
  gl_FragColor = vec4(o, 1.); }`;
const PIL_F = `uniform vec3 col; uniform float amt; varying vec2 vUv;
void main(){ float x = 1. - abs(vUv.x - .5) * 2.; float a = pow(x, 2.2) * pow(1. - vUv.y, .7) * amt; gl_FragColor = vec4(col * a * .75 + vec3(a * a * a * .35), 1.); }`;

async function start(host, opt){
  opt = opt || {};
  const skip = () => !!(opt.skip && opt.skip());
  const W = host.clientWidth || 360, H = host.clientHeight || 640;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(W, H); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; host.innerHTML = ''; host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05021a);
  const camera = new THREE.PerspectiveCamera(38, W / H, .1, 100); const camBase = new THREE.Vector3(0, 0, W / H < .6 ? 6.6 : 5.6); camera.position.copy(camBase);
  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.34, 0.55, 0.9); composer.addPass(bloom); composer.addPass(new OutputPass());
  const fin = new ShaderPass(FINAL); composer.addPass(fin); const FX = fin.uniforms;
  const dot = dotTexture(), U = { time: { value: 0 } };
  const ADD = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };

  // 背景：回る光の筋
  const bgM = new THREE.ShaderMaterial({ uniforms: { time: U.time, col: { value: new THREE.Color(0x6a5cff) }, power: { value: .15 }, rb: { value: 0 }, base: { value: 1 }, gain: { value: 1 } }, vertexShader: BG_V, fragmentShader: BG_F, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), bgM); bg.position.z = -6; scene.add(bg);

  // 舞台の絵：奥に宝物殿、手前に両開きの扉（絵が無い端末・絵が未完成のときは使わない）
  const loadTex = u => new Promise(ok => { if (!u) return ok(null); new THREE.TextureLoader().load(u, t => { t.colorSpace = THREE.SRGBColorSpace; ok(t); }, undefined, () => ok(null)); });
  const [doorTex, insideTex] = await Promise.all([loadTex(opt.door), loadTex(opt.inside)]);
  const fit = z => { const d = camBase.z - z, h = 2 * Math.tan(THREE.MathUtils.degToRad(19)) * d; return [h * (W / H), h]; };
  const cover = (tex, z, grow) => { const [vw, vh] = fit(z), ia = tex.image.width / tex.image.height, va = vw / vh; const sc = (grow || 1.04); return ia > va ? [vh * ia * sc, vh * sc] : [vw * sc, vw / ia * sc]; };
  let inside = null, doorL = null, doorR = null, seam = null, seamGlow = null, doorW = 0;
  if (insideTex){ const [w, h] = cover(insideTex, -5); inside = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: insideTex, color: 0x4a4660 })); inside.position.z = -5; scene.add(inside); bgM.uniforms.base.value = 0; bgM.uniforms.gain.value = .5; bg.position.z = -4.6; renderer.toneMappingExposure = .82; bloom.threshold = .93; }
  if (doorTex){
    const [w, h] = cover(doorTex, -1.6); doorW = w;
    const half = (left) => { const g = new THREE.PlaneGeometry(w / 2, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, left ? uv.getX(i) * .5 : .5 + uv.getX(i) * .5); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: doorTex, color: 0x8a8498 })); m.position.set(left ? -w / 4 : w / 4, 0, -1.6); scene.add(m); return m; };
    doorL = half(true); doorR = half(false);
    seam = new THREE.Mesh(new THREE.PlaneGeometry(.06, h), new THREE.MeshBasicMaterial({ color: 0xffffff, ...ADD, opacity: 0 })); seam.position.z = -1.55; scene.add(seam);
    seamGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xffffff, ...ADD, opacity: 0 })); seamGlow.scale.set(1.2, h * 1.5, 1); seamGlow.position.z = -1.5; scene.add(seamGlow);
  }

  // パック（下の本体と、破って飛ばす上の帯）
  const packArt = await new Promise(ok => { if (!opt.packArt) return ok(null); const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = opt.packArt; });
  try { await document.fonts.load('900 40px "Noto Sans JP"', '10秒ポーカー診断1パック枚入り'); } catch(e){}
  const ptex = packTexture(packArt);
  const mkFoil = () => new THREE.ShaderMaterial({ uniforms: { map: { value: ptex }, time: U.time, glow: { value: new THREE.Color(0xffffff) }, glowAmt: { value: 0 }, alpha: { value: 1 } }, vertexShader: FOIL_V, fragmentShader: FOIL_F, side: THREE.DoubleSide, transparent: true });
  const pack = new THREE.Group(); scene.add(pack); pack.visible = !doorTex;
  const gB = new THREE.PlaneGeometry(PW, PH * (1 - TOP), 1, 1), gT = new THREE.PlaneGeometry(PW, PH * TOP, 1, 1);
  const uvB = gB.attributes.uv, uvT = gT.attributes.uv;
  for (let i = 0; i < uvB.count; i++) uvB.setY(i, uvB.getY(i) * (1 - TOP)); for (let i = 0; i < uvT.count; i++) uvT.setY(i, (1 - TOP) + uvT.getY(i) * TOP);
  const mB = mkFoil(), mT = mkFoil();
  const body = new THREE.Mesh(gB, mB); body.position.y = -PH * TOP / 2; pack.add(body);
  const top = new THREE.Mesh(gT, mT); top.position.y = PH / 2 - PH * TOP / 2; pack.add(top);
  const cutY = PH / 2 - PH * TOP;
  const cutM = new THREE.MeshBasicMaterial({ color: 0xffffff, ...ADD }); const cut = new THREE.Mesh(new THREE.PlaneGeometry(PW, .05), cutM); cut.position.set(0, cutY, .01); cut.scale.x = 0.0001; pack.add(cut);

  // 後光・輪・まわる粒
  const auraM = new THREE.SpriteMaterial({ map: dot, color: 0xffffff, ...ADD, opacity: .0 }); const aura = new THREE.Sprite(auraM); aura.scale.set(5.2, 5.2, 1); aura.position.z = -.6; scene.add(aura);
  const rings = [0, 1].map(i => { const m = new THREE.Mesh(new THREE.TorusGeometry(1.75 + i * .25, .018, 8, 96), new THREE.MeshBasicMaterial({ color: 0xffffff, ...ADD, opacity: 0 })); m.rotation.x = 1.2 + i * .5; scene.add(m); return m; });
  const ON = 700, oPos = new Float32Array(ON * 3), oSeed = new Float32Array(ON * 4);
  for (let i = 0; i < ON; i++){ oSeed[i * 4] = Math.random() * 6.283; oSeed[i * 4 + 1] = 1.3 + Math.random() * 1.5; oSeed[i * 4 + 2] = (Math.random() - .5) * 3.4; oSeed[i * 4 + 3] = .4 + Math.random() * 1.2; }
  const oGeo = new THREE.BufferGeometry(); oGeo.setAttribute('position', new THREE.BufferAttribute(oPos, 3));
  const oMat = new THREE.PointsMaterial({ size: .07, map: dot, color: 0xffffff, ...ADD, opacity: 0 }); const orbit = new THREE.Points(oGeo, oMat); scene.add(orbit);
  let orbitSpeed = .6, orbitPull = 1;

  // はじける粒
  const BN = 3200, bPos = new Float32Array(BN * 3).fill(999), bCol = new Float32Array(BN * 3), bVel = new Float32Array(BN * 3), bLife = new Float32Array(BN), bG = new Float32Array(BN); let bi = 0;
  const bGeo = new THREE.BufferGeometry(); bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3)); bGeo.setAttribute('color', new THREE.BufferAttribute(bCol, 3));
  const burst = new THREE.Points(bGeo, new THREE.PointsMaterial({ size: .1, map: dot, vertexColors: true, ...ADD })); burst.frustumCulled = false; scene.add(burst);
  const tmpC = new THREE.Color();
  function emit(n, x, y, z, speed, color, o){
    o = o || {};
    for (let k = 0; k < n; k++){
      const i = bi; bi = (bi + 1) % BN;
      const th = Math.random() * 6.283, ph = Math.acos(2 * Math.random() - 1), sp = speed * (.25 + Math.random());
      let vx = Math.sin(ph) * Math.cos(th) * sp, vy = Math.sin(ph) * Math.sin(th) * sp, vz = Math.cos(ph) * sp * .6;
      if (o.up){ vy = Math.abs(vy) * 1.8 + sp * .8; vx *= .45; }
      bPos[i * 3] = x + (Math.random() - .5) * (o.w || 0); bPos[i * 3 + 1] = y; bPos[i * 3 + 2] = z;
      bVel[i * 3] = vx; bVel[i * 3 + 1] = vy; bVel[i * 3 + 2] = vz; bLife[i] = (o.life || 1) * (.5 + Math.random() * .8); bG[i] = o.g == null ? 2.2 : o.g;
      if (color === 'rb') tmpC.setHSL(Math.random(), 1, .6); else { tmpC.set(color); if (Math.random() < .35) tmpC.lerp(new THREE.Color(0xffffff), .7); }
      bCol[i * 3] = tmpC.r; bCol[i * 3 + 1] = tmpC.g; bCol[i * 3 + 2] = tmpC.b;
    }
  }
  // 衝撃波
  const shocks = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 72), new THREE.MeshBasicMaterial({ color: 0xffffff, ...ADD, opacity: 0, side: THREE.DoubleSide })); m.position.z = -.2; scene.add(m); return m; }); let si = 0;
  function shock(color, big){ const m = shocks[si]; si = (si + 1) % shocks.length; m.material.color.set(color); m.scale.setScalar(.3); m.material.opacity = 1; tw(big ? .9 : .65, t => { m.scale.setScalar(.3 + E.out(t) * (big ? 9 : 6)); m.material.opacity = 1 - t; }); }
  // 光の柱
  const pilM = new THREE.ShaderMaterial({ uniforms: { col: { value: new THREE.Color(0xffffff) }, amt: { value: 0 } }, vertexShader: BG_V, fragmentShader: PIL_F, ...ADD, side: THREE.DoubleSide });
  const pillar = new THREE.Group(); [0, 1].forEach(i => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 9), pilM); m.position.y = 4.5; m.rotation.y = i * 1.2; pillar.add(m); }); pillar.position.y = cutY; pillar.scale.y = 0.001; scene.add(pillar);

  // 最高レアの光輪
  const halos = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.RingGeometry(.955, 1, 128), new THREE.MeshBasicMaterial({ color: [0xffd75e, 0xff9ad5, 0x8fd0ff][i], ...ADD, opacity: 0, side: THREE.DoubleSide })); m.visible = false; scene.add(m); return m; });
  // カード
  const card = new THREE.Group(); card.visible = false; scene.add(card);
  const ctex = new THREE.CanvasTexture(opt.card); ctex.colorSpace = THREE.SRGBColorSpace; ctex.anisotropy = 4;
  const btex = await new Promise(ok => new THREE.TextureLoader().load(opt.back, t => { t.colorSpace = THREE.SRGBColorSpace; ok(t); }, undefined, () => ok(null)));
  const cg = new THREE.PlaneGeometry(CW, CH);
  const front = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ map: ctex })); front.position.z = .004; card.add(front);
  const backM = new THREE.Mesh(cg, new THREE.MeshBasicMaterial(btex ? { map: btex } : { color: 0x1a1640 })); backM.rotation.y = Math.PI; backM.position.z = -.004; card.add(backM);
  const holoAmt = opt.rar === 'UR' ? .2 : opt.rar === 'R' ? .12 : 0;
  const holoM = new THREE.ShaderMaterial({ uniforms: { time: U.time, amt: { value: holoAmt } }, vertexShader: FOIL_V, fragmentShader: HOLO_F, ...ADD });
  const holo = new THREE.Mesh(cg, holoM); holo.position.z = .008; card.add(holo);
  const cglowM = new THREE.SpriteMaterial({ map: dot, color: 0xffffff, ...ADD, opacity: 0 }); const cglow = new THREE.Sprite(cglowM); cglow.scale.set(4.6, 4.6, 1); cglow.position.z = -.5; card.add(cglow);

  // 動きの管理
  const tweens = []; let shakeAmt = 0, alive = true, last = performance.now(), tierNow = 0, floatOn = false, col = new THREE.Color(0xffffff);
  let timeScale = 1, stopUntil = 0, fovKick = 0, emberOn = false;
  const cam = { x: 0, y: 0, z: 0, ly: 0, roll: 0 };            // カメラのずらし量（基準からの差）と注視点の高さ
  const hit = (ms, sc) => { if (skip()) return; timeScale = sc == null ? .04 : sc; stopUntil = performance.now() + ms; };   // ヒットストップ
  const punch = a => { fovKick = Math.max(fovKick, a); };        // 一瞬の寄り
  const aber = a => { FX.ca.value = Math.max(FX.ca.value, a); }; // 色ずれ
  const zoomBlur = a => { FX.blur.value = Math.max(FX.blur.value, a); };
  const whiteout = a => { FX.flash.value = Math.max(FX.flash.value, a); };
  // 横に伸びる光の筋
  const streaks = [0, 1, 2].map(() => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xffffff, ...ADD, opacity: 0 })); scene.add(sp); return sp; }); let sti = 0;
  function streak(x, y, z, color, size){ const sp = streaks[sti]; sti = (sti + 1) % streaks.length; sp.position.set(x, y, z); sp.material.color.set(color); sp.material.opacity = 1;
    tw(.55, k => { sp.scale.set((size || 9) * (.3 + E.out(k)), .16 * (1 - k * .6), 1); sp.material.opacity = 1 - E.in(k); }); }
  // 稲妻
  const bolts = [0, 1, 2].map(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 3), 3)); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffffff, ...ADD, opacity: 0 })); l.frustumCulled = false; scene.add(l); return l; });
  function lightning(color, tx, ty, tz, times){ let n = 0; const iv = setInterval(() => { if (!alive || n++ >= (times || 5)){ clearInterval(iv); bolts.forEach(b => b.material.opacity = 0); return; }
    bolts.forEach((b, bi2) => { const a = b.geometry.attributes.position, sx = (Math.random() - .5) * 5, sy = 5; for (let i = 0; i < 14; i++){ const k = i / 13, j = (i === 0 || i === 13) ? 0 : .45; a.setXYZ(i, sx + (tx - sx) * k + (Math.random() - .5) * j * 2, sy + (ty - sy) * k + (Math.random() - .5) * j, tz + (Math.random() - .5) * j); }
      a.needsUpdate = true; b.material.color.set(color).lerp(new THREE.Color(0xffffff), .6); b.material.opacity = Math.random() < .75 ? 1 : 0; }); whiteout(.12); }, 55); }
  function tw(dur, fn, done){ return new Promise(ok => { if (skip()){ fn(1); ok(); return; } tweens.push({ t: 0, dur, fn, ok }); }); }
  const wait = s => tw(s, () => {});
  function loop(now){
    if (!alive) return; requestAnimationFrame(loop);
    const rdt = Math.min(.05, (now - last) / 1000); last = now; if (now > stopUntil) timeScale += (1 - timeScale) * Math.min(1, rdt * 14);
    const dt = rdt * timeScale; U.time.value += dt; FX.time.value += rdt;
    FX.ca.value *= Math.pow(.004, rdt); FX.blur.value *= Math.pow(.003, rdt); FX.flash.value *= Math.pow(.00002, rdt); fovKick *= Math.pow(.002, rdt);
    if (emberOn && Math.random() < .7) emit(2, (Math.random() - .5) * 6, -2.6, -1 - Math.random() * 3, .5, 0xffd27a, { g: -.7, life: 2.6 });
    for (let i = tweens.length - 1; i >= 0; i--){ const w = tweens[i]; w.t += skip() ? 99 : dt; const k = Math.min(1, w.t / w.dur); w.fn(k); if (k >= 1){ tweens.splice(i, 1); w.ok(); } }
    const T = U.time.value;
    if (floatOn){ pack.position.y = Math.sin(T * 2.1) * .05; pack.rotation.y = Math.sin(T * 1.1) * .2; pack.rotation.x = Math.sin(T * .8) * .05; }
    rings[0].rotation.z += dt * (1 + tierNow * .5); rings[1].rotation.z -= dt * (.8 + tierNow * .4); rings[0].rotation.y += dt * .5; rings[1].rotation.y -= dt * .35;
    for (let i = 0; i < ON; i++){ const a = oSeed[i * 4] + T * orbitSpeed * oSeed[i * 4 + 3], r = oSeed[i * 4 + 1] * orbitPull; oPos[i * 3] = Math.cos(a) * r; oPos[i * 3 + 1] = oSeed[i * 4 + 2] + Math.sin(T * 1.3 + i) * .12; oPos[i * 3 + 2] = Math.sin(a) * r * .7; }
    oGeo.attributes.position.needsUpdate = true;
    for (let i = 0; i < BN; i++){ if (bLife[i] <= 0) continue; bLife[i] -= dt; if (bLife[i] <= 0){ bPos[i * 3 + 1] = 999; continue; } bVel[i * 3 + 1] -= bG[i] * dt; bPos[i * 3] += bVel[i * 3] * dt; bPos[i * 3 + 1] += bVel[i * 3 + 1] * dt; bPos[i * 3 + 2] += bVel[i * 3 + 2] * dt; bVel[i * 3] *= .985; bVel[i * 3 + 2] *= .985; }
    bGeo.attributes.position.needsUpdate = true; bGeo.attributes.color.needsUpdate = true;
    if (tierNow === 5){ col.setHSL((T * .35) % 1, 1, .6); setColor(col, true); }
    shakeAmt *= Math.pow(.02, dt);
    camera.position.set(camBase.x + cam.x + (Math.random() - .5) * shakeAmt, camBase.y + cam.y + (Math.random() - .5) * shakeAmt, camBase.z + cam.z);
    camera.lookAt(0, cam.ly, 0); camera.rotation.z += cam.roll; const fv = 38 - fovKick; if (Math.abs(camera.fov - fv) > .01){ camera.fov = fv; camera.updateProjectionMatrix(); }
    composer.render();
  }
  function setColor(c, soft){ auraM.color.copy(c); rings.forEach(r => r.material.color.copy(c)); oMat.color.copy(c); mB.uniforms.glow.value.copy(c); mT.uniforms.glow.value.copy(c); cutM.color.copy(c).lerp(new THREE.Color(0xffffff), .6); if (!soft) bgM.uniforms.col.value.copy(c); pilM.uniforms.col.value.copy(c); }
  requestAnimationFrame(loop);

  const api = {
    emit, shock, shake(a){ shakeAmt = Math.max(shakeAmt, a); },
    hasDoor: !!doorTex,
    // 扉の色の格上げ：合わせ目から格の色の光が漏れる（1青→2緑→3赤→4金→5虹）
    async doorTier(t){
      tierNow = t; col.set(TIER[t]); setColor(col); bgM.uniforms.rb.value = t === 5 ? 1 : 0;
      seam.material.color.copy(col).lerp(new THREE.Color(0xffffff), .5); seamGlow.material.color.copy(col);
      shock(t === 5 ? 0xffffff : TIER[t], t >= 4);
      emit(120 + t * 80, 0, 0, -1.2, 3.5 + t, t === 5 ? 'rb' : TIER[t], { w: .2, life: .9 + t * .1, g: .6 });
      for (let k = 0; k < 6 + t * 3; k++) emit(8, 0, (Math.random() - .5) * 5, -1.2, 2.5 + t * .6, t === 5 ? 'rb' : TIER[t], { life: .8, g: 0 });
      api.shake(.1 + t * .08); bloom.strength = .9 + t * .14;
      punch(1.5 + t * 1.1); aber(.004 + t * .004); zoomBlur(.12 + t * .08); streak(0, (Math.random() - .5) * 2, -1.4, t === 5 ? 0xffffff : TIER[t], 7 + t * 2);
      if (t >= 4) lightning(TIER[t], 0, 0, -1.4, 4 + t);
      tw(.5, k => { cam.z = -.12 * t * E.out(k); });
      await tw(.45, k => {
        const b = Math.sin(k * Math.PI);
        seam.material.opacity = Math.min(.9, .3 + t * .12); seam.scale.x = 1 + t * .7 + b * 1.6;
        seamGlow.material.opacity = .08 + t * .05 + b * .1; seamGlow.scale.x = 1.0 + t * .4 + b * .6;
        doorL.position.x = -doorW / 4 - (t * .012 + b * .03); doorR.position.x = doorW / 4 + (t * .012 + b * .03);
        const tint = .5 + t * .035 + b * .08; doorL.material.color.setRGB(tint, tint, tint).lerp(col, .16 + t * .07); doorR.material.color.copy(doorL.material.color);
        bloom.strength = (.9 + t * .14) * (1 - k) + (.5 + t * .06) * k;
      });
    },
    // 扉が左右に開き、中の光があふれる
    async doorOpen(){
      const c = tierNow === 5 ? 'rb' : TIER[tierNow];
      hit(130, .03); whiteout(.55); aber(.03); zoomBlur(.75); punch(5); streak(0, 0, -1.3, 0xffffff, 16); streak(0, .6, -1.3, tierNow === 5 ? 0xffffff : TIER[tierNow], 12);
      api.shake(.5); bloom.strength = 1.2; shock(0xffffff, true);
      emit(600, 0, 0, -1.2, 7, c, { w: .3, life: 1.3, g: .8 });
      const z0 = cam.z; tw(1.5, k => { cam.z = z0 + (-1.25 - z0) * E.io(Math.min(1, k * 1.25)) + .75 * E.io(Math.max(0, (k - .6) / .4)); cam.ly = Math.sin(k * Math.PI) * .25; zoomBlur(.35 * (1 - k)); }).then(() => { emberOn = true; });
      const sh = setInterval(() => { if (alive) api.shake(.14); }, 60);
      await tw(1.05, k => {
        const e = E.io(k), x = doorW / 4 + e * doorW * .52;
        doorL.position.x = -x; doorR.position.x = x; doorL.rotation.y = e * .5; doorR.rotation.y = -e * .5;
        seam.material.opacity = .9 * (1 - k); seam.scale.x = 5 + e * 40; seamGlow.material.opacity = .4 * (1 - k); seamGlow.scale.x = 3 + e * 8;
        bgM.uniforms.power.value = .3 + tierNow * .1 + (1 - k) * .4; bloom.strength = 1.2 - k * .7;
        if (inside) inside.material.color.setScalar(.29 + e * .26);
      });
      clearInterval(sh); doorL.visible = doorR.visible = seam.visible = seamGlow.visible = false;
    },
    // パックが回りながら落ちてきて、着地で衝撃波
    async packIn(){
      pack.visible = true; pack.position.set(0, 6, 0); pack.rotation.set(0, Math.PI * 3, .7); pack.scale.setScalar(1);
      await tw(.6, t => { const k = E.back(t); pack.position.y = 6 * (1 - k); pack.rotation.y = Math.PI * 3 * (1 - E.out(t)); pack.rotation.z = .7 * (1 - E.out(t)); });
      floatOn = true; shock(0xffffff); emit(160, 0, -.9, .3, 4.5, 0xcfd6ff, { life: .8 }); api.shake(.22); hit(70, .1); punch(3); aber(.012); streak(0, -.2, .4, 0xffffff, 9);
      tw(.5, t => { auraM.opacity = .16 * t; oMat.opacity = .5 * t; });
    },
    // 色の格上げ（1青→2緑→3赤→4金→5虹）
    async tier(t){
      tierNow = t; col.set(TIER[t]); setColor(col);
      bgM.uniforms.rb.value = t === 5 ? 1 : 0; orbitSpeed = .6 + t * .55;
      const p0 = bgM.uniforms.power.value, p1 = .2 + t * .13;
      shock(t === 5 ? 0xffffff : TIER[t], t >= 4); if (t >= 3) setTimeout(() => alive && shock(TIER[t], false), 130);
      emit(140 + t * 90, 0, 0, .3, 4 + t * 1.3, t === 5 ? 'rb' : TIER[t], { life: .9 + t * .1, g: 1.2 });
      api.shake(.1 + t * .07); bloom.strength = .9 + t * .12; punch(1.5 + t); aber(.004 + t * .003); streak(0, 0, .4, t === 5 ? 0xffffff : TIER[t], 6 + t * 2); if (t >= 4) lightning(TIER[t], 0, .8, .2, 3 + t);
      await tw(.42, k => {
        const b = Math.sin(k * Math.PI); pack.scale.setScalar(1 + b * (.14 + t * .03)); pack.rotation.z = Math.sin(k * Math.PI * 3) * .12 * (1 - k);
        bgM.uniforms.power.value = p0 + (p1 - p0) * E.out(k); auraM.opacity = .16 + t * .06 + b * .14; oMat.opacity = .5 + t * .1;
        rings.forEach(r => r.material.opacity = Math.min(1, t * .22) * (.6 + b * .4)); mB.uniforms.glowAmt.value = mT.uniforms.glowAmt.value = .04 + t * .05 + b * .2;
        bloom.strength = (.9 + t * .12) * (1 - k) + (.45 + t * .05) * k;
      });
    },
    // 破る前の溜め：粒が吸い込まれる
    async charge(sec){ const o0 = orbitPull; await tw(sec || .8, k => { orbitPull = o0 * (1 - .55 * E.in(k)); orbitSpeed += .05; bloom.strength = .6 + k * .5; api.shake(.03 + k * .05); }); },
    // なぞっている途中：切れ目が光る
    tear(p){ cut.scale.x = Math.max(.0001, p); cut.position.x = -PW / 2 + PW * p / 2; if (Math.random() < .5) emit(3, -PW / 2 + PW * p, cutY + pack.position.y, .2, 2.2, 0xffffff, { life: .4, g: 3 }); },
    // 開封：上の帯が飛び、光の柱と粒が噴き上がる
    async open(){
      floatOn = false; cut.visible = false; const c = tierNow === 5 ? 'rb' : TIER[tierNow];
      emit(700, 0, cutY, .2, 7, c, { up: true, w: PW, life: 1.3, g: 3.2 }); emit(260, 0, cutY, .3, 5, 0xffffff, { life: .7 });
      shock(0xffffff, true); api.shake(.4); bloom.strength = 1.5; orbitPull = 1.6; hit(100, .04); whiteout(.4); aber(.025); zoomBlur(.55); punch(4.5); streak(0, cutY, .4, 0xffffff, 14);
      const z1 = cam.z; tw(.9, k => { cam.z = z1 + .55 * Math.sin(k * Math.PI) ; cam.ly = .35 * E.out(k); });
      tw(.7, k => { top.position.x = -1.5 * E.out(k); top.position.y = (PH / 2 - PH * TOP / 2) + 3.2 * E.out(k); top.rotation.z = -1.6 * k; top.rotation.x = 2.2 * k; mT.uniforms.alpha.value = 1 - E.in(k); });
      await tw(.5, k => { pillar.scale.y = E.out(k); pilM.uniforms.amt.value = .8 * E.out(k); bgM.uniforms.power.value = Math.min(1.0, bgM.uniforms.power.value + .01); pack.rotation.y *= .9; pack.rotation.x *= .9; pack.position.y *= .9; bloom.strength = 1.5 - k * .7; });
    },
    // カードが光の中をせり上がり、パックは落ちていく
    async rise(){
      // 静けさ：光を落として、粒を止める
      const iv0 = inside ? inside.material.color.r : 0, pw0 = bgM.uniforms.power.value;
      await tw(.45, k => { if (inside) inside.material.color.setScalar(iv0 * (1 - .72 * k)); bgM.uniforms.power.value = pw0 * (1 - .8 * k); auraM.opacity *= .9; oMat.opacity = .5 * (1 - k); rings.forEach(r => r.material.opacity *= .88); bloom.strength = .5 - .2 * k; FX.vig.value = .9 + .5 * k; });
      card.visible = true; card.rotation.set(0, Math.PI, 0); card.position.set(0, -.25, -.03); card.scale.setScalar(.92); cglowM.color.copy(col); 
      const c = tierNow === 5 ? 'rb' : TIER[tierNow];
      const tr = setInterval(() => { if (alive) emit(26, card.position.x, card.position.y - CH * .4, .1, 2.6, c, { w: CW, life: .7, g: -1.5 }); }, 40);
      tw(.75, k => { pack.position.y = -7 * E.in(k); pack.rotation.z = .6 * k; mB.uniforms.alpha.value = 1 - E.in(k); });
      await tw(.7, k => { card.position.y = -.25 + 1.75 * E.out(k); cglowM.opacity = .22 * k; cam.ly = .35 + .55 * E.out(k); cam.y = .25 * E.out(k); });
      await tw(.45, k => { cam.ly = .9 * (1 - E.io(k)); cam.y = .25 * (1 - E.io(k)); card.position.y = 1.5 - 1.45 * E.io(k); card.position.z = -.03 + 1.2 * E.io(k); card.scale.setScalar(.92 + .2 * E.io(k)); pillar.scale.x = pillar.scale.z = 1 - k * .7; pilM.uniforms.amt.value = .8 * (1 - k * .6); });
      clearInterval(tr);
    },
    // 高速で回って、表で止まる
    async reveal(){
      const c = tierNow === 5 ? 'rb' : TIER[tierNow], turns = opt.rar === 'N' ? 2 : 5, dur = opt.rar === 'N' ? .8 : 1.5;
      if (opt.rar === 'UR'){
        // 最高レアだけ：空間が闇に落ち、カメラが一度引いてから急接近、背後に光輪が広がる
        const zz = cam.z; await tw(.55, k => { cam.z = zz + 1.5 * E.out(k); if (inside) inside.material.color.setScalar(inside.material.color.r * .9); FX.vig.value = 1.4 + .4 * k; });
        halos.forEach((h, i) => { h.visible = true; h.position.copy(card.position); h.position.z -= .3 + i * .15; tw(1.2 + i * .55, k => { h.scale.setScalar(.2 + E.out(k) * (2.0 + i * 1.5)); h.material.opacity = .6 * (1 - E.in(k)); h.rotation.z += .02 * (i % 2 ? 1 : -1); }); });
        bgM.uniforms.rb.value = 1; lightning(0xffe9a8, 0, 0, 1, 10);
      }
      const tr = setInterval(() => { if (alive) emit(14, card.position.x + (Math.random() - .5) * 1.6, card.position.y + (Math.random() - .5) * 2, card.position.z, 2.5, c, { life: .6, g: 0 }); }, 34);
      const z2 = cam.z; tw(dur, k => { cam.z = z2 + (-.75 - z2) * E.io(k); cam.x = Math.sin(k * Math.PI * 2) * .35 * (1 - k); cam.roll = Math.sin(k * Math.PI) * .05; });
      await tw(dur, k => { card.rotation.y = Math.PI + (Math.PI * 2 * turns + Math.PI) * E.out(k); card.scale.setScalar(1.12 + Math.sin(k * Math.PI) * .12); bloom.strength = .7 + Math.sin(k * Math.PI) * .7; cglowM.opacity = .22 + k * .12; });
      clearInterval(tr); card.rotation.y = 0; cam.x = 0; cam.roll = 0;
      hit(opt.rar === 'N' ? 90 : 170, .03); whiteout(opt.rar === 'N' ? .25 : .6); aber(opt.rar === 'N' ? .012 : .04); zoomBlur(opt.rar === 'N' ? .3 : .8); punch(opt.rar === 'N' ? 3 : 7);
      streak(card.position.x, card.position.y, card.position.z + .1, 0xffffff, 18); streak(card.position.x, card.position.y + .5, card.position.z + .1, c === 'rb' ? 0xffffff : c, 12); if (opt.rar === 'UR') lightning(0xffffff, 0, 0, 1, 8);
      holoM.uniforms.amt.value = holoAmt * 3; tw(.8, k => { holoM.uniforms.amt.value = holoAmt * (3 - 2 * E.out(k)); });
      shock(0xffffff, true); emit(opt.rar === 'N' ? 200 : 900, card.position.x, card.position.y, card.position.z, 8, c, { life: 1.4, g: 1.6 }); api.shake(opt.rar === 'N' ? .15 : .45); bloom.strength = 1.6;
      tw(.6, k => { bloom.strength = 1.6 - 1.1 * E.out(k); pilM.uniforms.amt.value *= .9; });
      const pw0 = bgM.uniforms.power.value, a0 = auraM.opacity, g0 = cglowM.opacity;
      await tw(.6, k => { card.rotation.y = Math.sin(k * Math.PI * 2) * .18 * (1 - k); card.rotation.x = Math.sin(k * Math.PI) * -.08;
        bgM.uniforms.power.value = pw0 + ((opt.rar === 'UR' ? .55 : .3) - pw0) * k; auraM.opacity = a0 * (1 - k); cglowM.opacity = g0 + (.14 - g0) * k; FX.vig.value = 1.4 - .5 * k; if (inside) inside.material.color.setScalar(Math.max(inside.material.color.r, .3 * k)); shakeAmt = 0; rings.forEach(r => r.material.opacity *= .92); oMat.opacity = .5 * (1 - k * .6); pilM.uniforms.amt.value *= .85; });
    },
    wait,
    stop(){ alive = false; try { renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); } catch(e){} host.innerHTML = ''; },
  };
  return api;
}
window.Stage3D = { start };
window.dispatchEvent(new Event('stage3d-ready'));
