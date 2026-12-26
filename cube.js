// NxN cube model. A sticker sits at cubie (x,y,z) on face f; layers count 0..n-1 along +x (right), +y (up), +z (front).
// state[position] = id of the sticker there; an id is the sticker's own solved position, so ids track pieces.
const AX = { R: [0, 1], L: [0, -1], U: [1, 1], D: [1, -1], F: [2, 1], B: [2, -1], x: [0, 1], y: [1, 1], z: [2, 1], M: [0, -1], E: [1, -1], S: [2, 1] };
const FACES = 'URFDLB';
const NORMAL = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
// Quarter turn about +axis, clockwise seen from outside, on centred coordinates.
const quarter = (v, a) => a === 0 ? [v[0], v[2], -v[1]] : a === 1 ? [-v[2], v[1], v[0]] : [v[1], -v[0], v[2]];

class Cube {
  static cache = {};
  static of(n) { return Cube.cache[n] ||= new Cube(n); }
  constructor(n) {
    this.n = n; this.pos = []; this.idx = {}; this.perms = {};
    const m = n - 1;
    for (const f of FACES) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const N = NORMAL[f], a = N.findIndex(k => k), c = [0, 0, 0], o = [0, 1, 2].filter(k => k !== a);
      c[a] = N[a] * m; c[o[0]] = 2 * i - m; c[o[1]] = 2 * j - m;
      const out = c.map(k => Math.abs(k) === m).filter(Boolean).length;
      this.idx[c + f] = this.pos.length;
      this.pos.push({ f, c, N, a, type: out === 3 ? 'c' : out === 2 ? 'e' : 'm', L: c.map(k => (k + m) / 2) });
    }
    this.solved = this.pos.map((_, i) => i);
    this.groups = {}; // cubies: positions that share a coordinate
    this.pos.forEach((p, i) => (this.groups[p.c] ||= []).push(i));
  }
  // token -> {a: axis, layers: [..], q: signed quarter turns, t: token}
  parse(t) {
    const r = /^(\d)?([RLUDFBxyzMES])(w)?(2|')?$/.exec(t); if (!r) throw Error('Bad move ' + t);
    const [a, s] = AX[r[2]], n = this.n, all = [...Array(n).keys()];
    let layers;
    if ('xyz'.includes(r[2])) layers = all;
    else if ('MES'.includes(r[2])) layers = all.slice(1, -1);
    else { const d = +(r[1] || (r[3] ? 2 : 1)), k = r[3] ? all.slice(0, d) : [d - 1]; layers = s > 0 ? k.map(i => n - 1 - i) : k; }
    return { a, layers, q: s * (r[4] === '2' ? 2 : r[4] ? -1 : 1), t };
  }
  seq(s) { return (Array.isArray(s) ? s : s.replace(/[()]/g, ' ').trim().split(/\s+/).filter(Boolean)); }
  perm(mv) {
    const q = ((mv.q % 4) + 4) % 4, key = mv.a + '|' + mv.layers + '|' + q;
    return this.perms[key] ||= this.pos.map((p, i) => {
      if (!mv.layers.includes(p.L[mv.a])) return i;
      let c = p.c, N = p.N;
      for (let k = 0; k < q; k++) { c = quarter(c, mv.a); N = quarter(N, mv.a); }
      const f = FACES[[...FACES].findIndex(g => NORMAL[g].every((v, k) => v === N[k]))];
      return this.idx[c.map(k => k + 0) + f];
    });
  }
  turn(st, mv) { const p = this.perm(mv), o = Array(st.length); for (let i = 0; i < o.length; i++) o[p[i]] = st[i]; return o; }
  run(st, s) { for (const t of this.seq(s)) st = this.turn(st, this.parse(t)); return st; }
  static invTok(t) { return t.endsWith('2') ? t : t.endsWith("'") ? t.slice(0, -1) : t + "'"; }
  inv(s) { return [...this.seq(s)].reverse().map(Cube.invTok); }
  color(st, i) { return this.pos[st[i]].f; }
  get rots() {
    if (this._r) return this._r;
    const out = []; for (const a of ['', 'x', 'x2', "x'", 'z', "z'"]) for (const b of ['', 'y', 'y2', "y'"]) out.push(this.run(this.solved, a + ' ' + b));
    return this._r = out;
  }
  // Do all positions chosen by pick(p) carry their solved colour, in some way of holding the cube?
  matches(st, pick) {
    const want = this.solved.filter(i => pick(this.pos[i]));
    return this.rots.some(r => { const at = []; r.forEach((id, i) => at[id] = i); return want.every(i => this.color(st, at[i]) === this.pos[i].f); });
  }
  isSolved(st) { return this.matches(st, () => true); }
  // edges paired: every one of the 12 edge groups shows one colour on each side
  paired(st) { const g = {}; return this.pos.every((p, i) => { if (p.type !== 'e') return true; const k = p.f + p.c.map((v, a) => Math.abs(v) === this.n - 1 ? v : '*'); return (g[k] ??= this.color(st, i)) === this.color(st, i); }); }
  centres(st) { return this.matches(st, p => p.type === 'm'); }
  scramble(len) {
    const n = this.n, out = [], max = Math.floor(n / 2); let last = -1, used = [];
    while (out.length < len) {
      const f = (n === 2 ? 'RUF' : FACES)[Math.random() * (n === 2 ? 3 : 6) | 0], d = 1 + (Math.random() * max | 0), a = AX[f][0];
      if (n % 2 === 0 && d === max && 'LDB'.includes(f)) continue;
      const k = f + d; if (a !== last) { last = a; used = []; } if (used.includes(k)) continue; used.push(k);
      out.push((d > 2 ? d : '') + f + (d > 1 ? 'w' : '') + ['', "'", '2'][Math.random() * 3 | 0]);
    }
    return out;
  }
}
