// Canvas renderer for the cube: no library, painter's order by slab.
const PAINT = { white: '#f9fafb', yellow: '#f4cf1a', black: '#222429', red: '#cc2233', orange: '#f27a1e', green: '#159a55', blue: '#1f5cc2', pink: '#f07fb0', purple: '#7a45b5' }; // like real stickers in daylight: black is a little softer than full black, no colour shouts over the others
const shade = (hex, k, dim) => {
  let c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  if (dim) c = c.map((v, i) => v * .09 + [172, 179, 191][i] * .91); // set aside: nearly grey, so white, black and the bright colours all stand out
  return `rgb(${c.map(v => Math.round(v * k))})`;
};
// The plastic of the cube. All six sides have the same kind of sticker. Each has one thin edge, the sticker's own colour a little darker. The plastic is a little lighter than a black sticker and a little darker than a white one, so these two stand out as well.
const PLASTIC = { black: { seam: '#42464f', tile: '#4e535e' }, white: { seam: '#b3bac5', tile: '#e4e8ed' }, none: { seam: '#4f545f', tile: '#4f545f' } }; // none: a cube made without stickers, each piece is coloured all the way
let BODY = 'black'; const setBody = b => { BODY = PLASTIC[b] ? b : 'black'; }, tone = c => PAINT[c];
const spin = (v, a, t) => { // clockwise seen from outside, like quarter()
  const c = Math.cos(t), s = Math.sin(t), [x, y, z] = v;
  return a === 0 ? [x, y * c + z * s, z * c - y * s] : a === 1 ? [x * c - z * s, y, z * c + x * s] : [x * c + y * s, y * c - x * s, z];
};
class View {
  constructor(cv, opt = {}) { Object.assign(this, { cv, x: cv.getContext('2d'), yaw: -.52, pitch: .5, zoom: 1, hits: [] }, opt); }
  size() {
    const r = this.cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2.5), w = r.width || +this.cv.dataset.w, h = r.height || +this.cv.dataset.w;
    if (this.cv.width !== Math.round(w * d) || this.cv.height !== Math.round(h * d)) { this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); }
    this.x.setTransform(d, 0, 0, d, 0, 0); this.w = w; this.h = h;
    const f = this.field?.getBoundingClientRect(), a = this.a = f?.width && f.height ? [f.left - r.left, f.top - r.top, f.width, f.height] : [0, 0, w, h]; this.s = Math.min(a[2] * (this.wide || 1), a[3] * 1.02) * 1.62 * this.zoom; // field: the part of the canvas that no button covers; the cube stands in its middle
  }
  cam(v) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), C = Math.cos(this.pitch), S = Math.sin(this.pitch), x = v[0] * c + v[2] * s, z = v[2] * c - v[0] * s; return [x, v[1] * C - z * S, v[1] * S + z * C]; }
  pt(v) { const [x, y, z] = this.cam(v), k = this.s * 1.5 / (9 - z); const a = this.a; return [a[0] + a[2] / 2 + x * k, a[1] + a[3] / 2 - y * k + (this.dy ?? -.02) * a[3]]; }
  eye() { const C = Math.cos(this.pitch), S = Math.sin(this.pitch); return [-9 * C * Math.sin(this.yaw), 9 * S, 9 * C * Math.cos(this.yaw)]; }
  poly(ps) { const x = this.x; x.beginPath(); ps.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); }
  round(ps, r, x = this.x) { const m = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; x.beginPath?.(); ps.forEach((p, i) => { const q = ps[(i + 3) % 4], n = ps[(i + 1) % 4], a = m(p, q, r); i ? x.lineTo(...a) : x.moveTo(...a); x.quadraticCurveTo(...p, ...m(p, n, r)); }); x.closePath(); }
  // o: {cube, st, col, turn:{a,layers,ang}, rel(id), hero:[ids], home:[pos], arrow:{a,layers,q}, t}
  draw(o) {
    this.size(); const { x, w, h } = this, K = o.cube, n = K.n, E = this.eye(), body = PLASTIC[o.body || BODY]; x.clearRect(0, 0, w, h); this.hits = [];
    if (!this.flat) { // shadow on the table
      const c = this.pt([0, -1.15, 0]), r = this.s / 6; for (const [w, h, y, k] of [[1.95, .82, .34, .2], [1.3, .5, .2, .34]]) { // a wide soft one and a darker one close to the cube
        x.save(); x.translate(c[0] + r * .06, c[1] + r * y); x.scale(r * w, r * h); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [t, v] of [[0, 1], [.35, .82], [.65, .36], [.85, .09], [1, 0]]) g.addColorStop(t, `rgba(24,32,54,${k * v})`); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); }
    }
    const T = o.turn, a = T ? T.a : 0, slabs = [];
    if (!T || T.layers.length === n) slabs.push({ lo: 0, hi: n - 1, ang: T ? T.ang : 0 });
    else for (let i = 0; i < n; i++) { const m = T.layers.includes(i), l = slabs.at(-1); l && l.m === m ? l.hi = i : slabs.push({ lo: i, hi: i, m, ang: m ? T.ang : 0 }); }
    const e = E[a], mid = s => (s.lo + s.hi + 1) / n - 1;
    slabs.sort((p, q) => { const P = mid(p), Q = mid(q); return (P < e) === (Q < e) ? (P < e ? P - Q : Q - P) : 0; });
    const heroIds = o.hero || [], rings = [], mid2 = this.pt([0, 0, 0]), far = this.s * .27, sheen = x.createLinearGradient(mid2[0] - far * .75, mid2[1] - far, mid2[0] + far * .75, mid2[1] + far); // light from the top left, the same for every square
    for (const [t, c] of [[0, 'rgba(255,255,255,.17)'], [.42, 'rgba(255,255,255,.05)'], [.6, 'rgba(10,16,34,0)'], [1, 'rgba(10,16,34,.08)']]) sheen.addColorStop(t, c); 
    for (const s of slabs) {
      const lo = [-1, -1, -1], hi = [1, 1, 1]; lo[a] = 2 * s.lo / n - 1; hi[a] = 2 * (s.hi + 1) / n - 1;
      for (const f of FACES) {
        const N = NORMAL[f], ax = N.findIndex(v => v), sg = N[ax], [u, v] = [0, 1, 2].filter(k => k !== ax), d = sg > 0 ? hi[ax] : lo[ax];
        const R = p => s.ang ? spin(p, a, s.ang) : p, P = (i, j, l = d) => { const p = [0, 0, 0]; p[ax] = l; p[u] = i; p[v] = j; return R(p); };
        const M = R(N), c0 = P((lo[u] + hi[u]) / 2, (lo[v] + hi[v]) / 2);
        const face = M.reduce((t, k, i) => t + k * (E[i] - c0[i]), 0); if (face <= 0) continue;
        const light = Math.min(1, .93 + .07 * (M[0] * .1 + M[1] * .95 + M[2] * .62)), z = .035;
        this.poly([[lo[u] + z, lo[v] + z], [hi[u] - z, lo[v] + z], [hi[u] - z, hi[v] - z], [lo[u] + z, hi[v] - z]].map(q => this.pt(P(...q))));
        x.fillStyle = x.strokeStyle = shade(body.seam, light); x.lineJoin = 'round'; x.lineWidth = this.s * .016; x.fill(); x.stroke();
        if (Math.abs(d) < .999) continue; const gloss = new Path2D(), dark = new Path2D();
        K.pos.forEach((p, i) => {
          if (p.f !== f || p.L[a] < s.lo || p.L[a] > s.hi) return;
          const cu = p.c[u] / n, cv = p.c[v] / n, box = g => [[-g, -g], [g, -g], [g, g], [-g, g]].map(([i, j]) => this.pt(P(cu + i, cv + j, d * 1.004)));
          const id = o.st[i], c = id == null ? null : o.col[K.pos[id].f], dim = c && o.rel && !o.rel(id), free = body === PLASTIC.none, ink = c ? PAINT[c] : '#c9ccd2', ps = box((free ? .965 : .83) / n);
          this.round(box((free ? .965 : .95) / n), free ? .13 : .16); x.fillStyle = shade(free ? ink : body.tile, light, free && dim); x.fill(); if (free) { x.lineWidth = this.s * .005; x.strokeStyle = shade(body.seam, light); x.stroke(); }
          this.round(ps, free ? .13 : .2, c === 'black' && !dim ? dark : gloss); this.round(ps, free ? .13 : .2); if (!free) { x.fillStyle = shade(ink, light, dim); x.fill(); }
          this.hits.push({ i, ps, p });
          if (o.home?.includes(i)) { x.save(); x.lineWidth = this.s * .011; x.strokeStyle = '#16171b'; x.stroke(); x.lineWidth = this.s * .006; x.setLineDash([this.s * .02, this.s * .014]); x.lineDashOffset = -(o.t || 0) * .02; x.strokeStyle = '#fff'; x.stroke(); x.restore(); }
          if (heroIds.includes(id)) rings.push([ps, shade(ink, light)]);
        });
        x.fillStyle = sheen; x.fill(gloss); x.lineWidth = Math.max(.6, this.s * .0028); x.strokeStyle = 'rgba(12,18,32,.2)'; x.stroke(gloss);
        x.globalAlpha = .45; x.fillStyle = sheen; x.fill(dark); x.stroke(dark); x.globalAlpha = 1; // the same light would turn a black sticker grey
      }
    }
    this.path = null; if (o.arrow) this.arrow(o.arrow, n, o.t || 0, o.still);
    rings.forEach(([ps, c]) => this.mark(ps, o.t, c, n > 4 ? .4 : n > 3 ? .34 : .27)); // bigger rings on smaller squares
  }
  mark(ps, t = 0, fill, size = .27) { // a ring on each side of the piece this step is about
    const x = this.x, c = [0, 1].map(k => (ps[0][k] + ps[1][k] + ps[2][k] + ps[3][k]) / 4), l = (a, b) => Math.hypot(ps[a][0] - ps[b][0], ps[a][1] - ps[b][1]), r = Math.min(l(0, 1), l(1, 2)) * (size + .03 * Math.sin(t / 260));
    x.beginPath(); x.arc(c[0], c[1], r, 0, 7); x.fillStyle = fill; x.fill(); // its colour stays in sight under an arrow
    for (const [w, k] of [[.42, '#16171b'], [.24, '#fff']]) { x.beginPath(); x.arc(c[0], c[1], r, 0, 7); x.lineWidth = r * w; x.strokeStyle = k; x.stroke(); }
  }
  arrow(m, n, t, still) {
    const E = this.eye(), a = m.a, off = (r, L, u, v) => { const l = Math.hypot(E[u], E[v]), s = l / Math.max(Math.abs(E[u]), Math.abs(E[v])); return L + (r - s) / (l - s) * (E[a] - L); }, whole = m.layers.length === n, frontal = a === 2 && !whole && m.layers.includes(n - 1);
    const L = whole ? 0 : (m.layers[0] + m.layers.at(-1) + 1) / n - 1, r = frontal ? .66 : whole ? 1.5 : 1.47;
    const [u, v] = a === 0 ? [2, 1] : a === 1 ? [0, 2] : [0, 1], lvl = frontal ? 1.06 : off(r, L, u, v); // angle measured from u to v
    const base = frontal ? Math.PI / 2 : Math.atan2(E[v], E[u]), dir = -Math.sign(m.q) * 1; // spin() runs v -> -u for +turns
    const sgn = a === 0 ? (m.q > 0 ? 1 : -1) : a === 1 ? (m.q > 0 ? 1 : -1) : dir, half = frontal ? 2.2 : whole ? .62 : .8;
    const P = g => { const p = [0, 0, 0]; p[a] = lvl; p[u] = r * Math.cos(g); p[v] = r * Math.sin(g); return this.pt(p); };
    const k = still ? 1 : .35 + .65 * Math.min(1, (t % 1500) / 900), from = base - sgn * half, to = from + sgn * half * 2 * k, pts = [];
    for (let i = 0; i <= 30; i++) pts.push(P(from + (to - from) * i / 30));
    this.path = Array.from({ length: 31 }, (_, i) => P(from + sgn * half * 2 * i / 30)); this.arc = half * 2;
    const W = this.s * .032, x = this.x, q = pts[30], b = pts[27], l = Math.hypot(q[0] - b[0], q[1] - b[1]) || 1, dx = (q[0] - b[0]) / l, dy = (q[1] - b[1]) / l, H = W * 1.55;
    const head = [[q[0] + dx * H * 1.15, q[1] + dy * H * 1.15], [q[0] - dy * H - dx * H * .3, q[1] + dx * H - dy * H * .3], [q[0] + dy * H - dx * H * .3, q[1] - dx * H - dy * H * .3]];
    for (const [c, g] of [['#fff', W * .36], ['#f0246f', 0]]) { x.shadowColor = g ? 'rgba(18,22,38,.5)' : 'transparent'; x.shadowBlur = g ? W * 1.1 : 0; x.shadowOffsetY = g ? W * .35 : 0; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = x.fillStyle = c; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.lineWidth = W + g; x.stroke(); this.poly(head); x.lineWidth = g + 2; x.stroke(); x.fill(); }
  }
  hit(X, Y) { // the sticker under the finger; between two stickers, on the cube's plastic, the nearest one counts
    const inside = ps => { let c = 0; ps.forEach((p, i) => { const q = ps[(i + 1) % 4]; c += Math.sign((q[0] - p[0]) * (Y - p[1]) - (q[1] - p[1]) * (X - p[0])); }); return Math.abs(c) === 4; };
    const mid = ps => [0, 1].map(k => (ps[0][k] + ps[1][k] + ps[2][k] + ps[3][k]) / 4), far = h => Math.hypot(...[X, Y].map((v, k) => v - mid(h.ps)[k])), all = [...this.hits].reverse();
    return all.find(h => inside(h.ps)) || all.filter(h => { const m = mid(h.ps); return inside(h.ps.map(p => p.map((v, k) => m[k] + (v - m[k]) * 1.3))); }).sort((a, b) => far(a) - far(b))[0];
  }
}
