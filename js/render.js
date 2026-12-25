// Everything three.js. The scene is drawn into a small canvas (about 360 lines)
// and scaled up by whole pixels. The camera is set up so that at Bubu's depth
// one world unit is exactly one canvas pixel, which keeps the sprites crisp.
import * as THREE from '../vendor/three.module.js';
import { CIRC, R_PATH, R_WALL, R_EDGE, CELL, ROW } from './config.js';
import { wrapD, ATTACK_TIME } from './world.js';
import { mod } from './levels.js';

const CAM_D = 520, EYE = 96, EYE_ON_SCREEN = 46;
const BANDS = { stone: 0, crumble: 1, ice: 2, beltR: 3, beltL: 4, lift: 5, cloud: 6, wall: 7 };
const load = async (url, repeat) => {
  const t = await new THREE.TextureLoader().loadAsync(url);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false; t.flipY = false; t.colorSpace = THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
const hex = h => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace);

const BAYER = `
float bayer(vec2 p){ p=floor(mod(p,4.)); float x=p.x,y=p.y;
  float a=mod(x,2.),b=mod(y,2.),c=floor(x/2.),d=floor(y/2.);
  float lo=mod(a+b,2.)*2.+b, hi=mod(c+d,2.)*2.+d; return (lo*4.+hi+.5)/16.; }
float hash(vec2 p){ uvec2 q=uvec2(ivec2(floor(p*10.+.5))); uint h=q.x*1597334673u^q.y*3812015801u; h=(h^(h>>15))*2246822519u; h^=h>>13; return float(h&0xffffffu)/16777216.; }`;

const SOLID_V = `
attribute float aGlow; attribute float aScroll; uniform float uTime;
varying vec2 vUv; varying vec3 vN; varying vec3 vP; varying float vG;
void main(){ vUv=uv+vec2(-aScroll*uTime/80.,0.); vG=aGlow; vN=mat3(modelMatrix)*normal;
  vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const SOLID_F = `
uniform sampler2D map; uniform vec3 uShadow,uTint,uLamp; uniform float uFlick;
varying vec2 vUv; varying vec3 vN; varying vec3 vP; varying float vG; ${BAYER}
void main(){ vec4 t=texture2D(map,vUv); if(t.a<.5) discard;
  vec3 n=normalize(vN); float l=n.y>.5?.98:n.y<-.5?.1:.12+.92*max(0.,dot(n,normalize(vec3(-.42,.1,.9))));
  l+=.5*max(0.,1.-length(vP-uLamp)/130.);
  float b=bayer(gl_FragCoord.xy); l=floor(clamp(l,0.,1.15)*6.+b)/6.;
  float rim=step(.86+.1*b,n.x)*.35;
  vec3 c=t.rgb*uTint*mix(uShadow,vec3(1.),l)+uShadow*rim;
  gl_FragColor=vec4(mix(c,t.rgb,vG*uFlick),1.); }`;

// uNear pulls only the depth value forward, so ledges never cover a face
const SPR_V = `uniform float uNear; varying vec2 vUv; void main(){ vUv=uv; vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; vec4 n=projectionMatrix*(v+vec4(0.,0.,uNear,0.)); gl_Position.z=n.z/n.w*gl_Position.w; }`;
const SPR_F = `
uniform sampler2D map; uniform vec4 uRect; uniform vec2 uSize; uniform float uFlip,uFlash,uDim,uGhost; uniform vec3 uFlashCol; varying vec2 vUv;
vec4 at(vec2 p){ if(p.x<0.||p.y<0.||p.x>=uRect.z||p.y>=uRect.w) return vec4(0.); return texture2D(map,(uRect.xy+p+.5)/uSize); }
void main(){ vec2 p=floor(vUv*uRect.zw); if(uFlip>.5) p.x=uRect.z-1.-p.x; vec4 t=at(p);
  if(uGhost>.5 && mod(gl_FragCoord.x+gl_FragCoord.y,2.)<1.) discard;
  if(t.a<.1){ if(uFlash>0. && max(max(at(p+vec2(1,0)).a,at(p-vec2(1,0)).a),max(at(p+vec2(0,1)).a,at(p-vec2(0,1)).a))>.5){ gl_FragColor=vec4(uFlashCol,1.); return; } discard; }
  gl_FragColor=vec4(mix(t.rgb,uFlashCol,uFlash*.62)*uDim,t.a); }`;

const SKY_F = `
uniform vec2 uRes; uniform float uTime,uX,uY,uHor,uGloom; uniform vec3 uSky[4]; ${BAYER}
float n1(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(hash(vec2(i,3.)),hash(vec2(i+1.,3.)),f); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 p=floor(gl_FragCoord.xy); float h=(p.y-uHor)/(uRes.y-uHor), b=bayer(p);
  float g=clamp((1.-h)*3.,0.,3.); float k=floor(g*4.+b)/4.; int i=int(min(floor(k),2.)); 
  vec3 c = i==0?mix(uSky[0],uSky[1],k):i==1?mix(uSky[1],uSky[2],k-1.):mix(uSky[2],uSky[3],k-2.);
  // stars
  for(int l=0;l<2;l++){ float s=l==0?23.:41.; vec2 q=p+floor(vec2(uX*(l==0?.12:.2),uY*(l==0?.06:.1))); vec2 id=floor(q/s); float r=hash(id+float(l)*7.);
    vec2 o=floor(vec2(hash(id+1.7),hash(id+5.1))*(s-6.))+3.; vec2 d=abs(q-id*s-o); float tw=sin(uTime*(1.+r*3.)+r*40.);
    if(r>.45 && h>.12){ if(d.x+d.y<1.) c=mix(c,vec3(1.,.95,.85),.55+.45*tw); else if(l==1 && r>.8 && tw>.2 && (d.x<1.||d.y<1.) && d.x+d.y<(tw>.75?3.:2.)) c=mix(c,vec3(1.,.9,.95),.6); } }
  // now and then, a shooting star
  { float T=uTime/8., i=floor(T), f=fract(T)*8.; if(f<.7){ vec2 a=vec2(uRes.x*(.35+.6*hash(vec2(i,2.))),uRes.y*(.99-.16*hash(vec2(i,8.)))), v=normalize(vec2(-1.,-.45)); vec2 q=p-a-v*f*330.; float l=dot(q,-v), o=abs(dot(q,vec2(v.y,-v.x)));
    if(l>0. && l<46. && o<.8 && h>.2 && b<1.05-l/46.) c=mix(c,vec3(1.,.97,.9),.9); } }
  c=mix(c,vec3(.07,.05,.14),uGloom*.7);
  // moon
  vec2 m=vec2(floor(uRes.x*.5-min(uRes.x*.33,250.)),uRes.y-74.), e=p-m; float d=length(e);
  c+=vec3(.5,.42,.55)*step(b,.85-d/86.)*.18+vec3(.5,.42,.55)*step(b,.9-d/56.)*.14;
  if(d<27.){ c=vec3(1.,.95,.82); if(length(e-vec2(9.,-7.))<27.) c=vec3(1.,.98,.9); 
    if(length(e-vec2(-9.,8.))<5.||length(e-vec2(8.,-11.))<6.5||length(e-vec2(11.,9.))<3.||length(e-vec2(-8.,-12.))<3.) c=vec3(.93,.84,.76); }
  // drifting clouds
  for(int l=0;l<2;l++){ float f=float(l); vec2 q=vec2(p.x+uX*(.25+f*.2)+uTime*(3.+f*3.),p.y+uY*(.04+f*.05));
    float v=n2(vec2(q.x/70.,q.y/17.)+f*9.)*.65+n2(vec2(q.x/26.,q.y/9.)+f*3.)*.35; if(v+b*.05>.7) c=mix(c,mix(uSky[2],uSky[3],.35+.4*f),.45+.2*step(.77,v)); }
  // far hills with sleepy houses
  for(int l=0;l<2;l++){ float f=float(l), x=p.x+floor(uX*(.35+f*.25)); float t=floor((n1(x/(90.-f*30.)+f*50.)*.7+n1(x/23.+f*9.)*.3)*(44.-f*18.)+3.);
    float y=p.y-uHor; if(y<t){ c=mix(uSky[1],uSky[2],.55-f*.4)*(.8-f*.2); vec2 w=vec2(floor(x/9.),floor(y/7.)); if(hash(w+f*3.)>.93 && mod(x,9.)<2. && mod(y,7.)<2. && y<t-4.) c=vec3(1.,.8,.45); } }
  gl_FragColor=vec4(c,1.); }`;

const WATER_F = `
uniform float uTime,uRot,uIce,uMoonX,uSurge; uniform vec3 uSky[4]; varying vec3 vP; ${BAYER}
void main(){ float z=${(R_PATH + CAM_D).toFixed(1)}-vP.z, b=bayer(gl_FragCoord.xy), r=length(vP.xz);
  float far=clamp(z/2600.,0.,1.); vec3 deep=mix(uSky[1],vec3(.1,.28,.5),.55), c=mix(deep,mix(uSky[2],uSky[3],.35),floor(far*7.+b)/7.);
  float s=max(1.,z/500.); vec2 q=vec2(floor(vP.x/(11.*s)+sin(uTime*.7+vP.z*.02)*.8),floor(vP.z/(8.*s)+uTime*.8));
  float k=hash(q); if(k>.86) c+=.09*(1.-far*.5); 
  float mx=abs(vP.x/z*${CAM_D.toFixed(1)}-uMoonX); if(mx<26.+10.*k && k>.52+mx*.012 && z>420.) c=mix(c,vec3(1.,.93,.8),.65);
  float a=atan(vP.x,vP.z)-uRot; float w=sin(a*17.+uTime*1.6)*2.5+sin(a*41.-uTime*2.3)*1.8;
  float e=r-${R_WALL.toFixed(1)}; if(e<9.+w) c=vec3(.95,.98,1.); else if(abs(e-26.-w*2.-sin(uTime)*4.)<1.6) c=mix(c,vec3(.8,.92,1.),.7);
  else if(abs(e-58.-w*3.+sin(uTime*.8)*6.)<1.2) c=mix(c,vec3(.8,.92,1.),.4);
  if(uIce>0.) c=mix(c,mix(vec3(.62,.86,.98),vec3(.95,1.,1.),step(.8,hash(floor(vP.xz/13.)))),.75*uIce*step(b,uIce));
  gl_FragColor=vec4(c,r<900.?.88:1.); }`;

const IRIS_F = `
uniform vec2 uC; uniform float uR,uHeart; ${BAYER}
bool inside(vec2 p){ if(uHeart<.5) return length(p)<1.; p=vec2(abs(p.x),p.y+.1)*1.15; float q=dot(p,p)-1.; return q*q*q-p.x*p.x*p.y*p.y*p.y<0.; }
void main(){ vec2 p=(floor(gl_FragCoord.xy/2.)*2.+1.-uC)/max(uR,1.);
  if(inside(p)) discard; gl_FragColor=vec4(inside(p*(1.-6./max(uR,7.)))?vec3(1.,.61,.76):vec3(.055,.045,.15),1.); }`;

const PART_V = `attribute vec4 aCol; attribute vec2 aInfo; varying vec4 vC; varying float vK;
void main(){ vC=aCol; vK=aInfo.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=aInfo.x; }`;
const PART_F = `varying vec4 vC; varying float vK;
void main(){ if(vC.a<=0.) discard; if(vK>.5){ vec2 p=floor(gl_PointCoord*7.); float x=abs(p.x-3.);
  bool on=p.y<1.?(x>0.&&x<3.):p.y<3.?true:p.y<4.?x<3.:p.y<5.?x<2.:p.y<6.?x<1.:false; if(!on) discard; } gl_FragColor=vec4(vC.rgb,1.); }`;

/** Collects quads that bend around the tower. */
class Bender {
  constructor() { this.p = []; this.n = []; this.u = []; this.g = []; this.s = []; }
  quad(P, N, U, glow = 0, scroll = 0) {
    for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...P[i]); this.n.push(...N[i]); this.u.push(...U[i]); this.g.push(glow); this.s.push(scroll); }
  }
  at(x, y, r) { const a = x / R_PATH; return [Math.sin(a) * r, y, Math.cos(a) * r]; }
  nrm(x) { const a = x / R_PATH; return [Math.sin(a), 0, Math.cos(a)]; }
  /** A ledge: x is its middle, y its top. */
  slab(x, w, y, h, band, { r0 = R_WALL - 2, r1 = R_EDGE, scroll = 0, rows = 1 } = {}) {
    const seg = Math.max(1, Math.round(w / 20)), v = q => (band * 40 + q) / 320, full = w >= CIRC;
    for (let i = 0; i < seg; i++) {
      const a = x - w / 2 + w * i / seg, b = x - w / 2 + w * (i + 1) / seg, ua = (a - x) / 80, ub = (b - x) / 80;
      const na = this.nrm(a), nb = this.nrm(b), up = [0, 1, 0], dn = [0, -1, 0];
      this.quad([this.at(a, y, r1), this.at(b, y, r1), this.at(b, y, r0), this.at(a, y, r0)], [up, up, up, up], [[ua, v(23.9)], [ub, v(23.9)], [ub, v(.1)], [ua, v(.1)]], 0, scroll);
      for (let k = 0; k < rows; k++) {
        const t = y - h * k / rows, l = y - h * (k + 1) / rows;
        this.quad([this.at(a, l, r1), this.at(b, l, r1), this.at(b, t, r1), this.at(a, t, r1)], [na, nb, nb, na], [[ua, v(39.9)], [ub, v(39.9)], [ub, v(24.1)], [ua, v(24.1)]], 0, scroll);
      }
      this.quad([this.at(a, y - h, r0), this.at(b, y - h, r0), this.at(b, y - h, r1), this.at(a, y - h, r1)], [dn, dn, dn, dn], [[ua, v(34)], [ub, v(34)], [ub, v(36)], [ua, v(36)]]);
    }
    if (full) return this;
    for (const [e, s] of [[x - w / 2, -1], [x + w / 2, 1]]) {
      const a = e / R_PATH, n = [Math.cos(a) * s, 0, -Math.sin(a) * s], q = [this.at(e, y - h, r0), this.at(e, y - h, r1), this.at(e, y, r1), this.at(e, y, r0)];
      const U = [[0, v(39.9)], [.6, v(39.9)], [.6, v(24.1)], [0, v(24.1)]];
      if (s > 0) { q.reverse(); U.reverse(); }
      this.quad(q, [n, n, n, n], U);
    }
    return this;
  }
  /** A picture glued to the wall; (x, y) is its bottom middle. */
  decal(x, y, cell, glow = 0, r = R_WALL + 1) {
    const k = R_PATH / r;
    for (let i = 0; i < 4; i++) {
      const a = x + (-24 + 12 * i) * k, b = a + 12 * k, ua = (cell * 48 + i * 12) / 384, ub = ua + 12 / 384 - 1e-4;
      this.quad([this.at(a, y, r), this.at(b, y, r), this.at(b, y + 64, r), this.at(a, y + 64, r)], [this.nrm(a), this.nrm(b), this.nrm(b), this.nrm(a)], [[ua, .999], [ub, .999], [ub, .001], [ua, .001]], glow);
    }
  }
  /** Surface of revolution, for the wall, the crown and the roof. */
  lathe(pts, texW, texH, reps) {
    const seg = 48;
    for (let j = 0; j + 1 < pts.length; j++) {
      const [r0, y0] = pts[j], [r1, y1] = pts[j + 1], sl = Math.hypot(r1 - r0, y1 - y0), ny = (r0 - r1) / sl, nr = (y1 - y0) / sl;
      const V = Math.abs(y1 - y0) < 1 ? [0, .1] : [-y0 / texH, -y1 / texH];
      for (let i = 0; i < seg; i++) {
        const a = i / seg * CIRC, b = (i + 1) / seg * CIRC, f = x => { const m = this.nrm(x); return [m[0] * nr, Math.min(ny, .45), m[2] * nr]; };
        this.quad([this.at(a, y0, r0), this.at(b, y0, r0), this.at(b, y1, r1), this.at(a, y1, r1)], [f(a), f(b), f(b), f(a)], [[i / seg * reps, V[0]], [(i + 1) / seg * reps, V[0]], [(i + 1) / seg * reps, V[1]], [i / seg * reps, V[1]]]);
      }
    }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['aGlow', this.g, 1], ['aScroll', this.s, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
    return g;
  }
}

export class Renderer {
  constructor(canvas) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;      // colours pass through untouched
    this.gl.autoClear = false;
    this.cam = new THREE.PerspectiveCamera(40, 1, 16, 9000);
    this.scene = new THREE.Scene();
    this.tower = new THREE.Group(); this.scene.add(this.tower);
    this.u = { uTime: { value: 0 }, uShadow: { value: hex('#4a4280') }, uLamp: { value: new THREE.Vector3() }, uFlick: { value: 1 }, uSky: { value: [0, 0, 0, 0].map(() => new THREE.Color()) } };
    this.pool = []; this.used = 0; this.shake = 0; this.camX = 0; this.camY = 0; this.off = 0; this.total = 0;

    this.sky = new THREE.Scene();
    this.skyMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: SKY_F,
      uniforms: { uTime: this.u.uTime, uSky: this.u.uSky, uRes: { value: new THREE.Vector2() }, uX: { value: 0 }, uY: { value: 0 }, uHor: { value: 0 }, uGloom: { value: 0 } } });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.skyMat); q.frustumCulled = false; this.sky.add(q);

    this.waterMat = new THREE.ShaderMaterial({ transparent: true, vertexShader: 'varying vec3 vP; void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: WATER_F,
      uniforms: { uTime: this.u.uTime, uSky: this.u.uSky, uRot: { value: 0 }, uIce: { value: 0 }, uMoonX: { value: 0 }, uSurge: { value: 0 } } });
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(16000, 9000).rotateX(-Math.PI / 2).translate(0, 0, -3700), this.waterMat);
    this.water.renderOrder = 5; this.scene.add(this.water);

    // heart or circle wipe between scenes, drawn last
    this.irisMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: IRIS_F, uniforms: { uC: { value: new THREE.Vector2() }, uR: { value: 0 }, uHeart: { value: 1 } } });
    this.irisScene = new THREE.Scene(); const im = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.irisMat); im.frustumCulled = false; this.irisScene.add(im);
    this.iris = 0; this.irisTo = 1; this.floats = []; this.squash = 0; this.dust = 0; this.cast = []; this.crown = false; this.gloom = 0;

    const N = this.N = 420, g = new THREE.BufferGeometry();
    this.parts = Array.from({ length: N }, () => ({ life: 0 })); this.nextPart = 0;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(N * 4), 4));
    g.setAttribute('aInfo', new THREE.BufferAttribute(new Float32Array(N * 2), 2));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: PART_V, fragmentShader: PART_F }));
    this.points.frustumCulled = false; this.points.renderOrder = 6; this.scene.add(this.points);
  }

  async load() {
    const json = u => fetch(u).then(r => r.json());
    const [bubu, bear, spr, decor, bm, sm, ...tex] = await Promise.all([load('assets/bubu.png'), load('assets/bear.png'), load('assets/sprites.png'), load('assets/decor.png'),
      json('assets/bubu.json'), json('assets/sprites.json'), ...[1, 2, 3, 4, 5].flatMap(i => [load(`assets/tower_${i}.png`, true), load(`assets/plat_${i}.png`, true)])]);
    this.tex = { bubu, bear, spr, decor }; this.bm = bm; this.sm = sm; this.themes = tex;
  }

  solid(map, tint = '#ffffff') {
    const { uTime, uShadow, uLamp, uFlick } = this.u;
    return new THREE.ShaderMaterial({ vertexShader: SOLID_V, fragmentShader: SOLID_F, uniforms: { map: { value: map }, uTint: { value: hex(tint) }, uTime, uShadow, uLamp, uFlick } });
  }

  resize(cssW, cssH, dpr) {
    const w = Math.round(cssW * dpr), h = Math.round(cssH * dpr);
    const s = this.scale = Math.max(1, Math.round(Math.min(h / 360, w / 330)));
    this.W = Math.ceil(w / s / 2) * 2; this.H = Math.ceil(h / s / 2) * 2;
    this.gl.setPixelRatio(1); this.gl.setSize(this.W, this.H, false);
    const c = this.gl.domElement.style; c.width = this.W * s / dpr + 'px'; c.height = this.H * s / dpr + 'px';
    this.cssScale = s / dpr;
    const cam = this.cam; cam.fov = 2 * Math.atan(this.H / 2 / CAM_D) * 180 / Math.PI; cam.aspect = this.W / this.H;
    cam.setViewOffset(this.W, this.H, 0, EYE_ON_SCREEN, this.W, this.H);
    this.skyMat.uniforms.uRes.value.set(this.W, this.H);
    this.skyMat.uniforms.uHor.value = this.H / 2 + EYE_ON_SCREEN;
    this.waterMat.uniforms.uMoonX.value = -Math.min(this.W * .33, 250);
  }

  /** Builds the meshes of one tower. */
  setWorld(w) {
    this.w = w; const lv = w.lv, i = Math.min(w.index, 4); this.cast = []; this.gloom = 0; if (lv.bear === undefined) lv.bear = w.index === 4;
    this.tower.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); this.tower.clear();
    lv.sky.forEach((c, k) => this.u.uSky.value[k].copy(hex(c)));
    this.u.uShadow.value.copy(hex(lv.sky[1]).lerp(hex(lv.sky[2]), .55));
    const wall = this.solid(this.themes[i * 2]), plat = this.solid(this.themes[i * 2 + 1]), dec = this.solid(this.tex.decor);
    const roof = this.solid(this.themes[[1, 2, 0, 1, 3][i] * 2]);
    const add = (g, m, parent = this.tower) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; parent.add(o); return o; };
    const top = this.topY = lv.goal.y + 118;
    add(new Bender().lathe([[R_WALL, -400], [R_WALL, top - 14], [R_WALL + 12, top - 2], [R_WALL + 12, top + 14], [R_WALL + 22, top + 14]], 256, 192, 3).build(), wall);
    add(new Bender().lathe([[R_WALL + 22, top + 14], [R_WALL - 30, top + 74], [46, top + 150], [0, top + 214]], 256, 96, 3).build(), roof);

    const b = new Bender(), d = new Bender(); this.moving = [];
    for (const p of lv.plats) {
      const band = BANDS[p.kind];
      if (['crumble', 'lift', 'cloud'].includes(p.kind)) {
        const m = add(new Bender().slab(0, p.w - (p.kind === 'lift' ? 2 : 0), 0, 16, band).build(), plat); m.p = p; this.moving.push(m);
        if (p.kind === 'lift') for (const o of [-18, 18]) b.slab(p.x + o, 4, p.y1 - 4, p.y1 - p.y0 + 10, 5, { r0: R_WALL - 1, r1: R_WALL + 3 });
      } else b.slab(p.x, p.w, p.y, 16, band, { scroll: p.kind === 'beltR' ? 62 : p.kind === 'beltL' ? -62 : 0 });
    }
    for (const q of lv.walls) b.slab(q.x, q.w, q.y + q.h, q.h, 7, { rows: Math.round(q.h / 16) });
    add(b.build(), plat);

    for (const o of lv.doors) d.decal(o.x, o.y, o.id % 3);
    if (!lv.arena) this.goalMesh = add((() => { const e = new Bender(); e.decal(lv.goal.x, lv.goal.y, 3); return e.build(); })(), dec);
    if (lv.arena) this.goalMesh = this.goalOpen = new THREE.Group(); else this.goalOpen = add((() => { const e = new Bender(); e.decal(lv.goal.x, lv.goal.y, 4, 1, R_WALL + 2); return e.build(); })(), dec);
    // windows and vines wherever there is room
    let s = 1234 + i * 77; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const busy = [...lv.doors, lv.goal].map(o => [o.x, o.y, 58, 78]);
    for (const q of lv.plats) if (q.kind === 'lift') busy.push([q.x, (q.y0 + q.y1) / 2, 50, (q.y1 - q.y0) / 2 + 40]);
    const free = (x, y) => busy.every(o => Math.abs(wrapD(o[0], x)) > o[2] || Math.abs(o[1] - y) > o[3]) && lv.plats.every(p => p.y < y - 2 || p.y - 16 > y + 54 || Math.abs(wrapD(p.x, x)) > p.w / 2 + 16);
    for (let k = 0; k < lv.rows * 5; k++) {
      const x = rnd() * CIRC, y = 20 + rnd() * (lv.goal.y + 10);
      if (!free(x, y)) continue;
      busy.push([x, y, 62, 74]); const lit = rnd() < .62; d.decal(x, y, lit ? 5 : 6, lit ? 1 : 0);
    }
    if (i !== 2) for (const p of lv.plats) if (p.kind === 'stone' && p.len < 24 && rnd() < .5) { const x = p.x + (rnd() - .5) * (p.w - 50), y = p.y - 78; if (busy.every(o => Math.abs(wrapD(o[0], x)) > o[2] || Math.abs(o[1] - y) > o[3])) d.decal(x, y, 7, 0, R_WALL + 1.5); }
    add(d.build(), dec);
    for (const m of this.pool) m.visible = false;      // nothing may stay behind from the last place
    this.floats.length = 0; this.squash = 0; this.used = 0; this.camX = w.p.x; this.camY = w.p.y; this.off = 0; this.raise = 0; this.total = w.p.x; this.lastX = w.p.x; this.sink = 0;
    for (const p of this.parts) p.life = 0;
  }

  wipe(open, heart) { this.irisTo = open ? 1 : 0; if (open) this.iris = 0; this.irisMat.uniforms.uHeart.value = heart ? 1 : 0; }
  /** Put the camera on Bubu at once (used while the wipe is closed). */
  snap() { this.off = 0; this.lastX = this.w.p.x; this.camX = this.w.p.x; this.camY = this.w.p.y; }
  float(frame, x, y) { this.floats.push({ frame, x, y, t: 0 }); }

  // --- sprites -------------------------------------------------------------
  sprite(tex, rect, x, y, { flip = false, flash = 0, flashCol = 0xff3355, dim = 1, ghost = false, near = 30, z = 0, r = R_PATH, kx = 1, ky = 1, cx = rect[2] / 2, cy = rect[3] } = {}) {
    const d = wrapD(x, this.camX), a = d / R_PATH;
    if (Math.cos(a) < -.35 || Math.abs(y - this.camY) > this.H) return;
    let m = this.pool[this.used];
    if (!m) {
      m = new THREE.Mesh(Renderer.quad ??= new THREE.PlaneGeometry(1, 1).translate(.5, -.5, 0), new THREE.ShaderMaterial({ vertexShader: SPR_V, fragmentShader: SPR_F, transparent: true,
        uniforms: { map: { value: null }, uRect: { value: new THREE.Vector4() }, uSize: { value: new THREE.Vector2() }, uFlip: { value: 0 }, uFlash: { value: 0 }, uFlashCol: { value: new THREE.Color() }, uNear: { value: 0 }, uDim: { value: 1 }, uGhost: { value: 0 } } }));
      m.frustumCulled = false; this.pool.push(m); this.scene.add(m);
      const uv = m.geometry.attributes.uv; if (!m.geometry.done) { for (let i = 0; i < 4; i++) uv.setY(i, 1 - uv.getY(i)); m.geometry.done = true; }
    }
    this.used++; m.visible = true;
    const u = m.material.uniforms; u.map.value = tex; u.uRect.value.set(...rect.slice(0, 4)); u.uSize.value.set(tex.image.width, tex.image.height);
    u.uFlip.value = flip ? 1 : 0; u.uFlash.value = flash; u.uFlashCol.value.setHex(flashCol, THREE.LinearSRGBColorSpace); u.uNear.value = near; u.uDim.value = dim; u.uGhost.value = ghost ? 1 : 0;
    m.scale.set(rect[2] * kx, rect[3] * ky, 1); if (flip) cx = rect[2] - cx;
    m.position.set(Math.round(Math.sin(a) * r) - Math.round(cx * kx), Math.round(y) + Math.round(cy * ky), Math.cos(a) * r + z); m.renderOrder = 1 + z * .01;
  }
  icon(name, frame, x, y, o) { const [rx, ry, w, h, n] = this.sm[name]; this.sprite(this.tex.spr, [rx + (Math.floor(frame) % n) * w, ry, w, h], x, y, o); }
  char(tex, anim, frame, x, y, o) {
    const { cell: [w, h], anchor: [ax, ay], anims } = this.bm, a = anims[anim];
    this.sprite(tex, [Math.min(Math.floor(frame), a.count - 1) * w, a.row * h, w, h], x, y, { cx: ax, cy: ay, ...o });
  }
  /** The crown, wherever Bubu's head is in this frame. */
  hat(an, fr, x, y, flip, kx, ky, o) {
    const { anchor: [ax, ay], anims } = this.bm, a = anims[an], [hx, hy] = a.head[Math.min(Math.floor(fr), a.count - 1)];
    this.icon('crown', 0, x + (hx - ax) * (flip ? -1 : 1) * kx, y + (ay - hy) * ky - 2, { z: 3, cy: 38, flip, ...o });
  }
  king(frame, x, y, o = {}) { const [rx, ry, w, h] = this.sm.king; this.sprite(this.tex.spr, [rx + frame * w, ry, w, h], x, y, { cx: 36, cy: 70, near: 44, z: 1, ...o }); }
  /** Someone in a story scene. */
  act(a, t) {
    const y = a.y + (a.bob ? Math.sin(t * 5) * 4 : 0);
    if (a.who === 'king') return this.king(a.frame || 0, a.x, y, { flip: a.face < 0 });
    if (a.who === 'crown') return this.icon('crown', 0, a.x, y, { z: 4, cy: 38, near: 60 });
    const bubu = a.who === 'bubu', n = this.bm.anims[a.anim].count, fr = t * a.fps % n; this.char(bubu ? this.tex.bubu : this.tex.bear, a.anim, fr, a.x, y, { flip: a.face < 0, z: 2, near: 34 });
    if (bubu && this.crown) this.hat(a.anim, fr, a.x, y, a.face < 0, 1, 1, { near: 36 });
  }
  /** The boss, his piggies and everything they throw. */
  court(b, t, dt) {
    const { st, squash: q } = b; let kx = (1 + q) * b.scale, ky = (1 - q * .8) * b.scale, f = Math.floor(t * 3) % 2, flip = b.face < 0, x = b.x, y = b.y;
    if (st === 'crouch') { const k = Math.min(1, b.t * 4); kx *= 1 + .16 * k; ky *= 1 - .22 * k; f = 4; }
    if (st === 'air' || st === 'drop') { f = 2; kx *= .93; ky *= 1.09; }
    if (st === 'fall') f = 5; if (st === 'dizzy') { f = 3; x += Math.sin(t * 4) * 3; } if (st === 'mad' || st === 'rev') { f = 4; x += Math.sin(t * 60) * 1.6; } if (st === 'greet') f = 7;
    if (st === 'spin') { const c = Math.cos(b.t * 17); kx *= Math.max(.25, Math.abs(c)); flip = c < 0; f = 7; } if (st === 'beaten') { f = b.t < 1.4 ? 5 : 2; x += b.t < 1.4 ? Math.sin(t * 70) * 3 : 0; }
    if (this.w.p.state === 'dead' || this.w.p.state === 'over') f = 7;
    if (b.hit > 0 && st !== 'mad') f = 5;
    if (st !== 'gone') {
      if (st === 'air') this.icon('marker', t * 8, b.from + b.by, 1, { cy: 22, kx: 1.7, near: 20 });
      if (st === 'throne' || st === 'rise') this.icon('cloudlet', 0, b.x, b.y - 14 + Math.sin(t * 3), { cy: 30, near: 46, z: 2 });
      this.king(f, x, y, { kx, ky, flip, flash: b.hit > .12 ? .9 : 0, flashCol: 0xffffff });
      if (b.shielded) this.icon('stink', 0, b.x, b.y - 14, { cy: 96, z: 3, near: 60, flip: Math.floor(t * 8) % 2 > 0, ghost: Math.floor(t * 12) % 2 > 0, kx: 1 + Math.sin(t * 7) * .04 });
      if (st === 'dizzy') for (let k = 0; k < 4; k++) { const a = t * 5 + k * 1.57; if (Math.random() < .4) this.part(b.x + Math.cos(a) * 24, b.y + 66 + Math.sin(a) * 4, { life: .12, size: 4, col: [1, .9, .4] }); }
      if ((st === 'spin' || st === 'beaten') && Math.random() < dt * 30) this.part(b.x + (Math.random() - .5) * 40, b.y + 8 + Math.random() * 20, { vx: (Math.random() - .5) * 60, vy: 20, life: .6, size: 5, col: [.62, .8, .4] });
      if (Math.random() < dt * 3) this.part(b.x + (Math.random() - .5) * 44, b.y + 40, { vy: 26, life: 1, size: 3, col: [.6, .78, .4] });
    }
    for (const o of b.waves) if (o.t < 2.2 || Math.floor(t * 20) % 2) this.icon('wave', t * 12, o.x, 0, { flip: o.dir < 0, cy: 39, near: 40 });
    for (const g of b.pigs) this.icon('pig', g.st === 'snort' ? 4 : t * (g.st === 'dash' ? 22 : 9) % 4, g.x + (g.st === 'snort' ? Math.sin(t * 60) : 0), g.y - 1, { flip: g.dir < 0, cy: 38, near: 42 });
    for (const o of b.bombs) { this.icon('marker', t * 8, o.tx, o.ty + 1, { cy: 22, near: 20 }); this.icon('bomb', 0, o.x, o.y - 14, { near: 50 }); }
    for (const s of b.shots) { this.icon(s.kind, s.kind === 'pig' ? 5 : 0, s.x, s.y - 16, { near: 60, flip: Math.floor(t * 14) % 2 > 0 }); if (Math.random() < .5) this.part(s.x, s.y + 6, { life: .3, size: 4, col: [1, .9, .7] }); }
    const u = b.dudu; this.char(this.tex.bear, u.throw < .6 ? 'jump' : 'idle', u.throw < .6 ? 4 : t * 7 % 10, u.x, u.y, { r: R_WALL + 12, flip: u.face < 0, near: 20 }); this.icon('balloon', 0, u.x - 17 * u.face, u.y + 34, { r: R_WALL + 12, cy: 80, near: 19 });
    for (const g of b.gifts) if (g.t < 9.5 || Math.floor(t * 12) % 2) { if (g.kind === 'love') this.icon('glow', 0, g.x, g.y + 8, { cy: 40, kx: .7, ky: .7, near: 20 }); this.icon(g.kind, t * 4, g.x, g.y - 12, { near: 50 }); }
  }
  bubuPose(p, t) {
    if (p.state === 'won') { const q = p.t % .7 / .7; return ['jump', p.t > 2.2 && !this.w.lv.final ? 4 : Math.floor(q * 9)]; }
    if (p.state === 'dead' || p.state === 'over') return ['jump', 1];
    if (p.state === 'door') return ['walk', t * 9 % 6];
    if (p.atk >= 0) { const T = [.02, .05, .08, .11, .13, .2, .3, .36, .4, ATTACK_TIME]; return ['attack', T.findIndex(v => p.atk <= v) & 15]; }
    if (!p.ground) return ['jump', p.vy > 260 ? 2 : p.vy > 90 ? 3 : p.vy > -110 ? 4 : p.vy > -300 ? 5 : 6];
    const v = Math.abs(p.vx);
    if (v > 118) return ['run', t * 15 % 10];
    if (v > 12) return ['walk', t * (4 + v / 14) % 6];
    if (p.landed < .12) return ['jump', 7];
    return ['idle', p.idle * 7 % 10];
  }

  // --- particles -----------------------------------------------------------
  part(x, y, o) {
    const p = this.parts[this.nextPart = (this.nextPart + 1) % this.N];
    Object.assign(p, { x, y, r: R_PATH + 8, vx: 0, vy: 0, vr: 0, g: 0, life: .6, size: 3, heart: 0, col: [1, 1, 1], drag: 0 }, o); p.max = p.life;
  }
  burst(x, y, n, cols, { speed = 110, up = 40, g = 320, life = .6, size = 3, heart = 0, spread = 6 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = speed * (.4 + Math.random() * .6);
      this.part(x + (Math.random() - .5) * spread, y + (Math.random() - .5) * 6, { vx: Math.cos(a) * s, vy: Math.sin(a) * s + up, g, life: life * (.6 + Math.random() * .6), size: heart ? 7 : size - (Math.random() < .4 ? 1 : 0), heart, col: cols[i % cols.length], vr: (Math.random() - .3) * 40 });
    }
  }
  ambient(dt) {
    this.amb = (this.amb || 0) + dt; if (this.amb < .11) return; this.amb = 0;
    const i = this.w.index, x = this.camX + (Math.random() - .5) * 420, y = this.camY + 100 + (Math.random() - .5) * 380, r = R_EDGE + Math.random() * 40;
    if (i === 1) this.part(x, y + 80, { r, vx: 14, vy: -26, life: 4, size: 3, col: [1, .72, .84] });
    else if (i === 2) this.part(x, y + 90, { r, vx: -8, vy: -34, life: 4, size: 2, col: [.95, 1, 1] });
    else if (i === 3) this.part(x, y - 80, { r, vx: 6, vy: 28, life: 3, size: 2, col: [1, .72, .35] });
    else if (Math.random() < .6) this.part(x, y, { r, vx: (Math.random() - .5) * 20, vy: 8, life: 2.6, size: 2, blink: 1, col: i === 4 ? [.8, .85, 1] : [1, .95, .55] });
  }
  stepParts(dt) {
    const { position: P, aCol: C, aInfo: I } = this.points.geometry.attributes;
    this.parts.forEach((p, i) => {
      if (p.life > 0) {
        p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r = Math.max(R_WALL + 3, p.r + p.vr * dt);
        const a = wrapD(p.x, this.camX) / R_PATH;
        P.setXYZ(i, Math.round(Math.sin(a) * p.r), Math.round(p.y), Math.cos(a) * p.r);
      }
      const on = p.life > 0 && !(p.life < p.max * .3 && Math.floor(p.life * 30) % 2) && !(p.blink && Math.sin(p.life * 5) < 0);
      C.setXYZW(i, ...(p.col || [0, 0, 0]), on ? 1 : 0); I.setXY(i, on ? (p.life < p.max * .35 && !p.heart ? Math.max(1, p.size - 1) : p.size) : 0, p.heart || 0);
    });
    P.needsUpdate = C.needsUpdate = I.needsUpdate = true;
  }

  // --- one frame -----------------------------------------------------------
  draw(dt, raise = 0) {
    const w = this.w, p = w.p, lv = w.lv, t = this.u.uTime.value += dt;
    // the tower turns so that Bubu always stays in front; long jumps are eased
    let moved = wrapD(p.x, this.lastX); this.lastX = p.x;
    if (Math.abs(moved) > 40) this.off -= moved;
    this.off *= Math.exp(-dt * 5); if (Math.abs(this.off) < .4) this.off = 0;
    const before = this.camX; this.camX = mod(p.x + this.off, CIRC); this.total += wrapD(this.camX, before);
    const won = p.state === 'won', float = won && !lv.final ? Math.max(0, p.t - 2) : 0;
    const py = p.y + Math.min(float * float * 14, float * 40), ty = p.state === 'dead' || p.state === 'over' ? this.camY : py;
    this.camY += (ty - this.camY) * (1 - Math.exp(-dt * (Math.abs(ty - this.camY) > 120 ? 9 : 7)));
    this.shake = Math.max(0, this.shake - dt * 14); this.raise += (raise - this.raise) * Math.min(1, dt * 4);
    const sx = Math.round((Math.random() - .5) * this.shake), sy = Math.round((Math.random() - .5) * this.shake);
    const eye = Math.round(this.camY) + EYE - Math.round(this.raise) + sy;
    this.cam.position.set(sx, eye, R_PATH + CAM_D); this.cam.updateProjectionMatrix();

    this.tower.rotation.y = -this.camX / R_PATH;
    if (float) { this.sink += dt * (20 + float * 34); this.shake = float < 7 ? 3 : 0; if (Math.random() < .5) this.burst(this.camX + (Math.random() - .5) * 420, w.water + 6, 3, [[1, 1, 1], [.7, .9, 1], [.8, .7, .9]], { up: 130, speed: 90, life: 1, size: 5, spread: 30 }); }
    this.tower.position.y = -this.sink; this.tower.position.x = float ? Math.round(Math.sin(t * 40)) : 0;

    for (const m of this.moving) {
      const o = m.p; m.visible = !o.gone; m.position.y = o.y;
      m.rotation.y = o.x / R_PATH + (o.crumble && !o.gone ? Math.sin(t * 70) * .006 : 0);
      if (o.kind === 'crumble' && o.crumble > .4) m.position.y -= Math.round((o.crumble - .4) * 8);
    }
    this.goalOpen.visible = won; this.goalMesh.visible = !won;
    this.u.uLamp.value.set(0, py + 26, R_PATH); this.u.uFlick.value = .94 + .06 * Math.sin(t * 9) * Math.sin(t * 5.3);

    // sprites
    for (let i = 0; i < this.used; i++) this.pool[i].visible = false; this.used = 0;
    if (!float) {
      const halo = (x, y, s = 1) => this.icon('glow', 0, x, y, { r: R_WALL + 6, near: 0, cy: 40, kx: s, ky: s });
      const pulse = 1 + (Math.floor(t * 5) % 2) * .05;
      for (const c of lv.checks) if (c.lit) halo(c.x, c.y + 26, 1.1 * pulse);
      if (!lv.arena) halo(lv.goal.x, lv.goal.y + 32, (won ? 2.1 : 1.6) * pulse);
      for (const i of lv.items) if (i.kind === 'star' && !i.got) this.icon('glow', 0, i.x, i.y - 2, { r: R_PATH - 4, near: 0, cy: 40, kx: .8 * pulse, ky: .8 * pulse });
      for (const i of lv.items) if (!i.got) {
        const bob = Math.sin(t * 3 + i.x * .05) * 3;
        this.icon(i.kind === 'coin' ? 'coin' + i.value : i.kind, i.kind === 'coin' ? t * 9 + i.x * .03 : t * 6, i.x, i.y - 20 + bob);
      }
      for (const c of lv.checks) if (!c.start) this.icon('lantern', c.lit ? 1 + Math.floor(t * 6) % 2 : 0, c.x, c.y - 1, { r: R_WALL + 10, cy: 39, near: 0 });
      for (const s of lv.springs) this.icon('spring', s.t < .09 ? 1 : s.t < .28 ? 2 : 0, s.x, s.y - 1, { cy: 39 });
      for (const f of lv.foes) if (!f.dead) {
        const hit = f.hit > 0 ? .9 : 0, y = f.y + (f.h || 0) - (f.kind === 'bat' ? 6 : 1);
        this.icon(f.kind, f.stun ? 0 : f.kind === 'ball' ? f.t * 9 : f.t * 7, f.x, y, { flip: f.dir < 0, flash: hit, flashCol: 0xffffff, dim: f.kind === 'ball' && f.stun ? .7 : 1, cy: f.kind === 'ball' ? 38 : 39 });
        if (f.kind === 'ball' && f.stun) for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.1; if (Math.random() < .3) this.part(f.x + Math.cos(a) * 16, f.y + f.h + 40 + Math.sin(a) * 3, { life: .12, size: 3, col: [1, .9, .4] }); }
      }
    }
    if (!p.hidden) {
      const [an, fr] = this.bubuPose(p, t), red = p.hurt > 0 && Math.floor(p.hurt * 14) % 3 !== 0 ? 1 : 0;
      const depth = p.state === 'door' ? p.walk : 0, hop = won && !float ? Math.abs(Math.sin(p.t * 4.5)) * 16 : 0;
      this.squash *= Math.exp(-dt * 13); const q = Math.abs(this.squash) < .02 ? 0 : this.squash;
      this.dust -= dt; if (p.ground && p.state === 'play' && Math.abs(p.vx) > 130 && this.dust < 0) { this.dust = .11; this.part(p.x - p.face * 9, p.y + 2, { vx: -p.face * 22, vy: 16, g: 30, life: .34, size: 3, col: [1, .96, 1] }); }
      this.char(this.tex.bubu, an, fr, p.x, py + hop, { kx: 1 + q, ky: 1 - q, flip: p.face < 0, flash: red, dim: 1 - depth * .55, ...(p.love && !red ? { flash: .3 + .15 * Math.sin(t * 9), flashCol: 0xff7ab8 } : {}), ghost: !p.hurt && p.inv > 0 && p.state === 'play' && w.time > 1.5 && Math.floor(p.inv * 12) % 2 === 1, r: R_PATH + (R_WALL + 6 - R_PATH) * depth, z: 2, near: 34 * (1 - depth) });
      if (this.crown) this.hat(an, fr, p.x, py + hop, p.face < 0, 1 + q, 1 - q, { dim: 1 - depth * .55, r: R_PATH + (R_WALL + 6 - R_PATH) * depth, near: 36 * (1 - depth) });
      if (p.love && Math.random() < dt * 9) this.part(p.x + (Math.random() - .5) * 30, p.y + 20 + Math.random() * 30, { vy: 26, life: .8, size: 7, heart: 1, col: [1, .5, .72] });
      if (p.shield) this.icon('shield', 0, p.x, p.y - 10, { z: 4, cy: 80 });
      if (float) this.icon('balloon', 0, p.x + 17 * p.face, py + 34 + hop, { z: 1, cy: 80 });
    }
    if (w.boss && !w.boss.off) this.court(w.boss, t, dt);
    for (const a of this.cast) if (!a.off) this.act(a, t);
    if (lv.bear) {
      const bx = lv.goal.x - 62, hop = won ? Math.abs(Math.sin(p.t * 4.5 + 1.2)) * 16 : 0;
      this.char(this.tex.bear, won ? 'jump' : 'idle', won ? p.t * 10 % 9 : t * 7 % 10, bx, lv.goal.y + hop, { flip: wrapD(p.x, bx) < 0 });
      if (Math.random() < dt * (won ? 7 : 1)) this.part(bx + (won ? 30 : 6), lv.goal.y + 60, { vy: 34, vx: (Math.random() - .5) * 26, life: 1.6, size: 7, heart: 1, col: [1, .42, .58] });
    }
    for (const f of this.floats) { f.t += dt; this.icon('gain', f.frame, f.x, f.y + 26 * (1 - (1 - Math.min(1, f.t / .5)) ** 2), { z: 6, near: 60, ghost: f.t > .62 }); }
    this.floats = this.floats.filter(f => f.t < .85);
    if (w.waterOn && !w.frozen && this.camY - w.water < 330 && Math.random() < dt * 9) this.part(this.camX + (Math.random() - .5) * 400, w.water + 1, { r: R_WALL + 6 + Math.random() * 60, vy: 10 + Math.random() * 16, life: .7, size: 3, col: [.85, .96, 1] });
    this.ambient(dt); this.stepParts(dt);

    this.water.position.y = Math.round(w.water * 2) / 2;
    const W = this.waterMat.uniforms; W.uRot.value = this.tower.rotation.y; W.uIce.value += ((w.frozen > 0 ? 1 : 0) - W.uIce.value) * Math.min(1, dt * 4);
    const S = this.skyMat.uniforms; S.uX.value = this.total; S.uY.value = this.camY; S.uGloom.value += (this.gloom - S.uGloom.value) * Math.min(1, dt * 3);
    this.gl.clear(); this.gl.render(this.sky, this.cam); this.gl.render(this.scene, this.cam);
    this.iris += Math.sign(this.irisTo - this.iris) * Math.min(Math.abs(this.irisTo - this.iris), dt * (this.irisTo ? 1.5 : 3));
    if (this.iris < 1) {
      const u = this.irisMat.uniforms, k = this.iris * this.iris * (3 - 2 * this.iris);
      u.uC.value.set(this.W / 2, this.H / 2 + EYE_ON_SCREEN - (eye - py) + 28); u.uR.value = k * Math.hypot(this.W, this.H) * (u.uHeart.value ? 1.05 : .8);
      if (k <= 0) u.uR.value = .001; this.gl.render(this.irisScene, this.cam);
    }
    this.feetY = (this.H / 2 - EYE_ON_SCREEN + (eye - py)) * this.cssScale;   // for DOM bubbles
  }
}
