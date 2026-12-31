// The 3D magazine. Works with any number of pages from any "source"
// that has { count, ratio, draw(pageNumber, widthInPixels) }.
import * as THREE from '../lib/three.module.min.js';

const NS = 36, NY = 8;                       // paper segments along and across
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const calm = matchMedia('(prefers-reduced-motion:reduce)');

export class Book {
  constructor(el, { onChange }) {
    this.el = el; this.onChange = onChange;
    const r = this.gl = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    el.append(r.domElement);
    r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.onLost?.(); });
    this.cam = new THREE.PerspectiveCamera(19, 1, .1, 60);
    this.scene = new THREE.Scene();
    this.root = new THREE.Group(); this.scene.add(this.root);
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.7));
    const sun = new THREE.DirectionalLight(0xffffff, 1.95);
    sun.position.set(-2.1, 2.3, 3.6); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5;
    Object.assign(sun.shadow.camera, { left: -1.9, right: 1.9, top: 1.9, bottom: -1.9, near: .5, far: 9 });
    sun.shadow.bias = -.0006; sun.shadow.normalBias = .006;
    this.scene.add(sun);
    this.hero = false; this.single = false;
    this.zoom = this.zoomTo = 1; this.pan = { x: 0, y: 0 };
    this.tilt = { x: 0, y: 0 }; this.tiltTo = { x: 0, y: 0 };
    this.shift = 0;
    this.source = null;
    this.input();
    this.sizeWatch = new ResizeObserver(() => this.resize());
    this.sizeWatch.observe(el);
    this.seen = new IntersectionObserver(e => { this.visible = e.at(-1).isIntersecting; this.wake(); });
    this.seen.observe(el);
  }

  /* ---------- loading ---------- */
  async open(source) {
    this.token = {}; const token = this.token;
    const cover = await source.draw(1, 900);
    if (token !== this.token) return;
    this.clear();
    this.source = source;
    // First page is the cover, last page the back. With an odd number of
    // pages one blank goes before the back cover.
    this.slots = Array.from({ length: source.count }, (_, i) => i + 1);
    if (source.count % 2) this.slots.splice(source.count - 1, 0, 0);
    if (source.count === 1) this.slots = [1, 0];
    this.M = this.slots.length / 2;
    this.H = 1 / source.ratio;
    this.T = clamp(this.M * .0021, .02, .13);
    this.leaves = Array.from({ length: this.M }, () => ({ p: 0, to: 0, from: 0, t0: 0, dur: 0, moving: false }));
    this.page = 1; this.tex = new Map(); this.queue = Promise.resolve();
    this.build(cover);
    this.setTexture(0, cover, 900);
    this.shift = this.goalShift();
    this.resize(); this.tell(); this.pump();
  }

  clear() {
    this.root.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); });
    this.root.clear();
    this.tex?.forEach(t => t.map?.dispose());
    this.source?.close();
  }

  build(cover) {
    const paper = this.paper = new THREE.Color('#fbf8f0');
    const sheet = () => {
      const g = new THREE.BufferGeometry(), n = (NS + 1) * (NY + 1);
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
      const uvF = new Float32Array(n * 2), idx = [];
      for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NS; i++, k++) {
        uvF[k * 2] = i / NS; uvF[k * 2 + 1] = j / NY;
        if (i < NS && j < NY) { const a = k, b = k + 1, c = k + NS + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uvF, 2)); g.setIndex(idx);
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
      return g;
    };
    const face = side => new THREE.MeshLambertMaterial({ color: paper, side, map: null, vertexColors: true });
    // A leaf has a front (odd page) and a back (even page)
    this.sheets = Array.from({ length: 9 }, () => {
      const g = sheet();
      const front = new THREE.Mesh(g, face(THREE.FrontSide));
      const gb = g.clone(); gb.setAttribute('position', g.getAttribute('position')); gb.setAttribute('color', g.getAttribute('color'));
      const u = gb.getAttribute('uv'); for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i));
      const back = new THREE.Mesh(gb, face(THREE.BackSide));
      for (const m of [front, back]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = false; this.root.add(m); }
      front.material.shadowSide = back.material.shadowSide = THREE.DoubleSide;
      return { g, gb, front, back };
    });
    // Paper edges of the two piles
    const ec = document.createElement('canvas'); ec.width = 4; ec.height = 128;
    const e = ec.getContext('2d');
    for (let y = 0; y < 128; y++) { e.fillStyle = ['#efe9da', '#d9d1bd', '#f7f2e6', '#cbc2ac'][(y * 7 + (y >> 3)) % 4]; e.fillRect(0, y, 4, 1); }
    const et = new THREE.CanvasTexture(ec); et.colorSpace = THREE.SRGBColorSpace;
    this.piles = [1, -1].map(dir => {
      const g = new THREE.BufferGeometry(), n = (NS + 1) * 4 + 4;
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      const idx = [];
      for (const o of [0, (NS + 1) * 2]) for (let i = 0; i < NS; i++) { const a = o + i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
      const o = (NS + 1) * 4; idx.push(o, o + 1, o + 3, o, o + 3, o + 2);
      g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: et, side: THREE.DoubleSide }));
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.root.add(m);
      return { g, m, dir };
    });
    // Spine, in the colour of the cover's left edge
    const px = cover.getContext('2d').getImageData(2, Math.round(cover.height * .5), 1, 1).data;
    const sc = document.createElement('canvas'); sc.width = 64; sc.height = 1400;
    const s = sc.getContext('2d');
    s.fillStyle = `rgb(${px[0]},${px[1]},${px[2]})`; s.fillRect(0, 0, 64, 1400);
    s.fillStyle = px[0] * .3 + px[1] * .59 + px[2] * .11 > 110 ? '#000' : '#f2e6c9';
    s.translate(32, 60); s.rotate(Math.PI / 2); s.textBaseline = 'middle';
    s.font = '900 40px "Fraunces Display", serif'; s.fillText(this.spineText || 'Pantofola', 0, 2);
    const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace; st.anisotropy = 8;
    const sg = new THREE.PlaneGeometry(1, 1); sg.rotateY(-Math.PI / 2); sg.translate(0, 0, .5);
    this.spine = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ map: st, side: THREE.DoubleSide }));
    this.spine.castShadow = true; this.root.add(this.spine);
    // Soft shadow around the magazine
    const bc = document.createElement('canvas'); bc.width = bc.height = 256;
    const b = bc.getContext('2d'), im = b.createImageData(256, 256);
    for (let y = 0, i = 3; y < 256; y++) for (let x = 0; x < 256; x++, i += 4) {
      const f = v => smooth(clamp((1 - Math.abs(v / 127.5 - 1)) / .22)); im.data[i] = 120 * f(x) * f(y);
    }
    b.putImageData(im, 0, 0);
    this.soft = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), transparent: true, depthWrite: false }));
    this.soft.position.z = -.002; this.root.add(this.soft);
    // The table only shows the shadow
    const table = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: .42 }));
    table.position.z = -.001; table.receiveShadow = true; this.root.add(table);
  }

  /* ---------- paper shape ---------- */
  measure() {
    const L = this.leaves.reduce((a, l) => a + smooth(l.p), 0), M = this.M, T = this.T;
    const first = smooth(this.leaves[0].p), last = smooth(this.leaves[M - 1].p);
    this.openness = M === 1 ? 0 : first * (1 - last);
    this.hL = T * L / M; this.hR = T - this.hL;
    this.gutter = mix(Math.max(this.hL, this.hR), T * .4, this.openness);
  }
  // Follows the paper from the spine outwards. turn(s) goes 0 (right) to 1 (left).
  curve(turn, lift = 0) {
    const B = .036 * this.openness, k = 9, xs = [0], zs = [this.gutter + lift];
    let x = 0, z = zs[0];
    for (let i = 0; i < NS; i++) {
      const s = (i + .5) / NS, e = k * Math.exp(-k * s), b = 6.75 * B * ((1 - s) ** 2 - 2 * s * (1 - s));
      const aR = Math.asin(clamp((this.hR - this.gutter) * e + b, -.9, .9));
      const aL = Math.PI - Math.asin(clamp((this.hL - this.gutter) * e + b, -.9, .9));
      const a = mix(aR, aL, turn(s));
      x += Math.cos(a) / NS; z += Math.sin(a) / NS;
      xs.push(x); zs.push(z);
    }
    return [xs, zs];
  }
  shape(sheet, p, corner = -1, lift = 0) {
    const pos = sheet.g.getAttribute('position'), col = sheet.g.getAttribute('color'), lead = .42, skew = .14;
    for (let j = 0, k = 0; j <= NY; j++) {
      const v = j / NY, far = corner < 0 ? v : 1 - v;
      const [xs, zs] = this.curve(p <= 0 ? () => 0 : p >= 1 ? () => 1 :
        s => smooth(clamp(p * (1 + lead + skew) - lead * (1 - s) - skew * far)), lift);
      for (let i = 0; i <= NS; i++, k++) {
        pos.setXYZ(k, xs[i], (v - .5) * this.H, zs[i]);
        const c = 1 - .5 * this.openness * Math.exp(-13 * i / NS); col.setXYZ(k, c, c, c);   // darker near the fold
      }
    }
    pos.needsUpdate = col.needsUpdate = true;
    sheet.g.computeVertexNormals();
    sheet.gb.setAttribute('normal', sheet.g.getAttribute('normal'));
  }
  pile({ g, m, dir }) {
    const h = dir > 0 ? this.hR : this.hL;
    m.visible = h > .0005; if (!m.visible) return;
    const [xs, zs] = this.curve(() => dir > 0 ? 0 : 1, -.0008), P = g.getAttribute('position'), U = g.getAttribute('uv');
    let k = 0; const put = (x, y, z, u) => { P.setXYZ(k, x, y, z); U.setXY(k, u, z / this.T); k++; };
    for (const y of [-this.H / 2, this.H / 2]) for (let i = 0; i <= NS; i++) { put(xs[i], y, 0, i / NS); put(xs[i], y, Math.max(0, zs[i]), i / NS); }
    for (const y of [-this.H / 2, this.H / 2]) { put(xs[NS], y, 0, 0); put(xs[NS], y, Math.max(0, zs[NS]), 0); }
    P.needsUpdate = U.needsUpdate = true; g.computeVertexNormals();
  }

  /* ---------- textures: near pages first, far pages dropped ---------- */
  setTexture(slot, canvas, width) {
    this.tex.get(slot)?.map?.dispose();
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = this.gl.capabilities.getMaxAnisotropy();
    this.tex.set(slot, { map, width });
    this.wake();
  }
  wanted() {
    const k = this.turned(), near = [2 * k, 2 * k - 1];
    if (this.single) near.sort(a => a === this.page - 1 ? -1 : 1);
    this.leaves.forEach((l, i) => { if (l.moving || l.held) near.push(2 * i, 2 * i + 1); });
    const far = [];
    for (let d = 1; d <= 2; d++) far.push(2 * k + 2 * d - 1, 2 * k + 2 * d, 2 * k - 2 * d, 2 * k - 2 * d - 1);
    return { near, all: [...new Set([...near, ...far])].filter(s => s >= 0 && s < this.slots.length) };
  }
  async pump() {
    if (this.busy || !this.source) return;
    const token = this.token, { near, all } = this.wanted();
    const base = clamp(this.pagePx() * Math.min(devicePixelRatio, 2) * 1.15, 640, 1400);
    const sharp = clamp(base * this.zoomTo, base, 2800);
    let job;
    for (const s of all) {
      const has = this.tex.get(s)?.width || 0, need = near.includes(s) && this.zoomTo > 1.2 ? sharp : base;
      if (this.slots[s] && has < need * .8) { job = { s, w: need }; break; }
    }
    for (const [s, t] of this.tex) if (!all.includes(s) && s !== 0 && this.tex.size > 14) { t.map.dispose(); this.tex.delete(s); }
    if (!job) return;
    this.busy = true;
    try {
      const c = await this.source.draw(this.slots[job.s], job.w);
      if (token === this.token) this.setTexture(job.s, c, job.w);
    } catch (e) {
      console.warn('Page not drawn', this.slots[job.s], e);
      if (token === this.token) this.tex.set(job.s, { map: null, width: 9999 });
    }
    this.busy = false;
    setTimeout(() => this.pump(), this.moving ? 60 : 0);
  }

  /* ---------- moving through the magazine ---------- */
  turned() { return Math.floor(this.page / 2); }
  goalShift() {
    if (this.single) return this.page % 2 ? -.5 : .5;
    const k = this.turned();
    return k === 0 ? -.5 : k === this.M ? .5 : 0;
  }
  go(page, instant) {
    if (!this.source) return;
    const N = this.slots.length;
    page = clamp(Math.round(page), 1, N);
    if (!this.single && page > 1 && page % 2 && page < N) page--;       // spreads start on the left page
    const was = this.turned(); this.page = page; const k = this.turned();
    const list = []; for (let i = Math.min(was, k); i < Math.max(was, k); i++) list.push(i);
    if (k < was) list.reverse();
    const skip = Math.max(0, list.length - 6);                            // long jumps turn the last six leaves
    list.forEach((i, n) => this.send(i, k > i ? 1 : 0, instant || n < skip ? -1 : (n - skip) * 90));
    this.zoomTo = 1;
    this.tell(); this.wake(); this.pump();
  }
  send(i, to, delay = 0) {
    const l = this.leaves[i]; l.held = false; l.to = to;
    if (delay < 0) { l.p = to; l.moving = false; return; }
    l.from = l.p; l.t0 = performance.now() + delay; l.moving = true;
    l.dur = (calm.matches ? 180 : 950) * Math.max(.35, Math.abs(to - l.p));
  }
  next() { this.go(this.single ? this.page + 1 : this.turned() * 2 + 2); }
  prev() { this.go(this.single ? this.page - 1 : Math.max(1, this.turned() * 2 - 2)); }
  tell() {
    const real = s => this.slots[s - 1], N = this.source.count, k = this.turned();
    let a = this.page, label;
    if (this.single || k === 0 || k === this.M) label = String(real(a) || real(a - 1) || 1);
    else label = [real(2 * k), real(2 * k + 1)].filter(Boolean).join('–');
    this.onChange({ label: `${label} / ${N}`, page: a, last: this.slots.length,
      first: a === 1, end: a >= this.slots.length, zoom: this.zoomTo });
  }
  setZoom(z) {
    this.zoomTo = clamp(z, 1, 4); if (this.zoomTo === 1) this.pan = { x: 0, y: 0 };
    this.el.classList.toggle('zoomed', this.zoomTo > 1);
    this.tell(); this.wake(); this.pump();
  }

  /* ---------- hands ---------- */
  input() {
    const el = this.el, pts = new Map(); let g = null;
    el.addEventListener('pointerdown', e => {
      if (e.button || !this.source) return;
      pts.set(e.pointerId, e);
      if (pts.size === 2) { const [a, b] = [...pts.values()];
        if (g?.leaf != null) this.send(g.leaf, this.leaves[g.leaf].to);
        g = { pinch: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: this.zoomTo }; return; }
      const r = el.getBoundingClientRect();
      g = { x: e.clientX, y: e.clientY, px: this.pan.x, py: this.pan.y, t: performance.now(),
        side: this.sideAt(e), corner: e.clientY > r.top + r.height / 2 ? -1 : 1 };
      try { el.setPointerCapture(e.pointerId); } catch {}
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse' && !g) {
        const r = el.getBoundingClientRect();
        this.tiltTo = { x: (e.clientX - r.left) / r.width - .5, y: (e.clientY - r.top) / r.height - .5 }; this.wake();
      }
      if (!g || !pts.has(e.pointerId)) return;
      pts.set(e.pointerId, e);
      if (g.pinch) { if (pts.size === 2) { const [a, b] = [...pts.values()];
        this.setZoom(g.z * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / g.pinch); } return; }
      const dx = e.clientX - g.x, dy = e.clientY - g.y, unit = this.pagePx();
      if (this.zoomTo > 1) {
        const u = unit * this.zoomTo; g.moved = g.moved || Math.hypot(dx, dy) > 6;
        this.pan.x = g.px - dx / u; this.pan.y = g.py + dy / u; this.wake(); return;
      }
      if (g.leaf == null && !g.slide) {
        if (Math.abs(dx) < 8) return;
        g.moved = true; g.fwd = dx < 0;
        const k = this.turned(), canTurn = !this.single || (g.fwd ? this.page % 2 === 1 : this.page % 2 === 0);
        const i = g.fwd ? k : k - 1;
        if (!canTurn) g.slide = true;
        else if (i >= 0 && i < this.M) { g.leaf = i; const l = this.leaves[i]; l.held = true; l.moving = false; l.corner = g.corner; this.pump(); }
        else { g = null; return; }
      }
      if (g.leaf != null) {
        const far = clamp(Math.abs(dx) / unit * (this.single ? 1.9 : 1), 0, 2) * (Math.sign(dx) === (g.fwd ? -1 : 1) ? 1 : 0);
        const t = Math.acos(1 - far) / Math.PI;
        this.leaves[g.leaf].p = g.fwd ? t : 1 - t; this.wake();
      }
    });
    const up = e => {
      pts.delete(e.pointerId);
      if (!g) return;
      const q = g; if (q.pinch) { if (!pts.size) g = null; return; } g = null;
      const dx = e.clientX - q.x, quick = performance.now() - q.t < 350;
      if (q.leaf != null) {
        const l = this.leaves[q.leaf], done = q.fwd ? l.p : 1 - l.p;
        if (e.type !== 'pointercancel' && (done > .42 || (quick && Math.abs(dx) > 24 && done > .02))) {
          this.page = q.fwd ? (this.single ? this.page + 1 : 2 * q.leaf + 2) : (this.single ? this.page - 1 : Math.max(1, 2 * q.leaf));
          this.send(q.leaf, q.fwd ? 1 : 0); this.tell(); this.pump();
        } else this.send(q.leaf, q.fwd ? 0 : 1);
        this.wake(); return;
      }
      if (e.type === 'pointercancel') return;
      if (q.slide) { if (Math.abs(dx) > 40) q.fwd ? this.next() : this.prev(); return; }
      if (!q.moved && this.zoomTo === 1 && q.side) {
        const l = this.leaves[q.side > 0 ? this.turned() : this.turned() - 1]; if (l) l.corner = q.corner;
        q.side > 0 ? this.next() : this.prev();
      }
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', () => { this.tiltTo = { x: 0, y: 0 }; this.wake(); });
    el.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); this.setZoom(this.zoomTo * Math.exp(-e.deltaY / 160)); }, { passive: false });
  }
  // 1 = right half, -1 = left half, 0 = outside the magazine
  sideAt(e) {
    const r = this.el.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / this.pagePx();
    if (Math.abs(x) > (this.openness > .5 && !this.single ? 1.15 : .75)) return 0;
    if (this.single) return this.page === 1 ? 1 : this.page === this.slots.length ? -1 : x > -.15 ? 1 : -1;
    const k = this.turned(); return k === 0 ? 1 : k === this.M ? -1 : x > 0 ? 1 : -1;
  }

  /* ---------- drawing ---------- */
  pagePx() { return this.unitPx || 400; }
  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return;
    const single = !!this.onePage && !this.hero;   // two pages side by side unless the reader asks for one
    this.gl.setPixelRatio(Math.min(devicePixelRatio, 2)); this.gl.setSize(w, h, false);
    this.cam.aspect = w / h;
    if (single !== this.single) { this.single = single; if (this.source) { this.go(this.page, true); this.shift = this.goalShift(); } }
    this.wake(); this.pump();
  }
  wake() { if (!this.raf && this.visible !== false && this.source) this.raf = requestAnimationFrame(t => this.frame(t)); }
  frame(now) {
    this.raf = 0; if (!this.source || !this.el.clientWidth) return;
    const dt = clamp((now - (this.last || now)) / 1000, .001, .05); this.last = now;
    let alive = false; this.moving = false;
    for (const l of this.leaves) if (l.moving) {
      const t = clamp((now - l.t0) / l.dur); l.p = mix(l.from, l.to, t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
      if (t >= 1) { l.p = l.to; l.moving = false; } else alive = this.moving = true;
    }
    this.measure();
    const ease = (a, b, r) => { const v = mix(a, b, 1 - Math.exp(-dt * r)); if (Math.abs(v - b) < .0004) return b; alive = true; return v; };
    // While a leaf turns, the magazine slides so that the open part stays centred
    let goal = this.goalShift();
    const held = this.leaves.findIndex(l => l.held);
    if (held >= 0) { const p = this.leaves[held].p;
      goal = this.single ? mix(-.5, .5, p) : held === 0 && this.M > 1 ? mix(-.5, 0, p) : held === this.M - 1 ? mix(0, .5, p) : goal; }
    this.shift = ease(this.shift, goal, 7);
    this.zoom = ease(this.zoom, this.zoomTo, 10);
    this.tilt.x = ease(this.tilt.x, calm.matches ? 0 : this.tiltTo.x, 5);
    this.tilt.y = ease(this.tilt.y, calm.matches ? 0 : this.tiltTo.y, 5);

    // Which sheets are drawn: the two resting pages and every leaf in the air
    const show = [], air = [];
    this.leaves.forEach((l, i) => { if (l.p > 0 && l.p < 1) air.push(i); });
    const right = this.leaves.findIndex(l => l.p <= 0), left = this.leaves.findLastIndex(l => l.p >= 1);
    if (right >= 0) show.push([right, 0]); if (left >= 0) show.push([left, 1]);
    air.slice(0, 7).forEach((i, n) => show.push([i, this.leaves[i].p, n]));
    this.sheets.forEach((s, n) => {
      const it = show[n]; s.front.visible = s.back.visible = !!it; if (!it) return;
      const [i, p, up] = it;
      this.shape(s, p, this.leaves[i].corner, up == null ? 0 : .0012);
      this.paint(s.front.material, 2 * i); this.paint(s.back.material, 2 * i + 1);
    });
    this.piles.forEach(p => this.pile(p));
    const x0 = -smooth(this.leaves[0].p), x1 = 1 - smooth(this.leaves[this.M - 1].p), wide = Math.max(1, x1 - x0);
    this.soft.scale.set(wide + .26, this.H + .26, 1); this.soft.position.x = (x0 + x1) / 2 + .025; this.soft.position.y = -.03;
    this.spine.scale.set(1, this.H, Math.max(this.hL, this.hR, .001));
    this.spine.position.x = this.leaves[0].p <= .5 ? -.0006 : .0006;
    this.spine.visible = this.openness < .3;

    // Pose: more side-on when closed, to show spine and thickness; flat when zoomed
    const flat = clamp((this.zoom - 1) * 2), shut = 1 - this.openness;
    const back = smooth(this.leaves[this.M - 1].p), turn = (this.hero ? .46 : .32) * shut * (1 - 2 * back);
    this.root.rotation.set(
      mix(-(this.hero ? .3 : .26) + this.tilt.y * .14, 0, flat),
      mix(turn + this.tilt.x * .22, 0, flat),
      mix((this.hero ? -.07 : 0) * shut, 0, flat));
    const v = new THREE.Vector3(this.shift, 0, -this.T / 2).applyEuler(this.root.rotation);
    this.root.position.copy(v);

    const tan = Math.tan(this.cam.fov * Math.PI / 360);
    const fw = this.single ? 1.13 : this.hero ? mix(1.45, 2.12, this.openness) : 2.14;
    const dist = Math.max(this.H * 1.2 / 2 / tan, fw / 2 / tan / this.cam.aspect);
    this.unitPx = this.el.clientHeight / (2 * tan * dist);
    const lim = z => Math.max(0, z);
    this.pan.x = clamp(this.pan.x, -lim(1 - .5 / this.zoom), lim(1 - .5 / this.zoom));
    this.pan.y = clamp(this.pan.y, -this.H / 2, this.H / 2);
    this.cam.zoom = this.zoom; this.cam.position.set(this.zoom > 1 ? this.pan.x : 0, this.zoom > 1 ? this.pan.y : 0, dist);
    this.cam.updateProjectionMatrix();
    this.gl.render(this.scene, this.cam);
    if (alive) this.wake(); else this.last = 0;
  }
  paint(mat, slot) {
    const map = this.tex.get(slot)?.map || null;
    if (mat.map !== map) { if (!mat.map !== !map) mat.needsUpdate = true; mat.map = map; mat.color.set(map ? '#ffffff' : this.paper); }
  }
}
